import { makeBackup } from './backup.js';
import { fromDay, toDay } from './dates.js';
import { buildPeriods } from './periods.js';
import { SHORTCUT_VERSION } from '../version.js';

const URL_PREFIX = 'shortcuts://run-shortcut?name=Orbit%20Sync&input=text&text=';
export const URL_CAP = 46080;

// ---------- pure sync decisions (Task 10) ----------

// Changes that move calendar events (or ask for a backup) send a sync; tag-only edits never do.
// 'protection': backup password turned on or off in Settings, so the next backup uses the new format.
const SYNC_CHANGES = new Set(['period', 'calendarSettings', 'cycleSettings', 'answer', 'backupNow', 'protection']);
export const shouldSync = (change) => SYNC_CHANGES.has(change);

export const STALE_MS = 7 * 86400000;

// The Orbit Sync Shortcut is optional: 'manual' (the default until Shortcut setup completes)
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
//   'no_key'  no protection decision (settings.backupProtection unset), or 'password' with no stored
//             key: storage was probably wiped, so never derive a key or send an (almost) empty
//             backup over the only copy; the caller offers restore / setup instead. 'none' needs no key.
//   'send'
// There is deliberately no "fewer periods than last time" guard: a wipe loses that counter too,
// and deliberate edits (spotting retag, deleting periods) must sync normally.
// forceShortcut: the Orbit Sync setup's test sync, sent before the user confirms "It worked" (the
// mode only becomes 'shortcut' then). It applies to an explicit backupNow only.
export function syncGate({ change, mode, hasKey, protection = null, forceShortcut = false }) {
  if (!shouldSync(change)) return 'skip';
  if (mode !== 'shortcut' && !(forceShortcut && change === 'backupNow')) return 'manual';
  if (!(protection === 'none' || (protection === 'password' && hasKey))) return 'no_key';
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

// Orbit Sync deletes only events starting today or later, then adds the payload's events. Once
// upcoming[0]'s window has begun (due, late, very_late), it is a rolling estimate that moves forward
// each day, so re-sending it can stack a moved copy on the event sent earlier. That only happens
// while the earlier event survives, i.e. starts before today ('kept', see firstEvent).
//   due:              upcoming[0] is omitted only when the earlier event is kept; otherwise Orbit
//                     Sync deletes that event and the rolled estimate replaces it.
//   late, very_late:  upcoming[0] is never re-sent (it would move daily, §2.6). If the earlier event
//                     starts today or later ('pending'), Orbit Sync is about to delete it, so
//                     buildCalendar re-sends that same event unchanged: it can't stack, and once its
//                     start passes it stays for the rest of the late window.
// Predict gives at most 3 periods.
export const MAX_HORIZON = 3;
const PAST_DUE = new Set(['late', 'very_late']);
export function omitsFirst(status, kept) {
  return PAST_DUE.has(status) || (status === 'due' && kept);
}
export function calendarEvents(prediction, horizon, kept = false) {
  const upcoming = prediction.upcoming ?? [];
  return (omitsFirst(prediction.status, kept) ? upcoming.slice(1) : upcoming)
    .slice(0, Math.min(horizon ?? MAX_HORIZON, MAX_HORIZON));
}

// state.sync.calendarFirst = { start, end, cycle }: the first event of the current cycle's period
// that was sent (ISO dates) and the period start it was predicted from (cycle ISO).
// → 'kept' (starts before today: Orbit Sync leaves it), 'pending' (starts today or later: Orbit
// Sync deletes it on this sync), or null (none for this cycle).
export function firstEvent(sync = {}, cycleIso, todayIso) {
  const f = sync.calendarFirst;
  if (!f || !cycleIso || !todayIso || f.cycle !== cycleIso) return null;
  return f.start < todayIso ? 'kept' : 'pending';
}
export const keptEvent = (sync, cycleIso, todayIso) => firstEvent(sync, cycleIso, todayIso) === 'kept';

export function applySyncResult(state, { mode, droppedYears, calendarFirst }, nowIso) {
  const sync = { ...state.sync, lastSentAt: nowIso };
  delete sync.lastTrim;
  delete sync.calendarFirst;
  if (calendarFirst) sync.calendarFirst = calendarFirst;
  if (mode === 'calendar-only' || droppedYears.length) sync.lastTrim = { mode, droppedYears: [...droppedYears] };
  return { ...state, sync };
}

// ---------- link ----------

// → { calendar, calendarFirst } (calendarFirst: see firstEvent; recorded by applySyncResult).
function buildCalendar(state, prediction, todayIso) {
  const { eventName, alert, horizon } = state.settings;
  const last = buildPeriods(state.days ?? {}).periods.at(-1);
  const cycle = last ? fromDay(last.start) : null;
  const first = firstEvent(state.sync, cycle, todayIso);
  const prev = state.sync?.calendarFirst;
  const toEvent = (u) => ({ start: fromDay(u.start), end: fromDay(u.start + prediction.periodLen - 1) });
  let events = calendarEvents(prediction, horizon, first === 'kept').map(toEvent);
  let calendarFirst;
  if (PAST_DUE.has(prediction.status) && first === 'pending') {
    const end = prev.end ?? fromDay(toDay(prev.start) + prediction.periodLen - 1);
    events = [{ start: prev.start, end }, ...events].slice(0, Math.min(horizon ?? MAX_HORIZON, MAX_HORIZON));
    calendarFirst = { ...prev, end };
  } else if (omitsFirst(prediction.status, first === 'kept')) {
    calendarFirst = first === 'kept' ? prev : undefined;
  } else if (events.length && cycle) {
    calendarFirst = { ...events[0], cycle };
  }
  return { calendar: { name: eventName, alert, events }, calendarFirst };
}

const makeUrl = (payload) => URL_PREFIX + encodeURIComponent(JSON.stringify(payload));

// keyMaterial: the stored key, or null when settings.backupProtection is 'none' (CT0 backup).
// opts.todayIso: the local date of this sync (decides whether an earlier event is kept).
export async function buildSyncLink(state, keyMaterial, prediction, { todayIso } = {}) {
  const { calendar, calendarFirst } = buildCalendar(state, prediction, todayIso);
  const base = { v: 1, sv: SHORTCUT_VERSION };
  const days = { ...state.days };
  const droppedYears = [];
  const years = [...new Set(Object.keys(days).map((d) => Number(d.slice(0, 4))))].sort((a, b) => a - b);

  for (;;) {
    const backup = await makeBackup({ ...state, days }, keyMaterial);
    const url = makeUrl({ ...base, backup, calendar });
    if (url.length <= URL_CAP) {
      return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'full', droppedYears, calendarFirst };
    }
    if (years.length <= 1) break;
    const oldest = years.shift();
    droppedYears.push(oldest);
    for (const d of Object.keys(days)) if (d.startsWith(`${oldest}-`)) delete days[d];
  }

  const url = makeUrl({ ...base, calendar });
  return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'calendar-only', droppedYears, calendarFirst };
}
