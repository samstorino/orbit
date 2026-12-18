// Pure onboarding step machine. The current step and the choices made so far live in the route
// params (#/onboarding?step=…&path=…&mode=…&flow=…), so a re-render or a trip to Shortcuts and back
// lands on the same step.
//
//   flow 'first'    (first run):   [install] → welcome → (last → cycle → period → [history]
//                                   | restore) → mode
//                                   → [shortcut → allowDelete → testSync → calendar] → done
//   flow 'shortcut' (from Settings): shortcut → allowDelete → testSync → calendar → done
import { toDay, fromDay, HISTORY_YEARS } from '../core/dates.js';
import { startPeriod, buildPeriods, MIN_GAP_DAYS } from '../core/periods.js';
import { fmtShort } from './format.js';

export const SHORTCUT_STEPS = ['shortcut', 'allowDelete', 'testSync', 'calendar'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MIN_APART = 10; // closer starts merge into one period (core/periods.js MIN_CYCLE_DAYS)
export const MAX_EARLIER = 6; // earlier starts on the history screen (and the Today card's sheet)
const MAX_STARTS = MAX_EARLIER + 1; // with the last period's start

// settings.onboarded is set when the answers are saved: without a backup password there may be no
// key and no logged days after a finished onboarding (every question skipped).
export const isFirstRun = (state, key) => !key && !state?.settings?.onboarded && Object.keys(state?.days ?? {}).length === 0;

// empty: this phone has no logged periods (new or wiped phone). Shortcut setup then offers a
// restore first, before the first sync can overwrite the iCloud backup.
// noHistory: the last-period question was skipped, so there is nothing to count earlier periods from.
// No password step: backup protection is asked at the first backup instead.
const NEW_STEPS = ({ noHistory }) => ['last', 'cycle', 'period', ...(noHistory ? [] : ['history'])];

export function onboardingSteps({ flow = 'first', standalone, path = 'new', mode, empty = false, noHistory = false } = {}) {
  const shortcut = mode === 'shortcut' ? SHORTCUT_STEPS : [];
  if (flow === 'shortcut') return [...(empty ? ['restoreOffer'] : []), ...SHORTCUT_STEPS, 'done'];
  return [
    ...(standalone ? [] : ['install']),
    'welcome',
    ...(path === 'restore' ? ['restore'] : NEW_STEPS({ noHistory })),
    'mode',
    ...shortcut,
    'done',
  ];
}

export function parseOnboarding(params = {}, standalone = false, { empty = false } = {}) {
  const o = {
    empty: Boolean(empty),
    flow: params.flow === 'shortcut' ? 'shortcut' : 'first',
    path: params.path === 'restore' ? 'restore' : 'new',
    mode: params.mode === 'shortcut' || params.mode === 'manual' ? params.mode : undefined,
    noHistory: params.hist === 'no',
    standalone: Boolean(standalone),
  };
  const steps = onboardingSteps(o);
  return { ...o, steps, step: steps.includes(params.step) ? params.step : steps[0] };
}

function toParams(o, step) {
  return {
    step,
    ...(o.flow === 'shortcut' ? { flow: 'shortcut' } : {}),
    ...(o.path === 'restore' ? { path: 'restore' } : {}),
    ...(o.mode ? { mode: o.mode } : {}),
    ...(o.noHistory && o.path !== 'restore' ? { hist: 'no' } : {}),
  };
}

// Params for the step after this one, applying choices made on this step ({path}, {mode} or {noHistory}).
// null at the end.
export function nextParams(o, choice = {}) {
  const n = { ...o, ...choice };
  const steps = onboardingSteps(n);
  const next = steps[steps.indexOf(o.step) + 1];
  return next ? toParams(n, next) : null;
}

// The answers are saved when leaving the last question (period or history) for the mode step.
export function savesAnswers(o) {
  if (o.flow !== 'first' || o.path !== 'new') return false;
  return o.steps[o.steps.indexOf(o.step) + 1] === 'mode';
}

export function backParams(o) {
  const i = o.steps.indexOf(o.step);
  return i > 0 ? toParams(o, o.steps[i - 1]) : null;
}

// Before the mode choice, count the longer Shortcut path so the bar never reads full too early.
export function progress(o) {
  const steps = o.flow === 'first' && !o.mode ? onboardingSteps({ ...o, mode: 'shortcut' }) : o.steps;
  const real = steps.filter((s) => s !== 'done');
  return { n: real.indexOf(o.step) + 1, of: real.length };
}

// ---------- period questions ----------

export const CYCLE_RANGE = { min: 21, max: 45, def: 28 };
export const PERIOD_RANGE = { min: 2, max: 10, def: 5 };
export const stepValue = (v, delta, r) => Math.min(r.max, Math.max(r.min, (v ?? r.def) + delta));

export function validateLastStart(value, todayIso) {
  const v = String(value ?? '').trim();
  if (!v) return { error: 'Pick a date, or tap “I\'m not sure”.' };
  if (!ISO.test(v)) return { error: 'That date isn\'t valid.' };
  if (v > todayIso) return { error: "Start dates can't be in the future." };
  if (tooOld(v, todayIso)) return { error: TOO_OLD };
  return { value: v };
}

// Over 2 years back is most likely a mistyped year (iOS's date wheel makes that easy).
const TOO_OLD = "That's more than 2 years ago. Check the year?";
const tooOld = (iso, todayIso) => iso < `${Number(todayIso.slice(0, 4)) - HISTORY_YEARS}${todayIso.slice(4)}`;

// How long to fill a past period: the stated usual length, else the current prediction's.
export const fillLength = (stated, predicted) => stated ?? predicted ?? PERIOD_RANGE.def;

// 1–7 past period start dates, far enough apart to be separate periods. Blanks are ignored.
export function validatePeriodStarts(values, todayIso) {
  if (values.length > MAX_STARTS) return { error: `Enter up to ${MAX_STARTS} dates.` };
  const dates = values.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!dates.length) return { error: 'Enter at least one start date, or skip this step.' };
  if (dates.some((d) => !ISO.test(d))) return { error: 'One of the dates isn\'t valid.' };
  if (dates.some((d) => d > todayIso)) return { error: "Start dates can't be in the future." };
  const sorted = [...new Set(dates)].sort();
  if (sorted.length !== dates.length) return { error: 'The same date is in twice.' };
  for (let i = 1; i < sorted.length; i++) {
    if (toDay(sorted[i]) - toDay(sorted[i - 1]) < MIN_APART) {
      return { error: `Start dates need to be at least ${MIN_APART} days apart. Closer bleeding counts as the same period.` };
    }
  }
  return { value: sorted };
}

