import { test } from 'node:test';
import assert from 'node:assert/strict';
import { predict, priorsFor, estimatePeriodLength, C } from '../src/core/predict.js';
import { toDay } from '../src/core/dates.js';

// Research §5 notation: history = completed cycle lengths, oldest first; d = days since the last
// period start; expected day values are offsets from the last period start.
const BASE = toDay('2025-01-06');
const PERIOD_DAYS = 5;

function scenario(history, d, answers = {}, settings = {}, periodDays = PERIOD_DAYS) {
  const starts = [BASE];
  for (const len of history) starts.push(starts[starts.length - 1] + len);
  const last = starts[starts.length - 1];
  const today = last + d;
  // The last period never extends past today.
  const periods = starts.map((s) => ({ start: s, end: Math.min(s + periodDays - 1, s === last ? today : Infinity) }));
  const startOf = (i) => starts[i]; // start of cycle i (0-based, oldest first)
  return { periods, today, last, startOf, p: predict(periods, today, answers, settings) };
}

const close = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) <= 0.05, `${msg}: expected ${expected} ±0.05, got ${actual}`);

// [start, earliest, latest] relative to last start
const rel = (p, last) => p.upcoming.map((u) => [u.start - last, u.earliest - last, u.latest - last]);
const ids = (p) => p.flags.map((f) => f.id);

const H4 = [28, 29, 28, 27, 29, 28, 28, 30, 28, 27, 29, 28];

test('§5 #1: no completed cycles uses the prior', () => {
  const { p, last } = scenario([], 0);
  close(p._m, 29, 'm');
  close(p.sd, 5.32, 's');
  assert.equal(p.cyclesUsed, 0);
  assert.equal(p.status, 'on_track');
  assert.deepEqual(rel(p, last), [[29, 22, 36], [58, 48, 68], [87, 74, 100]]);
  assert.equal(p.fertility.ovulation - last, 16);
  assert.deepEqual(p.fertility.likely.map((x) => x - last), [11, 16]);
  assert.deepEqual(p.fertility.possible.map((x) => x - last), [4, 23]);
});

test('§5 #2: one long cycle is shrunk toward the prior', () => {
  const { p, last } = scenario([35], 0);
  close(p._m, 31.6, 'm');
  close(p.sd, 4.79, 's');
  assert.deepEqual(rel(p, last), [[32, 25, 38], [63, 55, 72], [95, 83, 106]]);
});

test('§5 #3: two cycles', () => {
  const { p, last } = scenario([26, 27], 0);
  close(p._m, 27.34, 'm');
  close(p.sd, 3.85, 's');
  assert.deepEqual(rel(p, last), [[27, 22, 32], [55, 48, 62], [82, 73, 91]]);
});

test('§5 #4: regular 12-cycle history', () => {
  const { p, last } = scenario(H4, 10);
  close(p._m, 28.28, 'm');
  close(p.sd, 1.9, 's');
  assert.equal(p.typicalCycle, 28);
  assert.equal(p.status, 'on_track');
  assert.equal(p.cycleDay, 11);
  assert.equal(p.cyclesUsed, 12);
  assert.deepEqual(rel(p, last), [[28, 26, 31], [57, 53, 60], [85, 80, 89]]);
  assert.equal(p.fertility.ovulation - last, 15);
  assert.deepEqual(p.fertility.likely.map((x) => x - last), [10, 15]);
  assert.deepEqual(p.fertility.possible.map((x) => x - last), [6, 19]);
  assert.equal(p.label, 'regular');
  assert.deepEqual(p.flags, []);
  assert.deepEqual(p.prompts, []);
});

test('§5 #5: unanswered 50-day cycle is flagged as a missed log and left out', () => {
  const { p, last, startOf } = scenario([28, 29, 28, 50, 29, 28, 27], 0);
  assert.equal(p._T, 44);
  assert.deepEqual(p.prompts, [{ type: 'missed_log?', cycleStart: startOf(3) }]);
  assert.equal(p.cyclesUsed, 6);
  close(p._m, 28.14, 'm');
  close(p.sd, 2.46, 's');
  assert.deepEqual(rel(p, last)[0], [28, 25, 31]);
});

