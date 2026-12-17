import { toDay, fromDay } from './dates.js';
import { C } from './predict.js';

// The flows that make a day a period day. 'unspecified' = a period day with no intensity (filled in
// by startPeriod/endPeriod). Spotting is never a period day. The single source for every screen.
export const PERIOD_FLOWS = new Set(['unspecified', 'light', 'medium', 'heavy']);
const MIN_GAP_DAYS = 3; // flow days >= 3 apart have >= 2 non-flow days between them
const MIN_CYCLE_DAYS = 10;
const OPEN_PERIOD_SLACK = 2;

const emptyDay = () => ({ symptoms: [], moods: [] });

// A day with periodEnd: true is where the user said the period ended. It closes the run it sits in
// (or just after, e.g. on a spotting day): later flow starts a new run, and the period gets
// `closed: true`.
export function buildPeriods(days) {
  const flowDays = Object.keys(days)
    .filter((iso) => PERIOD_FLOWS.has(days[iso]?.flow))
    .map(toDay)
    .sort((a, b) => a - b);
  const ends = Object.keys(days).filter((iso) => days[iso]?.periodEnd).map(toDay).sort((a, b) => a - b);
  const endBetween = (a, b) => ends.some((m) => m >= a && m < b);

  // est: every flow day in it was filled in from the usual period length (onboarding, "Add past
  // periods"), so its length is a guess, not a sample.
  const runs = [];
  for (const d of flowDays) {
    const last = runs[runs.length - 1];
    const est = Boolean(days[fromDay(d)].est);
    if (last && d - last.end < MIN_GAP_DAYS && !endBetween(last.end, d)) { last.end = d; last.est = last.est && est; }
    else runs.push({ start: d, end: d, est });
  }
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i], next = runs[i + 1];
    if (ends.some((m) => m >= r.start && m <= r.end + OPEN_PERIOD_SLACK && (!next || m < next.start))) r.closed = true;
  }

  const periods = [];
  const closePairs = [];
  for (const run of runs) {
    const prev = periods[periods.length - 1];
    if (prev && run.start - prev.start < MIN_CYCLE_DAYS) {
      prev.end = run.end;
      prev.est = prev.est && run.est;
      if (run.closed) prev.closed = true;
      else delete prev.closed;
      closePairs.push(run.start);
    } else {
      periods.push({ ...run });
    }
  }
  for (const p of periods) if (!p.est) delete p.est;
  return { periods, closePairs };
}

export function startPeriod(days, iso) {
  const flow = days[iso]?.flow;
  if (flow && flow !== 'spotting') return days;
  return { ...days, [iso]: { ...emptyDay(), ...days[iso], flow: 'unspecified' } };
}

// The latest period and the last day that may still end it. A closed period (the user already
// ended it) allows its last flow day + 2. An open one also allows its usual length (periodLen, from
// predict) + 2, so "Period ended" works on day 4 or 5 of a period logged with only its start;
// capped at PERIOD_MAX days from the start, and never below last flow day + 2.
function endWindow(days, periodLen) {
  const { periods } = buildPeriods(days);
  const open = periods[periods.length - 1];
  if (!open) return null;
  let last = open.end + OPEN_PERIOD_SLACK;
  if (!open.closed && periodLen > 0) {
    const usual = open.start + Math.max(periodLen, open.end - open.start + 1) - 1 + OPEN_PERIOD_SLACK;
    last = Math.max(last, Math.min(usual, open.start + C.PERIOD_MAX - 1));
  }
  return { open, last };
}

// Why iso can't end the latest period, or null if it can:
//   'future'            after todayIso (when given)
//   'before_last_flow'  earlier than the last logged period day
//   'outside'           no period, before it started, or past the window (see endWindow)
// opts: { periodLen?, todayIso? }
export function endDateProblem(days, iso, { periodLen, todayIso } = {}) {
  if (todayIso && iso > todayIso) return 'future';
  const day = toDay(iso);
  const w = endWindow(days, periodLen);
  if (!w || day < w.open.start || day > w.last) return 'outside';
  if (day < w.open.end) return 'before_last_flow';
  return null;
}

// Records iso as the last day of the latest period: fills unlogged days up to it with
// 'unspecified' (never an invented intensity) and moves the periodEnd marker there.
// Returns `days` itself when nothing would change. opts: { periodLen? } as in endDateProblem.
export function endPeriod(days, iso, { periodLen } = {}) {
  const day = toDay(iso);
  const w = endWindow(days, periodLen);
  if (!w || w.open.start > day || day > w.last) return days;
  const { open } = w;

  const out = { ...days };
  let changed = false;
  for (let d = open.start; d <= w.last; d++) {
    const key = fromDay(d);
    if (d !== day && out[key]?.periodEnd) {
      const { periodEnd, ...rest } = out[key];
      out[key] = rest;
      changed = true;
    }
  }
  for (let d = open.start; d <= day; d++) {
    const key = fromDay(d);
    if (!out[key]?.flow) { out[key] = { ...emptyDay(), ...out[key], flow: 'unspecified' }; changed = true; }
  }
  if (!out[iso].periodEnd) { out[iso] = { ...out[iso], periodEnd: true }; changed = true; }
  return changed ? out : days;
}

export function answersToDays(answers) {
  const out = {};
  for (const iso of Object.keys(answers).sort()) out[toDay(iso)] = answers[iso];
  return out;
}
