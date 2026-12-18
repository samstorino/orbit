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
// Manual mode asks for a first export only once this many days hold the user's own logs (release
// QA M1: not from minute one after onboarding). Filled-in (estimated) days don't count.
export const FIRST_EXPORT_DAYS = 7;

// Default name of the phone-calendar events (release QA M6: neutral, no emoji). The one place it is
// set, so a rename only changes this. Phones that already use another name keep it: Orbit Sync only
// deletes events with the current name, so changing a stored name would strand the old events.
export const DEFAULT_EVENT_NAME = 'Period (est.)';

// The Orbit Sync Shortcut is optional: 'manual' (the default until Shortcut setup completes)
// never opens sync links; the user exports backup files instead.
export const syncModeOf = (state) => (state?.settings?.syncMode === 'shortcut' ? 'shortcut' : 'manual');

// Returns { since: ISO | null, mode } or null.
// 'shortcut': stale when changes are more than 7 days newer than the last sent sync (or none sent).
// 'manual': stale whenever there are changes since the last export and that export is 7+ days old
// (or there was none and FIRST_EXPORT_DAYS days are logged), so the prompt shows at any time, not
// only right after an edit. EXPORT_STAMP_MS absorbs the export's own commit, which stamps
// lastChangeAt a moment after lastExportAt. opts: { now: ms, loggedDays: count of logged days }.
export const EXPORT_STAMP_MS = 5000;
export function staleBackup(sync = {}, mode = 'shortcut', { now = Date.now(), loggedDays = 0 } = {}) {
  if (mode === 'manual') {
    const exp = sync.lastExportAt;
    if (!exp) return loggedDays >= FIRST_EXPORT_DAYS ? { since: null, mode } : null;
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

// Orbit Sync deletes only events starting today or later, then adds the payload's events.
// upcoming[0].start is fixed for the cycle (predict.js, release QA I2), so its event never moves;
// once that day has passed it survives on the phone ('kept', see firstEvent) and is not sent again.
// Release QA I3 + M8 (controller ruling): while overdue (due past the most likely day, late,
// very_late) only the overdue period is synced: later periods are left out of the payload, so the
// Shortcut deletes the ones it had, until a new period is logged.
//   kept:     upcoming[0] is omitted (due, late, very_late) so it can't stack on the kept copy.
//   pending:  late/very_late with an earlier event that starts today or later (sent before a
//             settings change moved the estimate): buildCalendar re-sends that same event unchanged.
//   none:     upcoming[0] is sent as is (also when overdue: it is the fixed overdue event).
// Predict gives at most 3 periods.
export const MAX_HORIZON = 3;
const PAST_DUE = new Set(['late', 'very_late']);
const OVERDUE = new Set(['due', 'late', 'very_late']);
export function omitsFirst(status, kept) {
  return OVERDUE.has(status) && kept;
}
export function calendarEvents(prediction, horizon, kept = false) {
  let list = prediction.upcoming ?? [];
  if (prediction.overdue || PAST_DUE.has(prediction.status)) list = list.slice(0, 1);
  if (omitsFirst(prediction.status, kept)) list = list.slice(1);
  return list.slice(0, Math.min(horizon ?? MAX_HORIZON, MAX_HORIZON));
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
    events = [{ start: prev.start, end }];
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
