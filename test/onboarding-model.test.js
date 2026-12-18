import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isFirstRun, savesAnswers, onboardingSteps, parseOnboarding, nextParams, backParams, progress,
  validatePeriodStarts, applyPeriodStarts, validateLastStart, validateEarlierStarts, historyHints, hintText, historyLabel,
  MAX_EARLIER, CYCLE_RANGE, PERIOD_RANGE, stepValue, fillLength,
} from '../src/ui/onboarding-model.js';
import { buildPeriods } from '../src/core/periods.js';

test('first run only when there is no data, no key, and onboarding never finished its questions', () => {
  assert.equal(isFirstRun({ days: {} }, null), true);
  assert.equal(isFirstRun({ days: {}, settings: {} }, null), true);
  assert.equal(isFirstRun({ days: { '2026-12-01': { flow: 'medium' } } }, null), false);
  assert.equal(isFirstRun({ days: {} }, { key: 1 }), false);
  assert.equal(isFirstRun({ days: {}, settings: { onboarded: true } }, null), false, 'skipped every question, no password');
});

test('the answers are saved on the way into the mode step (no password step any more)', () => {
  assert.equal(savesAnswers(parseOnboarding({ step: 'history' }, true)), true);
  assert.equal(savesAnswers(parseOnboarding({ step: 'period', hist: 'no' }, true)), true);
  assert.equal(savesAnswers(parseOnboarding({ step: 'period' }, true)), false, 'history comes next');
  assert.equal(savesAnswers(parseOnboarding({ step: 'restore', path: 'restore' }, true)), false);
  assert.equal(savesAnswers(parseOnboarding({ step: 'mode' }, true)), false);
  assert.equal(savesAnswers(parseOnboarding({ step: 'shortcut', flow: 'shortcut' }, true)), false);
});

test('steps: Add to Home Screen only outside the installed app', () => {
  assert.deepEqual(onboardingSteps({ standalone: false }), ['install', 'welcome', 'last', 'cycle', 'period', 'history', 'mode', 'done']);
  assert.deepEqual(onboardingSteps({ standalone: true }), ['welcome', 'last', 'cycle', 'period', 'history', 'mode', 'done']);
});

test('steps: the Shortcut path adds Shortcut, Allow Deleting, test sync, calendar; manual skips them', () => {
  assert.deepEqual(onboardingSteps({ standalone: true, mode: 'shortcut' }),
    ['welcome', 'last', 'cycle', 'period', 'history', 'mode', 'shortcut', 'allowDelete', 'testSync', 'calendar', 'done']);
  assert.deepEqual(onboardingSteps({ standalone: true, mode: 'manual' }), ['welcome', 'last', 'cycle', 'period', 'history', 'mode', 'done']);
});

test('steps: restore path replaces the questions with the restore step', () => {
  assert.deepEqual(onboardingSteps({ standalone: true, path: 'restore', mode: 'shortcut' }),
    ['welcome', 'restore', 'mode', 'shortcut', 'allowDelete', 'testSync', 'calendar', 'done']);
});

test('steps: Shortcut setup on a phone with no periods offers Restore first', () => {
  assert.deepEqual(onboardingSteps({ flow: 'shortcut', empty: true }), ['restoreOffer', 'shortcut', 'allowDelete', 'testSync', 'calendar', 'done']);
  assert.equal(parseOnboarding({ flow: 'shortcut' }, true, { empty: true }).step, 'restoreOffer');
});

test('steps: the Settings entry runs only the Shortcut setup', () => {
  assert.deepEqual(onboardingSteps({ flow: 'shortcut', standalone: false }), ['shortcut', 'allowDelete', 'testSync', 'calendar', 'done']);
});

test('parseOnboarding: unknown or missing step falls back to the first', () => {
  assert.equal(parseOnboarding({}, false).step, 'install');
  assert.equal(parseOnboarding({}, true).step, 'welcome');
  assert.equal(parseOnboarding({ step: 'testSync' }, true).step, 'welcome', 'not on this path');
  assert.equal(parseOnboarding({ step: 'testSync', mode: 'shortcut' }, true).step, 'testSync');
  assert.equal(parseOnboarding({ flow: 'shortcut' }, true).step, 'shortcut');
  assert.equal(parseOnboarding({ flow: 'bogus', path: 'x', mode: 'y' }, true).flow, 'first');
});

