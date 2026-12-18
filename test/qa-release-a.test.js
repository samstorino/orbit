// Release QA (build @ e71f993) Task A repros: C1, I1, I2, I3 + M8, I4. Each test replays a QA
// journey at the state level (the same days the real UI writes) and checks every surface the
// ruling names: Today, the week strip, the Calendar grid and panel, and the sync payload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeModel, dayKind, weekStrip } from '../src/ui/home-model.js';
import { calendarMonth, dayInfo, togglePeriodDay, closeEditedRuns } from '../src/ui/calendar-model.js';
import { predictFromState } from '../src/ui/model.js';
import { buildSyncLink, applySyncResult } from '../src/core/sync.js';
import { endDateProblem, startPeriod, buildPeriods } from '../src/core/periods.js';
import { toDay, fromDay, addDays } from '../src/core/dates.js';

const D = toDay;
const flow = (f = 'medium', extra = {}) => ({ flow: f, symptoms: [], moods: [], ...extra });
const mkState = (days = {}, settings = {}) => ({
  v: 1, days, answers: {},
  settings: { eventName: 'Period (est.)', alert: '1 day before', horizon: 3, factors: [], ...settings },
  sync: {},
});
const ctxAt = (state, iso) => ({ state, ...predictFromState(state, iso) });
const home = (state, iso) => homeModel(ctxAt(state, iso), { now: Date.parse(`${iso}T12:00:00`) });
const acts = (m) => m.circle.actions.map((a) => a.act);
const kindOf = (state, todayIso, iso) => dayKind(D(iso), ctxAt(state, todayIso));
const PREFIX = 'shortcuts://run-shortcut?name=Orbit%20Sync&input=text&text=';
const decode = (url) => JSON.parse(decodeURIComponent(url.slice(PREFIX.length)));

// ---------- C1: logging a flow level on day 2 must not end the period ----------

// Journey A: "Not sure" onboarding (no usual lengths), Jan 10 Started today, Jan 11 Heavy + tags.
const c1Days = () => ({
  ...startPeriod({}, '2027-01-10'),
  '2027-01-11': flow('heavy', { symptoms: ['Cramps', 'Tired'], moods: ['Low'], note: 'rough' }),
});

test('C1: day 4 after logging Heavy on day 2 is still the period (end buttons, painted days)', () => {
  const s = mkState(c1Days());
  for (const iso of ['2027-01-13', '2027-01-14']) {
    const m = home(s, iso);
    assert.equal(m.circle.kicker, 'Period', iso);
    assert.equal(m.circle.big, `Day ${D(iso) - D('2027-01-10') + 1}`, iso);
    assert.deepEqual(acts(m), ['endToday', 'endOther'], iso);
    assert.ok(!m.cards.some((c) => /Fertile|Follicular/.test(c.title)), `${iso}: no fertile/follicular card`);
  }
  const ctx = ctxAt(s, '2027-01-13');
  assert.equal(ctx.prediction.periodLen, 5, 'the running period is not a 2-day sample');
  assert.equal(kindOf(s, '2027-01-13', '2027-01-12'), 'logged', 'unlogged past day of the running period');
  assert.equal(kindOf(s, '2027-01-13', '2027-01-13'), 'logged', 'today');
  assert.equal(kindOf(s, '2027-01-13', '2027-01-14'), 'pred', 'rest of the usual length');
  assert.equal(kindOf(s, '2027-01-13', '2027-01-15'), '');
});

test('C1: a never-ended period with a short logged run is closed at the usual length, estimated, not a sample', () => {
  const s = mkState(c1Days());
  const ctx = ctxAt(s, '2027-01-20');
  assert.equal(ctx.prediction.inProgress, false);
  assert.equal(ctx.prediction.periodLen, 5);
  assert.deepEqual(ctx.prediction.estimatedEnds, [{ start: D('2027-01-10'), end: D('2027-01-14') }]);
  for (const iso of ['2027-01-12', '2027-01-13', '2027-01-14']) assert.equal(kindOf(s, '2027-01-20', iso), 'logged', iso);
  assert.equal(kindOf(s, '2027-01-20', '2027-01-15'), '');
  assert.match(dayInfo(ctx, D('2027-01-13')).lines[0], /estimated/i);
  // The next period: the Jan run still isn't a sample, so the length stays at the prior.
  const s2 = mkState({ ...c1Days(), ...startPeriod({}, '2027-02-07') });
  assert.equal(predictFromState(s2, '2027-02-20').prediction.periodLen, 5);
});

// ---------- I1: end buttons for the whole window, painted days, estimated end ----------

