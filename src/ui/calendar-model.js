// Pure view model for the Calendar tab (design/v2/variant-1.html "Calendar" frame).
// ctx: { state, today, periods, prediction } (model.js predictFromState plus state).
// Months are 'YYYY-MM' strings; days are day numbers (dates.js), so no time zone can shift a date.
import { toDay, fromDay, HISTORY_YEARS } from '../core/dates.js';
import { PERIOD_FLOWS } from '../core/periods.js';
import { phaseFor } from '../core/predict.js';
import { dayKind, PHASES } from './home-model.js';
import { fmtShort, fmtWeekday, fmtRange, weekdayOf } from './format.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
// 'unspecified' = a period day with no intensity (filled in by endPeriod); shown as a period day.
const FLOW_LABEL = { light: 'Period · Light flow', medium: 'Period · Medium flow', heavy: 'Period · Heavy flow', unspecified: 'Period' };
const FERTILE = new Set(['fert', 'poss', 'ov']);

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

// Text for the selected-day panel under the month.
export function dayInfo(ctx, day) {
  const { state, today, periods, prediction: p } = ctx;
  const entry = state.days?.[fromDay(day)];
  const kind = cellKind(day, ctx);
  const u0 = p.upcoming?.[0];
  const cycle = [...periods].reverse().find((x) => x.start <= day);
  const showCycleDay = cycle && (day <= today || (u0 && day < u0.start));
  const title = fmtWeekday(day) + (showCycleDay ? ` · Cycle day ${day - cycle.start + 1}` : '');
  const nextLine = u0 ? `Next period most likely ${fmtShort(u0.start)} (${fmtRange(u0.earliest, u0.latest)})` : '';

  const lines = [];
  switch (kind) {
    case 'logged': lines.push(FLOW_LABEL[entry.flow] ?? 'Period'); break;
    case 'spot': lines.push('Spotting'); break;
    case 'late': lines.push('Your period is late. It could still start any day.'); break;
    case 'pred-ml': lines.push('Next period most likely starts (est.)'); break;
    case 'pred': lines.push('Predicted period (est.)'); break;
    case 'ov': lines.push('Ovulation (est.)'); break;
    case 'fert': lines.push('Fertile, most likely (est.)'); break;
    case 'poss': lines.push('Possibly fertile (est.)'); break;
    default: {
      const last = periods[periods.length - 1];
      if (u0 && last && p.status !== 'late' && day >= today && day < u0.start) {
        const phase = phaseFor(day, last, p.periodLen, p.fertility, p.status);
        lines.push(phase && phase !== 'menstrual' ? `${PHASES[phase].title} (est.) · ${nextLine}` : nextLine);
      }
      const later = day > today && (p.upcoming ?? []).find((u) => u.start > day);
      if (!lines.length && later) lines.push(`Next period most likely ${fmtShort(later.start)} (est.)`);
    }
  }
  return {
    title, lines,
    tags: [...(entry?.symptoms ?? []), ...(entry?.moods ?? [])],
    note: entry?.note ?? '',
    logged: Boolean(entry),
    fertileNote: FERTILE.has(kind),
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