test('next and back walk the sequence and carry choices in the params', () => {
  let o = parseOnboarding({}, false);
  let p = nextParams(o);
  assert.deepEqual(p, { step: 'welcome' });
  o = parseOnboarding(p, false);
  p = nextParams(o, { path: 'restore' });
  assert.deepEqual(p, { step: 'restore', path: 'restore' });
  o = parseOnboarding(p, true);
  p = nextParams(o);
  assert.deepEqual(p, { step: 'mode', path: 'restore' });
  o = parseOnboarding(p, true);
  p = nextParams(o, { mode: 'shortcut' });
  assert.deepEqual(p, { step: 'shortcut', path: 'restore', mode: 'shortcut' });
  o = parseOnboarding(p, true);
  assert.deepEqual(backParams(o), { step: 'mode', path: 'restore', mode: 'shortcut' });
  assert.equal(backParams(parseOnboarding({}, true)), null, 'nothing before the first step');
  assert.equal(nextParams(parseOnboarding({ step: 'done' }, true)), null, 'done is last');
});

test('choosing manual at the mode step goes straight to done', () => {
  const o = parseOnboarding({ step: 'mode' }, true);
  assert.deepEqual(nextParams(o, { mode: 'manual' }), { step: 'done', mode: 'manual' });
});

test('progress counts steps without done; before the mode choice it assumes the longer Shortcut path', () => {
  assert.deepEqual(progress(parseOnboarding({ step: 'last' }, true)), { n: 2, of: 10 });
  assert.deepEqual(progress(parseOnboarding({ step: 'mode', mode: 'manual' }, true)), { n: 6, of: 6 });
  assert.deepEqual(progress(parseOnboarding({ step: 'testSync', mode: 'shortcut' }, true)), { n: 9, of: 10 });
});

test('period starts: 1 to 3 past dates, at least 10 days apart; blanks ignored; sorted', () => {
  const T = '2026-12-17';
  assert.deepEqual(validatePeriodStarts(['2026-11-20', '', '2026-10-22'], T), { value: ['2026-10-22', '2026-11-20'] });
  assert.ok(validatePeriodStarts(['', ''], T).error);
  assert.ok(validatePeriodStarts(['2026-12-18'], T).error, 'future');
  assert.ok(validatePeriodStarts(['2026-12-01', '2026-12-05'], T).error, 'too close: would be one period');
  assert.ok(validatePeriodStarts(['2026-12-01', '2026-12-01'], T).error, 'duplicate');
  assert.ok(validatePeriodStarts(['a', 'b', 'c', 'd'], T).error);
  assert.ok(validatePeriodStarts(['2026-1-1'], T).error);
});

test('applyPeriodStarts marks each start as a period day', () => {
  const days = applyPeriodStarts({}, ['2026-10-22', '2026-11-20']);
  assert.deepEqual(buildPeriods(days).periods.length, 2);
  assert.equal(days['2026-10-22'].flow, 'unspecified');
});

test('steps: skipping the last-period question still asks cycle and period length, but not history', () => {
  assert.deepEqual(onboardingSteps({ standalone: true, noHistory: true }),
    ['welcome', 'last', 'cycle', 'period', 'mode', 'done']);
  const o = parseOnboarding({ step: 'last' }, true);
  const p = nextParams(o, { noHistory: true });
  assert.deepEqual(p, { step: 'cycle', hist: 'no' });
  const period = parseOnboarding({ step: 'period', hist: 'no' }, true);
  assert.deepEqual(nextParams(period), { step: 'mode', hist: 'no' });
  assert.deepEqual(backParams(parseOnboarding({ step: 'mode', hist: 'no' }, true)), { step: 'period', hist: 'no' });
  assert.equal(parseOnboarding({ step: 'password' }, true).step, 'welcome', 'the password step is gone');
  assert.equal(parseOnboarding({ step: 'history', hist: 'no' }, true).step, 'welcome', 'history is not on this path');
  // Answering after all (back, then a date) brings history back.
  assert.deepEqual(nextParams(parseOnboarding({ step: 'last', hist: 'no' }, true), { noHistory: false }), { step: 'cycle' });
  assert.deepEqual(backParams(parseOnboarding({ step: 'mode' }, true)), { step: 'history' });
});

test('last start: one valid date, not in the future', () => {
  const T = '2026-12-17';
  assert.deepEqual(validateLastStart('2026-12-03', T), { value: '2026-12-03' });
  assert.deepEqual(validateLastStart(T, T), { value: T });
  assert.ok(validateLastStart('', T).error);
  assert.ok(validateLastStart('2026-12-18', T).error);
  assert.ok(validateLastStart('2026-1-1', T).error);
});