test('I1: start-only period keeps the end buttons through usual length + 2 and paints start..today', () => {
  const s = mkState(startPeriod({}, '2027-02-07'));
  const m11 = home(s, '2027-02-11');
  assert.equal(m11.circle.big, 'Day 5');
  for (const iso of ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11']) {
    assert.equal(kindOf(s, '2027-02-11', iso), 'logged', iso);
  }
  for (const iso of ['2027-02-12', '2027-02-13']) {
    const m = home(s, iso);
    assert.deepEqual(acts(m), ['endToday', 'endOther'], `${iso}: inside the end window`);
    const periodLen = predictFromState(s, iso).prediction.periodLen;
    assert.equal(endDateProblem(s.days, iso, { periodLen, todayIso: iso }), null, `${iso}: and the end logic accepts it`);
  }
  assert.notDeepEqual(acts(home(s, '2027-02-14')), ['endToday', 'endOther'], 'day 8 is past the window');
  // Never ended: closed at start + usual length − 1 (Feb 7–11), estimated, not a 1-day period.
  const after = ctxAt(s, '2027-02-20');
  assert.deepEqual(after.prediction.estimatedEnds, [{ start: D('2027-02-07'), end: D('2027-02-11') }]);
  assert.equal(after.prediction.periodLen, 5);
});

test('I1: "Started another day" (Apr 5) shows today (Apr 6) as a period day', () => {
  const s = mkState(startPeriod({}, '2027-04-05'));
  assert.equal(kindOf(s, '2027-04-06', '2027-04-06'), 'logged');
  assert.equal(calendarMonth(ctxAt(s, '2027-04-06'), '2027-04').cells.find((c) => c.iso === '2027-04-06').kind, 'logged');
});

test('I1: an ended period is a sample; an in-progress one is not', () => {
  // Ended via the end marker (what "Period ended today" writes): counts at once.
  const days = { ...startPeriod({}, '2027-01-10'), '2027-01-11': flow(), '2027-01-12': flow('light', { periodEnd: true }) };
  const p = predictFromState(mkState(days), '2027-01-12').prediction;
  assert.equal(p.inProgress, false);
  assert.equal(p.periodLen, Math.round((2 * 4.5 + 3) / 3)); // 4
});

// ---------- I2: one fixed most-likely date, clipped range, same on every surface ----------

const i2State = () => mkState({ ...startPeriod({}, '2027-01-10'), '2027-01-11': flow(), '2027-01-12': flow(), '2027-01-13': flow(), '2027-01-14': flow('light', { periodEnd: true }) },
  { typicalLength: 29 });

test('I2: most likely date and countdown stay fixed before the due date; range never starts before today', () => {
  const s = i2State();
  const due = D('2027-01-10') + 29;
  for (let t = D('2027-01-15'); t < due; t++) {
    const iso = fromDay(t);
    const ctx = ctxAt(s, iso);
    const u = ctx.prediction.upcoming[0];
    assert.equal(u.start, due, `${iso}: most likely`);
    assert.ok(u.earliest >= t, `${iso}: range starts ${fromDay(u.earliest)}`);
    const m = homeModel(ctx, { now: Date.parse(`${iso}T12:00:00`) });
    assert.equal(m.circle.big, `${due - t} day${due - t === 1 ? '' : 's'}`, iso);
    assert.match(m.circle.lines[0], /Mon, Feb 8/, iso);
    const later = ctx.prediction.upcoming.slice(1).map((x) => x.start);
    assert.deepEqual(later, ctxAt(s, '2027-01-15').prediction.upcoming.slice(1).map((x) => x.start), `${iso}: later starts fixed`);
  }
});

test('I2: once due, Today, the week strip and the Calendar panel use the same date and range', () => {
  const s = i2State();
  for (const iso of ['2027-02-08', '2027-02-10', '2027-02-12']) {
    const ctx = ctxAt(s, iso);
    assert.equal(ctx.prediction.status, 'due', iso);
    const u = ctx.prediction.upcoming[0];
    assert.equal(u.start, D('2027-02-08'), `${iso}: fixed`);
    assert.equal(u.earliest, D(iso), `${iso}: clipped to today`);
    const m = homeModel(ctx, { now: Date.parse(`${iso}T12:00:00`) });
    const range = `${m.circle.lines[1]}`;
    const panel = dayInfo(ctx, D(iso)).lines.join(' ');
    const want = /(\w{3} \d+(?: – (?:\w{3} )?\d+)?)\b/;
    assert.equal(range.match(want)[1], panel.match(want)[1], `${iso}: Today "${range}" vs Calendar "${panel}"`);
    // Week strip and calendar grid agree with dayKind (one source).
    const cal = calendarMonth(ctx, '2027-02');
    for (const w of weekStrip(ctx)) {
      const cell = cal.cells.find((c) => c.day === w.day);
      if (cell) assert.equal(cell.kind, w.kind, fromDay(w.day));
    }
  }
});

