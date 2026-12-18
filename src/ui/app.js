// Orbit app shell: boot, state, hash router, tab bar, sync wiring.
// Screens plug in through registry.js; see the ctx shape documented there.
import { todayIso } from '../core/dates.js';
import { shouldSync } from '../core/sync.js';
import { newKeyMaterial, backupsSupported, protectionOf, UNSUPPORTED_TEXT } from '../core/backup.js';
import * as db from '../store/db.js';
import { APP_VERSION } from '../version.js';
import { predictFromState, pruneAnswers } from './model.js';
import { createSyncTrigger, rederiveKey } from './sync-trigger.js';
import { getRoute, getAction, parseRoute, routeHash, TABS } from './registry.js';
import { askPassword, esc, icon, openSheet, toast } from './dom.js';
import './home.js';
import './calendar.js';
import './log.js';
import './settings.js';
import './onboarding.js';
import { installGetShortcut } from './get-shortcut.js';
import { isFirstRun, startShortcutSetup } from './onboarding-model.js';
import { migrateProtection, normalizeLoaded, shortcutOutdated } from './settings-model.js';
import { protectSheet } from './backup-sheets.js';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const isDev = DEV_HOSTS.has(location.hostname);

// In-memory store for ?seed= (dev only): nothing is persisted, sync links are not opened.
// &nokey=1 simulates a phone without a stored backup key. JSON copies, not structuredClone (iOS 15.4+).
const copy = (x) => JSON.parse(JSON.stringify(x));
function memoryStore(initial, { noKey = false } = {}) {
  let state = initial, key = null, keyless = noKey;
  return {
    loadState: async () => copy(state),
    saveState: async (s) => { s.sync = { ...s.sync, lastChangeAt: new Date().toISOString() }; state = copy(s); },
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
    if (s) return { store: memoryStore(s, { noKey: url.searchParams.has('nokey') }), dev: seed };
  } else if (url.searchParams.has('seed')) {
    url.searchParams.delete('seed'); // ignored outside localhost
    history.replaceState(null, '', url);
  }
  return { store: db, dev: null };
}