test('cycle and period length steppers stay within range', () => {
  assert.deepEqual(CYCLE_RANGE, { min: 21, max: 45, def: 28 });
  assert.deepEqual(PERIOD_RANGE, { min: 2, max: 10, def: 5 });
  assert.equal(stepValue(28, 1, CYCLE_RANGE), 29);
  assert.equal(stepValue(45, 1, CYCLE_RANGE), 45);
  assert.equal(stepValue(21, -1, CYCLE_RANGE), 21);
  assert.equal(stepValue(2, -1, PERIOD_RANGE), 2);
  assert.equal(stepValue(undefined, 1, PERIOD_RANGE), 6, 'starts from the default');
});

test('earlier starts: optional, each before the one above it and 10+ days apart; sorted with the reference', () => {
  const T = '2026-12-17', ref = '2026-12-03';
  assert.deepEqual(validateEarlierStarts(ref, ['', ''], T), { value: [] }, 'nothing entered is fine');
  assert.deepEqual(validateEarlierStarts(ref, ['2026-11-04', '2026-10-06'], T), { value: ['2026-10-06', '2026-11-04'] });
  assert.deepEqual(validateEarlierStarts(ref, ['', '2026-10-06'], T), { value: ['2026-10-06'] }, 'blanks skipped');
  assert.match(validateEarlierStarts(ref, ['2026-12-10'], T).error, /earlier/, 'after the last period');
  assert.match(validateEarlierStarts(ref, ['2026-10-06', '2026-11-04'], T).error, /earlier/, 'out of order');
  assert.match(validateEarlierStarts(ref, ['2026-11-28'], T).error, /10 days apart/, 'too close to the reference');
  assert.match(validateEarlierStarts(ref, ['2026-11-04', '2026-10-30'], T).error, /10 days apart/);
  assert.ok(validateEarlierStarts(ref, ['2026-13-01'], T).error);
  assert.equal(MAX_EARLIER, 6);
  const seven = Array.from({ length: 7 }, (_, i) => `2026-0${9 - i}-01`);
  assert.ok(validateEarlierStarts(ref, seven, T).error, 'at most 6');
  const six = ['2026-11-01', '2026-10-01', '2026-09-01', '2026-08-01', '2026-07-01', '2026-06-01'];
  assert.equal(validateEarlierStarts(ref, six, T).value.length, 6);
});

test('history hints: previous start minus the usual cycle length; only under empty inputs', () => {
  assert.deepEqual(historyHints('2026-12-03', ['', ''], 28), ['2026-11-05', '2026-10-08']);
  assert.deepEqual(historyHints('2026-12-03', ['2026-11-01', ''], 30), [null, '2026-10-02'], 'chains from an entered date');
  assert.deepEqual(historyHints('2026-12-03', ['', '2026-10-01', ''], 32), ['2026-11-01', null, '2026-08-30']);
  assert.deepEqual(historyHints('2026-12-03', [''], undefined), ['2026-11-05'], 'unknown length uses 28');
  assert.equal(hintText('2026-11-05', '2026-12-17'), 'Around Nov 5');
  assert.equal(hintText('2025-12-20', '2026-12-17'), 'Around Dec 20, 2025');
  assert.deepEqual([0, 1, 2, 5].map(historyLabel), ['The one before', 'And before that', 'Before that', 'Before that']);
});

test('applyPeriodStarts with a usual length fills past periods and leaves a current one open', () => {
  const T = '2026-12-17';
  const days = applyPeriodStarts({}, ['2026-10-20', '2026-11-18', '2026-12-15'], { periodLen: 5, todayIso: T });
  const { periods } = buildPeriods(days);
  assert.equal(periods.length, 3);
  assert.deepEqual(periods.slice(0, 2).map((p) => p.end - p.start + 1), [5, 5]);
  assert.ok(periods[0].closed && periods[1].closed);
  assert.equal(days['2026-10-24'].periodEnd, true);
  assert.equal(days['2026-10-22'].flow, 'unspecified');
  assert.ok(!days['2026-10-22'].periodEnd);
  // Filled periods are estimates (start day included): predict won't count them as length samples.
  assert.ok(['2026-10-20', '2026-10-22', '2026-10-24'].every((iso) => days[iso].est === true));
  assert.ok(periods[0].est && periods[1].est);
  assert.ok(!days['2026-12-15'].est, 'the open current period is not filled or estimated');
  // 2026-12-15 started 2 days ago: still running, only its start is marked.
  assert.equal(periods[2].start, periods[2].end);
  assert.ok(!periods[2].closed);
  assert.equal(days['2026-12-16'], undefined);
});

