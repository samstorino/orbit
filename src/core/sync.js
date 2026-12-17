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

// The Petal Sync Shortcut is optional: 'manual' (the default until Shortcut setup completes)
// never opens sync links; the user exports backup files instead.
export const syncModeOf = (state) => (state?.settings?.syncMode === 'shortcut' ? 'shortcut' : 'manual');

// Returns { since: ISO | null, mode } or null.
// 'shortcut': stale when changes are more than 7 days newer than the last sent sync (or none sent).
// 'manual': stale whenever there are changes since the last export and that export is 7+ days old
// (or there was none and the phone has data), so the prompt shows at any time, not only right after
// an edit. EXPORT_STAMP_MS absorbs the export's own commit, which stamps lastChangeAt a moment after
// lastExportAt. opts: { now: ms, hasData }.
export const EXPORT_STAMP_MS = 5000;
export function staleBackup(sync = {}, mode = 'shortcut', { now = Date.now(), hasData = false } = {}) {
  if (mode === 'manual') {
    const exp = sync.lastExportAt;
    if (!exp) return hasData ? { since: null, mode } : null;
    const changed = sync.lastChangeAt && Date.parse(sync.lastChangeAt) > Date.parse(exp) + EXPORT_STAMP_MS;
    return changed && now - Date.parse(exp) >= STALE_MS ? { since: exp, mode } : null;
  }
  if (!sync.lastChangeAt) return null;
  const last = sync.lastSentAt;
  if (!last) return { since: null, mode };
  return Date.parse(sync.lastChangeAt) - Date.parse(last) > STALE_MS ? { since: last, mode } : null;
}

// Whether a change may send a sync now:
//   'skip'    the change never syncs (tags)
//   'manual'  Shortcut not set up: never open a link
//   'no_key'  no stored key: storage was probably wiped, so never derive one and send an (almost)
//             empty backup over the only copy; the caller offers restore / setup instead
//   'send'
// There is deliberately no "fewer periods than last time" guard: a wipe loses that counter too,
// and deliberate edits (spotting retag, deleting periods) must sync normally.
// forceShortcut: the Petal Sync setup's test sync, sent before the user confirms "It worked" (the
// mode only becomes 'shortcut' then). It applies to an explicit backupNow only.
export function syncGate({ change, mode, hasKey, forceShortcut = false }) {
  if (!shouldSync(change)) return 'skip';
  if (mode !== 'shortcut' && !(forceShortcut && change === 'backupNow')) return 'manual';
  if (!hasKey) return 'no_key';
  return 'send';
}

// Persistent notice after a sync that left data out of the backup.
export function trimNotice(sync = {}) {
  const t = sync.lastTrim;
  if (!t) return null;
  const years = t.droppedYears ?? [];
  if (t.mode === 'calendar-only') return { mode: 'calendar-only', years };
  return years.length ? { mode: 'trimmed', years } : null;
}

// Once upcoming[0]'s window has begun (due, late, very_late: its predicted start is today or
// earlier), it is a rolling estimate that moves forward each day. The event sent for it already
// starts before today and the Shortcut only deletes events from today on, so re-sending it would
// stack a moved copy on the earlier one. Predict gives at most 3 periods.
export const MAX_HORIZON = 3;
const WINDOW_BEGUN = new Set(['due', 'late', 'very_late']);
export function calendarEvents(prediction, horizon) {
  const upcoming = prediction.upcoming ?? [];
  return (WINDOW_BEGUN.has(prediction.status) ? upcoming.slice(1) : upcoming)
    .slice(0, Math.min(horizon ?? MAX_HORIZON, MAX_HORIZON));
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

export async function buildSyncLink(state, keyMaterial, prediction) {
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
