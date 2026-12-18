// Release QA fix round, Task B (UI): M1, M3, M4, M6, M7, I6 wording and answers, and the
// calendar pager's gesture math. Findings: qa/release/REPORT.md; rulings: qa-fix-brief.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeModel } from '../src/ui/home-model.js';
import { calendarMonth, stampOf, draftFits } from '../src/ui/calendar-model.js';
import { predictFromState } from '../src/ui/model.js';
import { seedState } from '../src/ui/dev-seed.js';
import { validateEarlierStarts } from '../src/ui/onboarding-model.js';
import { staleBackup, DEFAULT_EVENT_NAME } from '../src/core/sync.js';
import { defaultState } from '../src/store/db.js';
import { settle, rubberBand } from '../src/ui/pager.js';
import { addDays } from '../src/core/dates.js';

const TODAY = '2027-01-08';
const NOW = new Date('2027-01-08T12:00:00');
const view = (state, opts = {}) => homeModel({ state, ...predictFromState(state, TODAY) }, { now: NOW.getTime(), ...opts });
const seeded = (name) => seedState(name, TODAY, NOW);

// ---------- M1 ----------
test('M1: manual mode asks for a first export only once 7 days are logged', () => {
  const t0 = NOW.toISOString();
  const now = NOW.getTime();
  assert.equal(staleBackup({ lastChangeAt: t0 }, 'manual', { now, loggedDays: 0 }), null);
  assert.equal(staleBackup({ lastChangeAt: t0 }, 'manual', { now, loggedDays: 6 }), null);
  assert.deepEqual(staleBackup({ lastChangeAt: t0 }, 'manual', { now, loggedDays: 7 }), { since: null, mode: 'manual' });

  // Right after onboarding (manual mode, last period start only, plus filled-in history): no banner.
  const s = seeded('no_data');
  s.days = { [addDays(TODAY, -3)]: { flow: 'unspecified', symptoms: [], moods: [] } };
  for (let i = 0; i < 5; i++) s.days[addDays(TODAY, -40 + i)] = { flow: 'unspecified', symptoms: [], moods: [], est: true };
  s.sync = { lastChangeAt: NOW.toISOString() };
  assert.equal(view(s).banners.length, 0, 'estimated (filled-in) days do not count');
  // A week of logging later: the banner shows.
  for (let i = 1; i <= 6; i++) s.days[addDays(TODAY, -3 + i)] = { symptoms: ['Tired'], moods: [] };
  assert.equal(view(s).banners[0]?.kind, 'stale');
  assert.equal(view(s).banners[0].text, 'Not backed up yet.');
});

// ---------- M3 ----------
test('M3: the calendar month says when late circles are visible', () => {
  const late = seeded('late');
  const ctx = { state: late, ...predictFromState(late, TODAY) };
  assert.equal(calendarMonth(ctx, '2027-01').late, true);
  const ok = seeded('on_track');
  assert.equal(calendarMonth({ state: ok, ...predictFromState(ok, TODAY) }, '2027-01').late, false);
});

// ---------- M4 ----------
test('M4: a future date in Add past periods says it is in the future', () => {
  const r = validateEarlierStarts('2026-12-01', ['2027-02-01'], TODAY);
  assert.equal(r.error, 'That date is in the future.');
  assert.equal(validateEarlierStarts('2026-12-01', ['2026-11-01', '2027-03-01'], TODAY).error, 'That date is in the future.');
  assert.match(validateEarlierStarts('2026-12-01', ['2026-12-05'], TODAY).error, /earlier/, 'past but after the reference: order message');
});

// ---------- M6 ----------
test('M6: the default calendar event name is neutral and comes from one constant', () => {
  assert.equal(DEFAULT_EVENT_NAME, 'Period (est.)');
  assert.equal(defaultState().settings.eventName, DEFAULT_EVENT_NAME);
  assert.doesNotMatch(DEFAULT_EVENT_NAME, /\p{Extended_Pictographic}/u);
});