test('§5 #6: confirmed-real 50-day cycle is kept, winsorized to 35', () => {
  const key = BASE + 28 + 29 + 28;
  const { p, last } = scenario([28, 29, 28, 50, 29, 28, 27], 0, { [key]: 'confirmedReal' });
  assert.deepEqual(p.prompts, []);
  assert.equal(p.cyclesUsed, 7);
  close(p._m, 28.99, 'm');
  close(p.sd, 3.34, 's');
  assert.deepEqual(rel(p, last), [[29, 25, 33], [58, 52, 64], [87, 79, 95]]);
});

test('§5 #6b: excluded cycle is dropped without a prompt', () => {
  const key = BASE + 28 + 29 + 28;
  const { p } = scenario([28, 29, 28, 50, 29, 28, 27], 0, { [key]: 'excluded' });
  assert.deepEqual(p.prompts, []);
  assert.equal(p.cyclesUsed, 6);
  close(p._m, 28.14, 'm');
});

test('§5 #7: 57-day cycle looks like a skipped log', () => {
  const { p, last, startOf } = scenario([29, 28, 30, 57, 29, 28], 0);
  assert.equal(p._T, 46);
  assert.deepEqual(p.prompts, [{ type: 'missed_log?', cycleStart: startOf(3) }]);
  close(p._m, 28.79, 'm');
  close(p.sd, 2.68, 's');
  assert.deepEqual(rel(p, last)[0], [29, 25, 32]);
  // An unanswered suspected missed log does not raise variability nudges.
  assert.ok(!ids(p).includes('irregular_17'));
});

test('§5 #8: short cycle is kept (winsorized) and prompts', () => {
  const { p, last, startOf } = scenario([29, 28, 30, 14, 29, 28], 0);
  assert.deepEqual(p.prompts, [{ type: 'short_cycle?', cycleStart: startOf(3) }]);
  assert.equal(p.cyclesUsed, 6);
  close(p._m, 27.75, 'm');
  close(p.sd, 3.68, 's');
  assert.deepEqual(rel(p, last)[0], [28, 23, 32]);
});

test('§5 #9: highly variable history', () => {
  const { p, last } = scenario([35, 48, 29, 62, 40, 33, 55, 38], 0);
  assert.equal(p._T, 73);
  assert.deepEqual(p.prompts, []);
  close(p._m, 33.97, 'm');
  close(p.sd, 10.67, 's');
  assert.deepEqual(rel(p, last), [[34, 21, 48], [68, 49, 87], [102, 78, 126]]);
  assert.equal(p.fertility, null);
  assert.ok(ids(p).includes('cycle_length'), 'nudge 2');
  assert.ok(ids(p).includes('irregular_17'), 'nudge 3');
  assert.equal(p.label, 'variable');
  assert.ok(ids(p).includes('variable'));
});

// Release QA I2/I3 ruling overrides §5 #10's rolled start (33) and its later periods: the most
// likely start stays at due (28); the range is the conditional one, from today; later cycles hide.
test('§5 #10: late keeps the fixed start, shows the conditional range from today, hides later cycles', () => {
  const { p, last } = scenario(H4, 33);
  assert.equal(p.status, 'late');
  assert.equal(p.lateBy, 5);
  assert.deepEqual(rel(p, last), [[28, 33, 34]]);
  assert.equal(p.overdue, true);
  assert.equal(p.fertility, null);
  assert.equal(p.phase, null);
});

test('§5 #11: inside the range is due, not late', () => {
  const { p } = scenario(H4, 30);
  assert.deepEqual(p.rangeDays, [26, 31]);
  assert.equal(p.status, 'due');
  assert.equal(p.phase, 'luteal');
});

test('§5 #12: past the missed-log threshold is very_late', () => {
  const { p, last } = scenario(H4, 47);
  assert.equal(p._T, 44);
  assert.equal(p.status, 'very_late');
  assert.deepEqual(p.upcoming, []);
  assert.deepEqual(p.prompts, [{ type: 'missed_log?', cycleStart: last }]);
});

test('§5 #13: 60+ days is long_gap', () => {
  const { p } = scenario(H4, 65);
  assert.equal(p.status, 'long_gap');
  assert.deepEqual(p.upcoming, []);
});

test('§5 #14: 90+ days is no_prediction with nudge 1', () => {
  const { p } = scenario(H4, 92);
  assert.equal(p.status, 'no_prediction');
  assert.deepEqual(p.upcoming, []);
  assert.ok(ids(p).includes('gap_90'));
  assert.equal(p.flags.find((f) => f.id === 'gap_90').severity, 'nudge');
});

