import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeModel, dayKind, weekStrip } from '../src/ui/home-model.js';
import { predictFromState } from '../src/ui/model.js';
import { seedState, SEEDS } from '../src/ui/dev-seed.js';
import { toDay, addDays } from '../src/core/dates.js';

const TODAY = '2027-01-08';
const NOW = new Date('2027-01-08T12:00:00');
const view = (name, opts = {}) => {
  const state = seedState(name, TODAY, NOW);
  return homeModel({ state, ...predictFromState(state, TODAY) }, { now: NOW.getTime(), ...opts });
};
const acts = (m) => m.circle.actions.map((a) => a.act);
const text = (m) => JSON.stringify(m);

test('every seed produces the status it is named for', () => {
  const want = { on_track: 'on_track', fertile: 'on_track', period: 'on_track', due: 'due', late: 'late', very_late: 'very_late',
    long_gap: 'long_gap', no_prediction: 'no_prediction', paused: 'paused', awaiting: 'awaiting_first_period',
    no_data: 'no_data', stale: 'on_track', manual_stale: 'on_track', trim: 'on_track', shortcut_old: 'on_track' };
  assert.deepEqual([...SEEDS].sort(), Object.keys(want).sort());
  for (const name of SEEDS) {
    const s = seedState(name, TODAY, NOW);
    assert.equal(predictFromState(s, TODAY).prediction.status, want[name], name);
  }
  assert.equal(seedState('nope', TODAY, NOW), null);
});

test('on track: countdown, most likely date, range, estimate line, Log period', () => {
  const m = view('on_track');
  assert.equal(m.title, 'Friday, January 8');
  assert.equal(m.tone, '');
  assert.equal(m.circle.kicker, 'Period in');
  assert.match(m.circle.big, /^\d+ days$/);
  assert.match(m.circle.lines[0], /^Most likely <b>\w{3}, \w{3} \d+<\/b>$/);
  assert.match(m.circle.lines[1], /^Could be <span class="nw">\w{3} \d+ – .+<\/span>$/);
  assert.equal(m.circle.estimate, 'Estimate · cycle day 23');
  assert.deepEqual(acts(m), ['logPeriod']);
  assert.deepEqual(m.todayLog.chips, ['Bloating', 'Tender breasts', 'Calm']);
  assert.equal(m.banners.length, 0);
});

test('during a period: berry circle, Day N, end buttons, next period card', () => {
  const m = view('period');
  assert.equal(m.tone, 'mens');
  assert.equal(m.circle.kicker, 'Period');
  assert.equal(m.circle.big, 'Day 2');
  assert.match(m.circle.lines[0], /^Usually lasts about \d+ days$/);
  assert.deepEqual(acts(m), ['endToday', 'endOther']);
  assert.ok(m.cards.some((c) => c.title === 'Next period' && /Most likely <b>/.test(c.text)));
  assert.ok(!m.cards.some((c) => /Fertile/.test(c.title)), 'no fertile card during a period');
});

test('late: grey, N days late, expected date, pregnancy-test card', () => {
  const m = view('late');
  assert.equal(m.tone, 'late');
  assert.equal(m.circle.kicker, 'Cycle day 36');
  assert.equal(m.circle.big, '7 days late');
  assert.match(m.circle.lines[0], /^Expected \w{3}, \w{3} \d+\. It could still start any day; stress, illness and travel can delay a period\.$/);
  assert.ok(m.cards.some((c) => c.title === 'If pregnancy is possible'));
});

test('very late: asks about a missed log with the three addendum answers', () => {
  const m = view('very_late');
  assert.equal(m.tone, 'late');
  assert.equal(m.circle.kicker, 'Cycle day');
  assert.equal(m.circle.big, '51');
  assert.deepEqual(m.circle.lines, ['Later than usual · no dates shown']);
  const p = m.prompts.find((x) => x.type === 'missed_log?');
  assert.equal(p.text, "It's been 50 days since your period started on Nov 19. Did you have a period since then that you didn't log?");
  assert.deepEqual(p.actions.map((a) => a.label), ['Yes, I missed one', "No, it's just a long cycle", 'Skip this cycle']);
  assert.equal(p.cycleStart, addDays(TODAY, -50));
});

