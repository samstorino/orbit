import { encryptState } from './backup.js';
import { fromDay } from './dates.js';
import { SHORTCUT_VERSION } from '../version.js';

const URL_PREFIX = 'shortcuts://run-shortcut?name=Petal%20Sync&input=text&text=';
export const URL_CAP = 46080;

// ---------- pure sync decisions (Task 10) ----------

// Changes that move calendar events (or ask for a backup) send a sync; tag-only edits never do.
const SYNC_CHANGES = new Set(['period', 'calendarSettings', 'cycleSettings', 'answer', 'backupNow']);
export const shouldSync = (change) => SYNC_CHANGES.has(change);

export const STALE_MS = 7 * 86400000;

// Stale when unsent changes are more than 7 days newer than the last send (or nothing was ever
// sent). Returns banner data or null.
export function staleBackup(sync = {}) {
  if (!sync.lastChangeAt) return null;
  if (!sync.lastSentAt) return { lastSentAt: null };
  return Date.parse(sync.lastChangeAt) - Date.parse(sync.lastSentAt) > STALE_MS
    ? { lastSentAt: sync.lastSentAt } : null;
}

// Persistent notice after a sync that left data out of the backup.
export function trimNotice(sync = {}) {
  const t = sync.lastTrim;
  if (!t) return null;
  const years = t.droppedYears ?? [];
  if (t.mode === 'calendar-only') return { mode: 'calendar-only', years };
  return years.length ? { mode: 'trimmed', years } : null;
}

// While late, upcoming[0] is today's rolling estimate; its original event already sits in the past
// and the Shortcut only deletes from today on, so re-sending it would add a new event each day.
export function calendarEvents(prediction, horizon) {
  const upcoming = prediction.upcoming ?? [];
  return (prediction.status === 'late' ? upcoming.slice(1) : upcoming).slice(0, horizon ?? 3);
}

export function applySyncResult(state, { mode, droppedYears }, nowIso) {
  const sync = { ...state.sync, lastSentAt: nowIso };
  delete sync.lastTrim;
  if (mode === 'calendar-only' || droppedYears.length) sync.lastTrim = { mode, droppedYears: [...droppedYears] };
  return { ...state, sync };
}

// ---------- link ----------

function buildCalendar(state, prediction) {
  const { eventName, alert, horizon } = state.settings;
  const events = calendarEvents(prediction, horizon).map((u) => ({
    start: fromDay(u.start),
    end: fromDay(u.start + prediction.periodLen - 1),
  }));
  return { name: eventName, alert, events };
}

const makeUrl = (payload) => URL_PREFIX + encodeURIComponent(JSON.stringify(payload));

// lastStartDay is unused: upcoming[].start are absolute day numbers.
export async function buildSyncLink(state, keyMaterial, prediction, lastStartDay) {
  const calendar = buildCalendar(state, prediction);
  const base = { v: 1, sv: SHORTCUT_VERSION };
  const days = { ...state.days };
  const droppedYears = [];
  const years = [...new Set(Object.keys(days).map((d) => Number(d.slice(0, 4))))].sort((a, b) => a - b);

  for (;;) {
    const backup = await encryptState({ ...state, days }, keyMaterial);
    const url = makeUrl({ ...base, backup, calendar });
    if (url.length <= URL_CAP) {
      return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'full', droppedYears };
    }
    if (years.length <= 1) break;
    const oldest = years.shift();
    droppedYears.push(oldest);
    for (const d of Object.keys(days)) if (d.startsWith(`${oldest}-`)) delete days[d];
  }

  const url = makeUrl({ ...base, calendar });
  return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'calendar-only', droppedYears };
}
