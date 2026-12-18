import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHORTCUT_VERSION } from '../src/version.js';
import {
  SHORTCUT_ICLOUD_IDS, SHORTCUT_URL, SHORTCUT_APP_URL, FALLBACK_MS, getShortcutLink, openShortcut,
} from '../src/ui/get-shortcut.js';

test('every Shortcut version bump comes with its own iCloud link', () => {
  assert.match(SHORTCUT_ICLOUD_IDS[SHORTCUT_VERSION] ?? '', /^[0-9a-f]{32}$/,
    'bumped SHORTCUT_VERSION: share the new Orbit Sync from Shortcuts and add its iCloud id');
  assert.equal(SHORTCUT_URL, `https://www.icloud.com/shortcuts/${SHORTCUT_ICLOUD_IDS[SHORTCUT_VERSION]}`);
  assert.equal(SHORTCUT_APP_URL, `workflow://shortcuts/${SHORTCUT_ICLOUD_IDS[SHORTCUT_VERSION]}`);
});

test('the link points at the iCloud page, never the raw .shortcut file', () => {
  const html = getShortcutLink('Get Orbit Sync');
  assert.ok(html.includes(`href="${SHORTCUT_URL}"`));
  assert.ok(html.includes('data-get-shortcut'));
  assert.ok(!html.includes('.shortcut"'));
});

function fakeWin(ua, { platform = 'iPhone', touch = 5 } = {}) {
  const listeners = new Set(); const timers = []; const opened = [];
  const doc = { visibilityState: 'visible',
    addEventListener: (_t, f) => listeners.add(f), removeEventListener: (_t, f) => listeners.delete(f) };
  const win = { navigator: { userAgent: ua, platform, maxTouchPoints: touch }, document: doc, location: { href: '' },
    setTimeout: (f, ms) => timers.push([f, ms]), open: (u) => opened.push(u) };
  const hide = () => { doc.visibilityState = 'hidden'; listeners.forEach((f) => f()); };
  return { win, doc, timers, opened, hide, listeners };
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';

test('iPhone: jumps into Shortcuts and skips the fallback once the app takes over', () => {
  const f = fakeWin(IPHONE);
  assert.equal(openShortcut(f.win), 'app');
  assert.equal(f.win.location.href, SHORTCUT_APP_URL);
  assert.equal(f.timers[0][1], FALLBACK_MS);
  f.hide(); f.doc.visibilityState = 'visible';   // came back later
  f.timers[0][0]();
  assert.equal(f.win.location.href, SHORTCUT_APP_URL);
  assert.deepEqual(f.opened, []);
  assert.equal(f.listeners.size, 0);
});

test('iPhone: opens the iCloud page when Shortcuts never opened', () => {
  const f = fakeWin(IPHONE);
  openShortcut(f.win);
  f.timers[0][0]();
  assert.equal(f.win.location.href, SHORTCUT_URL);
  assert.deepEqual(f.opened, []);
});

test('iPad reporting as a Mac still jumps into Shortcuts; a real Mac opens the page', () => {
  assert.equal(openShortcut(fakeWin('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', { platform: 'MacIntel', touch: 5 }).win), 'app');
  const mac = fakeWin('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', { platform: 'MacIntel', touch: 0 });
  assert.equal(openShortcut(mac.win), 'page');
  assert.deepEqual(mac.opened, [SHORTCUT_URL]);
  assert.equal(mac.win.location.href, '');
});