test('§5 #15: drift toward shorter cycles is followed', () => {
  const { p, last } = scenario([32, 32, 31, 32, 31, 30, 28, 28, 27, 28, 27, 27], 0);
  close(p._m, 28.48, 'm');
  close(p.sd, 2.69, 's');
  assert.deepEqual(rel(p, last)[0], [28, 25, 32]);
});

test('§5 #16: short cycles use a 12-day ovulation offset', () => {
  const { p, last } = scenario([23, 24, 22, 23, 24, 23], 0);
  close(p._m, 23.7, 'm');
  close(p.sd, 2.46, 's');
  assert.deepEqual(rel(p, last)[0], [24, 21, 27]);
  assert.equal(p.fertility.ovulation - last, 12);
  assert.deepEqual(p.fertility.likely.map((x) => x - last), [7, 12]);
});

test('§5 #17: long cycles use a 14-day ovulation offset', () => {
  const { p, last } = scenario([34, 35, 33, 36, 34, 35], 0);
  close(p._m, 34.04, 'm');
  close(p.sd, 2.55, 's');
  assert.deepEqual(rel(p, last)[0], [34, 31, 37]);
  assert.equal(p.fertility.ovulation - last, 20);
  assert.deepEqual(p.fertility.likely.map((x) => x - last), [15, 20]);
});

test('§5 #18: stated typical length sets the prior', () => {
  const a = scenario([], 0, {}, { mu0: 32 });
  assert.deepEqual(rel(a.p, a.last)[0], [32, 25, 39]);
  const b = scenario([], 0, {}, { typicalLength: 32 });
  assert.deepEqual(rel(b.p, b.last)[0], [32, 25, 39]);
});

// Release QA I2 ruling overrides §5 #19 (conditional start 32 [28–36]): "Most likely" is the
// unconditional start, fixed for the cycle (29), and the range [22, 35] is clipped to today (28).
test('§5 #19: the most likely start stays at due; the range is clipped to today', () => {
  const { p, last } = scenario([28], 28);
  close(p._m, 28.57, 'm');
  assert.equal(p.typicalCycle, 29);
  assert.equal(p.status, 'on_track');
  assert.deepEqual(p.rangeDays, [22, 35]);
  assert.deepEqual(rel(p, last)[0], [29, 28, 35]);
  for (let d = 1; d < 29; d++) assert.equal(scenario([28], d).p.upcoming[0].start - last, 29, `d ${d}`);
});

test('§5 #20: variable history at 47', () => {
  // §5 states sigma0 = 5.4 and leaves MU0 at its default 29; §2.2's age table would give 27 / 5.3.
  // The scenario's stated inputs are passed explicitly; priorsFor keeps §2.2 (tested below).
  const { p, last } = scenario([26, 31, 24, 38, 27, 22], 0, {}, { mu0: 29, sigma0: 5.4, age: 47 });
  close(p._m, 28.18, 'm');
  close(p.sd, 6.06, 's');
  assert.deepEqual(rel(p, last)[0], [28, 20, 36]);
  assert.equal(p.fertility, null);
  assert.equal(p.label, 'variable');
  assert.ok(!ids(p).includes('irregular_17'), 'range 16 does not reach 17');
});

test('phase across the cycle (history #4)', () => {
  assert.equal(scenario(H4, 3).p.phase, 'menstrual');
  assert.equal(scenario(H4, 8).p.phase, 'follicular');
  assert.equal(scenario(H4, 15).p.phase, 'ovulation');
  assert.equal(scenario(H4, 22).p.phase, 'luteal');
  assert.equal(scenario(H4, 33).p.phase, null);
});

test('phase: an open period with only a start logged is menstrual until periodLen', () => {
  // Only the start day logged; last period end = start.
  const one = scenario(H4, 2, {}, {}, 1);
  assert.equal(one.p.phase, 'menstrual');
});

test('(d) active contraception pauses; cycles inside it are ignored after it ends', () => {
  const s = scenario(H4, 10);
  const from = s.startOf(8), to = s.startOf(10) + 3;
  const active = predict(s.periods, s.today, {}, { factors: [{ type: 'contraception', from }] });
  assert.equal(active.status, 'paused');
  assert.deepEqual(active.upcoming, []);
  assert.equal(active.fertility, null);

  const ended = predict(s.periods, s.today, {}, { factors: [{ type: 'contraception', from, to }] });
  assert.notEqual(ended.status, 'paused');
  // cycles 8..10 overlap [from, to]: 12 − 3 = 9 used
  assert.equal(ended.cyclesUsed, 9);
  // fewer than 3 cycles since it ended → flags and label suppressed
  assert.deepEqual(ended.flags, []);
  assert.equal(ended.label, null);
});

