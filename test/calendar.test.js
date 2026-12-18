import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  monthMatrix, shiftMonth, parseMonth, monthOf, monthBounds, calendarMonth, dayInfo, cellKind,
  togglePeriodDay, isPeriodDay, monthSelection,
} from '../src/ui/calendar-model.js';
import { predictFromState } from '../src/ui/model.js';
import { seedState } from '../src/ui/dev-seed.js';
import { toDay, fromDay } from '../src/core/dates.js';

const TODAY = '2027-01-08';
const NOW = new Date('2027-01-08T12:00:00');
const ctxFor = (state) => ({ state, ...predictFromState(state, TODAY) });
const seed = (name) => ctxFor(seedState(name, TODAY, NOW));
const D = toDay;

test('monthMatrix: Sunday-first full weeks covering the month', () => {
  const jan = monthMatrix('2027-01'); // Jan 1 2027 is a Friday
  assert.equal(jan.length % 7, 0);
  assert.equal(jan.length, 42); // Dec 27 – Feb 6
  assert.equal(fromDay(jan[0]), '2026-12-27');
  assert.equal(fromDay(jan[5]), '2027-01-01');
  assert.equal(fromDay(jan[jan.length - 1]), '2027-02-06');
  const feb21 = monthMatrix('2015-02'); // starts on Sunday, 28 days: exactly 4 weeks
  assert.equal(feb21.length, 28);
  assert.equal(fromDay(feb21[0]), '2015-02-01');
  for (let i = 1; i < jan.length; i++) assert.equal(jan[i], jan[i - 1] + 1);
});

test('month helpers: shift across years, parse, monthOf', () => {
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-03', -14), '2026-01');
  assert.equal(parseMonth('2027-01'), '2027-01');
  assert.equal(parseMonth('2027-13'), null);
  assert.equal(parseMonth('junk'), null);
  assert.equal(parseMonth(undefined), null);
  assert.equal(monthOf(D('2027-01-31')), '2027-01');
});

test('monthBounds: back 2 years (the history-date limit) or to the first logged month if earlier, ahead through the predicted periods', () => {
  const b = monthBounds(seed('on_track'));
  assert.equal(b.min, '2025-01'); // 24 months before Jan 2027, though the first logged day is 2026-06-30
  assert.equal(b.max, '2027-03'); // third predicted period, Mar 12 – 16
  const empty = monthBounds(seed('no_data'));
  assert.equal(empty.min, '2025-01'); // no data: still 2 years back, to add history
  assert.equal(empty.max, '2027-02'); // always at least next month
  const old = seedState('on_track', TODAY, NOW);
  old.days['2023-05-02'] = { flow: 'medium', symptoms: [], moods: [] };
  assert.equal(monthBounds(ctxFor(old)).min, '2023-05'); // older logged data stays reachable
});

test('monthBounds: the 2-year floor counts whole months across a year boundary', () => {
  const at = (today) => monthBounds({ state: { days: {} }, today: D(today), prediction: { upcoming: [] } });
  assert.equal(at('2026-12-17').min, '2024-12');
  assert.equal(at('2027-03-01').min, '2025-03');
});

test('calendarMonth: 24 back-steps from today reach the floor, then prev is null', () => {
  const c = seed('no_data');
  let m = calendarMonth(c, '2027-01');
  let steps = 0;
  while (m.prev) { m = calendarMonth(c, m.prev); steps++; }
  assert.equal(steps, 24);
  assert.equal(m.month, '2025-01');
});

