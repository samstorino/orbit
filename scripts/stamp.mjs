// `npm run stamp`: writes a content hash of every APP_FILES entry into sw.js (const BUILD). Any
// change to an app file then changes sw.js's bytes, which is how an installed app notices an update
// (test/sw.test.js fails until this is run). Node only, no dependencies.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUILD_RE = /const BUILD = '([0-9a-f]*)';/;

export function appFiles(swText) {
  const list = swText.match(/const APP_FILES = (\[[\s\S]*?\]);/)[1];
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

// sha256 over each listed file's path and bytes, in list order. './' is index.html again and sw.js
// is never listed (it holds the hash).
export function buildHash(root = ROOT) {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const h = createHash('sha256');
  for (const f of appFiles(sw)) {
    if (f === './' || f === 'sw.js') continue;
    h.update(`${f}\0`);
    h.update(readFileSync(join(root, f)));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 16);
}

export const stampedBuild = (root = ROOT) => readFileSync(join(root, 'sw.js'), 'utf8').match(BUILD_RE)?.[1];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(ROOT, 'sw.js');
  const sw = readFileSync(file, 'utf8');
  if (!BUILD_RE.test(sw)) throw new Error("sw.js has no const BUILD = '…'; line");
  const hash = buildHash();
  writeFileSync(file, sw.replace(BUILD_RE, `const BUILD = '${hash}';`));
  console.log(`sw.js BUILD = ${hash}`);
}
