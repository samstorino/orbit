import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtShort, fmtWeekday, fmtLong, fmtRange, weekdayOf, plural } from '../src/ui/format.js';
import { toDay } from '../src/core/dates.js';

const d = toDay;
test('weekdayOf: 0 = Sunday', () => {
  assert.equal(weekdayOf(d('2027-01-10')), 0);
  assert.equal(weekdayOf(d('2027-01-08')), 5);
});
test('date formats', () => {
  assert.equal(fmtShort(d('2027-01-14')), 'Jan 14');
  assert.equal(fmtWeekday(d('2027-01-14')), 'Thu, Jan 14');
  assert.equal(fmtLong(d('2027-01-08')), 'Friday, January 8');
});
test('ranges collapse a shared month', () => {
  assert.equal(fmtRange(d('2027-01-12'), d('2027-01-17')), 'Jan 12 – 17');
  assert.equal(fmtRange(d('2027-01-30'), d('2027-02-02')), 'Jan 30 – Feb 2');
  assert.equal(fmtRange(d('2027-01-12'), d('2027-01-12')), 'Jan 12');
});
test('plural', () => {
  assert.equal(plural(1, 'day'), '1 day');
  assert.equal(plural(6, 'day'), '6 days');
});
