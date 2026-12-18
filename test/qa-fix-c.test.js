// Release QA re-run (ab155c5) minors N1–N4, controller rulings in qa-fix-C-brief.md.
// N5 and the edit-mode spill-over fix are UI wiring (home.js, calendar.js), checked in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeModel, dayKind, weekStrip } from '../src/ui/home-model.js';
import { calendarMonth, dayInfo } from '../src/ui/calendar-model.js';
import { predictFromState } from '../src/ui/model.js';
import { seedState, SEEDS } from '../src/ui/dev-seed.js';
import { startPeriod, endPeriod, buildPeriods } from '../src/core/periods.js';
import { addMissedStart, addMissedPeriod } from '../src/ui/onboarding-model.js';
import { toDay, fromDay, addDays } from '../src/core/dates.js';

const D = toDay;
const flow = (f = 'medium') => ({ flow: f, symptoms: [], moods: [] });
const mkState = (days = {}, settings = {}) => ({
  v: 1, days, answers: {},
  settings: { eventName: 'Period (est.)', alert: '1 day before', horizon: 3, factors: [], typicalPeriodLength: 5, ...settings },
  sync: {},
});
const ctxAt = (state, iso) => ({ state, ...predictFromState(state, iso) });
const home = (state, iso) => homeModel(ctxAt(state, iso), { now: Date.parse(`${iso}T12:00:00`) });
const kindOf = (state, todayIso, iso) => dayKind(D(iso), ctxAt(state, todayIso));
const calKind = (state, todayIso, iso) => calendarMonth(ctxAt(state, todayIso), iso.slice(0, 7)).cells.find((c) => c.iso === iso).kind;
const stripKind = (state, todayIso, iso) => weekStrip(ctxAt(state, todayIso)).find((w) => w.day === D(iso))?.kind;
const HINT = 'Still bleeding? Log today, or tap Period ended today.';

// ---------- N1: grace days of an open period ----------

test('N1: start-only period, grace days 6 and 7 with nothing logged: today is predicted (dotted), hero hints', () => {
  const s = mkState(startPeriod({}, '2026-12-10'));
  for (const today of ['2026-12-15', '2026-12-16']) {
    const m = home(s, today);
    assert.equal(m.circle.kicker, 'Period', today);
    assert.equal(m.circle.big, `Day ${D(today) - D('2026-12-10') + 1}`, today);
    assert.ok(m.circle.lines.includes(HINT), `${today}: hint line`);
    assert.equal(kindOf(s, today, today), 'pred', `${today}: today dotted`);
    assert.equal(calKind(s, today, today), 'pred', `${today}: calendar agrees`);
    assert.equal(stripKind(s, today, today), 'pred', `${today}: week strip agrees`);
    // The usual length stays solid (it becomes the estimated period); grace days before today dotted.
    for (let d = D('2026-12-10'); d <= D('2026-12-14'); d++) assert.equal(kindOf(s, today, fromDay(d)), 'logged');
    assert.equal(kindOf(s, today, '2026-12-17'), '', `${today}: nothing past the window`);
  }
  assert.equal(kindOf(s, '2026-12-16', '2026-12-15'), 'pred', 'yesterday (grace, unlogged) stays dotted');
  // Day 5: inside the usual length, no hint.
  assert.ok(!home(s, '2026-12-14').circle.lines.includes(HINT));
  // Day 8: closed at the usual length, grace days not painted.
  assert.equal(kindOf(s, '2026-12-17', '2026-12-15'), '');
  assert.equal(kindOf(s, '2026-12-17', '2026-12-14'), 'logged');
});

test('N1: flow logged on a grace day paints it solid and drops the hint', () => {
  const s = mkState({ ...startPeriod({}, '2026-12-10'), '2026-12-15': flow('light') });
  const m = home(s, '2026-12-15');
  assert.equal(m.circle.kicker, 'Period');
  assert.ok(!m.circle.lines.includes(HINT));
  assert.equal(kindOf(s, '2026-12-15', '2026-12-15'), 'logged');
});

test('N1: the calendar panel for an unlogged grace day says it is not logged', () => {
  const s = mkState(startPeriod({}, '2026-12-10'));
  const info = dayInfo(ctxAt(s, '2026-12-15'), D('2026-12-15'));
  assert.match(info.lines[0], /^Period · day 6\? Nothing logged yet\.$/);
});

// ---------- N2: open multi-day run ----------

