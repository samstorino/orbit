// Petal service worker: cache-first for every app file, so the app works offline.
// Registered as sw.js?v=<APP_VERSION>; a new APP_VERSION is a new worker and a new cache.
// Keep APP_FILES in sync with the repo (test/sw.test.js checks it). dev-seed.js is never cached.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `petal-${VERSION}`;
const APP_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'shortcut/Petal Sync.shortcut',
  'src/version.js',
  'src/core/backup.js',
  'src/core/dates.js',
  'src/core/periods.js',
  'src/core/predict.js',
  'src/core/sync.js',
  'src/store/db.js',
  'src/ui/app.js',
  'src/ui/calendar-model.js',
  'src/ui/calendar.js',
  'src/ui/dom.js',
  'src/ui/format.js',
  'src/ui/home-model.js',
  'src/ui/home.js',
  'src/ui/log-model.js',
  'src/ui/log.js',
  'src/ui/model.js',
  'src/ui/placeholders.js',
  'src/ui/registry.js',
  'src/ui/styles.css',
  'src/ui/sync-trigger.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_FILES.map((f) => encodeURI(f)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('petal-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Navigations (any query or hash) get the cached shell.
  const lookup = req.mode === 'navigate' ? caches.match('./', { cacheName: CACHE, ignoreSearch: true }) : caches.match(req, { cacheName: CACHE });
  e.respondWith(lookup.then((hit) => hit || fetch(req)));
});
