// Backup file flows with injected dependencies (unit-tested without IndexedDB or a browser):
// open/verify a backup file, restore it, export one, choose backup protection, and change the
// backup password. Backup files are the CT1 (password) or CT0 (no password) text from
// core/backup.js: the Shortcut's backup.enc and exported orbit-backup-YYYY-MM-DD.enc files are the
// same formats.
import { decryptBackup, encryptState, makeBackup, needsPassword, newKeyMaterial, protectionOf, BackupError } from '../core/backup.js';
import { buildPeriods } from '../core/periods.js';
import { defaultState } from '../store/db.js';
import { exportFileName, fmtDate, normalizeLoaded, setProtection, syncModeOf, validatePassword, yearsText } from './settings-model.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function summarizeState(state) {
  const dates = Object.keys(state?.days ?? {}).sort();
  const years = [...new Set(dates.map((d) => Number(d.slice(0, 4))))];
  return { days: dates.length, years, newest: dates.at(-1) ?? null, periods: buildPeriods(state?.days ?? {}).periods.length };
}

const MESSAGES = {
  needs_password: 'Enter your backup password.',
  wrong_password: "That password doesn't open this backup. Check where you saved it.",
  bad_format: "This isn't an Orbit backup file, or it's damaged. Pick backup.enc (iCloud Drive › Shortcuts › Orbit) or an exported orbit-backup file.",
};

const looksLikeState = (s) => s && typeof s === 'object' && s.v === 1 && s.days && typeof s.days === 'object';

// A CT0 file opens without a password (any typed one is ignored); a CT1 file needs one.
// → { ok: true, state, years, summary, locked } | { ok: false, error, message }
export async function openBackup(text, password, { decrypt = decryptBackup } = {}) {
  const locked = needsPassword(text);
  try {
    if (locked && !password) throw new BackupError('needs_password');
    const { state, years } = await decrypt(text, locked ? password : undefined);
    if (!looksLikeState(state)) throw new BackupError('bad_format');
    return { ok: true, state, years, summary: summarizeState(state), locked };
  } catch (e) {
    const error = e instanceof BackupError || e?.name === 'BackupError' ? e.code : 'bad_format';
    return { ok: false, error, message: MESSAGES[error] ?? MESSAGES.bad_format };
  }
}

const describe = (s) => `${plural(s.days, 'day')} (${yearsText(s.years)}${s.newest ? `, newest ${fmtDate(s.newest)}` : ''})`;

// Confirm copy: names exactly what goes away and what comes in.
export function replaceText(phone, backup) {
  const now = phone.days
    ? `This replaces the ${plural(phone.days, 'day')} logged on this phone (${yearsText(phone.years)}), and your settings, with`
    : 'There is nothing logged on this phone yet. Orbit will load';
  return `${now} the backup's ${describe(backup)}. This can't be undone.`;
}

export function verifyText(backup, phone, { locked = true } = {}) {
  const opener = locked ? 'The password works.' : "This backup isn't password-protected.";
  const head = backup.newest
    ? `${opener} ${locked ? 'This backup has' : 'It has'} ${plural(backup.days, 'logged day')}, newest log ${fmtDate(backup.newest)}, covering ${yearsText(backup.years)}.`
    : (locked ? 'The password works, but this backup has no logged days.' : "This backup isn't password-protected and has no logged days.");
  const behind = phone.newest && (!backup.newest || phone.newest > backup.newest)
    ? ` This phone has newer logs (${fmtDate(phone.newest)}) that aren't in it yet.` : '';
  return head + behind;
}

export const ICLOUD_BACKUP_NAME = 'backup.enc';
const KEEPS_PASSWORD = "This backup has no password. Future backups will still use this phone's backup password.";

// Fill in anything an older backup lacks. The backup's settings come back, except that a restore
// never turns on Shortcut mode: this phone needs its own Orbit Sync setup (install, Allow Deleting,
// test sync). The old phone's sync history is dropped; restoredFromICloud records whether the data
// came from the iCloud backup.enc itself (then the first sync needs no overwrite confirm).
// Backup protection follows the file: a password-protected file keeps backups protected (with a key
// from its password), an unprotected one keeps them unprotected.
// protection: 'password' for a CT1 file, or for a CT0 file restored onto a phone that uses a backup
// password (never downgraded); else 'none'.
function normalize(incoming, nowIso, fileName, protection) {
  const d = defaultState();
  return normalizeLoaded({
    ...d,
    ...incoming,
    v: 1,
    days: incoming.days ?? {},
    answers: incoming.answers ?? {},
    settings: {
      ...d.settings, ...incoming.settings, factors: incoming.settings?.factors ?? [], syncMode: 'manual',
      backupProtection: protection, onboarded: true,
    },
    sync: { restoredAt: nowIso, restoredFromICloud: fileName === ICLOUD_BACKUP_NAME },
  });
}