// Earlier starts typed under a reference start (the last period's, or the earliest logged one), top
// to bottom, each earlier than the one above it. Blanks are skipped and all may be blank. Returns
// the entered dates, oldest first.
export function validateEarlierStarts(refIso, values, todayIso) {
  if (values.length > MAX_EARLIER) return { error: `Enter up to ${MAX_EARLIER} dates.` };
  const dates = values.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!dates.length) return { value: [] };
  if (dates.some((d) => !ISO.test(d))) return { error: 'One of the dates isn\'t valid.' };
  let prev = refIso;
  for (const d of dates) {
    if (d > todayIso) return { error: 'That date is in the future.' }; // release QA M4
    if (d >= prev) return { error: 'Each date needs to be earlier than the one above it.' };
    if (tooOld(d, todayIso)) return { error: TOO_OLD };
    prev = d;
  }
  const r = validatePeriodStarts([refIso, ...dates], todayIso);
  return r.error ? r : { value: r.value.filter((d) => d !== refIso) };
}

// "Around …" hints under the earlier-start inputs: the start above (entered, or its own hint)
// minus the usual cycle length. null where a date is already entered. Never prefilled.
export function historyHints(refIso, values, cycleLen) {
  const len = cycleLen ?? CYCLE_RANGE.def;
  let prev = toDay(refIso);
  return values.map((v) => {
    const entered = ISO.test(String(v ?? '').trim());
    const guess = prev - len;
    prev = entered ? toDay(v) : guess;
    return entered ? null : fromDay(guess);
  });
}

export const hintText = (iso, todayIso) =>
  `Around ${fmtShort(toDay(iso))}${iso.slice(0, 4) === todayIso.slice(0, 4) ? '' : `, ${iso.slice(0, 4)}`}`;

export const historyLabel = (i) => ['The one before', 'And before that'][i] ?? 'Before that';