test('N2: flow Dec 10–12, never ended: days after the last flow day are dotted, never solid', () => {
  const s = mkState({ '2026-12-10': flow(), '2026-12-11': flow(), '2026-12-12': flow('light') });
  for (const today of ['2026-12-13', '2026-12-14']) {
    for (const iso of ['2026-12-10', '2026-12-11', '2026-12-12']) assert.equal(kindOf(s, today, iso), 'logged', `${today} ${iso}`);
    assert.equal(kindOf(s, today, '2026-12-13'), 'pred', `${today}: Dec 13`);
    assert.equal(kindOf(s, today, '2026-12-14'), 'pred', `${today}: Dec 14`);
    assert.equal(calKind(s, today, today), 'pred');
    assert.equal(stripKind(s, today, today), 'pred');
    assert.equal(home(s, today).circle.kicker, 'Period');
  }
  // Grace day: hint line too.
  assert.ok(home(s, '2026-12-15').circle.lines.includes(HINT));
  // Closed on Dec 17 at the last flow day: nothing solid disappears.
  for (const iso of ['2026-12-10', '2026-12-11', '2026-12-12']) assert.equal(kindOf(s, '2026-12-17', iso), 'logged');
  assert.equal(kindOf(s, '2026-12-17', '2026-12-13'), '');
});

test('N2: an unlogged gap day before the last flow day stays solid (it is part of the period)', () => {
  const s = mkState({ '2026-12-10': flow(), '2026-12-12': flow() });
  assert.equal(kindOf(s, '2026-12-13', '2026-12-11'), 'logged');
  assert.equal(kindOf(s, '2026-12-13', '2026-12-13'), 'pred');
});

test('N2: start-only run keeps start..today solid and the rest of the usual length dotted', () => {
  const s = mkState(startPeriod({}, '2026-12-10'));
  for (const iso of ['2026-12-10', '2026-12-11', '2026-12-12']) assert.equal(kindOf(s, '2026-12-12', iso), 'logged');
  assert.equal(kindOf(s, '2026-12-12', '2026-12-13'), 'pred');
  assert.equal(kindOf(s, '2026-12-12', '2026-12-14'), 'pred');
});

test('N2: ending the period with the button still fills the days (unchanged)', () => {
  const s = mkState({ '2026-12-10': flow(), '2026-12-11': flow() });
  const days = endPeriod(s.days, '2026-12-13', { periodLen: 5 });
  const e = mkState(days);
  assert.equal(kindOf(e, '2026-12-13', '2026-12-12'), 'logged');
  assert.equal(kindOf(e, '2026-12-13', '2026-12-13'), 'logged');
});

// ---------- N3: range copy ----------

// Regular 28-day cycles; walk the due days of the next one.
function dueDays() {
  const days = {};
  for (const start of ['2026-08-01', '2026-08-29', '2026-09-26', '2026-10-24', '2026-11-21']) {
    for (let i = 0; i < 5; i++) days[addDays(start, i)] = flow();
    days[addDays(start, 4)].periodEnd = true;
  }
  return mkState(days);
}

test('N3: due copy names the end of the range, and the last day says so', () => {
  const s = dueDays();
  let sawLast = false, sawUntil = false;
  for (let d = D('2026-12-12'); d <= D('2026-12-31'); d++) {
    const iso = fromDay(d);
    const ctx = ctxAt(s, iso);
    if (ctx.prediction.status !== 'due') continue;
    const u = ctx.prediction.upcoming[0];
    const line = homeModel(ctx).circle.lines[1];
    if (u.latest === d) {
      sawLast = true;
      assert.equal(line, 'Today is the last day of your usual range.', iso);
    } else {
      sawUntil = true;
      assert.match(line, /^Still within your usual range \(until <span class="nw">\w{3} \d+<\/span>\)\.$/, iso);
    }
  }
  assert.ok(sawLast && sawUntil, 'both variants exercised');
});

test('N3: one-day ranges elsewhere read as a single date', () => {
  const s = dueDays();
  for (let d = D('2026-12-12'); d <= D('2026-12-31'); d++) {
    const ctx = ctxAt(s, fromDay(d));
    if (ctx.prediction.status !== 'due') continue;
    const u = ctx.prediction.upcoming[0];
    if (u.latest !== d) continue;
    const json = JSON.stringify([homeModel(ctx), dayInfo(ctx, d), dayInfo(ctx, d + 1)]);
    assert.doesNotMatch(json, /(\w{3} \d+) – \1\b/);
    assert.doesNotMatch(json, /\(\w{3} \d+\)/, 'no bare one-date parenthetical');
  }
});

// ---------- N4: never stack "Long cycle" and the doctor card ----------

