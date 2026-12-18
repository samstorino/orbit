import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/store/db.js';

// Minimal in-memory IndexedDB fake: only the surface db.js uses.
function fakeIndexedDB() {
  const hooks = { abortNext: false, failOpen: false };
  const dbs = new Map(); // name -> { stores: Map<storeName, Map> }
  const later = (fn) => queueMicrotask(fn);
  function connection(data) {
    return {
      objectStoreNames: { contains: (n) => data.stores.has(n) },
      createObjectStore(n) { data.stores.set(n, new Map()); },
      transaction(name) {
        const store = data.stores.get(name);
        const tx = {};
        let pending = 0;
        const track = (run) => {
          pending++;
          const req = {};
          later(() => {
            try { req.result = run(); req.onsuccess?.({ target: req }); }
            catch (e) { req.error = e; req.onerror?.({ target: req }); }
            if (--pending === 0) {
              if (hooks.abortNext) { hooks.abortNext = false; tx.error = new Error('QuotaExceededError'); later(() => tx.onabort?.()); }
              else later(() => tx.oncomplete?.());
            }
          });
          return req;
        };
        tx.objectStore = () => ({
          get: (k) => track(() => structuredClone(store.get(k))),
          put: (v, k) => track(() => { store.set(k, structuredClone(v)); return k; }),
          delete: (k) => track(() => { store.delete(k); }),
          clear: () => track(() => { store.clear(); }),
        });
        return tx;
      },
    };
  }
  return {
    hooks,
    open(name) {
      const req = {};
      later(() => {
        if (hooks.failOpen) { hooks.failOpen = false; req.error = new Error('open failed'); req.onerror?.(); return; }
        let data = dbs.get(name);
        const fresh = !data;
        if (fresh) { data = { stores: new Map() }; dbs.set(name, data); }
        req.result = connection(data);
        if (fresh) req.onupgradeneeded?.({ target: req });
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };
}

test('loadState returns the default state when empty', async () => {
  const db = createDb({ indexedDB: fakeIndexedDB() });
  assert.deepEqual(await db.loadState(), {
    v: 1,
    days: {},
    answers: {},
    settings: { eventName: 'Period (est.)', alert: '1 day before', horizon: 3, factors: [] },
    sync: {},
  });
});

test('saveState then loadState round-trips and sets lastChangeAt', async () => {
  const db = createDb({ indexedDB: fakeIndexedDB() });
  const state = await db.loadState();
  state.days['2026-12-01'] = { flow: 'medium', symptoms: ['cramps'], moods: [] };
  await db.saveState(state);
  const back = await db.loadState();
  assert.deepEqual(back.days, state.days);
  assert.match(back.sync.lastChangeAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(state.sync.lastChangeAt, back.sync.lastChangeAt);
});

test('loadKey is null when unset; saveKey round-trips', async () => {
  const db = createDb({ indexedDB: fakeIndexedDB() });
  assert.equal(await db.loadKey(), null);
  const material = { key: { type: 'secret' }, salt: new Uint8Array([1, 2, 3]), iterations: 600000 };
  await db.saveKey(material);
  const back = await db.loadKey();
  assert.deepEqual(back.key, material.key);
  assert.deepEqual([...back.salt], [1, 2, 3]);
  assert.equal(back.iterations, 600000);
});

test('clearAll wipes state and key', async () => {
  const db = createDb({ indexedDB: fakeIndexedDB() });
  const s = await db.loadState();
  s.answers['2026-11-01'] = 'excluded';
  await db.saveState(s);
  await db.saveKey({ key: {}, salt: new Uint8Array(1), iterations: 1 });
  await db.clearAll();
  assert.deepEqual((await db.loadState()).answers, {});
  assert.equal(await db.loadKey(), null);
});

test('saveState rejects when the transaction aborts', async () => {
  const idb = fakeIndexedDB();
  const db = createDb({ indexedDB: idb });
  const state = await db.loadState();
  idb.hooks.abortNext = true;
  await assert.rejects(db.saveState(state), /QuotaExceededError/);
  await db.saveState(state); // later saves still work
});

test('a failed open can be retried', async () => {
  const idb = fakeIndexedDB();
  const db = createDb({ indexedDB: idb });
  idb.hooks.failOpen = true;
  await assert.rejects(db.loadState(), /open failed/);
  assert.equal((await db.loadState()).v, 1);
});
