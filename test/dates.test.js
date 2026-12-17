import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toDay, fromDay, todayIso, addDays } from '../src/core/dates.js';

test('round-trips leap day and year end', () => {
  assert.equal(fromDay(toDay('2024-02-29')), '2024-02-29');
  assert.equal(fromDay(toDay('2026-12-31')), '2026-12-31');
});

test('day difference is exact across US DST change', () => {
  assert.equal(toDay('2027-03-15') - toDay('2027-03-13'), 2);
});

test('addDays crosses year boundary', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
});

test('todayIso uses local date', () => {
  assert.equal(todayIso(new Date(2026, 11, 17, 23, 59)), '2026-12-17');
});
