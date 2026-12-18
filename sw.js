// Orbit service worker: cache-first for every app file, so the app works offline.
// An installed app notices a release only when this file's bytes change. BUILD is a content hash of
// every APP_FILES entry, written by `npm run stamp` (test/sw.test.js fails while it is stale), so any
// app change updates it. VERSION must equal APP_VERSION in src/version.js (also checked). Keep
// APP_FILES in sync with the repo (also checked). dev-seed.js is never cached.
const VERSION = '0.1.0';
const BUILD = 'a2d0a1f60707110b';
const CACHE = `orbit-${VERSION}-${BUILD}`;
// Caches from before the rename to Orbit were named petal-…; activate deletes those too.
const OLD_PREFIXES = ['orbit-', 'petal-'];
const APP_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'shortcut/Orbit Sync.shortcut',
  'src/version.js',
  'src/core/backup.js',
  'src/core/dates.js',
  'src/core/periods.js',
  'src/core/predict.js',
  'src/core/sync.js',
  'src/store/db.js',
  'src/ui/app.js',
  'src/ui/backup-flow.js',
  'src/ui/backup-sheets.js',
  'src/ui/calendar-model.js',
  'src/ui/calendar.js',
  'src/ui/dom.js',
  'src/ui/format.js',
  'src/ui/history-csv.js',
  'src/ui/history-form.js',
  'src/ui/home-model.js',
  'src/ui/get-shortcut.js',
  'src/ui/home.js',
  'src/ui/log-model.js',
  'src/ui/log.js',
  'src/ui/model.js',
  'src/ui/onboarding-model.js',
  'src/ui/onboarding.js',
  'src/ui/pager.js',
  'src/ui/registry.js',
  'src/ui/settings-model.js',
  'src/ui/settings.js',
  'src/ui/sheet-drag.js',
  'src/ui/styles.css',
  'src/ui/sync-trigger.js',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache so a new version never stores stale files.
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(APP_FILES.map((f) => new Request(encodeURI(f), { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && OLD_PREFIXES.some((p) => k.startsWith(p))).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const scope = new URL(self.registration.scope);
// The app page itself: the scope root or index.html, with any query (?seed=…) or hash.
const isShell = (url) => url.pathname === scope.pathname || url.pathname === `${scope.pathname}index.html`;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const lookup = req.mode === 'navigate' && isShell(url)
    ? caches.match('./', { cacheName: CACHE })
    : caches.match(req, { cacheName: CACHE });
  e.respondWith(lookup.then((hit) => hit || fetch(req)));
});