test('calendarMonth on track: logged, predicted with most likely start, fertile, today, tag dots', () => {
  const m = calendarMonth(seed('on_track'), '2027-01');
  assert.equal(m.title, 'January 2027');
  assert.equal(m.prev, '2026-12');
  assert.equal(m.next, '2027-02');
  const at = (iso) => m.cells.find((c) => c.iso === iso);
  assert.equal(at('2026-12-27').out, true);
  assert.equal(at('2026-12-27').kind, 'fert'); // likely window Dec 27 – Jan 1 shows in the spill-over row
  assert.equal(at('2027-01-01').kind, 'ov');
  assert.equal(at('2027-01-03').kind, 'poss');
  assert.equal(at('2027-01-15').kind, 'pred-ml');
  assert.equal(at('2027-01-11').kind, 'pred');
  assert.equal(at('2027-01-18').kind, 'pred');
  assert.equal(at('2027-01-19').kind, '');
  assert.equal(at(TODAY).today, true);
  assert.equal(at(TODAY).tagged, true); // seed has Bloating, Tender breasts, Calm today
  assert.equal(at('2027-01-07').tagged, false);
  assert.equal(at('2027-01-09').future, true);
  assert.equal(m.fertile, true);

  const dec = calendarMonth(seed('on_track'), '2026-12');
  assert.equal(dec.cells.find((c) => c.iso === '2026-12-17').kind, 'logged');
  assert.equal(dec.cells.find((c) => c.iso === '2026-12-21').kind, 'logged');
});

test('calendarMonth: no prev before the 2-year floor, no next after the last prediction', () => {
  const c = seed('on_track');
  assert.equal(calendarMonth(c, '2026-06').prev, '2026-05'); // before the first logged month is fine
  assert.equal(calendarMonth(c, '2025-01').prev, null);
  assert.equal(calendarMonth(c, '2027-03').next, null);
  // out-of-range months clamp
  assert.equal(calendarMonth(c, '2020-01').month, '2025-01');
  assert.equal(calendarMonth(c, '2030-01').month, '2027-03');
});

test('late: today onward in the late range is grey dotted, no fertile days', () => {
  const m = calendarMonth(seed('late'), '2027-01');
  const at = (iso) => m.cells.find((c) => c.iso === iso);
  assert.equal(at('2027-01-08').kind, 'late');
  assert.equal(at('2027-01-09').kind, 'late');
  assert.equal(at('2027-01-07').kind, '');
  assert.equal(m.fertile, false);
  assert.ok(!m.cells.some((c) => ['fert', 'poss', 'ov'].includes(c.kind)));
});

test('cellKind: spotting-only days show as spotting, never as a period', () => {
  const state = seedState('on_track', TODAY, NOW);
  state.days['2027-01-05'] = { flow: 'spotting', symptoms: [], moods: [] };
  const c = ctxFor(state);
  assert.equal(cellKind(D('2027-01-05'), c), 'spot');
  assert.equal(cellKind(D('2026-12-17'), c), 'logged');
});

test("flow 'unspecified' (period day with no level) shows as a period day", () => {
  const state = seedState('on_track', TODAY, NOW);
  state.days['2027-01-06'] = { flow: 'unspecified', symptoms: [], moods: [] };
  const c = ctxFor(state);
  assert.equal(cellKind(D('2027-01-06'), c), 'logged');
  assert.deepEqual(dayInfo(c, D('2027-01-06')).lines, ['Period']);
});

test('dayInfo: luteal day before the next period', () => {
  const i = dayInfo(seed('on_track'), D(TODAY));
  assert.equal(i.title, 'Fri, Jan 8 · Cycle day 23');
  assert.deepEqual(i.lines, ['Luteal phase (est.) · Next period most likely Jan 15 (Jan 11 – 18)']);
  assert.deepEqual(i.tags, ['Bloating', 'Tender breasts', 'Calm']);
  assert.equal(i.canLog, true);
  assert.equal(i.fertileNote, false);
});

test('dayInfo: logged period day, fertile day, predicted day', () => {
  const c = seed('on_track');
  const p = dayInfo(c, D('2026-12-18'));
  assert.equal(p.title, 'Fri, Dec 18 · Cycle day 2');
  assert.deepEqual(p.lines, ['Period · Heavy flow']);

  const f = dayInfo(c, D('2027-01-01'));
  assert.deepEqual(f.lines, ['Ovulation (est.)']);
  assert.equal(f.fertileNote, true);

  const ml = dayInfo(c, D('2027-01-15'));
  assert.equal(ml.title, 'Fri, Jan 15');
  assert.deepEqual(ml.lines, ['Next period most likely starts (est.)']);
  assert.equal(ml.canLog, false);
});

