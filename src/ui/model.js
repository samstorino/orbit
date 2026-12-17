// Adapter from persisted state (ISO dates) to the pure prediction engine (day numbers).
import { toDay, fromDay } from '../core/dates.js';
import { buildPeriods, answersToDays } from '../core/periods.js';
import { predict, priorsFor } from '../core/predict.js';

export function predictFromState(state, todayIso) {
  const today = toDay(todayIso);
  const days = state.days ?? {};
  const s = state.settings ?? {};
  const { periods } = buildPeriods(days);
  const spottingDays = Object.keys(days).filter((iso) => days[iso]?.flow === 'spotting').map(toDay).sort((a, b) => a - b);
  const factors = (s.factors ?? []).map((f) => ({
    type: f.type, from: toDay(f.from), ...(f.to ? { to: toDay(f.to) } : {}),
  }));
  const { mu0, sigma0 } = priorsFor({ birthYear: s.birthYear, typicalLength: s.typicalLength }, today);
  const prediction = predict(periods, today, answersToDays(state.answers ?? {}), {
    birthYear: s.birthYear, mu0, sigma0, factors, spottingDays, typicalPeriodLength: s.typicalPeriodLength,
  });
  // The user tapped "Period ended" on the latest period: predict.js still treats a period whose last
  // flow day is today or yesterday as running, so the UI uses this to leave the period view at once.
  const currentClosed = !!periods[periods.length - 1]?.closed;
  return { today, todayIso, periods, spottingDays, prediction, currentClosed };
}

// Answers are keyed by cycle start; drop the ones whose period no longer exists (§3, user edits).
export function pruneAnswers(state) {
  const starts = new Set(buildPeriods(state.days ?? {}).periods.map((p) => fromDay(p.start)));
  const answers = Object.fromEntries(Object.entries(state.answers ?? {}).filter(([iso]) => starts.has(iso)));
  return { ...state, answers };
}

// "It was spotting" for a suspected short cycle: the bleed starting at iso becomes spotting, so its
// cycle merges with the previous one.
export function retagAsSpotting(days, iso) {
  const p = buildPeriods(days).periods.find((x) => x.start === toDay(iso));
  if (!p) return days;
  const out = { ...days };
  for (let d = p.start; d <= p.end; d++) {
    const key = fromDay(d);
    if (out[key]?.flow && out[key].flow !== 'spotting') {
      const { periodEnd: _end, ...rest } = out[key]; // spotting never ends a period
      out[key] = { ...rest, flow: 'spotting' };
    }
  }
  return out;
}
