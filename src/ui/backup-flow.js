// Backup file flows with injected dependencies (unit-tested without IndexedDB or a browser):
// open/verify a backup file, restore it, export one, and change the backup password.
// Backup files are the CT1 text from core/backup.js: the Shortcut's backup.enc and exported
// petal-backup-YYYY-MM-DD.enc files are the same format.
import { decryptBackup, encryptState, newKeyMaterial, BackupError } from '../core/backup.js';
import { buildPeriods } from '../core/periods.js';
import { defaultState } from '../store/db.js';
import { exportFileName, fmtDate, normalizeLoaded, syncModeOf, validatePassword, yearsText } from './settings-model.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function summarizeState(state) {
  const dates = Object.keys(state?.days ?? {}).sort();
  const years = [...new Set(dates.map((d) => Number(d.slice(0, 4))))];
  return { days: dates.length, years, newest: dates.at(-1) ?? null, periods: buildPeriods(state?.days ?? {}).periods.length };
}

const MESSAGES = {
  wrong_password: "That password doesn't open this backup. Check the one saved in your Passwords app.",
  bad_format: "This isn't a Petal backup file, or it's damaged. Pick backup.enc (iCloud Drive › Shortcuts › Petal) or an exported petal-backup file.",
};

const looksLikeState = (s) => s && typeof s === 'object' && s.v === 1 && s.days && typeof s.days === 'object';

// → { ok: true, state, years, summary } | { ok: false, error, message }
export async function openBackup(text, password, { decrypt = decryptBackup } = {}) {
  try {
    const { state, years } = await decrypt(text, password);
    if (!looksLikeState(state)) throw new BackupError('bad_format');
    return { ok: true, state, years, summary: summarizeState(state) };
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
    : 'There is nothing logged on this phone yet. Petal will load';
  return `${now} the backup's ${describe(backup)}. This can't be undone.`;
}

export function verifyText(backup, phone) {
  const head = backup.newest
    ? `The password works. This backup has ${plural(backup.days, 'logged day')}, newest log ${fmtDate(backup.newest)}, covering ${yearsText(backup.years)}.`
    : 'The password works, but this backup has no logged days.';
  const behind = phone.newest && (!backup.newest || phone.newest > backup.newest)
    ? ` This phone has newer logs (${fmtDate(phone.newest)}) that aren't in it yet.` : '';
  return head + behind;
}

export const ICLOUD_BACKUP_NAME = 'backup.enc';

// Fill in anything an older backup lacks. The backup's settings come back, except that a restore
// never turns on Shortcut mode: this phone needs its own Petal Sync setup (install, Allow Deleting,
// test sync). The old phone's sync history is dropped; restoredFromICloud records whether the data
// came from the iCloud backup.enc itself (then the first sync needs no overwrite confirm).
function normalize(incoming, nowIso, fileName) {
  const d = defaultState();
  return normalizeLoaded({
    ...d,
    ...incoming,
    v: 1,
    days: incoming.days ?? {},
    answers: incoming.answers ?? {},
    settings: { ...d.settings, ...incoming.settings, factors: incoming.settings?.factors ?? [], syncMode: 'manual' },
    sync: { restoredAt: nowIso, restoredFromICloud: fileName === ICLOUD_BACKUP_NAME },
  });
}

// Restore handler. Nothing is written unless the password opens the file and confirm() says yes.
// → { state, years, hadShortcut } | { error, message } | { canceled: true }
export async function restoreFromFile({
  store, text, password, fileName, confirm, decrypt = decryptBackup, derive = newKeyMaterial, now = () => new Date(),
}) {
  const opened = await openBackup(text, password, { decrypt });
  if (!opened.ok) return { error: opened.error, message: opened.message };
  const phone = await store.loadState();
  if (!(await confirm(replaceText(summarizeState(phone), opened.summary), opened))) return { canceled: true };
  const key = await derive(password); // slow; do it before writing anything
  const state = normalize(opened.state, now().toISOString(), fileName);
  // Key first: restored data saved next to the old key would sync under the old password.
  await store.saveKey(key);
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

// Export an encrypted backup file. → { state (with sync.lastExportAt), how } | null (canceled).
export async function exportBackup({
  store, state, todayIso, askPassword, now = () => new Date(),
  derive = newKeyMaterial, encrypt = encryptState, deliver = deliverFile,
}) {
  const key = await ensureKey({ store, askPassword, derive });
  if (!key) return null;
  const text = await encrypt(state, key);
  const how = await deliver(text, exportFileName(todayIso));
  if (!how || how === 'needs_tap') return how ? { how, text, name: exportFileName(todayIso) } : null;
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
export async function deliverFile(text, name, { nav = globalThis.navigator, download = browserDownload } = {}) {
  const file = new File([text], name, { type: 'application/octet-stream' });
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