// ---------- I3 + M8: while overdue, only the overdue period is shown and synced ----------

const regularDays = (starts, len = 5) => {
  const days = {};
  for (const st of starts) for (let i = 0; i < len; i++) days[addDays(st, i)] = flow('medium', i === len - 1 ? { periodEnd: true } : {});
  return days;
};
const C_STARTS = ['2026-07-17', '2026-08-14', '2026-09-11', '2026-10-09', '2026-11-06', '2026-12-04', '2027-01-01'];

test('I3: while late, no later cycle (period, fertile, ovulation) is painted', () => {
  const s = mkState(regularDays(C_STARTS));
  for (const iso of ['2027-02-03', '2027-02-06']) {
    const ctx = ctxAt(s, iso);
    assert.equal(ctx.prediction.status, 'late', iso);
    assert.equal(ctx.prediction.upcoming.length, 1, `${iso}: only the overdue period`);
    for (const month of ['2027-02', '2027-03']) {
      const cal = calendarMonth(ctx, month);
      const bad = cal.cells.filter((c) => !c.out && c.day > ctx.today && ['fert', 'ov', 'pred', 'pred-ml'].includes(c.kind));
      assert.deepEqual(bad.map((c) => `${c.iso}:${c.kind}`), [], `${iso} ${month}`);
    }
  }
});

test('I3: while due and past the most likely date, later cycles are hidden too', () => {
  const s = mkState(regularDays(C_STARTS));
  const ctx = ctxAt(s, '2027-01-30'); // d 29 > due 28, within the range → due
  assert.equal(ctx.prediction.status, 'due');
  assert.equal(ctx.prediction.overdue, true);
  assert.equal(ctx.prediction.upcoming.length, 1);
  assert.equal(ctx.prediction.upcoming[0].fertility, null, 'no fertile window for the cycle after the overdue period');
  const onDue = ctxAt(s, '2027-01-29');
  assert.equal(onDue.prediction.overdue, false, 'the most likely day itself is not past');
  assert.equal(onDue.prediction.upcoming.length, 3);
});

test('M8: Shortcut sync while overdue keeps the first event fixed and sends no later events', async () => {
  let state = mkState(regularDays(C_STARTS), { syncMode: 'shortcut', backupProtection: 'none' });
  let phone = [];
  const firstStarts = new Set();
  for (let t = D('2027-01-20'); t <= D('2027-02-12'); t++) {
    const iso = fromDay(t);
    const { prediction } = predictFromState(state, iso);
    const r = await buildSyncLink(state, null, prediction, { todayIso: iso });
    const sent = decode(r.url).calendar.events;
    phone = phone.filter((e) => e.start < iso).concat(sent);
    state = applySyncResult(state, r, `${iso}T09:00:00.000Z`);
    if (prediction.overdue) {
      assert.ok(sent.every((e) => e.start < '2027-02-20'), `${iso}: no later cycles sent: ${JSON.stringify(sent)}`);
    }
    const current = phone.filter((e) => e.start >= '2027-01-20' && e.start < '2027-02-20');
    assert.equal(current.length, 1, `${iso}: one event for the current cycle: ${JSON.stringify(phone)}`);
    firstStarts.add(current[0].start);
  }
  assert.deepEqual([...firstStarts], ['2027-01-29'], 'the overdue event never moves');
});

test('M8: an overdue cycle synced for the first time sends the fixed overdue event once', async () => {
  const state = mkState(regularDays(C_STARTS), { syncMode: 'shortcut', backupProtection: 'none' });
  const { prediction } = predictFromState(state, '2027-02-03');
  const r = await buildSyncLink(state, null, prediction, { todayIso: '2027-02-03' });
  assert.deepEqual(decode(r.url).calendar.events, [{ start: '2027-01-29', end: '2027-02-02' }]);
  const r2 = await buildSyncLink(applySyncResult(state, r, '2027-02-03T09:00:00.000Z'), null, prediction, { todayIso: '2027-02-04' });
  assert.deepEqual(decode(r2.url).calendar.events, [], 'kept by the phone: not sent again');
});

// ---------- I4: back-filled history is not evidence for doctor warnings ----------

