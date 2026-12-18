import { test } from 'node:test';
import assert from 'node:assert/strict';
import { predictFromState, pruneAnswers, retagAsSpotting } from '../src/ui/model.js';
import { toDay, addDays } from '../src/core/dates.js';

const TODAY = '2027-01-08';
const flow = (f = 'medium') => ({ flow: f, symptoms: [], moods: [] });
function periodDays(starts, len = 5) {
  const days = {};
  for (const s of starts) for (let i = 0; i < len; i++) days[addDays(s, i)] = flow();
  return days;
}
const STARTS = ['2026-07-30', '2026-08-26', '2026-09-23', '2026-10-21', '2026-11-19', '2026-12-17'];
const mk = (over = {}) => ({
  v: 1, days: periodDays(STARTS), answers: {},
  settings: { eventName: '🌸', alert: '1 day before', horizon: 3, factors: [] }, sync: {}, ...over,
});

test('predictFromState: regular history → on_track with day numbers and periods', () => {
  const r = predictFromState(mk(), TODAY);
  assert.equal(r.today, toDay(TODAY));
  assert.equal(r.periods.length, 6);
  assert.equal(r.periods.at(-1).start, toDay('2026-12-17'));
  assert.equal(r.prediction.status, 'on_track');
  assert.equal(r.prediction.cycleDay, 23);
  assert.ok(r.prediction.upcoming[0].start > r.today);
});

test('predictFromState: empty state → no_data', () => {
  assert.equal(predictFromState(mk({ days: {} }), TODAY).prediction.status, 'no_data');
});

test('predictFromState: ISO factors become day numbers (ongoing → paused; ended with no period since → awaiting)', () => {
  const paused = mk();
  paused.settings.factors = [{ type: 'contraception', from: '2026-12-20' }];
  assert.equal(predictFromState(paused, TODAY).prediction.status, 'paused');
  const ended = mk();
  ended.settings.factors = [{ type: 'contraception', from: '2026-12-20', to: '2027-01-02' }];
  assert.equal(predictFromState(ended, TODAY).prediction.status, 'awaiting_first_period');
});

test('predictFromState: birthYear and typicalLength set the prior (no history beyond one period)', () => {
  const s = mk({ days: periodDays(['2026-12-17']) });
  s.settings.typicalLength = 35;
  const r = predictFromState(s, TODAY);
  assert.equal(r.prediction.typicalCycle, 35);
});

test('predictFromState: answers keyed by ISO cycle start reach predict', () => {
  const starts = ['2026-03-01', '2026-03-29', '2026-04-26', '2026-05-24', '2026-07-26', '2026-08-23', '2026-09-20', '2026-10-18', '2026-11-15', '2026-12-13'];
  const s = mk({ days: periodDays(starts) });
  const before = predictFromState(s, TODAY).prediction.prompts;
  assert.deepEqual(before, [{ type: 'missed_log?', cycleStart: toDay('2026-05-24') }]);
  s.answers = { '2026-05-24': 'excluded' };
  assert.deepEqual(predictFromState(s, TODAY).prediction.prompts, []);
});

test('predictFromState: spotting-only days are passed for nudge 5, never start a period', () => {
  const s = mk();
  s.days['2026-12-30'] = flow('spotting');
  const r = predictFromState(s, TODAY);
  assert.equal(r.periods.length, 6);
  assert.deepEqual(r.spottingDays, [toDay('2026-12-30')]);
});

test('pruneAnswers drops answers whose cycle start no longer exists', () => {
  const s = mk({ answers: { '2026-11-19': 'confirmedReal', '2026-11-20': 'excluded' } });
  assert.deepEqual(pruneAnswers(s).answers, { '2026-11-19': 'confirmedReal' });
});

test('retagAsSpotting turns the flow days of the period starting at iso into spotting', () => {
  const s = mk();
  const days = retagAsSpotting(s.days, '2026-12-17');
  for (let i = 0; i < 5; i++) assert.equal(days[addDays('2026-12-17', i)].flow, 'spotting');
  assert.equal(days['2026-11-19'].flow, 'medium');
  assert.equal(s.days['2026-12-17'].flow, 'medium', 'input untouched');
});

test('predictFromState: prediction.current.closed reflects an explicit end marker on the latest period', () => {
  const s = mk();
  assert.equal(predictFromState(s, TODAY).prediction.current.closed, false);
  s.days['2026-12-21'] = { ...s.days['2026-12-21'], periodEnd: true };
  assert.equal(predictFromState(s, TODAY).prediction.current.closed, true);
});

test('retagAsSpotting drops the periodEnd marker on the days it turns to spotting', () => {
  const s = mk();
  s.days['2026-12-21'] = { ...s.days['2026-12-21'], periodEnd: true };
  const days = retagAsSpotting(s.days, '2026-12-17');
  assert.equal(days['2026-12-21'].flow, 'spotting');
  assert.equal('periodEnd' in days['2026-12-21'], false);
});

test('predictFromState: usual cycle and period length from onboarding shape the first prediction', () => {
  const state = mk({ days: { '2027-01-05': flow('unspecified') } });
  state.settings.typicalLength = 32;
  state.settings.typicalPeriodLength = 7;
  const r = predictFromState(state, TODAY);
  assert.equal(r.prediction.upcoming[0].start - toDay('2027-01-05'), 32);
  assert.equal(r.prediction.periodLen, 7);
});