test('N4: after "No, it\'s just a long cycle", the doctor card replaces the acknowledgment', () => {
  const TODAY = '2027-01-08';
  const state = seedState('very_late', TODAY, new Date(`${TODAY}T12:00:00`));
  const start = fromDay(predictFromState(state, TODAY).periods.at(-1).start);
  for (const answer of ['confirmedReal', 'excluded']) {
    const s = { ...state, answers: { ...state.answers, [start]: answer } };
    const vl = home(s, TODAY);
    assert.ok(vl.cards.some((c) => c.title === 'Long cycle'), `${answer}: ack while very late`);
    for (const later of [addDays(TODAY, 15), addDays(TODAY, 45)]) {
      const ctx = ctxAt(s, later);
      assert.ok(['long_gap', 'no_prediction'].includes(ctx.prediction.status), later);
      const m = homeModel(ctx, { now: Date.parse(`${later}T12:00:00`) });
      assert.ok(m.cards.some((c) => /doctor/.test(c.text)), `${answer} ${later}: doctor card`);
      assert.ok(!m.cards.some((c) => c.title === 'Long cycle'), `${answer} ${later}: no ack`);
    }
  }
});

test('N4: doctor cards carry doctor: true, and only they do (the ack filter reads the field)', () => {
  const TODAY = '2027-01-08';
  for (const name of SEEDS) {
    const state = seedState(name, TODAY, new Date(`${TODAY}T12:00:00`));
    for (const c of home(state, TODAY).cards) {
      assert.equal(Boolean(c.doctor), /doctor|clinician/.test(c.text), `${name}: ${c.title}`);
    }
  }
  const s = seedState('long_gap', TODAY, new Date(`${TODAY}T12:00:00`));
  const m = home(s, TODAY);
  assert.ok(m.cards.some((c) => c.doctor === true && c.title === 'Worth knowing'));
  // A nudge flag card is a doctor card too: it alone hides the ack (very late + irregular nudge).
  const ctx = ctxAt(seedState('very_late', TODAY, new Date(`${TODAY}T12:00:00`)), TODAY);
  const start = fromDay(ctx.periods.at(-1).start);
  ctx.state = { ...ctx.state, answers: { ...ctx.state.answers, [start]: 'confirmedReal' } };
  ctx.prediction = { ...ctx.prediction, flags: [...(ctx.prediction.flags ?? []), { id: 'irregular_17', severity: 'nudge', text: 'Your cycle length has varied.' }] };
  const cards = homeModel(ctx).cards;
  assert.ok(cards.some((c) => c.flag === 'irregular_17' && c.doctor));
  assert.ok(!cards.some((c) => c.title === 'Long cycle'), 'flag doctor card replaces the ack even without the word "doctor"');
});

// ---------- N5 fix round 1: the missed start must make a new period ----------

// Review repro (adj.mjs): three 5-day periods, then a never-ended 9-day period Oct 24 – Nov 1.
function longOpenDays() {
  const days = {};
  for (const s of ['2026-08-01', '2026-08-29', '2026-09-26']) for (let i = 0; i < 5; i++) days[addDays(s, i)] = flow();
  for (let i = 0; i < 9; i++) days[addDays('2026-10-24', i)] = flow();
  return days;
}

test('N5: the open-cycle prompt starts after the merge gap of a long last period', () => {
  const s = mkState(longOpenDays());
  const p = home(s, '2027-01-05').prompts.find((x) => x.open);
  // cycleStart + 10 = Nov 3 would merge into the run ending Nov 1; first day that can't is Nov 4.
  assert.equal(p.minIso, '2026-11-04');
  // A normal period: min stays cycleStart + 10.
  const t = mkState({ ...longOpenDays() });
  for (let i = 5; i < 9; i++) delete t.days[addDays('2026-10-24', i)];
  assert.equal(home(t, '2027-01-05').prompts.find((x) => x.open).minIso, '2026-11-03');
});

test('N5: addMissedStart saves a start only when it makes a new period', () => {
  const days = longOpenDays();
  const n = buildPeriods(days).periods.length;
  // Normal case: a new start-only period, flow 'unspecified'.
  const ok = addMissedStart(days, '2026-11-20', { todayIso: '2027-01-05' });
  assert.equal(ok.problem, null);
  assert.equal(ok.days['2026-11-20'].flow, 'unspecified');
  assert.equal(buildPeriods(ok.days).periods.length, n + 1);
  // Adjacent: would join the period that ends Nov 1.
  const adj = addMissedStart(days, '2026-11-03', { todayIso: '2027-01-05' });
  assert.equal(adj.problem, 'joins');
  assert.equal(adj.days, days, 'nothing saved');
  // Already a period day.
  const dup = addMissedStart(days, '2026-10-30', { todayIso: '2027-01-05' });
  assert.equal(dup.problem, 'already');
  assert.equal(dup.days, days);
  // Future.
  const fut = addMissedStart(days, '2027-01-06', { todayIso: '2027-01-05' });
  assert.equal(fut.problem, 'future');
  assert.equal(fut.days, days);
  // Spotting on the day is kept as a period start (startPeriod upgrades it).
  const sp = { ...days, '2026-11-20': flow('spotting') };
  assert.equal(addMissedStart(sp, '2026-11-20', { todayIso: '2027-01-05' }).problem, null);
});

