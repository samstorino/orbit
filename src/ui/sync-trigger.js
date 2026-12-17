// Sends a sync: gate → buildSyncLink → record lastSentAt → open the Petal Sync link.
// syncGate() in core/sync.js decides whether a change may send at all. Dependencies are injected
// so the flow is unit-tested without IndexedDB or navigation.
import { buildSyncLink, applySyncResult, syncGate, syncModeOf } from '../core/sync.js';
import { buildPeriods } from '../core/periods.js';
import { newKeyMaterial } from '../core/backup.js';

export function createSyncTrigger({
  store, getState, open = (url) => { location.href = url; }, now = () => new Date(), build = buildSyncLink,
}) {
  // Resolves to { outcome: 'sent', state } or { outcome: <gate result> } when nothing was sent.
  // A missing key is never re-derived here: the caller offers restore / setup (see rederiveKey).
  return async function triggerSync(change, prediction, { confirmed = false } = {}) {
    const state = getState();
    const key = await store.loadKey();
    const periodCount = buildPeriods(state.days ?? {}).periods.length;
    let gate = syncGate({
      change, mode: syncModeOf(state), hasKey: !!key, periodCount, lastSentPeriodCount: state.sync?.lastSentPeriodCount,
    });
    if (gate === 'confirm_fewer' && confirmed) gate = 'send';
    if (gate !== 'send') return { outcome: gate };

    const result = await build(state, key, prediction);
    // Merge only the sync record into the latest state, so edits made meanwhile survive.
    const next = applySyncResult(getState(), result, now().toISOString(), periodCount);
    await store.saveState(next);
    open(result.url);
    return { outcome: 'sent', state: next };
  };
}

// Explicit user choice only ("Use my backup password"): asks for the password twice, derives and
// stores a new key. Resolves to false if canceled.
export async function rederiveKey({ store, askPassword, derive = newKeyMaterial }) {
  const password = await askPassword({ confirm: true });
  if (!password) return false;
  await store.saveKey(await derive(password));
  return true;
}
