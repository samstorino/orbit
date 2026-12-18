// Cycle prediction engine. Implements docs/research/2026-12-17-cycle-prediction.md §2 and §4;
// §5's scenarios are the acceptance tests (test/predict.test.js).
//
// Pure: every input is passed in. Dates are integer day numbers (see dates.js); `today` is one too.
// periods:  [{ start, end, est? }] built from flow days (spotting excluded), any order.
// answers:  { [cycleStartDay]: 'excluded' | 'confirmedReal' }
// settings: { birthYear?, typicalLength?, typicalPeriodLength?, age?, mu0?, sigma0?,
//             factors?: [{ type: 'contraception'|'pregnancy'|'postpartum', from, to? }],
//             spottingDays?: number[] /* spotting-only days, for nudge 5 */ }

import { fromDay } from './dates.js';

export const C = {
  MU0: 29, TAU0: 3.5, SIGMA0: 4.0, NU0: 2, WINDOW: 12, RHO: 0.85,
  MIN_L: 10, MAX_L: 90, Z80: 1.2816, LUT_SD: 2.3,
  PERIOD_PRIOR: 4.5, PERIOD_PRIOR_WEIGHT: 2, PERIOD_MAX: 10, PERIOD_SAMPLES: 6,
  SETTLE_CYCLES: 3, SETTLE_SIGMA_FACTOR: 1.5,
};

const HALF_YEAR = 183;
const YEAR = 365;

// ---------- small helpers ----------

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

