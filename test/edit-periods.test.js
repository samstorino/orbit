// Integration: calendar "Edit period dates" → buildPeriods → logChange (was a scratch check,
// .superpowers/sdd/2026-12-17-cycle-tracker/edit-check.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPeriods } from '../src/core/periods.js';
import { togglePeriodDay } from '../src/ui/calendar-model.js';
import { logChange } from '../src/ui/log-model.js';

test("days toggled on in edit mode ('unspecified') form a period, and the change syncs as 'period'", () => {
  const days = { '2026-11-05': { flow: 'medium' }, '2026-11-06': { flow: 'medium' } };
  let next = days;
  for (const iso of ['2026-12-05', '2026-12-06']) next = togglePeriodDay(next, iso).days;
  assert.equal(next['2026-12-05'].flow, 'unspecified');
  assert.equal(buildPeriods(next).periods.length, 2);
  assert.equal(logChange({ days }, { days: next }), 'period');
});