test('dayInfo: spotting and late days', () => {
  const state = seedState('on_track', TODAY, NOW);
  state.days['2027-01-05'] = { flow: 'spotting', symptoms: [], moods: [] };
  assert.deepEqual(dayInfo(ctxFor(state), D('2027-01-05')).lines[0], 'Spotting');
  const l = dayInfo(seed('late'), D(TODAY));
  assert.deepEqual(l.lines, ['Your period is late. It could still start any day.']);
});

test('dayInfo: a future day between predicted periods names the next one', () => {
  const i = dayInfo(seed('on_track'), D('2027-01-25'));
  assert.deepEqual(i.lines, ['Next period most likely Feb 12 (est.)']);
});

test('calendarMonth: prev/next across the year boundary', () => {
  const c = seed('on_track');
  assert.equal(calendarMonth(c, '2027-01').prev, '2026-12');
  assert.equal(calendarMonth(c, '2026-12').next, '2027-01');
});

test('monthSelection: today when it is in the month, else the 1st', () => {
  assert.equal(monthSelection('2027-01', TODAY), TODAY);
  assert.equal(monthSelection('2026-12', TODAY), '2026-12-01');
  assert.equal(monthSelection('2027-02', TODAY), '2027-02-01');
});

test('togglePeriodDay: off → on adds an unspecified period day, keeping tags and notes', () => {
  const days = { '2027-01-05': { symptoms: ['Acne'], moods: ['Calm'], note: 'n' } };
  const r = togglePeriodDay(days, '2027-01-05');
  assert.equal(r.confirm, false);
  assert.deepEqual(r.days['2027-01-05'], { symptoms: ['Acne'], moods: ['Calm'], note: 'n', flow: 'unspecified' });
  assert.deepEqual(days['2027-01-05'], { symptoms: ['Acne'], moods: ['Calm'], note: 'n' }); // input untouched
  const fresh = togglePeriodDay({}, '2027-01-06').days['2027-01-06'];
  assert.deepEqual(fresh, { symptoms: [], moods: [], flow: 'unspecified' });
  // spotting is not a period day: tapping makes it one
  assert.equal(togglePeriodDay({ x: 1, '2027-01-07': { flow: 'spotting', symptoms: [], moods: [] } }, '2027-01-07').days['2027-01-07'].flow, 'unspecified');
});

test('togglePeriodDay: on → off removes the flow (and end marker); empty days go away; tags stay', () => {
  const days = {
    '2027-01-05': { flow: 'unspecified', periodEnd: true, symptoms: [], moods: [] },
    '2027-01-06': { flow: 'unspecified', symptoms: ['Cramps'], moods: [], note: 'keep' },
  };
  let r = togglePeriodDay(days, '2027-01-05');
  assert.equal(r.confirm, false);
  assert.ok(!('2027-01-05' in r.days));
  r = togglePeriodDay(days, '2027-01-06');
  assert.deepEqual(r.days['2027-01-06'], { symptoms: ['Cramps'], moods: [], note: 'keep' });
});

test('togglePeriodDay: a day with a set intensity needs confirming before it is removed', () => {
  const days = { '2027-01-05': { flow: 'heavy', symptoms: ['Cramps'], moods: [] } };
  const ask = togglePeriodDay(days, '2027-01-05');
  assert.equal(ask.confirm, true);
  assert.equal(ask.days, days); // unchanged until confirmed
  const done = togglePeriodDay(days, '2027-01-05', { confirmed: true });
  assert.equal(done.confirm, false);
  assert.deepEqual(done.days['2027-01-05'], { symptoms: ['Cramps'], moods: [] });
});

test('togglePeriodDay across a month boundary builds one period; isPeriodDay', () => {
  let days = {};
  for (const iso of ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']) days = togglePeriodDay(days, iso).days;
  assert.deepEqual(Object.keys(days).sort(), ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
  assert.ok(Object.values(days).every((d) => isPeriodDay(d)));
  assert.equal(isPeriodDay({ flow: 'spotting' }), false);
  assert.equal(isPeriodDay(undefined), false);
  assert.equal(isPeriodDay({ flow: 'light' }), true);
});