// Restore handler. Nothing is written unless the file opens (with its password, for CT1) and
// confirm() says yes. A CT0 file derives no key. → { state, years, hadShortcut } | { error, message } | { canceled: true }
export async function restoreFromFile({
  store, text, password, fileName, confirm, decrypt = decryptBackup, derive = newKeyMaterial, now = () => new Date(),
}) {
  const opened = await openBackup(text, password, { decrypt });
  if (!opened.ok) return { error: opened.error, message: opened.message };
  const phone = await store.loadState();
  // A CT0 file onto a phone with a backup password (stored, or implied by a key from before the
  // choice existed) keeps that password and key: future backups stay encrypted.
  const phoneKey = opened.locked ? null : await store.loadKey();
  const keepPassword = Boolean(phoneKey) && (protectionOf(phone) ?? 'password') === 'password';
  const ask = replaceText(summarizeState(phone), opened.summary) + (keepPassword ? ` ${KEEPS_PASSWORD}` : '');
  if (!(await confirm(ask, opened))) return { canceled: true };
  const key = opened.locked ? await derive(password) : null; // slow; do it before writing anything
  const protection = opened.locked || keepPassword ? 'password' : 'none';
  const state = normalize(opened.state, now().toISOString(), fileName, protection);
  // Key first: restored data saved next to the old key would sync under the old password.
  if (key) await store.saveKey(key);
  await store.saveState(state);
  return { state, years: opened.years, hadShortcut: syncModeOf(opened.state) === 'shortcut' };
}

async function ensureKey({ store, askPassword, derive }) {
  const stored = await store.loadKey();
  if (stored) return stored;
  const password = await askPassword();
  if (!password) return null;
  const key = await derive(password);
  await store.saveKey(key);
  return key;
}

// Backup protection chosen (first backup, or Settings). 'password': a key from the password is
// saved first, so the state never says 'password' without its key. → the state with the choice
// (the caller commits it).
export async function applyProtection({ store, state, choice, password, derive = newKeyMaterial }) {
  if (choice === 'password') {
    const v = validatePassword(password, password);
    if (v.error) throw new Error(v.error);
    await store.saveKey(await derive(password));
  }
  return setProtection(state, choice);
}

// Export a backup file: CT0 when the user chose no password, else CT1 with the stored key.
// Undecided: chooseProtection(state) asks once and resolves to the state with the choice (or null).
// → { state (with sync.lastExportAt), how } | null (canceled).
export async function exportBackup({
  store, state, todayIso, askPassword, chooseProtection, now = () => new Date(),
  derive = newKeyMaterial, encode = makeBackup, deliver = deliverFile,
}) {
  if (!protectionOf(state)) {
    state = await chooseProtection(state);
    if (!state) return null;
  }
  let key = null;
  if (protectionOf(state) === 'password') {
    key = await ensureKey({ store, askPassword, derive });
    if (!key) return null;
  }
  const text = await encode(state, key);
  const how = await deliver(text, exportFileName(todayIso));
  if (!how || how === 'needs_tap') return how ? { how, text, name: exportFileName(todayIso), state } : null;
  return { how, state: { ...state, sync: { ...state.sync, lastExportAt: now().toISOString() } } };
}

export function browserDownload(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Share sheet (Save to Files, AirDrop, Mail…) where files can be shared, else a download.
// → 'shared' | 'downloaded' | null (user canceled) | 'needs_tap' (the share needs a fresh tap:
// WebKit drops the user gesture after slow work such as deriving a key).
export async function deliverFile(text, name, { nav = globalThis.navigator, download = browserDownload, type = 'application/octet-stream' } = {}) {
  const file = new File([text], name, { type });
  if (nav?.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return null;
      if (e?.name === 'NotAllowedError') return 'needs_tap';
      throw e;
    }
  }
  download(file);
  return 'downloaded';
}

// True when `password` derives the stored key (same salt and iterations): encrypt a probe with the
// stored key and open it with the password.
export async function checkPassword(keyMaterial, password) {
  const probe = await encryptState({ v: 1, days: {} }, keyMaterial);
  try {
    await decryptBackup(probe, password);
    return true;
  } catch {
    return false;
  }
}

// New key material from the new password (fresh salt). Older backup files keep the old password.
export async function changePassword({ store, current, next, confirm, derive = newKeyMaterial, check = checkPassword }) {
  const v = validatePassword(next, confirm);
  if (v.error) return v;
  const key = await store.loadKey();
  if (key && !(await check(key, current))) return { error: "That's not your current password." };
  await store.saveKey(await derive(next));
  return { ok: true };
}
