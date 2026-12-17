import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSyncTrigger } from '../src/ui/sync-trigger.js';

function fakes({ key = { k: 1 }, password = 'pw', result = { url: 'shortcuts://x', mode: 'full', droppedYears: [] } } = {}) {
  const log = [];
  const store = {
    stored: key,
    async loadKey() { return this.stored; },
    async saveKey(k) { log.push(['saveKey', k]); this.stored = k; },
    async saveState(s) { log.push(['saveState', s]); },
  };
  const deps = {
    store,
    askPassword: async () => { log.push(['ask']); return password; },
    derive: async (pw) => { log.push(['derive', pw]); return { derived: pw }; },
    build: async (state, k, prediction) => { log.push(['build', k, prediction.status]); return result; },
    open: (url) => log.push(['open', url]),
    now: () => new Date('2026-12-17T09:00:00.000Z'),
  };
  return { deps, log };
}
const state = { v: 1, days: {}, settings: {}, sync: { lastChangeAt: '2026-12-17T08:00:00.000Z' } };

test('with a stored key: build → save lastSentAt → open link', async () => {
  const { deps, log } = fakes();
  const out = await createSyncTrigger(deps)(state, { status: 'on_track' });
  assert.deepEqual(log.map((x) => x[0]), ['build', 'saveState', 'open']);
  assert.equal(log[1][1].sync.lastSentAt, '2026-12-17T09:00:00.000Z');
  assert.equal(log[2][1], 'shortcuts://x');
  assert.equal(out.sync.lastSentAt, '2026-12-17T09:00:00.000Z');
  assert.equal(state.sync.lastSentAt, undefined, 'input not mutated');
});

test('missing key: asks for the password, re-derives and stores the key first', async () => {
  const { deps, log } = fakes({ key: null });
  await createSyncTrigger(deps)(state, { status: 'late' });
  assert.deepEqual(log.map((x) => x[0]), ['ask', 'derive', 'saveKey', 'build', 'saveState', 'open']);
  assert.deepEqual(log[3][1], { derived: 'pw' });
});

test('password prompt canceled: nothing is sent or saved', async () => {
  const { deps, log } = fakes({ key: null, password: null });
  assert.equal(await createSyncTrigger(deps)(state, { status: 'on_track' }), null);
  assert.deepEqual(log.map((x) => x[0]), ['ask']);
});

test('trimmed result is recorded for the persistent notice', async () => {
  const { deps, log } = fakes({ result: { url: 'u', mode: 'calendar-only', droppedYears: [] } });
  await createSyncTrigger(deps)(state, { status: 'on_track' });
  assert.deepEqual(log[1][1].sync.lastTrim, { mode: 'calendar-only', droppedYears: [] });
});
