import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const listed = JSON.parse(sw.match(/const APP_FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));

const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

test('service worker precaches every app file (dev seed excluded) and nothing missing', () => {
  // icons/*.svg is the icon's source art (scripts/render-icons.mjs), not served to the app.
  const want = [...walk('src'), ...walk('icons')].filter((f) => !f.endsWith('dev-seed.js') && !f.endsWith('.DS_Store') && !f.endsWith('.svg'));
  for (const f of want) assert.ok(listed.includes(f), `sw.js APP_FILES lacks ${f}`);
  for (const f of ['./', 'index.html', 'manifest.webmanifest', 'shortcut/Orbit Sync.shortcut']) assert.ok(listed.includes(f), f);
  assert.ok(!listed.includes('src/ui/dev-seed.js'));
  assert.ok(!listed.includes('icons/icon.svg'), 'icon source art is not precached');
  for (const f of listed.filter((x) => x !== './')) assert.ok(existsSync(join(root, f)), `listed but missing: ${f}`);
});

test('sw.js carries APP_VERSION literally, so a release changes its bytes and installed apps update', async () => {
  const { APP_VERSION } = await import('../src/version.js');
  assert.equal(sw.match(/const VERSION = '([^']+)';/)?.[1], APP_VERSION);
  const app = readFileSync(join(root, 'src/ui/app.js'), 'utf8');
  assert.match(app, /register\('\.\/sw\.js'\)/, 'registered without a query string');
  assert.match(sw, /cache: 'reload'/, 'precache bypasses the HTTP cache');
});

test('only scope-root and index.html navigations get the app shell', () => {
  assert.match(sw, /isShell/);
  assert.doesNotMatch(sw, /req\.mode === 'navigate' \? caches\.match\('\.\/'/);
});

test('sw.js BUILD matches the content hash of every app file (run `npm run stamp` after any change)', async () => {
  const { buildHash, stampedBuild } = await import('../scripts/stamp.mjs');
  assert.match(sw, /const CACHE = `orbit-\$\{VERSION\}-\$\{BUILD\}`;/, 'cache name includes the build hash');
  assert.equal(stampedBuild(), buildHash(), 'sw.js BUILD is stale: run npm run stamp');
});

test('the app asks the service worker to check for updates when it comes back to the foreground', () => {
  const app = readFileSync(join(root, 'src/ui/app.js'), 'utf8');
  assert.match(app, /\.update\(\)/);
  assert.match(app, /UPDATE_CHECK_MS/);
});

test('activate deletes old caches, including petal-… ones from before the rename', () => {
  assert.match(sw, /OLD_PREFIXES = \['orbit-', 'petal-'\]/);
  assert.match(sw, /k !== CACHE && OLD_PREFIXES\.some/);
});
