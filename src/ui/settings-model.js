// Pure settings logic: allowed values, validation, reducers and status copy for the Settings
// screen (settings.js) and onboarding. Every reducer returns a new state and never mutates.
import { toDay } from '../core/dates.js';
import { trimNotice, syncModeOf } from '../core/sync.js';
import { protectionOf } from '../core/backup.js';
import { fmtShort } from './format.js';
import { SHORTCUT_VERSION } from '../version.js';

// The Shortcut maps exactly these strings to a 9 AM alert (shortcut/README.md).
export const ALERTS = ['None', 'At time of event', '1 day before', '2 days before', '1 week before'];
// Predict gives the next three periods at most (research: "next three").
export const HORIZONS = [1, 2, 3];
export const FACTORS = [
  { type: 'contraception', label: 'Hormonal contraception' },
  { type: 'pregnancy', label: 'Pregnant' },
  { type: 'postpartum', label: 'Postpartum / breastfeeding' },
];
const FACTOR_TYPES = new Set(FACTORS.map((f) => f.type));
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MIN_PASSWORD = 8;

// 'shortcut' only after the Orbit Sync setup finished; anything else is manual (export files).
export { syncModeOf };

const withSettings = (state, patch) => {
  const settings = { ...state.settings, ...patch };
  for (const k of Object.keys(patch)) if (patch[k] === undefined) delete settings[k];
  return { ...state, settings };
};

// The first Orbit Sync from this phone overwrites whatever backup.enc is in iCloud, so it needs an
// explicit confirm. Not needed once this phone has sent, or when its data was restored from that
// very file (backup.enc); an exported file may be older than the iCloud copy.
export const needsFirstSyncConfirm = (state) => !state?.sync?.lastSentAt && !state?.sync?.restoredFromICloud;
export const FIRST_SYNC_WARNING = "This will replace any existing Orbit backup in iCloud with what's on this phone.";

// Applied to state loaded from storage or a backup: older builds allowed up to 6 periods ahead.
// Returns the same object when nothing needs fixing.
export function normalizeLoaded(state) {
  const h = state?.settings?.horizon;
  if (!(typeof h === 'number' && h > HORIZONS.at(-1))) return state;
  return withSettings(state, { horizon: HORIZONS.at(-1) });
}

// ---------- backup protection ----------

// settings.backupProtection: 'password' | 'none'; unset = not decided, asked at the first backup
// (first Export or the Orbit Sync setup's test sync).
export { protectionOf };

export function setProtection(state, choice) {
  if (choice !== 'password' && choice !== 'none') throw new Error(`unknown backup protection ${choice}`);
  return withSettings(state, { backupProtection: choice });
}

// Phones set up before the password became optional have a key and password-protected (CT1)
// backups: they keep them, with no prompt. Returns the same object when nothing changes.
export function migrateProtection(state, hasKey) {
  if (!hasKey || state?.settings?.backupProtection) return state;
  return withSettings(state, { backupProtection: 'password' });
}

export const TURN_OFF_TEXT = "Future backups won't be password-protected. Existing backup files keep their password.";
const ICLOUD_REPLACED = 'Your iCloud backup will be replaced with an unprotected copy at the next sync.';
export const turnOffText = (state) => (syncModeOf(state) === 'shortcut' ? `${TURN_OFF_TEXT} ${ICLOUD_REPLACED}` : TURN_OFF_TEXT);

// The protect form's Copy button works only once both fields hold the same valid password.
export const copyablePassword = (password, confirm) => validatePassword(password, confirm).value ?? null;

// iOS deletes a Home Screen web app's storage along with the icon.
export const REMOVAL_WARNING = 'Removing Orbit from your Home Screen deletes its data on this phone. Back up first.';
const VIEW_ELSEWHERE = 'Backup files open only in Orbit. To view your history elsewhere, export a spreadsheet.';