// Marks each start as a period day. With the usual period length (periodLen), a period that is
// over also gets its days, unlogged ones as 'unspecified', and an end marker on its last day; one
// that started within the last periodLen days is still running and keeps only its start. Filled
// days (and the start day this just marked) carry est: true, so predict doesn't take the guessed
// length as a sample.
// "Yes, I missed one" (release QA re-run N5): saves a period start (flow 'unspecified', like "Log
// period") on iso, but only if that makes a new period. → { days, problem }; problem is null, or
//   'future'  after todayIso
//   'already' iso is already a period day
//   'joins'   the day would merge into a period around it (buildPeriods) instead of starting one
// When problem is set, days is the input unchanged.
export function addMissedStart(days, iso, { todayIso } = {}) {
  if (todayIso && iso > todayIso) return { days, problem: 'future' };
  const out = startPeriod(days, iso);
  if (out === days) return { days, problem: 'already' };
  if (buildPeriods(out).periods.length <= buildPeriods(days).periods.length) return { days, problem: 'joins' };
  return { days: out, problem: null };
}

// "Add the missed period" for a past gap (QA fix C round 1, concern 1): adds the period filled to
// periodLen (applyPeriodStarts), but only if it stays a separate period: one more period than
// before, at least MIN_GAP_DAYS after the previous period's last flow day, and its filled end at
// least MIN_GAP_DAYS before the next period's start (an end marker would otherwise keep two
// touching periods apart). → { days, problem } as addMissedStart.
export function addMissedPeriod(days, iso, { periodLen, todayIso } = {}) {
  if (todayIso && iso > todayIso) return { days, problem: 'future' };
  if (startPeriod(days, iso) === days) return { days, problem: 'already' };
  const day = toDay(iso), end = day + Math.max(1, periodLen ?? 1) - 1;
  const before = buildPeriods(days).periods;
  const prev = before.filter((p) => p.start < day).at(-1);
  const next = before.find((p) => p.start > day);
  if ((prev && day - prev.end < MIN_GAP_DAYS) || (next && next.start - end < MIN_GAP_DAYS)) return { days, problem: 'joins' };
  const out = applyPeriodStarts(days, [iso], { periodLen, todayIso });
  if (buildPeriods(out).periods.length <= before.length) return { days, problem: 'joins' };
  return { days: out, problem: null };
}

export function applyPeriodStarts(days, isos, { periodLen, todayIso } = {}) {
  let out = days;
  for (const iso of isos) {
    const before = out;
    out = startPeriod(out, iso);
    const markedStart = out !== before; // false when the day was already a logged period day
    if (!periodLen || !todayIso) continue;
    const start = toDay(iso), end = start + periodLen - 1;
    if (end >= toDay(todayIso)) continue;
    out = { ...out };
    for (let d = start; d <= end; d++) {
      const key = fromDay(d);
      if (!out[key]?.flow) out[key] = { symptoms: [], moods: [], ...out[key], flow: 'unspecified', est: true };
      else if (d === start && markedStart) out[key] = { ...out[key], est: true };
    }
    const last = fromDay(end);
    out[last] = { ...out[last], periodEnd: true };
  }
  return out;
}

// ---------- Orbit Sync test step ----------

// "It worked" is offered once a test sync was actually sent: in memory (testRan, set only after a
// sent sync), or, when iOS reloaded the app on the way back from Shortcuts, a lastSentAt newer than
// the moment this setup started (setupStartedAt, persisted when the Install step shows).
export function testSyncDone({ testRan = false, lastSentAt, setupStartedAt } = {}) {
  if (testRan) return true;
  return Boolean(lastSentAt && setupStartedAt && Date.parse(lastSentAt) > Date.parse(setupStartedAt));
}

// Backing out of these steps (back to the one before, or out to Settings) drops the test result,
// so a new pass through the setup needs a new test sync.
const BEFORE_WORKED = new Set(['restoreOffer', 'shortcut', 'allowDelete', 'testSync']);
export const resetsTestOnBack = (step) => BEFORE_WORKED.has(step);

// When this Orbit Sync setup started (the Install step showed). Kept in localStorage, not memory:
// iOS may reload the app on the way back from Shortcuts, and "It worked" must still be offered when
// a sync went out after this moment (testSyncDone). Every way into the setup calls
// startShortcutSetup(), which clears it, so a stale start from an abandoned run never counts.
const SETUP_KEY = 'petal.setupStartedAt';
export const setupStart = {
  get: (ls = globalThis.localStorage) => { try { return ls.getItem(SETUP_KEY); } catch { return null; } },
  restart: (ls = globalThis.localStorage) => { try { ls.setItem(SETUP_KEY, new Date().toISOString()); } catch { /* ignored */ } },
  clear: (ls = globalThis.localStorage) => { try { ls.removeItem(SETUP_KEY); } catch { /* ignored */ } },
};
export function startShortcutSetup(navigate, ls) {
  setupStart.clear(ls);
  navigate('onboarding', { flow: 'shortcut' });
}
