import { SHORTCUT_VERSION } from '../version.js';

// iCloud share link for each Orbit Sync version. An iCloud link is a frozen copy of the Shortcut as
// it was when shared, so every SHORTCUT_VERSION bump needs a new link here (a test enforces it).
export const SHORTCUT_ICLOUD_IDS = {
  2: 'd6351adabbd441929428fcf888ea705d',
};
export const SHORTCUT_ICLOUD_ID = SHORTCUT_ICLOUD_IDS[SHORTCUT_VERSION];
export const SHORTCUT_URL = `https://www.icloud.com/shortcuts/${SHORTCUT_ICLOUD_ID}`;
// What the iCloud page's own "Get Shortcut" button opens: Shortcuts, straight to Add Shortcut.
export const SHORTCUT_APP_URL = `workflow://shortcuts/${SHORTCUT_ICLOUD_ID}`;
export const FALLBACK_MS = 1500;

// A "Get Orbit Sync" link. Its href is the iCloud page, so it still works without the click handler.
export const getShortcutLink = (label, cls = 'btn block') =>
  `<a class="${cls}" href="${SHORTCUT_URL}" target="_blank" rel="noopener" data-get-shortcut>${label}</a>`;

const isAppleMobile = (nav) =>
  /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);

// On iPhone and iPad, jump straight into Shortcuts. If the page is still showing after FALLBACK_MS
// (the jump failed), open the iCloud page, whose Get Shortcut button does the same thing.
export function openShortcut(win = window) {
  if (!isAppleMobile(win.navigator)) { win.open(SHORTCUT_URL, '_blank', 'noopener'); return 'page'; }
  const doc = win.document;
  let left = false;
  const onHide = () => { if (doc.visibilityState === 'hidden') left = true; };
  doc.addEventListener('visibilitychange', onHide);
  win.setTimeout(() => {
    doc.removeEventListener('visibilitychange', onHide);
    // A navigation, not window.open: a pop-up from a timer is blocked.
    if (!left && doc.visibilityState === 'visible') win.location.href = SHORTCUT_URL;
  }, FALLBACK_MS);
  win.location.href = SHORTCUT_APP_URL;
  return 'app';
}

// One delegated handler for every [data-get-shortcut] link the app renders.
export function installGetShortcut(win = window) {
  win.document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-get-shortcut]');
    if (!a) return;
    e.preventDefault();
    openShortcut(win);
  });
}
