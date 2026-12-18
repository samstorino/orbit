// Pure view model for the Calendar tab (design/v2/variant-1.html "Calendar" frame).
// ctx: { state, today, periods, prediction } (model.js predictFromState plus state).
// Months are 'YYYY-MM' strings; days are day numbers (dates.js), so no time zone can shift a date.
import { toDay, fromDay, HISTORY_YEARS } from '../core/dates.js';
import { PERIOD_FLOWS, buildPeriods } from '../core/periods.js';
import { phaseFor } from '../core/predict.js';
import { dayKind, predictedSpan, fertileWindows, PHASES } from './home-model.js';
import { fmtShort, fmtWeekday, fmtRange, weekdayOf } from './format.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
// 'unspecified' = a period day with no intensity (filled in by endPeriod); shown as a period day.
const FLOW_LABEL = { light: 'Period · Light flow', medium: 'Period · Medium flow', heavy: 'Period · Heavy flow', unspecified: 'Period' };
const FERTILE = new Set(['fert', 'ov']);

export const monthOf = (day) => fromDay(day).slice(0, 7);

export function parseMonth(s) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(s ?? ''));
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? s : null;
}

export function shiftMonth(month, n) {
  const [y, m] = month.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${String(Math.floor(i / 12)).padStart(4, '0')}-${String((i % 12) + 1).padStart(2, '0')}`;
}

// Day numbers for the Sunday-first weeks that cover the month (4 to 6 rows).
export function monthMatrix(month) {
  const first = toDay(`${month}-01`);
  const last = toDay(`${shiftMonth(month, 1)}-01`) - 1;
  const start = first - weekdayOf(first);
  const end = last + (6 - weekdayOf(last));
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

// Browsable range: back HISTORY_YEARS (so past periods can be added, matching onboarding's date
// check) or to the first logged month if that is earlier, through the last predicted period (and
// always at least next month).
export function monthBounds({ state, today, prediction: p }) {
  const logged = Object.keys(state.days ?? {}).sort();
  const now = monthOf(today);
  const floor = shiftMonth(now, -12 * HISTORY_YEARS);
  const min = logged.length && logged[0].slice(0, 7) < floor ? logged[0].slice(0, 7) : floor;
  const up = p.upcoming ?? [];
  const lastPred = up.length ? monthOf(up[up.length - 1].start + p.periodLen - 1) : now;
  const nextMonth = shiftMonth(now, 1);
  return { min, max: lastPred > nextMonth ? lastPred : nextMonth };
}

export function cellKind(day, ctx) {
  const flow = ctx.state.days?.[fromDay(day)]?.flow;
  if (flow === 'spotting') return 'spot';
  if (flow === 'unspecified') return 'logged';
  return dayKind(day, ctx);
}

const hasTags = (entry) => Boolean(entry && (entry.symptoms?.length || entry.moods?.length || entry.note));

export function calendarMonth(ctx, wanted) {
  const { min, max } = monthBounds(ctx);
  let month = parseMonth(wanted) ?? monthOf(ctx.today);
  if (month < min) month = min;
  if (month > max) month = max;
  const [y, m] = month.split('-').map(Number);
  const cells = monthMatrix(month).map((day) => {
    const iso = fromDay(day);
    return {
      day, iso, num: Number(iso.slice(8)), out: iso.slice(0, 7) !== month, kind: cellKind(day, ctx),
      today: day === ctx.today, future: day > ctx.today, tagged: hasTags(ctx.state.days?.[iso]),
    };
  });
  return {
    month, title: `${MONTHS[m - 1]} ${y}`,
    prev: month > min ? shiftMonth(month, -1) : null,
    next: month < max ? shiftMonth(month, 1) : null,
    cells,
    fertile: cells.some((c) => FERTILE.has(c.kind)),
  };
}

// Phase of a day in a cycle with an ovulation estimate (§2.9 steps 4–6, menstrual handled by the caller).
function phaseAround(day, f) {
  if (day >= f.ovulation - 1 && day <= f.ovulation + 1) return 'ovulation';
  return day > f.ovulation + 1 ? 'luteal' : 'follicular';
}

// Lines for a predicted period day (kind 'pred' or 'pred-ml'): which upcoming period it belongs
// to, its day number, and the range of start dates (in words; the grid shows only the likely days).
function predictedLines(day, kind, ctx) {
  const { periods, prediction: p } = ctx;
  const up = p.upcoming ?? [];
  const k = up.findIndex((u) => {
    const [a, b] = predictedSpan(u, p.periodLen);
    return day >= a && day <= b;
  });
  if (k < 0) { // rest of the period in progress
    const last = periods[periods.length - 1];
    return [`Predicted period · day ${day - last.start + 1} (est.)`];
  }
  const u = up[k];
  const range = fmtRange(u.earliest, u.latest);
  // Overdue: the most likely start has passed with no period, so no "day N" of it.
  const head = k === 0 && p.overdue ? 'Expected period (est.) · not started yet'
    : kind === 'pred-ml' ? 'Predicted period · most likely start (est.)'
      : `Predicted period · day ${day - u.start + 1} (est.)`;
  return [head, k === 0 ? `Could start ${range}` : `Could start ${range}. Later dates are less certain.`];
}

// Text for the selected-day panel under the month.
export function dayInfo(ctx, day) {
  const { state, today, periods, prediction: p } = ctx;
  const entry = state.days?.[fromDay(day)];
  const kind = cellKind(day, ctx);
  const up = p.upcoming ?? [];
  const u0 = up[0];
  const cycle = [...periods].reverse().find((x) => x.start <= day);
  const showCycleDay = cycle && (day <= today || (u0 && day < u0.start));
  const title = fmtWeekday(day) + (showCycleDay ? ` · Cycle day ${day - cycle.start + 1}` : '');
  // Once the most likely day has passed (overdue), the line says what Today says: any day, in the
  // range (clipped to today, so the two tabs show the same dates).
  const nextLine = !u0 ? ''
    : p.overdue ? `Next period expected any day (${fmtRange(u0.earliest, u0.latest)})`
      : `Next period most likely ${fmtShort(u0.start)} (${fmtRange(u0.earliest, u0.latest)})`;

  const lines = [];
  switch (kind) {
    // A period day with no flow logged: a day of the period in progress, or of a never-ended
    // period closed at its usual length (dayKind).
    case 'logged': lines.push(entry?.flow ? FLOW_LABEL[entry.flow] ?? 'Period' : 'Period (estimated)'); break;
    case 'spot': lines.push('Spotting'); break;
    case 'late': lines.push('Your period is late. It could still start any day.'); break;
    case 'pred-ml':
    case 'pred': lines.push(...predictedLines(day, kind, ctx)); break;
    case 'ov': lines.push('Ovulation (est.)'); break;
    case 'fert': lines.push('Fertile, most likely (est.)'); break;
    default: {
      // The wider possible band isn't painted on the grid, but tapping a day in it says so.
      if (fertileWindows(p).some((f) => day >= f.possible[0] && day <= f.possible[1])) {
        lines.push('Possibly fertile (est.)');
        break;
      }
      const last = periods[periods.length - 1];
      if (u0 && last && p.status !== 'late' && day >= today && (day < u0.start || (p.overdue && day <= u0.latest))) {
        const phase = phaseFor(day, p.current, p.fertility, p.status);
        lines.push(phase && phase !== 'menstrual' ? `${PHASES[phase].title} (est.) · ${nextLine}` : nextLine);
        break;
      }
      if (day <= today) break;
      // A day in a later cycle: the cycle an upcoming period starts, and the period after it.
      const k = up.findLastIndex((u) => u.start <= day);
      const later = up.find((u) => u.start > day);
      const f = up[k]?.fertility;
      const phase = f ? PHASES[phaseAround(day, f)].title + ' (est.)' : '';
      if (phase && later) lines.push(`${phase} · Next period most likely ${fmtShort(later.start)}`);
      else if (phase) lines.push(phase);
      else if (later) lines.push(`Next period most likely ${fmtShort(later.start)} (est.)`);
    }
  }
  return {
    title, lines,
    tags: [...(entry?.symptoms ?? []), ...(entry?.moods ?? [])],
    note: entry?.note ?? '',
    logged: Boolean(entry),
    fertileNote: FERTILE.has(kind) || lines[0] === 'Possibly fertile (est.)',
    canLog: day <= today,
  };
}

// Selection after moving to another month: today if it's in that month, else the 1st.
export const monthSelection = (month, todayIso) => (todayIso.slice(0, 7) === month ? todayIso : `${month}-01`);

// ---------- "Edit period dates" mode ----------

export const isPeriodDay = (entry) => PERIOD_FLOWS.has(entry?.flow);

// Tap a day in edit mode. Off → on adds flow 'unspecified' (a period day with no level); on → off
// removes the flow and end marker, keeping tags and notes, and drops a day left empty. A day with a
// set intensity is only cleared once confirmed: until then it returns { confirm: true } and the
// days unchanged.
export function togglePeriodDay(days, iso, { confirmed = false } = {}) {
  const entry = days[iso];
  if (!isPeriodDay(entry)) {
    const { est: _x, ...kept } = entry ?? {}; // a day the user marks is logged, not estimated
    return { confirm: false, days: { ...days, [iso]: { symptoms: [], moods: [], ...kept, flow: 'unspecified' } } };
  }
  if (entry.flow !== 'unspecified' && !confirmed) return { confirm: true, days };
  const { flow: _f, periodEnd: _e, est: _x, ...rest } = entry;
  const out = { ...days };
  if (rest.symptoms?.length || rest.moods?.length || rest.note) out[iso] = rest;
  else delete out[iso];
  return { confirm: false, days: out };
}

// "Edit period dates" Save: the user marked each day of a past period, so each finished run they
// touched is ended where they marked it (a periodEnd marker on its last day), and its length is a
// real sample rather than an estimate (release QA C1/I1/I4). Left open: start-only runs (only a
// start was marked, so the end is unknown), runs whose last day is today or yesterday (may still be
// going), and runs already ended. Returns `after` itself when nothing changes.
export function closeEditedRuns(before, after, todayIso) {
  const today = toDay(todayIso);
  const touched = (p) => {
    for (let d = p.start; d <= p.end + 2; d++) {
      const iso = fromDay(d);
      if (isPeriodDay(before[iso]) !== isPeriodDay(after[iso])) return true;
    }
    return false;
  };
  let out = after;
  for (const p of buildPeriods(after).periods) {
    if (p.closed || p.end === p.start || p.end >= today - 1 || !touched(p)) continue;
    const iso = fromDay(p.end);
    if (out === after) out = { ...after };
    out[iso] = { ...out[iso], periodEnd: true };
  }
  return out;
}
