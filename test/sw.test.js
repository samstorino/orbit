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
  const want = [...walk('src'), ...walk('icons')].filter((f) => !f.endsWith('dev-seed.js') && !f.endsWith('.DS_Store'));
  for (const f of want) assert.ok(listed.includes(f), `sw.js APP_FILES lacks ${f}`);
  for (const f of ['./', 'index.html', 'manifest.webmanifest', 'shortcut/Petal Sync.shortcut']) assert.ok(listed.includes(f), f);
  assert.ok(!listed.includes('src/ui/dev-seed.js'));
  for (const f of listed.filter((x) => x !== './')) assert.ok(existsSync(join(root, f)), `listed but missing: ${f}`);
});
