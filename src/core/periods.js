import { toDay, fromDay } from './dates.js';

const FLOW = new Set(['light', 'medium', 'heavy']);
const MIN_GAP_DAYS = 3; // flow days >= 3 apart have >= 2 non-flow days between them
const MIN_CYCLE_DAYS = 10;
const OPEN_PERIOD_SLACK = 2;

const emptyDay = () => ({ symptoms: [], moods: [] });

export function buildPeriods(days) {
  const flowDays = Object.keys(days)
    .filter((iso) => FLOW.has(days[iso]?.flow))
    .map(toDay)
    .sort((a, b) => a - b);

  const runs = [];
  for (const d of flowDays) {
    const last = runs[runs.length - 1];
    if (last && d - last.end < MIN_GAP_DAYS) last.end = d;
    else runs.push({ start: d, end: d });
  }

  const periods = [];
  const closePairs = [];
  for (const run of runs) {
    const prev = periods[periods.length - 1];
    if (prev && run.start - prev.start < MIN_CYCLE_DAYS) {
      prev.end = run.end;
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
  return { ...days, [iso]: { ...emptyDay(), ...days[iso], flow: 'medium' } };
}

export function endPeriod(days, iso) {
  const day = toDay(iso);
  const { periods } = buildPeriods(days);
  const open = periods[periods.length - 1];
  if (!open || open.start > day || day - open.end > OPEN_PERIOD_SLACK) return days;

  const out = { ...days };
  for (let d = open.start; d <= day; d++) {
    const key = fromDay(d);
    if (!out[key]?.flow) out[key] = { ...emptyDay(), ...out[key], flow: 'medium' };
  }
  return out;
}

export function answersToDays(answers) {
  const out = {};
  for (const iso of Object.keys(answers).sort()) out[toDay(iso)] = answers[iso];
  return out;
}