// ---------- M7 ----------
test('M7: the teal footnote shows only when teal days are in the week strip', () => {
  const luteal = view(seeded('on_track'));
  const phaseCard = luteal.cards.find((c) => /Luteal phase/.test(c.title));
  assert.ok(phaseCard, 'luteal card');
  assert.ok(!luteal.week.some((w) => w.kind === 'fert' || w.kind === 'ov'));
  assert.equal(phaseCard.foot, undefined);

  const fertile = view(seeded('fertile'));
  assert.ok(fertile.week.some((w) => w.kind === 'fert' || w.kind === 'ov'));
  const card = fertile.cards.find((c) => /phase|ovulation/i.test(c.title) && !/Fertile days/.test(c.title));
  assert.match(card.foot, /Teal dates/);
});

// ---------- I6 ----------
const missed = (m) => m.prompts.find((p) => p.type === 'missed_log?');

test('I6: the open cycle prompt is in the present tense and offers a date pick', () => {
  const m = view(seeded('very_late'));
  const p = missed(m);
  assert.equal(p.open, true);
  assert.equal(p.text, "It's been 50 days since your period started on Nov 19. Did you have a period since then that you didn't log?");
  assert.deepEqual(p.actions.map((a) => [a.act, a.label]), [
    ['missedYes', 'Yes, I missed one'], ['missedNo', "No, it's just a long cycle"], ['missedSkip', 'Skip this cycle']]);
  assert.equal(p.guessIso, addDays(addDays(TODAY, -50), predictFromState(seeded('very_late'), TODAY).prediction.typicalCycle));
  assert.equal(p.minIso, addDays(TODAY, -40), 'at least 10 days after the last start');
  assert.equal(p.maxIso, TODAY);
  assert.equal(p.dismiss, false);
});

