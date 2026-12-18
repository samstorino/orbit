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
  assert.equal(at('2027-01-03').kind, '', 'possibly fertile is not painted');
  // Most likely start is the unconditional one, fixed for the cycle (release QA I2): Jan 14.
  assert.equal(at('2027-01-14').kind, 'pred-ml');
  assert.equal(at('2027-01-13').kind, '', 'the range Jan 11 – 18 is told in words, not painted');
  assert.equal(at('2027-01-11').kind, '');
  assert.equal(at('2027-01-15').kind, 'pred');
  assert.equal(at('2027-01-18').kind, 'pred'); // most likely start + period length: Jan 14 – 18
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

test('late: today onward in the late range is grey dotted, no fertile days this cycle', () => {
  const m = calendarMonth(seed('late'), '2027-01');
  const at = (iso) => m.cells.find((c) => c.iso === iso);
  assert.equal(at('2027-01-08').kind, 'late');
  assert.equal(at('2027-01-09').kind, 'late');
  assert.equal(at('2027-01-07').kind, '');
  // This cycle's ovulation is unknown once late; the cycle after the overdue period has its own.
  const next = seed('late').prediction.upcoming[0].start;
  assert.ok(!m.cells.some((c) => c.day < next && ['fert', 'poss', 'ov'].includes(c.kind)));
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
  assert.deepEqual(i.lines, ['Luteal phase (est.) · Next period most likely Jan 14 (Jan 11 – 18)']);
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

  const ml = dayInfo(c, D('2027-01-14'));
  assert.equal(ml.title, 'Thu, Jan 14');
  assert.deepEqual(ml.lines, ['Predicted period · most likely start (est.)', 'Could start Jan 11 – 18']);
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
  const i = dayInfo(seed('on_track'), D('2027-02-05'));
  assert.deepEqual(i.lines, ['Luteal phase (est.) · Next period most likely Feb 12']);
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

// ---------- future cycles: predicted start, fertile window, ovulation ----------

// The owner's case: one period logged Dec 15 – 17 from a fresh install, viewed on Dec 17.
// Predicted starts Jan 13 (Jan 6 – 20), Feb 11 (Feb 1 – 21), Mar 12 (Feb 27 – Mar 25), period 5 days.
const OWNER_TODAY = '2026-12-17';
function ownerState(extra = {}) {
  const st = seedState('no_data', OWNER_TODAY, NOW);
  for (const iso of ['2026-12-15', '2026-12-16', '2026-12-17']) st.days[iso] = { flow: 'medium', symptoms: [], moods: [] };
  Object.assign(st.settings, extra);
  return st;
}
const ownerCtx = (st = ownerState(), today = OWNER_TODAY) => ({ state: st, ...predictFromState(st, today) });
const kindsOf = (m) => Object.fromEntries(m.cells.map((c) => [c.iso, c.kind]));

test('calendarMonth two cycles ahead: predicted start stands out, then the estimated fertile window and ovulation', () => {
  const c = ownerCtx();
  const m = calendarMonth(c, '2027-02');
  const k = kindsOf(m);
  assert.equal(k['2027-02-11'], 'pred-ml', 'most likely start of the 2nd predicted period');
  for (const iso of ['2027-02-12', '2027-02-13', '2027-02-14', '2027-02-15']) assert.equal(k[iso], 'pred', iso);
  assert.equal(k['2027-02-10'], '', 'the range is in the panel, not the grid');
  assert.equal(k['2027-02-16'], '', 'possibly fertile is not painted');
  assert.equal(k['2027-02-22'], 'fert');
  assert.equal(k['2027-02-26'], 'fert');
  assert.equal(k['2027-02-27'], 'ov');
  assert.equal(k['2027-02-05'], '');
  assert.ok(!Object.values(k).includes('poss'));
  assert.equal(m.fertile, true, 'fertile note shows');

  const jan = kindsOf(calendarMonth(c, '2027-01'));
  assert.equal(jan['2027-01-13'], 'pred-ml');
  assert.equal(jan['2027-01-06'], '', 'first period: no painted range either');
  assert.deepEqual(Object.keys(jan).filter((d) => jan[d].startsWith('pred')), ['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17']);
  assert.equal(jan['2027-01-24'], 'fert');
  assert.equal(jan['2027-01-29'], 'ov');

  const mar = calendarMonth(c, '2027-03');
  assert.equal(mar.next, null, 'browsing stops at the last predicted period');
  const mk = kindsOf(mar);
  assert.equal(mk['2027-03-12'], 'pred-ml');
  assert.equal(mk['2027-03-28'], 'ov');
  assert.equal(mar.fertile, true);
});

test('predicted days on the grid are exactly the events sent to the phone calendar', async () => {
  const { buildSyncLink } = await import('../src/core/sync.js');
  const cases = [[ownerState(), OWNER_TODAY], [seedState('on_track', TODAY, NOW), TODAY], [seedState('due', TODAY, NOW), TODAY],
    [seedState('late', TODAY, NOW), TODAY]];
  for (const [st, today] of cases) {
    const c = ownerCtx(st, today);
    const noKey = { ...st, settings: { ...st.settings, backupProtection: 'none' } }; // CT0 backup, no key needed
    const { url } = await buildSyncLink(noKey, null, c.prediction, { todayIso: today });
    const { calendar } = JSON.parse(decodeURIComponent(url.slice(url.indexOf('text=') + 5)));
    const sent = new Set(calendar.events.flatMap((e) => {
      const out = [];
      for (let d = D(e.start); d <= D(e.end); d++) out.push(fromDay(d));
      return out;
    }));
    const painted = new Set();
    // From the end of the period in progress (its remaining dotted days aren't a predicted event).
    // Not from today: once overdue, the fixed event starts in the past (release QA I2, M8).
    const from = c.periods.at(-1).start + Math.max(c.prediction.periodLen, 10);
    for (let d = from; d <= c.today + 120; d++) if (['pred-ml', 'pred'].includes(cellKind(d, c))) painted.add(fromDay(d));
    assert.deepEqual([...painted].sort(), [...sent].sort(), `${c.prediction.status} ${today}`);
    for (const e of calendar.events) assert.equal(cellKind(D(e.start), c), 'pred-ml', e.start);
  }
});

// Release QA I3 (controller ruling): while late, only the overdue period shows; later cycles
// (periods, fertile days, ovulation) are hidden until a new period is logged.
test('late: only the overdue period shows, at its fixed most likely date; no fertile band in any cycle', () => {
  const c = seed('late'); // last start Dec 4, 35 days in
  const p = c.prediction;
  assert.equal(p.fertility, null);
  assert.equal(p.upcoming.length, 1);
  assert.equal(fromDay(p.upcoming[0].start), '2027-01-01', 'Dec 4 + 28, the date Today says it was expected');
  assert.equal(cellKind(D('2027-01-01'), c), 'pred-ml');
  assert.equal(cellKind(D(TODAY), c), 'late');
  for (const mo of ['2027-01', '2027-02']) {
    assert.equal(calendarMonth(c, mo).cells.some((x) => ['fert', 'poss', 'ov'].includes(x.kind)), false, mo);
  }
  assert.equal(calendarMonth(c, '2027-02').cells.some((x) => !x.out && x.kind), false);
});

test('irregular history: later periods still show their start, but no fertile days in any cycle', () => {
  const st = seedState('no_data', TODAY, NOW);
  let s = D('2026-04-01');
  for (const len of [35, 48, 29, 62, 40, 33, 55, 38, 0]) {
    for (let i = 0; i < 4; i++) st.days[fromDay(s + i)] = { flow: 'medium', symptoms: [], moods: [] };
    s += len;
  }
  const today = fromDay(s - 38 + 5);
  const c = ownerCtx(st, today);
  assert.equal(c.prediction.label, 'variable');
  const months = [];
  for (let m = calendarMonth(c, today.slice(0, 7)); m; m = m.next && calendarMonth(c, m.next)) months.push(m);
  assert.ok(months.length >= 3);
  assert.ok(months.every((m) => !m.fertile && !m.cells.some((x) => ['fert', 'poss', 'ov'].includes(x.kind))));
  assert.ok(months.some((m) => m.cells.some((x) => x.kind === 'pred-ml' && x.day === c.prediction.upcoming[2].start)));
  const between = c.prediction.upcoming[1].start + c.prediction.periodLen + 1;
  assert.equal(cellKind(between, c), '');
  assert.match(dayInfo(c, between).lines[0], /^Next period most likely \w{3} \d+ \(est\.\)$/, 'no phase name');
});

test('no_prediction and paused: no predicted or fertile days ahead', () => {
  for (const name of ['no_prediction', 'paused']) {
    const c = seed(name);
    for (const mo of ['2027-01', '2027-02']) {
      const m = calendarMonth(c, mo);
      assert.ok(m.cells.every((x) => !['pred', 'pred-ml', 'fert', 'poss', 'ov', 'late'].includes(x.kind)), `${name} ${mo}`);
      assert.equal(m.fertile, false);
    }
  }
});

test('cell precedence: logged > spotting > predicted start > predicted > ovulation > fertile', async () => {
  const { dayKind } = await import('../src/ui/home-model.js');
  const X = D('2027-03-10');
  const prediction = (over) => ({
    status: 'on_track', periodLen: 5, fertility: null, phase: null,
    upcoming: [{ start: X - 40, earliest: X - 42, latest: X - 38, length: 5, fertility: null }, ...over],
  });
  const ctx = (days, up, fertility = null) => ({
    state: { days }, today: D(TODAY), periods: [{ start: D('2026-12-17'), end: D('2026-12-21') }],
    prediction: { ...prediction(up), fertility },
  });
  const win = (ov) => ({ ovulation: ov, likely: [ov - 5, ov], possible: [ov - 9, ov + 4] });
  const startAt = { start: X, earliest: X - 6, latest: X + 6, length: 5, fertility: null };
  const spanOver = { start: X - 2, earliest: X - 8, latest: X + 4, length: 5, fertility: null }; // X is its day 3
  const f = { days: {} }; // no logged days
  assert.equal(cellKind(X, ctx({ [fromDay(X)]: { flow: 'heavy' } }, [startAt])), 'logged');
  assert.equal(cellKind(X, ctx({ [fromDay(X)]: { flow: 'spotting' } }, [startAt])), 'spot');
  assert.equal(dayKind(X, ctx(f.days, [spanOver, startAt])), 'pred-ml', 'a start beats another period\'s span');
  assert.equal(dayKind(X, ctx(f.days, [spanOver], win(X))), 'pred', 'predicted beats ovulation');
  assert.equal(dayKind(X, ctx(f.days, [{ ...spanOver, start: X - 30, fertility: win(X + 2) }], win(X))), 'ov', 'ovulation beats another window\'s fertile day');
  assert.equal(dayKind(X, ctx(f.days, [{ ...spanOver, start: X - 30, fertility: win(X + 8) }], win(X + 2))), 'fert', 'fertile beats possible');
  assert.equal(dayKind(X, ctx(f.days, [{ ...spanOver, start: X - 30, fertility: win(X + 9) }])), '', 'possible band is not painted');
});

test('dayInfo for predicted days: most likely start, day N, and the range when the grid does not show it', () => {
  const c = ownerCtx();
  const ml = dayInfo(c, D('2027-02-11'));
  assert.deepEqual(ml.lines, ['Predicted period · most likely start (est.)', 'Could start Feb 1 – 21. Later dates are less certain.']);
  const d3 = dayInfo(c, D('2027-02-13'));
  assert.deepEqual(d3.lines, ['Predicted period · day 3 (est.)', 'Could start Feb 1 – 21. Later dates are less certain.']);
  const first = dayInfo(c, D('2027-01-13'));
  assert.deepEqual(first.lines, ['Predicted period · most likely start (est.)', 'Could start Jan 6 – 20']);
  const early = dayInfo(c, D('2027-01-10')); // inside the range, before the likely start: unpainted, said in words
  assert.equal(cellKind(D('2027-01-10'), c), '');
  assert.deepEqual(early.lines, ['Luteal phase (est.) · Next period most likely Jan 13 (Jan 6 – 20)']);
  const poss = dayInfo(c, D('2027-02-16')); // unpainted day in the possible band
  assert.deepEqual(poss.lines, ['Possibly fertile (est.)']);
  assert.equal(poss.fertileNote, true);
  const cur = dayInfo(c, D('2026-12-18')); // rest of the period in progress
  assert.deepEqual(cur.lines, ['Predicted period · day 4 (est.)']);
  assert.equal(ml.fertileNote, false);
});

test('dayInfo for future cycles: fertile days and phases are estimates', () => {
  const c = ownerCtx();
  const ov = dayInfo(c, D('2027-02-27'));
  assert.deepEqual(ov.lines, ['Ovulation (est.)']);
  assert.equal(ov.fertileNote, true);
  assert.deepEqual(dayInfo(c, D('2027-02-08')).lines, ['Luteal phase (est.) · Next period most likely Feb 11']);
  const r = seed('on_track'); // regular: period Feb 12 – 16, possibly fertile from Feb 18
  assert.equal(cellKind(D('2027-02-17'), r), '');
  assert.deepEqual(dayInfo(r, D('2027-02-17')).lines, ['Follicular phase (est.) · Next period most likely Mar 12']);
  assert.deepEqual(dayInfo(c, D('2027-03-09')).lines, ['Luteal phase (est.) · Next period most likely Mar 12']);
});
