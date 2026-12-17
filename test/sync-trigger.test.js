import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSyncTrigger, rederiveKey } from '../src/ui/sync-trigger.js';

const flow = { flow: 'medium', symptoms: [], moods: [] };
const twoPeriods = { '2026-11-01': flow, '2026-11-29': flow };
const mkState = (over = {}) => ({
  v: 1, days: twoPeriods, answers: {}, settings: { syncMode: 'shortcut', backupProtection: 'password' },
  sync: { lastChangeAt: '2026-12-17T08:00:00.000Z' }, ...over,
});

function fakes({ key = { k: 1 }, state = mkState(), result = { url: 'shortcuts://x', mode: 'full', droppedYears: [] } } = {}) {
  const log = [];
  const box = { state };
  const store = {
    stored: key,
    async loadKey() { return this.stored; },
    async saveKey(k) { log.push(['saveKey', k]); this.stored = k; },
    async saveState(s) { log.push(['saveState', s]); },
  };
  const deps = {
    store,
    getState: () => box.state,
    build: async (s, k, prediction) => { log.push(['build', k, prediction.status, Object.keys(s.days).length]); return result; },
    open: (url) => log.push(['open', url]),
    now: () => new Date('2026-12-17T09:00:00.000Z'),
  };
  return { deps, log, box };
}

test('shortcut mode with a key: build → save lastSentAt → open link', async () => {
  const { deps, log } = fakes();
  const out = await createSyncTrigger(deps)('period', { status: 'on_track' });
  assert.equal(out.outcome, 'sent');
  assert.deepEqual(log.map((x) => x[0]), ['build', 'saveState', 'open']);
  assert.equal(log[1][1].sync.lastSentAt, '2026-12-17T09:00:00.000Z');
  assert.equal(log[2][1], 'shortcuts://x');
});

test('only the sync field is merged into the latest state (edits made during the build survive)', async () => {
  const { deps, log, box } = fakes();
  deps.build = async () => { box.state = { ...box.state, days: { ...box.state.days, '2026-12-17': flow } }; return { url: 'u', mode: 'full', droppedYears: [] }; };
  const out = await createSyncTrigger(deps)('period', { status: 'on_track' });
  assert.ok(out.state.days['2026-12-17'], 'newer edit kept');
  assert.equal(out.state.sync.lastSentAt, '2026-12-17T09:00:00.000Z');
  assert.equal(log[0][0], 'saveState');
});

test('missing key: never derives a key or sends; reports no_key', async () => {
  const { deps, log } = fakes({ key: null });
  assert.deepEqual(await createSyncTrigger(deps)('period', { status: 'on_track' }), { outcome: 'no_key' });
  assert.deepEqual(log, []);
});

test('forceShortcut: the setup test sync sends from manual mode without changing the mode', async () => {
  const { deps, log } = fakes({ state: mkState({ settings: { backupProtection: 'password' } }) });
  const out = await createSyncTrigger(deps)('backupNow', { status: 'on_track' }, { forceShortcut: true });
  assert.equal(out.outcome, 'sent');
  assert.equal(out.state.settings.syncMode, undefined, 'still manual');
  assert.deepEqual(log.map((x) => x[0]), ['build', 'saveState', 'open']);
});

test('manual mode and tag edits send nothing', async () => {
  const m = fakes({ state: mkState({ settings: {} }) });
  assert.deepEqual(await createSyncTrigger(m.deps)('backupNow', { status: 'on_track' }), { outcome: 'manual' });
  const t = fakes();
  assert.deepEqual(await createSyncTrigger(t.deps)('tags', { status: 'on_track' }), { outcome: 'skip' });
  assert.deepEqual([...m.log, ...t.log], []);
});

test('deliberate edits that remove periods (spotting retag, deletes) still sync', async () => {
  const { deps } = fakes({ state: mkState({ days: { '2026-11-01': flow }, sync: { lastSentPeriodCount: 5 } }) });
  const out = await createSyncTrigger(deps)('period', { status: 'on_track' });
  assert.equal(out.outcome, 'sent');
});

test('trimmed result is recorded for the persistent notice', async () => {
  const { deps, log } = fakes({ result: { url: 'u', mode: 'calendar-only', droppedYears: [] } });
  await createSyncTrigger(deps)('period', { status: 'on_track' });
  assert.deepEqual(log[1][1].sync.lastTrim, { mode: 'calendar-only', droppedYears: [] });
});

test('rederiveKey: asks (with confirmation), derives, stores; canceled → false', async () => {
  const saved = [];
  const store = { saveKey: async (k) => saved.push(k) };
  const asked = [];
  const ok = await rederiveKey({ store, askPassword: async (o) => { asked.push(o); return 'pw'; }, derive: async (p) => ({ d: p }) });
  assert.equal(ok, true);
  assert.deepEqual(asked, [{ confirm: true }]);
  assert.deepEqual(saved, [{ d: 'pw' }]);
  assert.equal(await rederiveKey({ store, askPassword: async () => null, derive: async () => 1 }), false);
  assert.equal(saved.length, 1);
});

test('build gets the local date of the sync (decides whether an earlier calendar event is kept)', async () => {
  const { todayIso } = await import('../src/core/dates.js');
  const { deps } = fakes();
  let opts;
  deps.build = async (_s, _k, _p, o) => { opts = o; return { url: 'u', mode: 'full', droppedYears: [] }; };
  await createSyncTrigger(deps)('period', { status: 'due' });
  assert.deepEqual(opts, { todayIso: todayIso(deps.now()) });
});

test('no password chosen: sends without a key (CT0 is built from the state)', async () => {
  const { deps, log } = fakes({ key: null, state: mkState({ settings: { syncMode: 'shortcut', backupProtection: 'none' } }) });
  const out = await createSyncTrigger(deps)('period', { status: 'on_track' });
  assert.equal(out.outcome, 'sent');
  assert.deepEqual(log[0], ['build', null, 'on_track', 2]);
});

test('no protection decision: never sends, even with a stored key', async () => {
  const { deps, log } = fakes({ state: mkState({ settings: { syncMode: 'shortcut' } }) });
  assert.deepEqual(await createSyncTrigger(deps)('period', { status: 'on_track' }), { outcome: 'no_key' });
  assert.deepEqual(log, []);
});

test('turning the password off in Shortcut mode is a protection change that re-sends without a key (CT0)', async () => {
  const { shouldSync } = await import('../src/core/sync.js');
  assert.equal(shouldSync('protection'), true);
  const { deps, log } = fakes({ state: mkState({ settings: { syncMode: 'shortcut', backupProtection: 'none' } }) });
  const out = await createSyncTrigger(deps)('protection', { status: 'on_track' });
  assert.equal(out.outcome, 'sent');
  assert.equal(log[0][1], null, 'the leftover key is not passed: CT0');
});
