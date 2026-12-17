// Petal app shell: boot, state, hash router, tab bar, sync wiring.
// Screens plug in through registry.js; see the ctx shape documented there.
import { todayIso } from '../core/dates.js';
import { shouldSync } from '../core/sync.js';
import { newKeyMaterial } from '../core/backup.js';
import { buildPeriods } from '../core/periods.js';
import * as db from '../store/db.js';
import { APP_VERSION } from '../version.js';
import { predictFromState, pruneAnswers } from './model.js';
import { createSyncTrigger, rederiveKey } from './sync-trigger.js';
import { getRoute, getAction, parseRoute, routeHash, TABS } from './registry.js';
import { askPassword, esc, icon, openSheet, toast } from './dom.js';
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
// &nokey=1 simulates a phone without a stored backup key.
function memoryStore(initial, { noKey = false } = {}) {
  let state = initial, key = null, keyless = noKey;
  return {
    loadState: async () => structuredClone(state),
    saveState: async (s) => { s.sync = { ...s.sync, lastChangeAt: new Date().toISOString() }; state = structuredClone(s); },
    loadKey: async () => (keyless ? key : (key ??= await newKeyMaterial('dev', 1000))),
    saveKey: async (k) => { key = k; keyless = false; },
  };
}

async function pickStore() {
  const url = new URL(location.href);
  const seed = url.searchParams.get('seed');
  if (seed && isDev) {
    const { seedState } = await import('./dev-seed.js');
    const s = seedState(seed, todayIso());
    if (s) {
      // &lastsent=N: pretend the last sent backup held N periods (exercises the fewer-periods guard).
      if (url.searchParams.has('lastsent')) s.sync.lastSentPeriodCount = Number(url.searchParams.get('lastsent'));
      return { store: memoryStore(s, { noKey: url.searchParams.has('nokey') }), dev: seed };
    }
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

  // iOS can refuse a shortcuts:// navigation that doesn't come straight from a tap (we get here
  // after several awaits). If the page is still showing 1.5 s later, offer a real button.
  function openSyncLink(url) {
    location.href = url;
    setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      openSheet({
        title: 'Send to Petal Sync',
        body: '<p>Tap to open Petal Sync and finish the backup.</p>' +
          `<a class="btn block" href="${esc(url)}" data-act="go">Send to Petal Sync</a>`,
        onAction: (_act, _b, { close }) => setTimeout(close, 300),
      });
    }, 1500);
  }

  const triggerSync = createSyncTrigger({
    store,
    getState: () => state,
    open: dev ? (url) => toast(`Dev seed: sync link built (${Math.round(url.length / 1024)} KB), not opened.`) : openSyncLink,
  });

  const choice = (title, text, buttons) => openSheet({
    title,
    body: `<p>${esc(text)}</p>${buttons.map((b, i) => `<button class="btn block ${i ? 'o' : ''}" data-act="${i}">${esc(b.label)}</button>`).join('')}`,
    onAction: (act, _b, { close }) => { close(); buttons[Number(act)]?.run(); },
  });

  // No stored key ≈ this phone's storage was wiped (key and data share one store). Never derive a
  // key behind an automatic sync: that would overwrite the only backup with an empty history.
  function restoreOrSetup(change) {
    const buttons = [
      { label: 'Restore from backup', run: () => ctx().action('restore') },
      { label: 'Set up backups', run: () => navigate('onboarding') },
    ];
    if (change === 'backupNow') {
      buttons.push({
        label: 'Use my backup password',
        run: async () => { if (await rederiveKey({ store, askPassword })) sync('backupNow'); },
      });
    }
    choice('Restore or set up', "Backups aren't set up on this phone. If you've used Petal before, restore your backup first; " +
      (change === 'backupNow' ? 'entering your password instead replaces the backup in iCloud with what is on this phone.' : 'nothing was sent.'), buttons);
  }

  const periodCounts = () => [buildPeriods(state.days ?? {}).periods.length, state.sync?.lastSentPeriodCount];

  async function sync(change = 'backupNow', opts = {}) {
    let r;
    try {
      r = await triggerSync(change, model.prediction, opts);
    } catch (e) {
      console.error(e);
      toast("Couldn't start the backup. Try again from Settings.");
      return;
    }
    const [now, last] = periodCounts();
    switch (r.outcome) {
      case 'sent': state = r.state; refresh(); break;
      case 'no_key': restoreOrSetup(change); break;
      case 'fewer_periods':
        choice('Backup not sent', `This phone has ${now} periods but your last backup had ${last}, so Petal didn't replace it. ` +
          'If data is missing, restore your backup. If you deleted periods on purpose, use Back up now in Settings.',
        [{ label: 'Restore from backup', run: () => ctx().action('restore') }, { label: 'Export backup', run: () => ctx().action('export') }]);
        break;
      case 'confirm_fewer':
        choice('Send a smaller backup?', `Your last backup had ${last} periods; this phone has ${now}. Sending replaces that backup.`,
          [{ label: 'Send anyway', run: () => sync('backupNow', { confirmed: true }) },
            { label: 'Restore from backup', run: () => ctx().action('restore') }]);
        break;
      case 'manual': if (change === 'backupNow') ctx().action('export'); break;
      default: break;
    }
  }

  // Every state change goes through here. Tag-only edits pass change 'tags' and never sync.
  async function commit(next, change) {
    next = pruneAnswers(next);
    await store.saveState(next);
    state = next;
    refresh();
    if (shouldSync(change)) await sync(change);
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
    // A release changes sw.js (its VERSION); the new worker takes over and we reload onto it once.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      toast('Petal was updated.');
      setTimeout(() => location.reload(), 600);
    });
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e));
  }
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = '<p style="padding:24px">Petal couldn\'t start. Close and reopen the app.</p>';
});
