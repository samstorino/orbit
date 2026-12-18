import { DEFAULT_EVENT_NAME } from '../core/sync.js';

const DB_NAME = 'cycle-tracker';
const STORE = 'kv';
const STATE_KEY = 'state';
const KEY_KEY = 'key';

export function defaultState() {
  return {
    v: 1,
    days: {},
    answers: {},
    settings: { eventName: DEFAULT_EVENT_NAME, alert: '1 day before', horizon: 3, factors: [] },
    sync: {},
  };
}

export function createDb({ indexedDB } = globalThis) {
  let opened;
  const open = () => (opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => { opened = undefined; throw e; }));

  async function run(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? req.error ?? new Error('IndexedDB transaction aborted'));
      req.onerror = () => reject(req.error);
    });
  }

  return {
    async loadState() {
      return (await run('readonly', (s) => s.get(STATE_KEY))) ?? defaultState();
    },
    async saveState(state) {
      state.sync = { ...state.sync, lastChangeAt: new Date().toISOString() };
      await run('readwrite', (s) => s.put(state, STATE_KEY));
    },
    async loadKey() {
      return (await run('readonly', (s) => s.get(KEY_KEY))) ?? null;
    },
    async saveKey(material) {
      await run('readwrite', (s) => s.put(material, KEY_KEY));
    },
    async clearAll() {
      await run('readwrite', (s) => s.clear());
    },
  };
}

const shared = createDb();
export const { loadState, saveState, loadKey, saveKey, clearAll } = shared;