// ---------- Past gap "Add the missed period": the filled period must stay separate ----------

// Two periods 120 days apart (a past gap), then a recent one; usual length 9 (filled length).
function pastGapState(len = 9) {
  const days = {};
  for (const s of ['2026-03-01', '2026-06-29', '2026-07-27']) {
    for (let i = 0; i < 5; i++) days[addDays(s, i)] = flow();
    days[addDays(s, 4)].periodEnd = true;
  }
  return mkState(days, { typicalPeriodLength: len });
}

test('past gap prompt: the latest date leaves MIN_GAP_DAYS after the filled period', () => {
  const s = pastGapState(9);
  const p = home(s, '2026-08-10').prompts.find((x) => x.type === 'missed_log?' && !x.open);
  assert.ok(p, 'past-gap prompt shown');
  // next start Jun 29; a 9-day fill from Jun 18 ends Jun 26, 3 days before. Jun 19 would end Jun 27.
  assert.equal(p.maxIso, '2026-06-18');
  const short = home(pastGapState(5), '2026-08-10').prompts.find((x) => x.type === 'missed_log?' && !x.open);
  assert.equal(short.maxIso, '2026-06-19', 'a 5-day fill keeps the usual next.start − 10');
});

test('addMissedPeriod: adds a separate filled period, refuses ones that would touch a neighbor', () => {
  const s = pastGapState(9);
  const opts = { periodLen: 9, todayIso: '2026-08-10' };
  const n = buildPeriods(s.days).periods.length;
  const ok = addMissedPeriod(s.days, '2026-05-01', opts);
  assert.equal(ok.problem, null);
  assert.equal(buildPeriods(ok.days).periods.length, n + 1);
  assert.equal(ok.days['2026-05-09'].flow, 'unspecified');
  // Fill would end Jun 27, 2 days before Jun 29 (kept apart only by its end marker): refused.
  const late = addMissedPeriod(s.days, '2026-06-19', opts);
  assert.equal(late.problem, 'joins');
  assert.equal(late.days, s.days);
  // Too close after the previous period.
  assert.equal(addMissedPeriod(s.days, '2026-03-07', opts).problem, 'joins');
  assert.equal(addMissedPeriod(s.days, '2026-03-03', opts).problem, 'already');
  assert.equal(addMissedPeriod(s.days, '2026-08-11', opts).problem, 'future');
});

// ---------- r1 review: no pickable day → no Yes/Add button ----------

test('missed-log card with no day left to pick (min > max) drops Yes/Add, keeps No/Skip', () => {
  // Open cycle: a 49-day flow run through 2 days ago (review r1 finding).
  const days = {};
  for (const s of ['2026-10-06', '2026-11-03', '2026-12-01']) for (let i = 0; i < 5; i++) days[addDays(s, i)] = flow();
  for (let i = 0; i < 49; i++) days[addDays('2027-01-01', i)] = flow();
  const p = home(mkState(days), '2027-02-20').prompts.find((x) => x.type === 'missed_log?' && x.open);
  assert.ok(p, 'open-cycle prompt shown');
  {
    assert.ok(p.minIso > p.maxIso);
    assert.equal(p.canPick, false);
    assert.deepEqual(p.actions.map((a) => a.act), ['missedNo', 'missedSkip']);
  }
  // Past gap: a long run ending a week before the next period.
  const g = {};
  for (let i = 0; i < 86; i++) g[addDays('2026-03-01', i)] = flow();
  for (const s of ['2026-06-01', '2026-06-29', '2026-07-27']) for (let i = 0; i < 5; i++) g[addDays(s, i)] = flow();
  const q = home(mkState(g), '2026-08-10').prompts.find((x) => x.type === 'missed_log?' && !x.open);
  assert.ok(q, 'past-gap prompt shown');
  {
    assert.ok(q.minIso > q.maxIso, `${q.minIso} > ${q.maxIso}`);
    assert.equal(q.canPick, false);
    assert.deepEqual(q.actions.map((a) => a.act), ['missedNo']);
  }
  // Normal prompt: can pick.
  const n = home(pastGapState(5), '2026-08-10').prompts.find((x) => x.type === 'missed_log?' && !x.open);
  assert.equal(n.canPick, true);
  assert.deepEqual(n.actions.map((a) => a.act), ['missedAdd', 'missedNo']);
});