export function backupFoot(state) {
  const p = protectionOf(state);
  let head;
  if (syncModeOf(state) === 'shortcut') {
    head = p === 'none'
      ? 'Orbit Sync keeps one copy in iCloud Drive › Shortcuts › Orbit › backup.enc, without a password, each time you log a period.'
      : 'Orbit Sync keeps one encrypted copy in iCloud Drive › Shortcuts › Orbit › backup.enc each time you log a period.';
  } else if (p === 'password') head = 'Backup files are encrypted with your backup password. Save them to Files or iCloud Drive.';
  else if (p === 'none') head = "Backup files aren't password-protected. Save them to Files or iCloud Drive.";
  else head = 'Save backup files to Files or iCloud Drive.';
  return `${head} ${VIEW_ELSEWHERE} ${REMOVAL_WARNING}`;
}

// Finishing the Shortcut setup records the Shortcut version it installed (settings.shortcutVersion).
export function setSyncMode(state, mode) {
  if (mode !== 'shortcut' && mode !== 'manual') throw new Error(`unknown sync mode ${mode}`);
  return withSettings(state, mode === 'shortcut' ? { syncMode: mode, shortcutVersion: SHORTCUT_VERSION } : { syncMode: mode });
}

// Shortcut mode set up with an older Shortcut than this build sends to. Setups before v2 recorded no
// version: they installed v1, "Petal Sync", which the app no longer opens (it now calls Orbit Sync).
export const shortcutOutdated = (state) =>
  syncModeOf(state) === 'shortcut' && (state?.settings?.shortcutVersion ?? 1) < SHORTCUT_VERSION;

// Optional whole number in [min, max]; '' clears.
function optionalInt(raw, min, max, msg) {
  const s = String(raw ?? '').trim();
  if (!s) return { value: undefined };
  if (!/^\d+$/.test(s)) return { error: msg };
  const n = Number(s);
  return n >= min && n <= max ? { value: n } : { error: msg };
}

const yearOf = (iso) => Number(iso.slice(0, 4));

const EDITORS = {
  eventName: {
    change: 'calendarSettings',
    check: (raw) => {
      const v = String(raw ?? '').trim();
      if (!v) return { error: 'Enter a name for the calendar events.' };
      if (v.length > 40) return { error: 'Keep it under 40 characters.' };
      return { value: v };
    },
  },
  alert: {
    change: 'calendarSettings',
    check: (raw) => (ALERTS.includes(raw) ? { value: raw } : { error: 'Pick one of the alert options.' }),
  },
  horizon: {
    change: 'calendarSettings',
    check: (raw) => {
      const n = Number(raw);
      return HORIZONS.includes(n) ? { value: n } : { error: `Pick 1 to ${HORIZONS.at(-1)} periods.` };
    },
  },
  birthYear: {
    change: 'cycleSettings',
    check: (raw, today) => {
      const y = yearOf(today);
      return optionalInt(raw, y - 60, y - 8, `Enter a year between ${y - 60} and ${y - 8}.`);
    },
  },
  typicalLength: {
    change: 'cycleSettings',
    check: (raw) => optionalInt(raw, 21, 45, 'Enter a whole number of days from 21 to 45.'),
  },
  typicalPeriodLength: {
    change: 'cycleSettings',
    check: (raw) => optionalInt(raw, 2, 10, 'Enter a whole number of days from 2 to 10.'),
  },
};

// Returns { state, change } (change is what app.js commit() expects) or { error }.
export function editSetting(state, key, raw, todayIso) {
  const ed = EDITORS[key];
  if (!ed) throw new Error(`not an editable setting: ${key}`);
  const r = ed.check(raw, todayIso);
  if (r.error) return r;
  return { state: withSettings(state, { [key]: r.value }), change: ed.change };
}

