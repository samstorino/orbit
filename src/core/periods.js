import { toDay, fromDay } from './dates.js';

// 'unspecified' = a period day with no intensity (filled in by endPeriod). Spotting is never a period day.
const FLOW = new Set(['unspecified', 'light', 'medium', 'heavy']);
const MIN_GAP_DAYS = 3; // flow days >= 3 apart have >= 2 non-flow days between them
const MIN_CYCLE_DAYS = 10;
const OPEN_PERIOD_SLACK = 2;

const emptyDay = () => ({ symptoms: [], moods: [] });

// A day with periodEnd: true is where the user said the period ended. It closes the run it sits in
// (or just after, e.g. on a spotting day): later flow starts a new run, and the period gets
// `closed: true`.
export function buildPeriods(days) {
  const flowDays = Object.keys(days)
    .filter((iso) => FLOW.has(days[iso]?.flow))
    .map(toDay)
    .sort((a, b) => a - b);
  const ends = Object.keys(days).filter((iso) => days[iso]?.periodEnd).map(toDay).sort((a, b) => a - b);
  const endBetween = (a, b) => ends.some((m) => m >= a && m < b);

  const runs = [];
  for (const d of flowDays) {
    const last = runs[runs.length - 1];
    if (last && d - last.end < MIN_GAP_DAYS && !endBetween(last.end, d)) last.end = d;
    else runs.push({ start: d, end: d });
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
      if (run.closed) prev.closed = true;
      else delete prev.closed;
      closePairs.push(run.start);
    } else {
      periods.push({ ...run });
    }
  }
  return { periods, closePairs };
}

export function startPeriod(days, iso) {
  const flow = days[iso]?.flow;
  if (flow && flow !== 'spotting') return days;
  return { ...days, [iso]: { ...emptyDay(), ...days[iso], flow: 'unspecified' } };
}

// Why iso can't end the latest period, or null if it can:
//   'before_last_flow'  earlier than the last logged period day
//   'outside'           no period, before it started, or more than 2 days after its last flow day
export function endDateProblem(days, iso) {
  const day = toDay(iso);
  const { periods } = buildPeriods(days);
  const open = periods[periods.length - 1];
  if (!open || day < open.start || day - open.end > OPEN_PERIOD_SLACK) return 'outside';
  if (day < open.end) return 'before_last_flow';
  return null;
}

// Records iso as the last day of the latest period: fills unlogged days up to it with
// 'unspecified' (never an invented intensity) and moves the periodEnd marker there.
// Returns `days` itself when nothing would change.
export function endPeriod(days, iso) {
  const day = toDay(iso);
  const { periods } = buildPeriods(days);
  const open = periods[periods.length - 1];
  if (!open || open.start > day || day - open.end > OPEN_PERIOD_SLACK) return days;

  const out = { ...days };
  let changed = false;
  for (let d = open.start; d <= open.end + OPEN_PERIOD_SLACK; d++) {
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
