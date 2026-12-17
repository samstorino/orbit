// Petal app shell: boot, state, hash router, tab bar, sync wiring.
// Screens plug in through registry.js; see the ctx shape documented there.
import { todayIso } from '../core/dates.js';
import { shouldSync } from '../core/sync.js';
import { newKeyMaterial } from '../core/backup.js';
import * as db from '../store/db.js';
import { APP_VERSION } from '../version.js';
import { predictFromState, pruneAnswers } from './model.js';
import { createSyncTrigger } from './sync-trigger.js';
import { getRoute, getAction, parseRoute, routeHash, TABS } from './registry.js';
import { askPassword, icon, toast } from './dom.js';
import './home.js';
import './placeholders.js';
// Task 9 screens go here, after placeholders.js, so they replace them:
// import './calendar.js'; import './log.js';
import './settings.js';
import './onboarding.js';
import { isFirstRun } from './onboarding-model.js';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const isDev = DEV_HOSTS.has(location.hostname);

// In-memory store for ?seed= (dev only): nothing is persisted, sync links are not opened.
function memoryStore(initial) {
  let state = initial, key = null;
  return {
    loadState: async () => structuredClone(state),
    saveState: async (s) => { s.sync = { ...s.sync, lastChangeAt: new Date().toISOString() }; state = structuredClone(s); },
    loadKey: async () => (key ??= await newKeyMaterial('dev', 1000)),
    saveKey: async (k) => { key = k; },
  };
}

async function pickStore() {
  const url = new URL(location.href);
  const seed = url.searchParams.get('seed');
  if (seed && isDev) {
    const { seedState } = await import('./dev-seed.js');
    const s = seedState(seed, todayIso());
    if (s) return { store: memoryStore(s), dev: seed };
  } else if (url.searchParams.has('seed')) {
    url.searchParams.delete('seed'); // ignored outside localhost
    history.replaceState(null, '', url);
  }
  return { store: db, dev: null };
}

async function boot() {
  const { store, dev } = await pickStore();
  let state = await store.loadState();
  let today = todayIso();
  let model = predictFromState(state, today);
  let lastTab = 'home';
  let current = null; // { name, cleanup }
  let sheet = null;   // { name, cleanup }

  let screen = document.createElement('main');
  const nav = document.createElement('nav');
  nav.className = 'tab';
  nav.setAttribute('aria-label', 'Tabs');
  document.getElementById('app').replaceChildren(screen, nav);

  const triggerSync = createSyncTrigger({
    store,
    askPassword,
    open: dev ? (url) => toast(`Dev seed: sync link built (${Math.round(url.length / 1024)} KB), not opened.`) : undefined,
  });

  async function sync() {
    try {
      const saved = await triggerSync(state, model.prediction);
      if (saved) { state = saved; refresh(); }
    } catch (e) {
      console.error(e);
      toast("Couldn't start the backup. Try again from Settings.");
    }
  }

  // Every state change goes through here. Tag-only edits pass change 'tags' and never sync.
  async function commit(next, change) {
    next = pruneAnswers(next);
    await store.saveState(next);
    state = next;
    refresh();
    if (shouldSync(change)) await sync();
  }

  const navigate = (name, params) => { location.hash = routeHash(name, params); };
  const ctx = () => ({
    state, model, today: model.today, todayIso: today, commit, sync, navigate, dev, version: APP_VERSION, store,
    back: () => navigate(lastTab),
    action: (name, ...args) => {
      const fn = getAction(name);
      return fn ? fn(ctx(), ...args) : toast('Not available yet.');
    },
  });

  function drawTabs(active) {
    nav.innerHTML = TABS.map((t) => `<a href="${routeHash(t.route)}" class="${t.route === active ? 'on' : ''}"` +
      `${t.route === active ? ' aria-current="page"' : ''}>${icon(t.icon, 26)}${t.label}</a>`).join('');
  }

  function drawScreen(name, params = {}) {
    current?.cleanup?.();
    const route = getRoute(name) ?? getRoute('home');
    const fresh = document.createElement('main');
    screen.replaceWith(fresh);
    screen = fresh;
    current = { name, params, cleanup: route.render(screen, ctx(), params) };
    drawTabs(name);
    nav.hidden = name === 'onboarding'; // full-screen setup flow
  }

  function route() {
    const { name, params } = parseRoute(location.hash);
    const def = getRoute(name);
    if (def?.sheet) {
      if (!current) drawScreen(lastTab);
      sheet?.cleanup?.();
      sheet = { name, cleanup: def.render(null, ctx(), params) };
      return;
    }
    if (sheet) { const s = sheet; sheet = null; s.cleanup?.(); }
    lastTab = def ? name : 'home';
    drawScreen(lastTab, def ? params : {});
    window.scrollTo(0, 0);
  }

  // Re-render the visible tab with fresh state (keeps an open sheet open).
  function refresh() {
    model = predictFromState(state, today);
    drawScreen(current?.name ?? lastTab, current?.params);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && todayIso() !== today) { today = todayIso(); refresh(); }
  });
  // First run (no data, no key): start onboarding. Seeded dev states skip it.
  if (!dev && parseRoute(location.hash).name !== 'onboarding' && isFirstRun(state, await store.loadKey())) {
    history.replaceState(null, '', routeHash('onboarding'));
  }
  window.addEventListener('hashchange', route);
  route();

  if ('serviceWorker' in navigator && (!isDev || new URLSearchParams(location.search).has('sw'))) {
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch((e) => console.warn('SW', e));
  }
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = '<p style="padding:24px">Petal couldn\'t start. Close and reopen the app.</p>';
});
