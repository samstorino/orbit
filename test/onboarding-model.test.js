import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isFirstRun, onboardingSteps, parseOnboarding, nextParams, backParams, progress,
  validatePeriodStarts, applyPeriodStarts,
} from '../src/ui/onboarding-model.js';
import { buildPeriods } from '../src/core/periods.js';

test('first run only when there is no data and no key', () => {
  assert.equal(isFirstRun({ days: {} }, null), true);
  assert.equal(isFirstRun({ days: { '2026-12-01': { flow: 'medium' } } }, null), false);
  assert.equal(isFirstRun({ days: {} }, { key: 1 }), false);
});

test('steps: Add to Home Screen only outside the installed app', () => {
  assert.deepEqual(onboardingSteps({ standalone: false }), ['install', 'welcome', 'periods', 'password', 'mode', 'done']);
  assert.deepEqual(onboardingSteps({ standalone: true }), ['welcome', 'periods', 'password', 'mode', 'done']);
});

test('steps: the Shortcut path adds Shortcut, Allow Deleting, test sync, calendar; manual skips them', () => {
  assert.deepEqual(onboardingSteps({ standalone: true, mode: 'shortcut' }),
    ['welcome', 'periods', 'password', 'mode', 'shortcut', 'allowDelete', 'testSync', 'calendar', 'done']);
  assert.deepEqual(onboardingSteps({ standalone: true, mode: 'manual' }), ['welcome', 'periods', 'password', 'mode', 'done']);
});

test('steps: restore path replaces dates + password with the restore step', () => {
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
  assert.deepEqual(progress(parseOnboarding({ step: 'periods' }, true)), { n: 2, of: 8 });
  assert.deepEqual(progress(parseOnboarding({ step: 'mode', mode: 'manual' }, true)), { n: 4, of: 4 });
  assert.deepEqual(progress(parseOnboarding({ step: 'testSync', mode: 'shortcut' }, true)), { n: 7, of: 8 });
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

test('startShortcutSetup clears a stale setup start, then opens the Petal Sync setup', async () => {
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
