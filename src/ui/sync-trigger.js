// Sends a sync: key → buildSyncLink → record lastSentAt → open the Petal Sync link.
// When to call it is decided by shouldSync() in core/sync.js; dependencies are injected so the
// flow is unit-tested without IndexedDB or navigation.
import { buildSyncLink, applySyncResult } from '../core/sync.js';
import { newKeyMaterial } from '../core/backup.js';

export function createSyncTrigger({
  store, askPassword, open = (url) => { location.href = url; }, now = () => new Date(),
  build = buildSyncLink, derive = newKeyMaterial,
}) {
  // Resolves to the saved state, or null if the user canceled the password prompt.
  return async function triggerSync(state, prediction) {
    let key = await store.loadKey();
    if (!key) {
      // Storage was cleared: re-derive from the password (a fresh salt is fine, see spec).
      const password = await askPassword();
      if (!password) return null;
      key = await derive(password);
      await store.saveKey(key);
    }
    const result = await build(state, key, prediction);
    const next = applySyncResult(state, result, now().toISOString());
    await store.saveState(next);
    open(result.url);
    return next;
  };
}