test('I6: after No or Skip, Today acknowledges it instead of repeating the question', () => {
  for (const [answer, text] of [['confirmedReal', /counts as one long cycle/], ['excluded', /won't count toward your averages/]]) {
    const s = seeded('very_late');
    s.answers = { [addDays(TODAY, -50)]: answer };
    const m = view(s);
    assert.equal(missed(m), undefined, answer);
    assert.deepEqual(m.circle.lines, ['Long cycle · no dates shown'], answer);
    const card = m.cards.find((c) => c.title === 'Long cycle');
    assert.match(card.text, text, answer);
    assert.match(card.text, /Log your period when it starts/, answer);
  }
});

test('I6: a past gap between two logged periods (incl. back-filled ones) asks about that gap', () => {
  const flow = { flow: 'medium', symptoms: [], moods: [] };
  const days = {};
  for (const s of ['2025-01-10', '2026-10-20', '2026-11-17', '2026-12-15']) for (let i = 0; i < 4; i++) days[addDays(s, i)] = flow;
  const state = { ...seeded('no_data'), days };
  const p = missed(view(state));
  assert.equal(p.open, false);
  assert.equal(p.text, "There's a 648-day gap between your periods on Jan 10, 2025 and Oct 20, 2026. Did you have a period in between that you didn't log?");
  assert.deepEqual(p.actions.map((a) => [a.act, a.label]), [['missedAdd', 'Add the missed period'], ['missedNo', 'No, that gap is right']]);
  assert.equal(p.dismiss, true, 'an X skips it');
  assert.equal(p.minIso, '2025-01-20');
  assert.equal(p.maxIso, '2026-10-10');
  assert.ok(p.guessIso >= p.minIso && p.guessIso <= p.maxIso);
});

// ---------- swipe paging ----------
test('pager: release past 30% or a flick pages, otherwise springs back; never past a bound', () => {
  const w = 375;
  const both = { width: w, canPrev: true, canNext: true };
  assert.equal(settle({ ...both, dx: -0.31 * w, vx: 0 }), 'next');
  assert.equal(settle({ ...both, dx: 0.31 * w, vx: 0 }), 'prev');
  assert.equal(settle({ ...both, dx: -0.2 * w, vx: 0 }), null, 'short, slow: spring back');
  assert.equal(settle({ ...both, dx: -40, vx: -0.6 }), 'next', 'flick');
  assert.equal(settle({ ...both, dx: 40, vx: 0.6 }), 'prev', 'flick');
  assert.equal(settle({ ...both, dx: -8, vx: -0.6 }), null, 'a twitch is not a flick');
  assert.equal(settle({ ...both, dx: -0.5 * w, vx: 0.6 }), null, 'flicked back the other way');
  assert.equal(settle({ ...both, canNext: false, dx: -0.6 * w, vx: -1 }), null, 'forward limit');
  assert.equal(settle({ ...both, canPrev: false, dx: 0.6 * w, vx: 1 }), null, '2-year floor');
});

test('pager: rubber band resists and never reaches the finger', () => {
  const w = 375;
  assert.equal(rubberBand(0, w), 0);
  for (const dx of [10, 50, 150, 375, 1000]) {
    const r = rubberBand(dx, w);
    assert.ok(r > 0 && r < dx * 0.6, `${dx} → ${r}`);
    assert.equal(rubberBand(-dx, w), -r);
  }
  assert.ok(rubberBand(1000, w) < w * 0.5);
});

// ---------- fix round 1 ----------
import { predict } from '../src/core/predict.js';
import { toDay as D } from '../src/core/dates.js';

const flagIds = (starts, today, answers = {}, settings = {}) => {
  const periods = starts.map((iso) => ({ start: D(iso), end: D(iso) + 3, closed: true }));
  const ans = Object.fromEntries(Object.entries(answers).map(([k, v]) => [D(k), v]));
  return predict(periods, D(today), ans, settings).flags.map((f) => f.id);
};

test('ruling 8: confirming an old back-filled gap shows no doctor warning', () => {
  const starts = ['2025-01-10', '2026-10-20', '2026-11-17', '2026-12-15'];
  assert.deepEqual(flagIds(starts, TODAY), []);
  assert.deepEqual(flagIds(starts, TODAY, { '2025-01-10': 'confirmedReal' }), []);
  // ...and through the Today screen
  const flow = { flow: 'medium', symptoms: [], moods: [] };
  const days = {};
  for (const st of starts) for (let i = 0; i < 4; i++) days[addDays(st, i)] = flow;
  const m = view({ ...seeded('no_data'), days, answers: { '2025-01-10': 'confirmedReal' } });
  assert.ok(!m.cards.some((c) => c.title === 'Worth knowing'), JSON.stringify(m.cards.map((c) => c.title)));
});

test('ruling 8: the 90-day warning still fires for the current open cycle', () => {
  const starts = ['2026-07-01', '2026-07-29', '2026-08-26', '2026-09-23'];
  assert.ok(flagIds(starts, addDays('2026-09-23', 95)).includes('gap_90'));
});

test('ruling 8: fewer than 8 a year still fires over a fully tracked year of long cycles', () => {
  const starts = [];
  for (let d = D('2025-11-01'); d <= D(TODAY); d += 52) starts.push(fromDayIso(d));
  assert.ok(flagIds(starts, TODAY).includes('cycle_length'), starts.join());
});
function fromDayIso(d) { return new Date(d * 86400000).toISOString().slice(0, 10); }

test('fix 5: missed-log prompts carry the open flag the card renders', () => {
  assert.equal(missed(view(seeded('very_late'))).open, true);
});

test('fix 7: an edit working copy only fits the saved state it started from', () => {
  const s0 = { sync: { lastChangeAt: '2027-01-08T10:00:00.000Z' } };
  const at = stampOf(s0);
  assert.equal(draftFits(at, s0), true);
  assert.equal(draftFits(at, { sync: { lastChangeAt: '2027-01-08T10:05:00.000Z' } }), false, 'logged something since');
  assert.equal(draftFits(null, s0), false);
  assert.equal(draftFits('', { sync: {} }), true, 'never saved: both empty');
});

test('ruling 8b: perimenopause ignores a confirmed old back-filled gap', () => {
  const starts = ['2025-01-10', '2026-10-20', '2026-11-17', '2026-12-15'];
  assert.ok(!flagIds(starts, TODAY, { '2025-01-10': 'confirmedReal' }, { age: 45 }).includes('perimenopause'));
});

test('ruling 8b: perimenopause still fires for a confirmed 60+ day gap inside the last 12 months', () => {
  const starts = ['2026-03-01', '2026-03-29', '2026-04-26', '2026-07-01', '2026-07-29', '2026-08-26', '2026-09-23', '2026-10-21', '2026-11-18', '2026-12-16'];
  assert.ok(flagIds(starts, TODAY, { '2026-04-26': 'confirmedReal' }, { age: 45 }).includes('perimenopause'));
  assert.ok(!flagIds(starts, TODAY, {}, { age: 45 }).includes('perimenopause'), 'unconfirmed: not evidence');
});