export function validatePassword(password, confirm) {
  if (String(password ?? '').length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (password !== confirm) return { error: "The two passwords don't match." };
  return { value: password };
}

// ---------- cycle factors ----------

const factorsOf = (state) => state.settings?.factors ?? [];
const checkType = (type) => { if (!FACTOR_TYPES.has(type)) throw new Error(`unknown factor ${type}`); };

// On = no end date yet. Turning it off records an end date of today or earlier, so it reads as off at once.
export function activeFactor(state, type, todayIso) {
  return factorsOf(state).find((f) => f.type === type && (!f.to || f.to > todayIso)) ?? null;
}

export function startFactor(state, type, fromIso, todayIso) {
  checkType(type);
  if (!ISO.test(fromIso ?? '')) return { error: 'Pick a start date.' };
  if (fromIso > todayIso) return { error: "The start date can't be in the future." };
  if (activeFactor(state, type, todayIso)) return { error: 'This is already on.' };
  if (factorsOf(state).some((f) => f.type === type && f.to && f.to >= fromIso)) {
    return { error: 'That overlaps an earlier time. Pick a date after it ended.' };
  }
  const factors = [...factorsOf(state), { type, from: fromIso }];
  return { state: withSettings(state, { factors }), change: 'cycleSettings' };
}

export function endFactor(state, type, toIso, todayIso) {
  checkType(type);
  const on = activeFactor(state, type, todayIso);
  if (!on) return { error: 'This is not on.' };
  if (!ISO.test(toIso ?? '')) return { error: 'Pick an end date.' };
  if (toIso > todayIso) return { error: "The end date can't be in the future." };
  if (toIso < on.from) return { error: 'The end date is before it started.' };
  const factors = factorsOf(state).map((f) => (f === on ? { ...f, to: toIso } : f));
  return { state: withSettings(state, { factors }), change: 'cycleSettings' };
}

export const fmtDate = (iso) => `${fmtShort(toDay(iso))}, ${iso.slice(0, 4)}`;

export function factorSummary(state, type, todayIso) {
  const on = activeFactor(state, type, todayIso);
  if (on) return `Since ${fmtDate(on.from)}`;
  const past = factorsOf(state).filter((f) => f.type === type).sort((a, b) => (a.from < b.from ? -1 : 1)).at(-1);
  return past ? `Last: ${fmtDate(past.from)} – ${fmtDate(past.to)}` : '';
}

// ---------- backup status ----------

export function yearsText(years) {
  if (!years.length) return 'none';
  if (years.length === 1) return String(years[0]);
  const contiguous = years.every((y, i) => i === 0 || y === years[i - 1] + 1);
  return contiguous ? `${years[0]}–${years.at(-1)}` : years.join(', ');
}

const pad = (n) => String(n).padStart(2, '0');
const localIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "Dec 17, 2026, 9:12 AM" in local time, without Intl (locale-independent copy).
export function fmtStamp(isoStamp) {
  const d = new Date(isoStamp);
  const h = d.getHours();
  return `${fmtDate(localIso(d))}, ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

export function backupStatus(state) {
  const sync = state.sync ?? {};
  if (syncModeOf(state) === 'manual') {
    return {
      mode: 'manual', title: 'Backup file',
      detail: sync.lastExportAt ? `Last exported ${fmtStamp(sync.lastExportAt)}` : 'Not exported yet',
      warning: null,
    };
  }
  const trim = trimNotice(sync);
  let warning = null;
  if (trim?.mode === 'calendar-only') {
    warning = 'Your history is too big to send, so only the calendar was updated. Export a file to keep it safe.';
  } else if (trim) {
    warning = `Your iCloud backup leaves out ${yearsText(trim.years)} to fit. They're still on this phone; export a file to keep them.`;
  }
  return {
    mode: 'shortcut', title: 'iCloud backup',
    detail: sync.lastSentAt ? `Last sent ${fmtStamp(sync.lastSentAt)}` : 'Not sent yet',
    warning,
  };
}

export const exportFileName = (todayIso) => `orbit-backup-${todayIso}.enc`;