async function boot() {
  const { store, dev } = await pickStore();
  let state = normalizeLoaded(await store.loadState()); // older builds allowed 4-6 periods ahead
  // Phones set up with a password before it became optional keep it, with no prompt (in memory;
  // saved with the next change).
  state = migrateProtection(state, Boolean(await store.loadKey()));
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
    let left = false;
    const onLeave = () => { left = true; };
    const onHidden = () => { if (document.visibilityState === 'hidden') left = true; };
    window.addEventListener('pagehide', onLeave, { once: true });
    document.addEventListener('visibilitychange', onHidden);
    location.href = url;
    setTimeout(() => {
      window.removeEventListener('pagehide', onLeave);
      document.removeEventListener('visibilitychange', onHidden);
      // Shortcuts opened (even briefly): the link worked, so no fallback button.
      if (left || document.visibilityState !== 'visible') return;
      openSheet({
        title: 'Send to Orbit Sync',
        body: '<p>Tap to open Orbit Sync and finish the backup.</p>' +
          `<a class="btn block" href="${esc(url)}" data-act="go">Send to Orbit Sync</a>`,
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

  // No protection decision, or a password with no stored key ≈ this phone's storage was wiped (key
  // and data share one store). Never derive a key behind an automatic sync: that would overwrite
  // the only backup with an empty history.
  // opts are the original sync's (forceShortcut for the setup's test sync), so "Use my backup
  // password" sends that same sync. "Set up backups" never restarts first-run onboarding on a phone
  // with data: it goes to the Orbit Sync setup (not offered from inside it).
  function restoreOrSetup(change, opts = {}) {
    const hasData = Object.keys(state.days ?? {}).length > 0;
    const buttons = [{ label: 'Restore from backup', run: () => ctx().action('restore') }];
    if (!opts.forceShortcut) {
      buttons.push({ label: 'Set up backups', run: () => (hasData ? startShortcutSetup(navigate) : navigate('onboarding')) });
    }
    if (change === 'backupNow' && protectionOf(state) === 'password') {
      buttons.push({
        label: 'Use my backup password',
        run: async () => { if (await rederiveKey({ store, askPassword })) await sync('backupNow', opts); },
      });
    } else if (change === 'backupNow') { // not decided yet: ask, then send
      buttons.push({
        label: 'Choose backup protection',
        run: async () => { if (await protectSheet(ctx())) await sync('backupNow', opts); },
      });
    }
    choice('Restore or set up', "Backups aren't set up on this phone. If you've used Orbit before, restore your backup first; " +
      (change === 'backupNow' ? 'backing up instead replaces the backup in iCloud with what is on this phone.' : 'nothing was sent.'), buttons);
  }

  // opts.forceShortcut: the Orbit Sync setup's test sync (sent while still in manual mode).
  // Resolves to the outcome: 'sent' | 'skip' | 'manual' | 'no_key' | 'outdated' | 'error'.
  async function sync(change = 'backupNow', opts = {}) {
    // The installed Shortcut is older than this build's (v1 was "Petal Sync"): opening Orbit Sync
    // would only show a "shortcut not found" error. Automatic syncs wait; Back up offers the update.
    if (shortcutOutdated(state) && !opts.forceShortcut) {
      if (change === 'backupNow') {
        choice('Orbit Sync is out of date', 'Get the latest Orbit Sync to keep backing up and updating your calendar.',
          [{ label: 'Get the latest', run: () => startShortcutSetup(navigate) }]);
      }
      return 'outdated';
    }
    let r;
    try {
      r = await triggerSync(change, model.prediction, opts);
    } catch (e) {
      console.error(e);
      toast(backupsSupported() ? "Couldn't start the backup. Try again from Settings." : UNSUPPORTED_TEXT);
      return 'error';
    }
    switch (r.outcome) {
      case 'sent': state = r.state; refresh(); break;
      case 'no_key': restoreOrSetup(change, opts); break;
      case 'manual': if (change === 'backupNow') ctx().action('export'); break;
      default: break;
    }
    return r.outcome;
  }

  // Ask once, after the first save with logged days, that iOS keep Orbit's storage (best effort).
  const PERSIST_KEY = 'petal.persistAsked';
  function askPersist(s) {
    try {
      if (dev || !Object.keys(s.days ?? {}).length || localStorage.getItem(PERSIST_KEY)) return;
      localStorage.setItem(PERSIST_KEY, '1');
      navigator.storage?.persist?.()?.catch?.(() => {});
    } catch { /* ignored */ }
  }

  // Every state change goes through here. Tag-only edits pass change 'tags' and never sync.
  // Resolves to false when saving failed (nothing changed, nothing sent).
  async function commit(next, change) {
    next = pruneAnswers(next);
    try {
      await store.saveState(next);
    } catch (e) {
      console.error(e);
      toast("Couldn't save. Try again.");
      return false;
    }
    state = next;
    askPersist(next);
    refresh();
    if (shouldSync(change)) await sync(change);
    return true;
  }

  const navigate = (name, params) => { location.hash = routeHash(name, params); };
  const ctx = () => ({
    state, model, today: model.today, todayIso: today, commit, sync, navigate, dev, version: APP_VERSION, store,
    // Closing a sheet returns to the tab as it was (e.g. the calendar's month and selected day).
    back: () => navigate(lastTab, current?.name === lastTab ? current.params : {}),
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
    // The status-bar area matches this screen's top tint (lavender blush, rose during a period, gray when late).
    const tint = getComputedStyle(screen).getPropertyValue('--tint').trim();
    if (tint) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tint);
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
    // Closing a sheet back onto the tab it opened over keeps that page where it was scrolled
    // (the sheet's scroll lock restored it); any other navigation starts at the top.
    const closingOnto = sheet && def && name === lastTab;
    if (sheet) { const s = sheet; sheet = null; s.cleanup?.(); }
    lastTab = def ? name : 'home';
    const y = window.scrollY;
    drawScreen(lastTab, def ? params : {});
    window.scrollTo(0, closingOnto ? y : 0);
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
  // Hairline under the top bar once content scrolls beneath it.
  const markScrolled = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 2);
  window.addEventListener('scroll', markScrolled, { passive: true });
  window.addEventListener('hashchange', route);
  installGetShortcut();
  route();

  if ('serviceWorker' in navigator && (!isDev || new URLSearchParams(location.search).has('sw'))) {
    // A release changes sw.js (its BUILD hash); the new worker takes over and we reload onto it once.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      toast('Orbit was updated.');
      setTimeout(() => location.reload(), 600);
    });
    // An installed app can stay open for days: check for a new sw.js whenever it comes back to the
    // foreground, at most once a minute.
    const UPDATE_CHECK_MS = 60000;
    let lastCheck = Date.now();
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
        lastCheck = Date.now();
        reg.update().catch(() => {});
      });
    }).catch((e) => console.warn('SW', e));
  }
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = '<p style="padding:24px">Orbit couldn\'t start. Close and reopen the app.</p>';
});
