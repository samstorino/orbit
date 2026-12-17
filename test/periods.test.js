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