function median(xs) {
  const s = [...xs].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

function adjacentAbsDiffs(xs) {
  const out = [];
  for (let i = 1; i < xs.length; i++) out.push(Math.abs(xs[i] - xs[i - 1]));
  return out;
}

const yearOf = (day) => Number(fromDay(day).slice(0, 4));

function ageOf(settings, today) {
  if (settings.age != null) return settings.age;
  if (settings.birthYear != null) return yearOf(today) - settings.birthYear;
  return null;
}

// ---------- priors (§2.2) ----------

export function priorsFor({ birthYear, typicalLength, age } = {}, today) {
  const a = ageOf({ birthYear, age }, today);
  let mu0 = C.MU0, sigma0 = C.SIGMA0;
  if (a != null) {
    mu0 = a < 25 ? 30 : a < 35 ? 29 : a < 40 ? 28 : 27;
    sigma0 = a >= 50 ? 8.0 : a < 20 || a >= 45 ? 5.3 : C.SIGMA0;
  }
  if (typicalLength != null) mu0 = Math.min(45, Math.max(21, typicalLength));
  return { mu0, sigma0 };
}

// ---------- cycle factors ----------

// Postpartum has no natural end date: it ends the day before the first period logged after it
// (§3: "no predictions until the first period is logged"). Other factors end at `to`, or never.
function effectiveFactors(factors = [], periods) {
  return factors.map((f) => {
    let to = f.to ?? Infinity;
    if (f.type === 'postpartum') {
      const first = periods.find((p) => p.start > f.from);
      if (first) to = Math.min(to, first.start - 1);
    }
    return { type: f.type, from: f.from, to };
  });
}

export function activeFactor(factors = [], today) {
  return factors.find((f) => f.from <= today && today <= (f.to ?? Infinity)) ?? null;
}

// Cycle covering days [a, b) overlaps a factor interval [from, to].
export function overlapsFactor(factors = [], a, b) {
  return factors.some((f) => a <= (f.to ?? Infinity) && b - 1 >= f.from);
}

// Factors that ended and whose first SETTLE_CYCLES cycles have not all started yet (§2.11, §3).
function settlingFactors(factors, periods, today) {
  return factors.filter((f) => {
    if (!(f.to < today)) return false;
    const startsSince = periods.filter((p) => p.start > f.to).length;
    return startsSince <= C.SETTLE_CYCLES;
  });
}

// ---------- period length (§2.7) and the period in progress ----------

// Release QA C1/I1 (controller ruling): a period is in progress from its logged start until the user
// ends it (periodEnd marker → `closed`) or until its usual length + 2 days of grace have passed,
// whatever flow days were logged inside it. That is the same window endPeriod accepts (periods.js).
// Once out of that window, a never-ended period follows research §3 "Period logged without end"
// (fix round 1 ruling 2): a run with a logged flow day after its start ends at its last flow day
// and is a length sample like any ended period (old data has no end markers); a start-only run is
// closed at start + usual length − 1 as an estimated end, which is not a sample.
export const OPEN_SLACK = 2;

// Last day that may still end period p (and, while p is the latest and not closed, the last day it
// is in progress). Closed: last flow day + slack. Open: usual length + slack, never below last flow
// day + slack, capped at PERIOD_MAX days from the start.
export function openUntil(p, periodLen) {
  let last = p.end + OPEN_SLACK;
  if (!p.closed && periodLen > 0) {
    const usual = p.start + Math.max(periodLen, p.end - p.start + 1) - 1 + OPEN_SLACK;
    last = Math.max(last, Math.min(usual, p.start + C.PERIOD_MAX - 1));
  }
  return last;
}

const runLen = (p) => p.end - p.start + 1;
const usableLen = (len) => len > 1 && len <= C.PERIOD_MAX;

function lengthFrom(samples, prior) {
  const done = samples.filter(usableLen).slice(-C.PERIOD_SAMPLES);
  return Math.round((C.PERIOD_PRIOR_WEIGHT * prior + sum(done)) / (C.PERIOD_PRIOR_WEIGHT + done.length));
}

// → { periodLen, inProgress, current, estimatedEnds }
//   current: the latest period as shown { start, end (last logged flow day), shownEnd, closed }.
//   estimatedEnds: [{ start, end }] start-only periods closed at the usual length.
// stated: the user's usual period length (settings.typicalPeriodLength), clamped 2–10. It takes the
// population prior's place with the same weight, so logged periods still win over time.
export function periodState(periods, today, stated) {
  const prior = stated == null ? C.PERIOD_PRIOR : Math.min(C.PERIOD_MAX, Math.max(2, stated));
  const sorted = [...periods].sort((a, b) => a.start - b.start);
  const last = sorted[sorted.length - 1];
  // filled-in guesses (onboarding, "Add past periods") are never samples; start-only runs aren't either
  const lens = (ps) => ps.filter((p) => !p.est && runLen(p) > 1).map(runLen);

  const open = last && !last.closed && !last.est;
  const plBefore = lengthFrom(lens(open ? sorted.slice(0, -1) : sorted), prior);
  const inProgress = Boolean(open && today >= last.start && today <= openUntil(last, plBefore));
  const periodLen = inProgress ? plBefore : lengthFrom(lens(sorted), prior);

  const estimatedEnds = [];
  for (const p of sorted) {
    if ((p === last && inProgress) || p.closed || p.est || runLen(p) > 1) continue;
    estimatedEnds.push({ start: p.start, end: p.start + periodLen - 1 });
  }
  let current = null;
  if (last) {
    const est = estimatedEnds.find((e) => e.start === last.start);
    const shownEnd = inProgress ? Math.max(last.end, last.start + periodLen - 1) : est ? est.end : last.end;
    current = { start: last.start, end: last.end, shownEnd, closed: Boolean(last.closed) };
  }
  return { periodLen, inProgress, current, estimatedEnds };
}

export const estimatePeriodLength = (periods, today, stated) => periodState(periods, today, stated).periodLen;

// ---------- phase (§2.9) ----------

// cur: periodState().current. The period in progress is handled by the caller (it is menstrual
// through its whole window); here a day is menstrual within the period's shown days.
export function phaseFor(day, cur, fertility, status) {
  if (cur && day >= cur.start && day <= cur.shownEnd) return 'menstrual';
  if (['late', 'very_late', 'long_gap', 'no_prediction'].includes(status)) return null;
  if (!fertility) return null;
  const ov = fertility.ovulation;
  if (day >= ov - 1 && day <= ov + 1) return 'ovulation';
  if (day > ov + 1) return 'luteal';
  return 'follicular';
}

// ---------- flags and label (§2.11) ----------

const TEXT = {
  variable: 'Your cycles vary more than average, so predictions are less precise.',
  gap_90:
    "You've gone 90 days without a logged period. If that isn't expected (for example pregnancy, " +
    "birth control or menopause), it's worth mentioning to a doctor. This app can't diagnose anything.",
  cycle_length:
    'Your recent cycles are often shorter than 21 days, longer than 35 days, or fewer than 8 a year. ' +
    "That's worth mentioning to a doctor. This app can't diagnose anything.",
  irregular_17:
    'Your cycle length has varied by 17 days or more over the last 6 months. ' +
    "That's worth mentioning to a doctor. This app can't diagnose anything.",
  prolonged_bleeding:
    'You logged bleeding lasting 10 days or more at least twice in 6 months. ' +
    "That's worth mentioning to a doctor. This app can't diagnose anything.",
  spotting:
    'You logged spotting between periods in 2 or more cycles in the last 6 months. ' +
    "That's worth mentioning to a doctor. This app can't diagnose anything.",
  perimenopause:
    'Your cycles have changed in ways that are common in perimenopause; worth mentioning to your ' +
    "clinician. This app can't diagnose anything.",
};

const nudge = (id) => ({ id, severity: 'nudge', text: TEXT[id] });

// ctx: { cycles: [{key, len}] usable for variability (valid range, not excluded, not in a factor,
// not a pending suspected missed log), allGaps: [{key, len}] gaps that count as evidence,
// untracked: [{key, len}] gaps that break "continuous tracking", age, suppressed }.
// Pending missed-log cycles are left out of the variability rules because they are most likely
// logging gaps, not real cycles; the user's answer brings them back in.
// Release QA I4 (controller ruling): a gap longer than the missed-log threshold T that the user has
// not confirmed ("No, it really was that long") is untracked time, not evidence: it never fires the
// 90-day or 60-day gap nudges, and a year containing one is not "continuous tracking" for nudge 2.
// The current open cycle still counts (research §5 #14).
// Task B fix round 1 (controller ruling 8): nudge 1 is the open cycle only, and any gap over T,
// confirmed or not, breaks the tracked year for nudge 2. Ruling 8b: nudge 6's 60-day gap counts
// only confirmed gaps that lie inside the last 12 months.
export function healthFlags(periods, today, { cycles, allGaps, untracked = [], age, suppressed, spottingDays = [] }) {
  if (suppressed) return { flags: [], label: null };
  const flags = [];
  const last = periods[periods.length - 1];
  const d = today - last.start;
  const yearAgo = today - YEAR, halfYearAgo = today - HALF_YEAR;
  const inYear = cycles.filter((c) => c.key >= yearAgo).map((c) => c.len);
  const inHalfYear = cycles.filter((c) => c.key >= halfYearAgo).map((c) => c.len);
  const recentMenarche = age != null && age < 16; // ~3 years after menarche (judgment)

  // Label: last 6+ completed cycles within 12 months; FIGO spread limit 7 (ages 26–41) else 9.
  // Unknown age uses 9, the more lenient limit.
  let label = null;
  if (inYear.length >= 6) {
    const limit = age != null && age >= 26 && age <= 41 ? 7 : 9;
    label = Math.max(...inYear) - Math.min(...inYear) > limit ? 'variable' : 'regular';
  }

  // 1. 90+ days without a period: the current open cycle only (release QA Task B, controller ruling
  //    8, overriding §2.11's "or completed": a completed gap, even confirmed, is old history).
  if (d >= 90) flags.push(nudge('gap_90'));

  // 2. Median of last 6 cycles < 21 or > 35, or < 8 periods in the last 12 months of tracking.
  if (!recentMenarche) {
    const last6 = cycles.slice(-6).map((c) => c.len);
    const med6 = last6.length === 6 ? median(last6) : null;
    // A fully tracked year (ruling 8): the earliest start is a year back and no gap over the
    // missed-log threshold (confirmed or not) or in a cycle factor reaches into the year.
    const trackedYear = periods[0].start <= yearAgo && !untracked.some((g) => g.key + g.len > yearAgo);
    const startsInYear = periods.filter((p) => p.start > yearAgo).length;
    if ((med6 != null && (med6 < 21 || med6 > 35)) || (trackedYear && startsInYear < 8)) {
      flags.push(nudge('cycle_length'));
    }
  }

  // 3. Longest − shortest ≥ 17 among cycles in the last 6 months.
  if (!recentMenarche && inHalfYear.length >= 2 && Math.max(...inHalfYear) - Math.min(...inHalfYear) >= 17) {
    flags.push(nudge('irregular_17'));
  }

  // 4. Bleeding of 10+ days at least twice in 6 months.
  const longBleeds = periods.filter((p) => p.start >= halfYearAgo && p.end - p.start + 1 >= 10);
  if (longBleeds.length >= 2) flags.push(nudge('prolonged_bleeding'));

  // 5. Spotting between periods in 2+ cycles in 6 months. spottingDays are spotting-only days.
  //    Spotting within 2 days of a period (before its start or after its end) is part of that
  //    bleed, not "between periods" (judgment, §3 "spotting before a period").
  const cyclesWithSpotting = new Set();
  for (const day of spottingDays) {
    if (day < halfYearAgo || day > today) continue;
    if (periods.some((p) => day >= p.start - 2 && day <= p.end + 2)) continue;
    cyclesWithSpotting.add(periods.filter((p) => p.start <= day).length); // index of its cycle
  }
  if (cyclesWithSpotting.size >= 2) flags.push(nudge('spotting'));

  // 6. Age ≥ 40 and (a 7+ day difference between consecutive cycles twice within 10 cycles, or a
  //    gap ≥ 60 days in the last year).
  if (age != null && age >= 40) {
    const bigSteps = adjacentAbsDiffs(cycles.slice(-10).map((c) => c.len)).filter((x) => x >= 7).length;
    // Ruling 8b: a completed gap counts only when it lies inside the last 12 months (the window of
    // "fewer than 8 a year"), so an old back-filled gap, even confirmed, never triggers it.
    const gap60 = d >= 60 || allGaps.some((g) => g.len >= 60 && g.key >= yearAgo);
    if (bigSteps >= 2 || gap60) flags.push(nudge('perimenopause'));
  }

  if (label === 'variable') flags.unshift({ id: 'variable', severity: 'info', text: TEXT.variable });
  return { flags, label };
}

// ---------- predict (§4) ----------

function emptyPrediction(status, ps) {
  return {
    status, lateBy: 0, cycleDay: null, typicalCycle: null, rangeDays: null, sd: null, cyclesUsed: 0,
    upcoming: [], periodLen: ps.periodLen, fertility: null, phase: null, prompts: [], flags: [], label: null,
    inProgress: ps.inProgress, overdue: false, current: ps.current, estimatedEnds: ps.estimatedEnds,
  };
}

export function predict(periodsIn, today, answers = {}, settings = {}) {
  const periods = [...periodsIn].sort((a, b) => a.start - b.start);
  const factors = effectiveFactors(settings.factors, periods);
  const ps = periodState(periods, today, settings.typicalPeriodLength);
  const { periodLen } = ps;
  if (activeFactor(factors, today)) return emptyPrediction('paused', ps);
  if (periods.length === 0) return emptyPrediction('no_data', ps);
  // A factor has ended but no period has started since: the open cycle began under the factor, so
  // there is nothing to predict from yet (§3: "no predictions until the first period is logged").
  const lastStart = periods[periods.length - 1].start;
  if (factors.some((f) => f.to < today && lastStart <= f.to)) {
    return emptyPrediction('awaiting_first_period', ps);
  }

  const age = ageOf(settings, today);
  const priors = priorsFor(settings, today);
  const mu0 = settings.mu0 ?? priors.mu0;
  // Recently stopped contraception or postpartum: cycles take a while to settle (§3, judgment ×1.5).
  const settling = settlingFactors(factors, periods, today);
  const sigma0 = (settings.sigma0 ?? priors.sigma0) *
    (settling.some((f) => f.type !== 'pregnancy') ? C.SETTLE_SIGMA_FACTOR : 1);

  // 1. cycles
  const all = [];
  for (let i = 0; i + 1 < periods.length; i++) {
    const key = periods[i].start, len = periods[i + 1].start - key;
    all.push({
      key, len,
      excluded: answers[key] === 'excluded',
      confirmedReal: answers[key] === 'confirmedReal',
      inFactor: overlapsFactor(factors, key, key + len),
    });
  }
  const valid = all
    .filter((c) => c.len >= C.MIN_L && c.len <= C.MAX_L && !c.excluded && !c.inFactor)
    .slice(-C.WINDOW);

  // 2. baseline and missed-log threshold (§2.3)
  const raw = valid.map((c) => c.len);
  const base = raw.length >= 3
    ? { med: median(raw), medCLD: median(adjacentAbsDiffs(raw)) }
    : { med: mu0, medCLD: 3 };
  const T = base.med + base.medCLD + 15;
  const isPendingLong = (c) => c.len > T && !c.confirmedReal;
  const flagged = valid.filter(isPendingLong);
  const cycles = valid.filter((c) => !isPendingLong(c));
  // §3 very short cycle: L ≤ 20 and L < med − 7 → ask "period or spotting?" (kept, winsorized).
  const short = cycles.filter((c) => c.len <= 20 && c.len < base.med - 7 && answers[c.key] == null);

  // 3. winsorize, estimate (§2.3.5, §2.4)
  const L = cycles.map((c) => c.len), n = L.length;
  let m, vm, sig2;
  if (n === 0) { m = mu0; sig2 = sigma0 ** 2; vm = C.TAU0 ** 2; }
  else {
    const med = median(L), madn = 1.4826 * median(L.map((x) => Math.abs(x - med)));
    const c = Math.max(7, 3 * madn);
    const Lc = L.map((x) => Math.min(med + c, Math.max(med - c, x)));
    let W = 0, sw = 0;
    for (let k = 0; k < n; k++) { const w = C.RHO ** k; W += w; sw += w * Lc[n - 1 - k]; }
    const mw = sw / W, mean = sum(Lc) / n, S = sum(Lc.map((x) => (x - mean) ** 2));
    sig2 = (C.NU0 * sigma0 ** 2 + S) / (C.NU0 + n - 1);
    const p0 = 1 / C.TAU0 ** 2, pd = W / sig2;
    m = (mu0 * p0 + mw * pd) / (p0 + pd);
    vm = 1 / (p0 + pd);
  }
  const s = Math.sqrt(sig2 + vm);

  // 4. discrete predictive distribution, conditioned on x >= dmin (§2.5)
  // Normalized in log space (max exponent subtracted) so a deep late tail never underflows to 0.
  function dist(dmin) {
    const xs = [], es = [];
    for (let x = Math.max(C.MIN_L, dmin); x <= C.MAX_L; x++) {
      xs.push(x); es.push(-((x - m) ** 2) / (2 * s * s));
    }
    const top = Math.max(...es);
    const ps = es.map((e) => Math.exp(e - top));
    const Z = sum(ps);
    if (!(Z > 0)) return { mean: dmin, sd: 1, lo: dmin, hi: dmin + 1 }; // defensive; unreachable
    let mean = 0, cum = 0, v = 0, lo = null, hi = null;
    xs.forEach((x, i) => { ps[i] /= Z; mean += x * ps[i]; });
    xs.forEach((x, i) => {
      v += ps[i] * (x - mean) ** 2; cum += ps[i];
      if (lo === null && cum >= 0.1) lo = x;
      if (hi === null && cum >= 0.9) hi = x;
    });
    return { mean, sd: Math.sqrt(v), lo, hi };
  }

  // 5. status (§2.10)
  const last = periods[periods.length - 1], d = today - last.start;
  const u0 = dist(0), due = Math.round(m);
  const status = d >= 90 ? 'no_prediction' : d >= 60 ? 'long_gap' : d > T ? 'very_late'
    : d > u0.hi ? 'late' : d >= due ? 'due' : 'on_track';

  // 6. upcoming periods (§2.6), with the release-QA I2 and I3 rulings (they override §2.6's
  //    conditional start_1 = lastStart + round(mean1) and §5 #10/#19's rolled-forward starts):
  //    - "Most likely" is the unconditional start, lastStart + due, fixed for the cycle; periods 2–3
  //      follow from the unconditional mean, so nothing drifts as days pass before the due date.
  //    - The range never starts before today: [lo0, hi0] clipped, or once late (today > hi0) the
  //      conditional [lo1, hi1], which starts today.
  //    - Overdue (the most likely day has passed: due after it, late) shows only the overdue period:
  //      no later periods and no fertile window after it, until a new period is logged.
  const upcoming = [];
  const overdue = status === 'late' || (status === 'due' && d > due);
  if (['on_track', 'due', 'late'].includes(status)) {
    const r = status === 'late' ? dist(d) : u0;
    upcoming.push({
      start: last.start + due,
      earliest: Math.max(last.start + r.lo, today),
      latest: last.start + r.hi,
      length: periodLen,
    });
    for (let k = 2; k <= 3 && !overdue; k++) {
      const mk = u0.mean + (k - 1) * m;
      const sdk = Math.sqrt(u0.sd ** 2 + (k - 1) * sig2 + (k - 1) ** 2 * vm);
      upcoming.push({
        start: last.start + Math.round(mk),
        earliest: last.start + Math.round(mk - C.Z80 * sdk),
        latest: last.start + Math.round(mk + C.Z80 * sdk),
        length: periodLen,
      });
    }
  }

  // 7. flags and label from raw (unclipped) data (§2.11). Computed before fertility because a
  //    `variable` label hides ovulation and phases (§3 irregular cycles; controller ruling: §3 wins
  //    over §2.8's sOv-only rule).
  const { flags, label } = healthFlags(periods, today, {
    cycles: valid.filter((c) => !isPendingLong(c)),
    allGaps: all.filter((c) => !c.excluded && !c.inFactor && (c.len <= T || c.confirmedReal)),
    untracked: all.filter((c) => c.inFactor || c.len > T),
    age,
    suppressed: settling.length > 0,
    spottingDays: settings.spottingDays ?? [],
  });

  // 8. ovulation, fertile window (§2.8). Hidden when variable and for the first cycles postpartum (§3).
  //    Each upcoming period starts a cycle of its own: its window uses the same offset and bands,
  //    anchored on that predicted start (upcoming[k].fertility). Being late hides only the current
  //    cycle's window (§2.8 "for this cycle"); the person-level rules hide all of them.
  const offset = m < 25 ? 12 : m <= 30 ? 13 : 14;
  const sOv = Math.sqrt(s * s + C.LUT_SD ** 2), u = Math.round(C.Z80 * sOv);
  const postpartumSettling = settling.some((f) => f.type === 'postpartum');
  const fertileShown = !(sOv > 6 || label === 'variable' || postpartumSettling);
  const windowFrom = (start) => {
    const ov = start + due - offset;
    return { ovulation: ov, likely: [ov - 5, ov], possible: [ov - 5 - u, ov + u] };
  };
  const fertility = fertileShown && (status === 'on_track' || status === 'due') ? windowFrom(last.start) : null;
  for (const up of upcoming) up.fertility = fertileShown && !overdue ? windowFrom(up.start) : null;

  // 9. prompts: suspected missed logs, very short cycles, and the open cycle once it is past T
  //    (§2.10: very_late / long_gap / no_prediction all ask about a missed log).
  //    Gaps over MAX_L are not cycles (§3) but get the same missed-log question (release QA I4), so
  //    the user can confirm them (then they count for the gap nudges) or skip them.
  const tooLong = all.filter((c) => c.len > C.MAX_L && !c.excluded && !c.inFactor && !c.confirmedReal);
  const prompts = [
    ...[...flagged, ...tooLong].sort((a, b) => a.key - b.key).map((c) => ({ type: 'missed_log?', cycleStart: c.key })),
    ...short.map((c) => ({ type: 'short_cycle?', cycleStart: c.key })),
  ];
  if (['very_late', 'long_gap', 'no_prediction'].includes(status) && answers[last.start] == null) {
    prompts.push({ type: 'missed_log?', cycleStart: last.start });
  }


  return {
    status, lateBy: Math.max(0, d - due), cycleDay: d + 1,
    typicalCycle: due, rangeDays: [u0.lo, u0.hi], sd: s, cyclesUsed: n,
    upcoming, periodLen, fertility,
    phase: ps.inProgress ? 'menstrual' : phaseFor(today, ps.current, fertility, status),
    prompts, flags, label,
    inProgress: ps.inProgress, overdue, current: ps.current, estimatedEnds: ps.estimatedEnds,
    _m: m, _T: T,
  };
}
