import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPeriods, startPeriod, endPeriod, endDateProblem, answersToDays } from '../src/core/periods.js';
import { toDay } from '../src/core/dates.js';

const flow = (flowType = 'medium') => ({ flow: flowType, symptoms: [], moods: [] });
const build = (spec) => Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, flow(v)]));

test('spotting 2 days before flow does not move the start', () => {
  const { periods } = buildPeriods(build({
    '2026-03-08': 'spotting', '2026-03-09': 'spotting',
    '2026-03-10': 'medium', '2026-03-11': 'heavy', '2026-03-12': 'light',
  }));
  assert.deepEqual(periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-12') }]);
});

test('flow, empty, flow is one period', () => {
  const { periods, closePairs } = buildPeriods(build({ '2026-03-10': 'medium', '2026-03-12': 'light' }));
  assert.deepEqual(periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-12') }]);
  assert.deepEqual(closePairs, []);
});

test('spotting inside a run does not split it', () => {
  const { periods } = buildPeriods(build({ '2026-03-10': 'medium', '2026-03-11': 'spotting', '2026-03-12': 'light' }));
  assert.equal(periods.length, 1);
});

test('flow, empty, empty, flow is 2 starts < 10 days apart: merged, second start in closePairs', () => {
  const { periods, closePairs } = buildPeriods(build({ '2026-03-10': 'medium', '2026-03-13': 'light' }));
  assert.deepEqual(periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-13') }]);
  assert.deepEqual(closePairs, [toDay('2026-03-13')]);
});

test('starts 10+ days apart stay separate', () => {
  const { periods, closePairs } = buildPeriods(build({ '2026-03-01': 'medium', '2026-03-11': 'medium' }));
  assert.equal(periods.length, 2);
  assert.deepEqual(closePairs, []);
});

test('deleting a middle period yields one longer cycle', () => {
  const days = build({ '2026-01-01': 'medium', '2026-01-29': 'medium', '2026-02-26': 'medium' });
  assert.deepEqual(buildPeriods(days).periods.map((p) => p.start), [toDay('2026-01-01'), toDay('2026-01-29'), toDay('2026-02-26')]);
  delete days['2026-01-29'];
  const starts = buildPeriods(days).periods.map((p) => p.start);
  assert.deepEqual(starts, [toDay('2026-01-01'), toDay('2026-02-26')]);
  assert.equal(starts[1] - starts[0], 56);
});

test('endPeriod fills gaps but never overwrites heavy or spotting', () => {
  const days = {
    '2026-03-10': flow('medium'),
    '2026-03-11': flow('heavy'),
    '2026-03-12': flow('spotting'),
    '2026-03-13': { flow: undefined, symptoms: ['cramps'], moods: [] },
  };
  days['2026-03-09'] = flow('medium');
  const out = endPeriod(days, '2026-03-13');
  assert.equal(out['2026-03-11'].flow, 'heavy');
  assert.equal(out['2026-03-12'].flow, 'spotting');
  assert.equal(out['2026-03-13'].flow, 'unspecified');
  assert.equal(out['2026-03-13'].periodEnd, true);
  assert.deepEqual(out['2026-03-13'].symptoms, ['cramps']);
  assert.equal(days['2026-03-13'].flow, undefined, 'input not mutated');
});

test('endPeriod fills empty days inside the open period', () => {
  const days = build({ '2026-03-10': 'medium', '2026-03-11': 'medium' });
  const out = endPeriod(days, '2026-03-13');
  assert.equal(out['2026-03-12'].flow, 'unspecified');
  assert.equal(out['2026-03-13'].flow, 'unspecified');
});

test('endPeriod does nothing when no open period is near', () => {
  const days = build({ '2026-03-10': 'medium' });
  assert.equal(endPeriod(days, '2026-03-20'), days);
  assert.equal(endPeriod({}, '2026-03-20').constructor, Object);
});

test('startPeriod sets unspecified (no invented intensity) only when there is no flow', () => {
  assert.equal(startPeriod({}, '2026-03-10')['2026-03-10'].flow, 'unspecified');
  assert.equal(startPeriod(build({ '2026-03-10': 'spotting' }), '2026-03-10')['2026-03-10'].flow, 'unspecified');
  const days = build({ '2026-03-10': 'heavy' });
  assert.equal(startPeriod(days, '2026-03-10')['2026-03-10'].flow, 'heavy');
});

test('key order does not change output', () => {
  const a = build({ '2026-01-01': 'medium', '2026-01-02': 'light', '2026-01-30': 'heavy' });
  const b = Object.fromEntries(Object.entries(a).reverse());
  assert.deepEqual(buildPeriods(a), buildPeriods(b));
  assert.deepEqual(endPeriod(a, '2026-01-04'), endPeriod(b, '2026-01-04'));
});

test('answersToDays maps ISO keys to day numbers', () => {
  assert.deepEqual(answersToDays({ '2026-03-10': 'excluded' }), { [toDay('2026-03-10')]: 'excluded' });
});

test('unspecified flow counts as a period day', () => {
  const { periods } = buildPeriods(build({ '2026-03-10': 'unspecified', '2026-03-11': 'unspecified' }));
  assert.deepEqual(periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-11') }]);
});

test('endPeriod marks the end day and buildPeriods reports the period closed', () => {
  const days = build({ '2026-03-10': 'medium', '2026-03-11': 'heavy' });
  const out = endPeriod(days, '2026-03-11');
  assert.equal(out['2026-03-11'].periodEnd, true);
  assert.equal(out['2026-03-11'].flow, 'heavy');
  assert.deepEqual(buildPeriods(out).periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-11'), closed: true }]);
  assert.deepEqual(buildPeriods(days).periods, [{ start: toDay('2026-03-10'), end: toDay('2026-03-11') }]);
});

test('endPeriod is a no-op (same object) when the end is already recorded', () => {
  const once = endPeriod(build({ '2026-03-10': 'medium', '2026-03-11': 'medium' }), '2026-03-11');
  assert.equal(endPeriod(once, '2026-03-11'), once);
});

test('endPeriod moves the marker when a different end day is chosen', () => {
  const once = endPeriod(build({ '2026-03-10': 'medium', '2026-03-11': 'medium' }), '2026-03-11');
  const twice = endPeriod(once, '2026-03-12');
  assert.equal(twice['2026-03-11'].periodEnd, undefined);
  assert.equal(twice['2026-03-12'].periodEnd, true);
  assert.equal(twice['2026-03-12'].flow, 'unspecified');
});

test('flow right after an end marker starts a new run (merged by the 10-day rule)', () => {
  const days = endPeriod(build({ '2026-03-10': 'medium', '2026-03-11': 'medium' }), '2026-03-11');
  days['2026-03-12'] = flow('light');
  const { periods, closePairs } = buildPeriods(days);
  assert.deepEqual(closePairs, [toDay('2026-03-12')]);
  assert.equal(periods.length, 1);
  assert.equal(periods[0].end, toDay('2026-03-12'));
});

test('end marker on a spotting day still closes the period', () => {
  const days = build({ '2026-03-10': 'medium', '2026-03-11': 'spotting' });
  const out = endPeriod(days, '2026-03-11');
  assert.equal(out['2026-03-11'].flow, 'spotting');
  assert.equal(buildPeriods(out).periods[0].closed, true);
});

test('endDateProblem: before the last logged flow day, outside the current period, or fine', () => {
  const days = build({ '2026-03-10': 'medium', '2026-03-11': 'heavy', '2026-03-12': 'light' });
  assert.equal(endDateProblem(days, '2026-03-11'), 'before_last_flow');
  assert.equal(endDateProblem(days, '2026-03-12'), null);
  assert.equal(endDateProblem(days, '2026-03-14'), null, 'within the 2-day slack');
  assert.equal(endDateProblem(days, '2026-03-15'), 'outside');
  assert.equal(endDateProblem(days, '2026-03-09'), 'outside', 'before the period started');
  assert.equal(endDateProblem({}, '2026-03-12'), 'outside', 'no period at all');
});

// Final review: "Period ended" on day 4 or 5 of a period logged with only its start.
test('endDateProblem: a start-only open period accepts days up to its usual length + 2 slack', () => {
  const days = startPeriod({}, '2026-03-10'); // day 1 only
  const opts = { periodLen: 5, todayIso: '2026-03-20' };
  for (const iso of ['2026-03-10', '2026-03-13', '2026-03-14', '2026-03-16']) {
    assert.equal(endDateProblem(days, iso, opts), null, iso); // day 1, 4, 5, 7 (5 + 2 slack)
  }
  assert.equal(endDateProblem(days, '2026-03-17', opts), 'outside', 'day 8 is past the slack');
  assert.equal(endDateProblem(days, '2026-03-09', opts), 'outside', 'before the start');
  // Without periodLen, only the 2-day slack after the last flow day applies (old rule).
  assert.equal(endDateProblem(days, '2026-03-12'), null);
  assert.equal(endDateProblem(days, '2026-03-13'), 'outside');
});

test('endDateProblem: the open-period allowance is capped at PERIOD_MAX (10 days from the start)', () => {
  const days = startPeriod({}, '2026-03-10');
  const opts = { periodLen: 9, todayIso: '2026-03-30' };
  assert.equal(endDateProblem(days, '2026-03-19', opts), null, 'day 10');
  assert.equal(endDateProblem(days, '2026-03-20', opts), 'outside', 'day 11 is past PERIOD_MAX');
});

test('endDateProblem: long logged runs still get 2 days of slack after the last flow day', () => {
  const spec = {};
  for (let i = 10; i <= 21; i++) spec[`2026-03-${i}`] = 'light'; // 12 logged days
  const days = build(spec);
  const opts = { periodLen: 5, todayIso: '2026-03-30' };
  assert.equal(endDateProblem(days, '2026-03-23', opts), null);
  assert.equal(endDateProblem(days, '2026-03-24', opts), 'outside');
  assert.equal(endDateProblem(days, '2026-03-20', opts), 'before_last_flow');
});

test('endDateProblem: future days are rejected; a closed period keeps the 2-day slack', () => {
  const days = startPeriod({}, '2026-03-10');
  assert.equal(endDateProblem(days, '2026-03-13', { periodLen: 5, todayIso: '2026-03-12' }), 'future');
  const closed = endPeriod(days, '2026-03-11', { periodLen: 5 });
  assert.equal(buildPeriods(closed).periods[0].closed, true);
  assert.equal(endDateProblem(closed, '2026-03-13', { periodLen: 5, todayIso: '2026-03-20' }), null, 'end + 2');
  assert.equal(endDateProblem(closed, '2026-03-14', { periodLen: 5, todayIso: '2026-03-20' }), 'outside', 'closed: no usual-length allowance');
});

test('endPeriod on day 4 and day 5 of a start-only period fills unspecified through the end day', () => {
  for (const [iso, n] of [['2026-03-13', 4], ['2026-03-14', 5]]) {
    const out = endPeriod(startPeriod({}, '2026-03-10'), iso, { periodLen: 5 });
    const filled = Object.keys(out).filter((k) => out[k].flow === 'unspecified').sort();
    assert.equal(filled.length, n, iso);
    assert.equal(out[iso].periodEnd, true);
    assert.deepEqual(buildPeriods(out).periods, [{ start: toDay('2026-03-10'), end: toDay(iso), closed: true }]);
  }
  // Past the allowance: unchanged.
  const days = startPeriod({}, '2026-03-10');
  assert.equal(endPeriod(days, '2026-03-17', { periodLen: 5 }), days);
});

test('startPeriod returns the same object when the day is already a period day (no commit, no sync)', () => {
  const days = build({ '2026-03-10': 'heavy' });
  assert.equal(startPeriod(days, '2026-03-10'), days);
  const unspecified = startPeriod({}, '2026-03-10');
  assert.equal(startPeriod(unspecified, '2026-03-10'), unspecified);
});

test('PERIOD_FLOWS is the one period-flow set: spotting is not a period day', async () => {
  const { PERIOD_FLOWS } = await import('../src/core/periods.js');
  assert.deepEqual([...PERIOD_FLOWS].sort(), ['heavy', 'light', 'medium', 'unspecified']);
});

test('buildPeriods marks a period est only when every flow day in it is estimated', () => {
  const d = (flow, est) => ({ flow, symptoms: [], moods: [], ...(est ? { est: true } : {}) });
  const days = {
    '2026-10-01': d('unspecified', true), '2026-10-02': d('unspecified', true), '2026-10-03': { ...d('unspecified', true), periodEnd: true },
    '2026-11-01': d('unspecified', true), '2026-11-02': d('heavy'), '2026-11-03': d('unspecified', true),
    '2026-12-01': d('medium'),
  };
  const ps = buildPeriods(days).periods;
  assert.deepEqual(ps.map((p) => !!p.est), [true, false, false]);
});