test('due: any day, within the usual range', () => {
  const m = view('due');
  assert.equal(m.circle.kicker, 'Period expected');
  assert.equal(m.circle.big, 'Any day');
  assert.equal(m.circle.lines[0], 'Your period could start any day now.');
  assert.match(m.circle.lines[1], /^Still within your usual range \(until <span class="nw">\w{3} \d+<\/span>\)\.$/);
});

test('long gap and no prediction: one short line in the circle, doctor text in a card', () => {
  const g = view('long_gap');
  assert.equal(g.circle.big, '66');
  assert.deepEqual(g.circle.lines, ['Long gap · no dates shown']);
  assert.ok(g.cards.some((c) => /worth mentioning to a doctor/.test(c.text)));
  const n = view('no_prediction');
  assert.equal(n.circle.big, '96');
  assert.deepEqual(n.circle.lines, ['90+ days · no dates shown']);
  const card = n.cards.find((c) => /90\+ days/.test(c.text));
  assert.match(card.text, /If this isn't expected \(pregnancy, contraception, breastfeeding, menopause\)/);
});

test('long gap mentions perimenopause after 40', () => {
  const state = seedState('long_gap', TODAY, NOW);
  state.settings.birthYear = 1980;
  const m = homeModel({ state, ...predictFromState(state, TODAY) });
  assert.ok(m.cards.some((c) => /perimenopause/.test(c.text)));
});

test('paused and awaiting', () => {
  const p = view('paused');
  assert.equal(p.circle.big, 'Paused');
  assert.match(p.circle.lines[0], /hormonal contraception/);
  assert.deepEqual(acts(p), ['settings', 'logPeriod']);
  const a = view('awaiting');
  assert.equal(a.circle.kicker, 'Waiting for');
  assert.equal(a.circle.lines[0], 'Log your period when it starts and predictions will begin.');
  assert.deepEqual(acts(a), ['logPeriod']);
});

test('no data offers Log period and setup', () => {
  const m = view('no_data');
  assert.deepEqual(acts(m), ['logPeriod', 'onboarding']);
  assert.equal(m.todayLog, null);
});

test('banners: stale backup, trim notice, install hint', () => {
  const s = view('stale');
  assert.equal(s.banners[0].kind, 'stale');
  assert.match(s.banners[0].text, /^Not backed up since \w{3} \d+\.$/);
  assert.equal(s.banners[0].action.act, 'backup');
  const ms = view('manual_stale');
  assert.equal(ms.banners[0].kind, 'stale');
  assert.deepEqual(ms.banners[0].action, { act: 'export', label: 'Export backup', style: '' });
  const t = view('trim');
  assert.equal(t.banners[0].kind, 'trim');
  assert.match(t.banners[0].text, /2014–2015/);
  assert.equal(t.banners[0].action.act, 'export');
  const i = view('on_track', { standalone: false });
  assert.equal(i.banners[0].kind, 'install');
  assert.match(i.banners[0].text, /tap ⋯ › Share \(or the Share button\), then Add to Home Screen/, 'iOS 26 Safari hides Share under ⋯');
  assert.equal(view('on_track', { standalone: undefined }).banners.length, 0);
});

test('Shortcut set up before the Orbit Sync rename: an Update banner opens the setup', () => {
  const state = seedState('on_track', TODAY, NOW);
  delete state.settings.shortcutVersion;
  const m = homeModel({ state, ...predictFromState(state, TODAY) }, { now: NOW.getTime() });
  assert.equal(m.banners[0].kind, 'shortcut');
  assert.match(m.banners[0].text, /Orbit Sync is out of date/);
  assert.equal(m.banners[0].action.act, 'updateShortcut');
  delete state.settings.syncMode;
  const manual = homeModel({ state, ...predictFromState(state, TODAY) }, { now: NOW.getTime() });
  assert.ok(!manual.banners.some((b) => b.kind === 'shortcut'), 'manual mode: no banner');
});

test('manual stale banner: an edit right after an export prompts once the export is 7+ days old', () => {
  const state = seedState('manual_stale', TODAY, NOW);
  const exp = new Date(NOW.getTime() - 8 * 86400000).toISOString();
  state.sync = { lastExportAt: exp, lastChangeAt: new Date(Date.parse(exp) + 60000).toISOString() };
  const ctx = { state, ...predictFromState(state, TODAY) };
  assert.equal(homeModel(ctx, { now: NOW.getTime() }).banners[0]?.kind, 'stale');
  assert.equal(homeModel(ctx, { now: Date.parse(exp) + 86400000 }).banners.length, 0, 'export only a day old');
  state.sync.lastChangeAt = new Date(Date.parse(exp) + 200).toISOString(); // just the export's own commit
  assert.equal(homeModel(ctx, { now: NOW.getTime() }).banners.length, 0, 'nothing changed since the export');
});

test('calendar-only notice', () => {
  const state = seedState('on_track', TODAY, NOW);
  state.sync.lastTrim = { mode: 'calendar-only', droppedYears: [] };
  const m = homeModel({ state, ...predictFromState(state, TODAY) });
  assert.equal(m.banners[0].kind, 'trim');
  assert.match(m.banners[0].text, /only the calendar was updated/);
});

test('short-cycle and past missed-log prompts', () => {
  const flow = { flow: 'medium', symptoms: [], moods: [] };
  const days = {};
  const starts = ['2026-05-01', '2026-05-29', '2026-06-26', '2026-07-24', '2026-08-21', '2026-09-06', '2026-10-04', '2026-12-28'];
  for (const s of starts) for (let i = 0; i < 4; i++) days[addDays(s, i)] = flow;
  const state = { ...seedState('no_data', TODAY, NOW), days };
  const m = homeModel({ state, ...predictFromState(state, TODAY) });
  const short = m.prompts.find((p) => p.type === 'short_cycle?');
  assert.equal(short.text, 'Your cycle starting Aug 21 was only 16 days. Was the bleeding on Sep 6 a period or spotting between periods?');
  assert.deepEqual(short.actions.map((a) => a.act), ['shortPeriod', 'shortSpotting']);
  assert.equal(short.nextStart, '2026-09-06');
  const missed = m.prompts.find((p) => p.type === 'missed_log?');
  assert.equal(missed.text, "There's an 85-day gap between your periods on Oct 4 and Dec 28. Did you have a period in between that you didn't log?");
});

test('nudges are dismissible per cycle; the variable label is an info card', () => {
  const state = seedState('very_late', TODAY, NOW);
  const r = predictFromState(state, TODAY);
  r.prediction.flags = [{ id: 'gap_90', severity: 'nudge', text: 'N' }, { id: 'variable', severity: 'info', text: 'V' }];
  const m = homeModel({ state, ...r });
  const nudge = m.cards.find((c) => c.flag === 'gap_90');
  assert.equal(nudge.dismissKey, `gap_90:${addDays(TODAY, -50)}`);
  assert.ok(m.cards.some((c) => c.title === 'Your cycles vary' && !c.dismissKey));
  const m2 = homeModel({ state, ...r }, { dismissed: new Set([nudge.dismissKey]) });
  assert.ok(!m2.cards.some((c) => c.flag === 'gap_90'));
});

test('dayKind: logged, most-likely start and predicted days, fertile, late', () => {
  const state = seedState('on_track', TODAY, NOW);
  const ctx = { state, ...predictFromState(state, TODAY) };
  const { prediction: p, today } = ctx;
  const u = p.upcoming[0];
  assert.equal(dayKind(toDay(addDays(TODAY, -22)), ctx), 'logged');
  assert.equal(dayKind(u.start, ctx), 'pred-ml');
  assert.equal(dayKind(u.start + p.periodLen - 1, ctx), 'pred');
  assert.equal(dayKind(u.start + p.periodLen, ctx), '');
  assert.equal(dayKind(u.earliest, ctx), '', 'the range of possible starts is told in words, not painted');
  assert.equal(dayKind(p.fertility.possible[1], ctx), '', 'the wider possible band is not painted');
  assert.equal(dayKind(p.fertility.ovulation, ctx), 'ov');
  assert.equal(dayKind(p.fertility.likely[0], ctx), 'fert');
  assert.equal(dayKind(p.upcoming[1].start + 1, ctx), 'pred');
  assert.equal(dayKind(today, ctx), '');

  const late = seedState('late', TODAY, NOW);
  const lctx = { state: late, ...predictFromState(late, TODAY) };
  assert.equal(dayKind(lctx.today, lctx), 'late');
  assert.equal(dayKind(lctx.today - 1, lctx), '');

  const per = seedState('period', TODAY, NOW);
  const pctx = { state: per, ...predictFromState(per, TODAY) };
  assert.equal(dayKind(pctx.today + 1, pctx), 'pred', 'rest of the current period');
});

test('weekStrip: Sunday-first week containing today, today marked', () => {
  const state = seedState('on_track', TODAY, NOW);
  const w = weekStrip({ state, ...predictFromState(state, TODAY) });
  assert.equal(w.length, 7);
  assert.equal(w[0].label, 'S');
  assert.equal(w[0].num, 3);
  assert.equal(w[5].today, true);
  assert.equal(w.filter((x) => x.today).length, 1);
});

test('Period ended today leaves the period view at once', () => {
  const state = seedState('period', TODAY, NOW);
  state.days[TODAY] = { ...state.days[TODAY], periodEnd: true };
  const ctx = { state, ...predictFromState(state, TODAY) };
  assert.equal(ctx.prediction.inProgress, false);
  const m = homeModel(ctx);
  assert.notEqual(m.tone, 'mens');
  assert.equal(m.circle.kicker, 'Period in');
  assert.ok(!m.circle.actions.some((a) => a.act === 'endToday'));
  assert.notEqual(dayKind(ctx.today + 1, ctx), 'pred', 'no rest-of-period dots once closed');
});

test('week strip with fertile days carries the disclaimer; fertile card says ovulation is unconfirmed', () => {
  const state = seedState('no_data', TODAY, NOW);
  const start = addDays(TODAY, -11); // cycle day 12: first most-likely fertile day
  for (let i = 0; i < 5; i++) state.days[addDays(start, i)] = { flow: 'medium', symptoms: [], moods: [] };
  const m = homeModel({ state, ...predictFromState(state, TODAY) });
  assert.ok(m.week.some((w) => ['fert', 'ov'].includes(w.kind)));
  assert.equal(m.weekNote, 'Estimate, not birth control.');
  assert.equal(view('late').weekNote, null);
  const fertile = m.cards.find((c) => /Fertile days/.test(c.title));
  assert.ok(fertile, 'fertile card in follicular phase');
  assert.match(fertile.text, /Ovulation can't be confirmed from period dates\./);
});

test('fewer than 3 periods: a dismissible card offers to add past periods; gone at 3 or once dismissed', () => {
  const withStarts = (starts) => {
    const days = {};
    for (const s of starts) days[s] = { flow: 'unspecified', symptoms: [], moods: [] };
    const state = { ...seedState('no_data', TODAY, NOW), days };
    return (opts) => homeModel({ state, ...predictFromState(state, TODAY) }, opts);
  };
  const card = (m) => m.cards.find((c) => c.dismissKey === 'addHistory');
  const one = withStarts([addDays(TODAY, -5)]);
  const c = card(one());
  assert.equal(c.title, 'Add past periods for better predictions');
  assert.deepEqual(c.action, { act: 'addHistory', label: 'Add past periods', style: 'o' });
  assert.ok(m0Index(one()) === 0, 'first card');
  assert.ok(!card(one({ dismissed: new Set(['addHistory']) })), 'dismissed');
  assert.ok(card(withStarts([addDays(TODAY, -33), addDays(TODAY, -5)])()), 'two periods');
  assert.ok(!card(withStarts([addDays(TODAY, -61), addDays(TODAY, -33), addDays(TODAY, -5)])()), 'three periods');
  assert.ok(!card(view('no_data')), 'nothing logged: the circle offers setup instead');
});
function m0Index(m) { return m.cards.findIndex((c) => c.dismissKey === 'addHistory'); }

test('fertile seed: today is an estimated fertile day in the week strip', () => {
  const m = view('fertile');
  const today = m.week.find((w) => w.today);
  assert.ok(['fert', 'ov'].includes(today.kind), today.kind);
});
