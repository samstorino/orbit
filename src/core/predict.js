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

// ---------- period length (§2.7) ----------

// A period may still be running while its last flow day is today or yesterday (a new period needs
// 2 non-flow days before it, §2.1). A one-day period means only the start was logged (§3,
// "period logged without end"): its end is unknown, and it is not a length-1 sample.
const inProgress = (p, today) => today - p.end < 2;
const endNotLogged = (p, today) => p.start === p.end || inProgress(p, today);

// stated: the user's usual period length (settings.typicalPeriodLength), clamped 2–10. It takes the
// population prior's place with the same weight, so logged periods still win over time.
export function estimatePeriodLength(periods, today, stated) {
  const prior = stated == null ? C.PERIOD_PRIOR : Math.min(C.PERIOD_MAX, Math.max(2, stated));
  const sorted = [...periods].sort((a, b) => a.start - b.start);
  const done = sorted
    .filter((p) => !inProgress(p, today) && !p.est) // filled-in guesses are not samples
    .map((p) => p.end - p.start + 1)
    .filter((len) => len > 1 && len <= C.PERIOD_MAX)
    .slice(-C.PERIOD_SAMPLES);
  return Math.round(
    (C.PERIOD_PRIOR_WEIGHT * prior + sum(done)) / (C.PERIOD_PRIOR_WEIGHT + done.length),
  );
}

// ---------- phase (§2.9) ----------

export function phaseFor(today, last, periodLen, fertility, status) {
  const d = today - last.start;
  if (today <= last.end || (endNotLogged(last, today) && d < periodLen)) return 'menstrual';
  if (['late', 'very_late', 'long_gap', 'no_prediction'].includes(status)) return null;
  if (!fertility) return null;
  const ov = fertility.ovulation;
  if (today >= ov - 1 && today <= ov + 1) return 'ovulation';
  if (today > ov + 1) return 'luteal';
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
// not a pending suspected missed log), allGaps: [{key, len}] not user-excluded, age, suppressed }.
// Pending missed-log cycles are left out of the variability rules because they are most likely
// logging gaps, not real cycles; the user's answer brings them back in.
export function healthFlags(periods, today, { cycles, allGaps, age, suppressed, spottingDays = [] }) {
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

  // 1. Any gap ≥ 90 days, current or completed within the last year.
  if (d >= 90 || allGaps.some((g) => g.len >= 90 && g.key + g.len >= yearAgo)) flags.push(nudge('gap_90'));

  // 2. Median of last 6 cycles < 21 or > 35, or < 8 periods in the last 12 months of tracking.
  if (!recentMenarche) {
    const last6 = cycles.slice(-6).map((c) => c.len);
    const med6 = last6.length === 6 ? median(last6) : null;
    const trackedYear = periods[0].start <= yearAgo;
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
    const gap60 = d >= 60 || allGaps.some((g) => g.len >= 60 && g.key + g.len >= yearAgo);
    if (bigSteps >= 2 || gap60) flags.push(nudge('perimenopause'));
  }

  if (label === 'variable') flags.unshift({ id: 'variable', severity: 'info', text: TEXT.variable });
  return { flags, label };
}

// ---------- predict (§4) ----------

function emptyPrediction(status, periodLen) {
  return {
    status, lateBy: 0, cycleDay: null, typicalCycle: null, rangeDays: null, sd: null, cyclesUsed: 0,
    upcoming: [], periodLen, fertility: null, phase: null, prompts: [], flags: [], label: null,
  };
}

export function predict(periodsIn, today, answers = {}, settings = {}) {
  const periods = [...periodsIn].sort((a, b) => a.start - b.start);
  const factors = effectiveFactors(settings.factors, periods);
  const periodLen = estimatePeriodLength(periods, today, settings.typicalPeriodLength);
  if (activeFactor(factors, today)) return emptyPrediction('paused', periodLen);
  if (periods.length === 0) return emptyPrediction('no_data', periodLen);
  // A factor has ended but no period has started since: the open cycle began under the factor, so
  // there is nothing to predict from yet (§3: "no predictions until the first period is logged").
  const lastStart = periods[periods.length - 1].start;
  if (factors.some((f) => f.to < today && lastStart <= f.to)) {
    return emptyPrediction('awaiting_first_period', periodLen);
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

  // 6. upcoming periods (§2.6)
  const upcoming = [];
  const cd = ['on_track', 'due', 'late'].includes(status) ? dist(d) : null;
  if (cd) {
    for (let k = 1; k <= 3; k++) {
      const mk = cd.mean + (k - 1) * m;
      const sdk = Math.sqrt(cd.sd ** 2 + (k - 1) * sig2 + (k - 1) ** 2 * vm);
      upcoming.push({
        start: last.start + Math.round(mk),
        earliest: last.start + (k === 1 ? cd.lo : Math.round(mk - C.Z80 * sdk)),
        latest: last.start + (k === 1 ? cd.hi : Math.round(mk + C.Z80 * sdk)),
        length: periodLen,
      });
    }
  }

  // 7. flags and label from raw (unclipped) data (§2.11). Computed before fertility because a
  //    `variable` label hides ovulation and phases (§3 irregular cycles; controller ruling: §3 wins
  //    over §2.8's sOv-only rule).
  const { flags, label } = healthFlags(periods, today, {
    cycles: valid.filter((c) => !isPendingLong(c)),
    allGaps: all.filter((c) => !c.excluded && !c.inFactor),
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
  for (const up of upcoming) up.fertility = fertileShown ? windowFrom(up.start) : null;

  // 9. prompts: suspected missed logs, very short cycles, and the open cycle once it is past T
  //    (§2.10: very_late / long_gap / no_prediction all ask about a missed log).
  const prompts = [
    ...flagged.map((c) => ({ type: 'missed_log?', cycleStart: c.key })),
    ...short.map((c) => ({ type: 'short_cycle?', cycleStart: c.key })),
  ];
  if (['very_late', 'long_gap', 'no_prediction'].includes(status) && answers[last.start] == null) {
    prompts.push({ type: 'missed_log?', cycleStart: last.start });
  }


  return {
    status, lateBy: Math.max(0, d - due), cycleDay: d + 1,
    typicalCycle: due, rangeDays: [u0.lo, u0.hi], sd: s, cyclesUsed: n,
    upcoming, periodLen, fertility,
    phase: phaseFor(today, last, periodLen, fertility, status),
    prompts, flags, label,
    _m: m, _T: T,
  };
}