test('applyPeriodStarts: a start exactly one usual length ago is over and gets filled', () => {
  const days = applyPeriodStarts({}, ['2026-12-12'], { periodLen: 5, todayIso: '2026-12-17' });
  assert.equal(days['2026-12-16'].periodEnd, true);
  assert.equal(Object.keys(days).length, 5);
});

test('applyPeriodStarts never overwrites logged days, and without a usual length marks only starts', () => {
  const logged = { '2026-11-02': { flow: 'heavy', symptoms: ['Cramps'], moods: [] } };
  const days = applyPeriodStarts(logged, ['2026-11-01'], { periodLen: 4, todayIso: '2026-12-17' });
  assert.equal(days['2026-11-02'].flow, 'heavy');
  assert.deepEqual(days['2026-11-02'].symptoms, ['Cramps']);
  assert.ok(!days['2026-11-02'].est, 'a logged day is not marked estimated');
  assert.equal(days['2026-11-04'].periodEnd, true);
  const bare = applyPeriodStarts({}, ['2026-10-20', '2026-11-18'], { todayIso: '2026-12-17' });
  assert.deepEqual(Object.keys(bare).sort(), ['2026-10-20', '2026-11-18']);
});

// Final review item 4: "It worked" must survive iOS reloading the app on return from Shortcuts.
test('testSyncDone: the in-memory flag, or a sync sent after this setup started', async () => {
  const { testSyncDone } = await import('../src/ui/onboarding-model.js');
  const started = '2026-12-17T10:00:00.000Z';
  assert.equal(testSyncDone({ testRan: true }), true);
  assert.equal(testSyncDone({ testRan: false }), false);
  // After a reload the flag is gone, but the sync record persisted.
  assert.equal(testSyncDone({ setupStartedAt: started, lastSentAt: '2026-12-17T10:02:00.000Z' }), true);
  // A sync from before this setup (e.g. an earlier run) doesn't count.
  assert.equal(testSyncDone({ setupStartedAt: started, lastSentAt: '2026-12-16T10:00:00.000Z' }), false);
  // No setup start recorded: only the in-memory flag counts.
  assert.equal(testSyncDone({ lastSentAt: '2026-12-17T10:02:00.000Z' }), false);
  assert.equal(testSyncDone({ setupStartedAt: started }), false);
});

test('setupReset: steps before "It worked" restart the setup clock when backing out', async () => {
  const { resetsTestOnBack } = await import('../src/ui/onboarding-model.js');
  for (const step of ['restoreOffer', 'shortcut', 'allowDelete', 'testSync']) assert.equal(resetsTestOnBack(step), true, step);
  for (const step of ['calendar', 'done', 'welcome']) assert.equal(resetsTestOnBack(step), false, step);
});

test('startShortcutSetup clears a stale setup start, then opens the Orbit Sync setup', async () => {
  const { startShortcutSetup, setupStart } = await import('../src/ui/onboarding-model.js');
  const map = new Map();
  const ls = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  setupStart.restart(ls);
  assert.ok(setupStart.get(ls));
  let to;
  startShortcutSetup((name, params) => { to = [name, params]; }, ls);
  assert.equal(setupStart.get(ls), null);
  assert.deepEqual(to, ['onboarding', { flow: 'shortcut' }]);
});

test('dates more than 2 years back are rejected: probably a wrong year', () => {
  const T = '2026-12-17', MSG = "That's more than 2 years ago. Check the year?";
  assert.equal(validateLastStart('2024-12-16', T).error, MSG);
  assert.deepEqual(validateLastStart('2024-12-17', T), { value: '2024-12-17' });
  assert.equal(validateEarlierStarts('2025-03-01', ['2025-01-20', '2024-12-01'], T).error, MSG);
  assert.equal(validateEarlierStarts('2025-03-01', ['2025-01-20', '2024-12-20'], T).value.length, 2);
});

test('fill length: the stated usual length, else the current prediction\'s, else 5', () => {
  assert.equal(fillLength(7, 4), 7);
  assert.equal(fillLength(undefined, 4), 4);
  assert.equal(fillLength(null, undefined), 5);
});