test('pregnancy pauses; postpartum pauses until the first period after it', () => {
  const s = scenario(H4, 10);
  assert.equal(predict(s.periods, s.today, {}, { factors: [{ type: 'pregnancy', from: s.last - 5 }] }).status, 'paused');
  assert.equal(predict(s.periods, s.today, {}, { factors: [{ type: 'postpartum', from: s.today - 3 }] }).status, 'paused');
  const pp = predict(s.periods, s.today, {}, { factors: [{ type: 'postpartum', from: s.startOf(11) + 5 }] });
  assert.equal(pp.status, 'on_track');
  assert.equal(pp.fertility, null, 'ovulation hidden for the first 3 cycles postpartum');
});

test('no periods → no_data', () => {
  const p = predict([], BASE);
  assert.equal(p.status, 'no_data');
  assert.deepEqual(p.upcoming, []);
  assert.equal(p.periodLen, 5);
});

test('(e) period length estimate', () => {
  const periods = [
    // Ended periods (release QA C1/I1: only ended periods, or runs that reached the usual length,
    // are samples).
    { start: 100, end: 103, closed: true }, // 4
    { start: 128, end: 132, closed: true }, // 5
    { start: 156, end: 159, closed: true }, // 4
    { start: 184, end: 185 }, // in progress
  ];
  assert.equal(estimatePeriodLength(periods, 185), 4);
  assert.equal(estimatePeriodLength([{ start: 100, end: 101 }], 101), 5);
  assert.equal(estimatePeriodLength([], 101), 5);
  // longer than 10 days is ignored
  assert.equal(estimatePeriodLength([{ start: 100, end: 111 }, { start: 130, end: 130 }], 130), 5);
});

test('stated usual period length replaces the population prior, with the same weight', () => {
  // No samples: the stated length is used as is (clamped 2–10).
  assert.equal(estimatePeriodLength([], 101, 7), 7);
  assert.equal(estimatePeriodLength([], 101, 1), 2);
  assert.equal(estimatePeriodLength([], 101, 14), 10);
  assert.equal(estimatePeriodLength([], 101, undefined), 5, 'unset keeps the population prior');
  // Logged periods pull it toward them over time: (2·7 + 4·3) / (2 + 4) = 4.33 → 4.
  const logged = [100, 128, 156, 184].map((s) => ({ start: s, end: s + 2, closed: true })); // four ended 3-day periods
  assert.equal(estimatePeriodLength(logged, 200, 7), 4);
  // predict reads settings.typicalPeriodLength.
  assert.equal(predict([], BASE, {}, { typicalPeriodLength: 7 }).periodLen, 7);
  const one = [{ start: BASE, end: BASE }];
  const p = predict(one, BASE + 3, {}, { typicalPeriodLength: 8 });
  assert.equal(p.periodLen, 8);
  assert.equal(p.upcoming[0].length, 8);
});

test('stated cycle length 32 with one start date puts the first prediction ~32 days out', () => {
  const { mu0 } = priorsFor({ typicalLength: 32 }, BASE);
  const p = predict([{ start: BASE, end: BASE }], BASE + 2, {}, { mu0 });
  assert.equal(p.status, 'on_track');
  assert.equal(p.upcoming[0].start - BASE, 32);
});

test('(f) same history in a different order gives the same prediction', () => {
  const s = scenario([28, 29, 28, 50, 29, 28, 27], 12);
  const shuffled = [...s.periods].reverse();
  [shuffled[1], shuffled[4]] = [shuffled[4], shuffled[1]];
  assert.deepEqual(predict(shuffled, s.today), s.p);
});

test('predict does not mutate its inputs', () => {
  const s = scenario(H4, 10);
  const copy = JSON.parse(JSON.stringify(s.periods));
  predict(s.periods, s.today, {}, { factors: [] });
  assert.deepEqual(s.periods, copy);
});