const eDays = () => regularDays(['2026-10-17', '2026-11-15', '2026-12-15'], 4);

test('I4: back-filling one old period through Edit period dates produces no doctor warning', () => {
  let days = eDays();
  for (const iso of ['2025-01-10', '2025-01-11', '2025-01-12', '2025-01-13']) days = togglePeriodDay(days, iso).days;
  days = closeEditedRuns(eDays(), days, '2026-12-17');
  const s = mkState(days);
  const ctx = ctxAt(s, '2026-12-17');
  const ids = ctx.prediction.flags.map((f) => f.id);
  assert.ok(!ids.includes('gap_90'), ids.join());
  assert.ok(!ids.includes('cycle_length'), ids.join());
  const m = homeModel(ctx, { now: Date.parse('2026-12-17T12:00:00') });
  assert.ok(!m.cards.some((c) => c.title === 'Worth knowing'), JSON.stringify(m.cards));
  // The long gap gets the usual missed-log question instead.
  assert.ok(ctx.prediction.prompts.some((q) => q.type === 'missed_log?' && q.cycleStart === D('2025-01-10')));
  // The back-filled run was ended where the user marked it, so it is a 4-day period, not estimated.
  assert.ok(buildPeriods(days).periods[0].closed);
  assert.deepEqual(ctx.prediction.estimatedEnds, []);
});

test('I4: a confirmed long gap ("No, it really was that long") does fire the 90-day warning', () => {
  const days = { ...eDays(), ...regularDays(['2026-06-01'], 4) };
  const s = mkState(days);
  assert.ok(!ctxAt(s, '2026-12-17').prediction.flags.some((f) => f.id === 'gap_90'));
  s.answers = { '2026-06-01': 'confirmedReal' };
  assert.ok(ctxAt(s, '2026-12-17').prediction.flags.some((f) => f.id === 'gap_90'));
});

test('I4: fewer than 8 periods a year needs a year of continuous tracking (no unconfirmed long gap)', () => {
  // Regular since July, plus one period back in Oct 2025: the gap between is unconfirmed.
  const starts = ['2025-10-01', '2026-07-17', '2026-08-14', '2026-09-11', '2026-10-09', '2026-11-06', '2026-12-04'];
  const s = mkState(regularDays(starts, 4));
  assert.ok(!ctxAt(s, '2026-12-17').prediction.flags.some((f) => f.id === 'cycle_length'));
  // Confirmed real: now it is evidence (6 periods in a tracked year).
  s.answers = { '2025-10-01': 'confirmedReal' };
  assert.ok(ctxAt(s, '2026-12-17').prediction.flags.some((f) => f.id === 'cycle_length'));
});

test('closeEditedRuns: ends finished runs the user touched; leaves start-only, ongoing and untouched runs open', () => {
  const before = { ...startPeriod({}, '2026-11-01'), '2026-11-02': flow() };
  let after = { ...before };
  for (const iso of ['2026-10-01', '2026-10-02', '2026-10-03']) after = togglePeriodDay(after, iso).days; // finished
  after = togglePeriodDay(after, '2026-09-01').days; // start-only
  for (const iso of ['2026-12-15', '2026-12-16']) after = togglePeriodDay(after, iso).days; // may be ongoing
  const out = closeEditedRuns(before, after, '2026-12-17');
  assert.equal(out['2026-10-03'].periodEnd, true);
  assert.equal(out['2026-09-01'].periodEnd, undefined);
  assert.equal(out['2026-12-16'].periodEnd, undefined);
  assert.equal(out['2026-11-02'].periodEnd, undefined, 'untouched');
  assert.equal(closeEditedRuns(before, before, '2026-12-17'), before);
});

test('C1/I1: a never-ended run that reached the usual length ends at its last flow day and is a sample', () => {
  const days = {};
  for (let i = 0; i < 6; i++) days[addDays('2026-11-01', i)] = flow();
  const p = predictFromState(mkState(days), '2026-11-20').prediction;
  assert.deepEqual(p.estimatedEnds, []);
  assert.equal(p.periodLen, Math.round((2 * 4.5 + 6) / 3)); // 5
  assert.equal(kindOf(mkState(days), '2026-11-20', '2026-11-07'), '');
});

test('phase and Today after the end window: the period view ends, estimated days stay painted', () => {
  const s = mkState(startPeriod({}, '2027-02-07'));
  const m = home(s, '2027-02-14');
  assert.notEqual(m.circle.kicker, 'Period');
  assert.equal(predictFromState(s, '2027-02-14').prediction.phase, 'follicular');
});