test('priorsFor follows §2.2', () => {
  const today = toDay('2026-12-17');
  assert.deepEqual(priorsFor({}, today), { mu0: C.MU0, sigma0: C.SIGMA0 });
  assert.deepEqual(priorsFor({ birthYear: 2010 }, today), { mu0: 30, sigma0: 5.3 });
  assert.deepEqual(priorsFor({ birthYear: 1996 }, today), { mu0: 29, sigma0: 4.0 });
  assert.deepEqual(priorsFor({ birthYear: 1989 }, today), { mu0: 28, sigma0: 4.0 });
  assert.deepEqual(priorsFor({ birthYear: 1979 }, today), { mu0: 27, sigma0: 5.3 });
  assert.deepEqual(priorsFor({ birthYear: 1970 }, today), { mu0: 27, sigma0: 8.0 });
  assert.deepEqual(priorsFor({ birthYear: 1979, typicalLength: 50 }, today), { mu0: 45, sigma0: 5.3 });
  assert.deepEqual(priorsFor({ typicalLength: 18 }, today), { mu0: 21, sigma0: 4.0 });
});

test('age ≥ 40 with large consecutive differences raises the perimenopause nudge', () => {
  const { p } = scenario([26, 31, 24, 38, 27, 22], 0, {}, { sigma0: 5.4, age: 47 });
  assert.ok(ids(p).includes('perimenopause'));
  const young = scenario([26, 31, 24, 38, 27, 22], 0, {}, { age: 30 });
  assert.ok(!ids(young.p).includes('perimenopause'));
});

test('bleeding 10+ days twice in 6 months raises the prolonged-bleeding nudge', () => {
  const { p } = scenario([28, 28, 28, 28], 0, {}, {}, 11);
  assert.ok(ids(p).includes('prolonged_bleeding'));
});

test('fix 1: deep late tail does not underflow (history #4 at d = 44)', () => {
  const { p, last } = scenario(H4, 44);
  assert.equal(p.status, 'late');
  assert.equal(p.upcoming.length, 1, 'late: only the overdue period (release QA I3)');
  assert.equal(p.upcoming[0].earliest, last + 44);
  assert.ok(p.upcoming[0].latest >= p.upcoming[0].earliest);
  const flat = scenario(Array(12).fill(28), 42);
  assert.equal(flat.p.status, 'late');
  assert.equal(flat.p.upcoming.length, 1);
  assert.ok(flat.p.upcoming[0].latest >= flat.last + 42);
});

const AWAITING = {
  status: 'awaiting_first_period', upcoming: [], fertility: null, phase: null, prompts: [], flags: [],
};
const pick = (p) => Object.fromEntries(Object.keys(AWAITING).map((k) => [k, p[k]]));

test('fix 2: stopped the pill yesterday, last period long ago → awaiting_first_period', () => {
  const today = BASE + 500;
  const periods = [{ start: BASE, end: BASE + 4 }, { start: BASE + 100, end: BASE + 104 }];
  const p = predict(periods, today, {}, { factors: [{ type: 'contraception', from: BASE + 110, to: today - 1 }] });
  assert.deepEqual(pick(p), AWAITING);
});

test('fix 2: pregnancy then postpartum ended with no period since → awaiting_first_period', () => {
  const s = scenario(H4, 10);
  const today = s.last + 400;
  const factors = [
    { type: 'pregnancy', from: s.last + 14, to: s.last + 280 },
    { type: 'postpartum', from: s.last + 280, to: s.last + 390 },
  ];
  assert.deepEqual(pick(predict(s.periods, today, {}, { factors })), AWAITING);
  // Once the first period after it is logged, predictions resume.
  const withPeriod = [...s.periods, { start: s.last + 395, end: s.last + 399 }];
  assert.notEqual(predict(withPeriod, today, {}, { factors }).status, 'awaiting_first_period');
});

test('fix 3: variable label hides fertility and phase', () => {
  const { p } = scenario([25, 33, 28, 28, 28, 28], 10, {}, { age: 30 });
  assert.equal(p.label, 'variable');
  assert.equal(p.fertility, null);
  assert.equal(p.phase, null);
});

test('fix 4: spotting between periods in 2+ cycles in 6 months raises nudge 5', () => {
  const s = scenario(H4, 20);
  const spottingDays = [s.startOf(10) + 14, s.startOf(11) + 15, s.last - 1 /* adjacent: ignored */];
  const p = predict(s.periods, s.today, {}, { spottingDays });
  assert.ok(ids(p).includes('spotting'));
});

test('fix 4: spotting in one cycle, or next to a period, does not raise nudge 5', () => {
  const s = scenario(H4, 20);
  const spottingDays = [s.startOf(11) + 14, s.startOf(11) + 15, s.last - 2, s.startOf(10) + 6];
  const p = predict(s.periods, s.today, {}, { spottingDays });
  assert.ok(!ids(p).includes('spotting'));
});

test('fix 5: label is null with fewer than 6 cycles', () => {
  assert.equal(scenario([28, 29, 28, 27, 29], 5).p.label, null);
});

test('fix 5: birthYear flows through priorsFor into predict', () => {
  // §5 #20 history, today in 2025–2026 → age 47 → mu0 27, sigma0 5.3
  const s = scenario([26, 31, 24, 38, 27, 22], 0);
  const birthYear = Number(new Date(s.today * 86400000).toISOString().slice(0, 4)) - 47;
  const viaYear = predict(s.periods, s.today, {}, { birthYear });
  const explicit = predict(s.periods, s.today, {}, { mu0: 27, sigma0: 5.3, age: 47 });
  assert.deepEqual(viaYear, explicit);
  close(viaYear._m, 27.41, 'm');
  assert.ok(ids(viaYear).includes('perimenopause'));
});

test('estimated (filled-in) periods are not period-length samples, so the stated length keeps weight 2', () => {
  const est = [100, 128, 156].map((s) => ({ start: s, end: s + 6, est: true })); // three 7-day fills
  assert.equal(estimatePeriodLength(est, 200), 5, 'population prior, not pulled to 7');
  assert.equal(estimatePeriodLength(est, 200, 7), 7);
  const logged = [{ start: 184, end: 186, closed: true }]; // one real (ended) 3-day period: (2·7 + 3) / 3 = 5.67 → 6
  assert.equal(estimatePeriodLength([...est, ...logged], 200, 7), 6);
});

// ---------- fertile windows for upcoming cycles (§2.8 offsets, anchored on each predicted start) ----------

const relFert = (p) => p.upcoming.map((u) => u.fertility && [
  u.fertility.ovulation - u.start,
  ...u.fertility.likely.map((x) => x - u.start),
  ...u.fertility.possible.map((x) => x - u.start),
]);

test('upcoming cycles: each predicted start gets the same ovulation offset and bands as the current cycle', () => {
  const { p, last } = scenario(H4, 10); // due 28, offset 13 → ovulation on cycle day 16; u = 4
  assert.equal(p.fertility.ovulation - last, 15);
  assert.deepEqual(relFert(p), [[15, 10, 15, 6, 19], [15, 10, 15, 6, 19], [15, 10, 15, 6, 19]]);
  const n = scenario([], 0).p; // no history: due 29, offset 13, u = 7 (matches §5 #1)
  assert.deepEqual(relFert(n), [[16, 11, 16, 4, 23], [16, 11, 16, 4, 23], [16, 11, 16, 4, 23]]);
});

test('upcoming cycles: no fertile window when the current one is hidden for the person (variable, postpartum, wide spread)', () => {
  const v = scenario([35, 48, 29, 62, 40, 33, 55, 38], 0).p; // variable label
  assert.equal(v.upcoming.length, 3);
  assert.deepEqual(relFert(v), [null, null, null]);
  const s = scenario(H4, 10);
  const pp = predict(s.periods, s.today, {}, { factors: [{ type: 'postpartum', from: s.startOf(11) + 5 }] });
  assert.deepEqual(relFert(pp), [null, null, null]);
  const wide = predict(s.periods.slice(-1), s.periods.at(-1).start + 2, {}, { sigma0: 8 }); // s_ov > 6
  assert.equal(wide.fertility, null);
  assert.deepEqual(relFert(wide), [null, null, null]);
});

// Release QA I3 ruling: while late, later cycles (and the window after the overdue period) hide.
test('upcoming cycles: late hides every fertile window until a new period is logged', () => {
  const { p } = scenario(H4, 33);
  assert.equal(p.status, 'late');
  assert.equal(p.fertility, null);
  assert.deepEqual(relFert(p), [null]);
});

test('no upcoming periods → no upcoming fertile windows (very_late, no_prediction, paused)', () => {
  for (const d of [50, 95]) assert.deepEqual(scenario(H4, d).p.upcoming, []);
  const s = scenario(H4, 10);
  assert.deepEqual(predict(s.periods, s.today, {}, { factors: [{ type: 'contraception', from: s.last }] }).upcoming, []);
});
