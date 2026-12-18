// Home Screen icon: iOS shows a gray letter tile when it can't use the touch icon, so the files and
// links are checked here (render them with scripts/render-icons.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(join(root, f));

function pngInfo(buf) {
  assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG');
  const types = [];
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o);
    types.push(buf.subarray(o + 4, o + 8).toString('ascii'));
    o += len + 12;
  }
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), depth: buf[24], colorType: buf[25], types };
}

test('icon PNGs are opaque 8-bit RGB (no alpha), sRGB-tagged, at their exact sizes', () => {
  for (const [f, size] of [['icons/apple-touch-icon.png', 180], ['icons/icon-180.png', 180], ['icons/icon-192.png', 192],
    ['icons/icon-512.png', 512], ['icons/icon-maskable-512.png', 512]]) {
    const i = pngInfo(read(f));
    assert.deepEqual([i.w, i.h], [size, size], f);
    assert.equal(i.colorType, 2, `${f} must be RGB without alpha`);
    assert.equal(i.depth, 8, f);
    assert.ok(i.types.includes('sRGB'), `${f} sRGB chunk`);
    assert.ok(!i.types.includes('tRNS'), `${f} has transparency`);
  }
});

test('index.html links the 180×180 touch icon early in <head>, plus the precomposed name', () => {
  const html = read('index.html').toString();
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /<link rel="apple-touch-icon" sizes="180x180" href="icons\/apple-touch-icon\.png">/);
  assert.match(head, /<link rel="apple-touch-icon-precomposed" sizes="180x180" href="icons\/apple-touch-icon\.png">/);
  assert.ok(head.indexOf('apple-touch-icon') < head.indexOf('stylesheet'), 'before the stylesheet and script');
});

test('manifest lists opaque 180/192/512 icons and a maskable one', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  const by = (s, p = 'any') => m.icons.find((i) => i.sizes === s && (i.purpose ?? 'any') === p);
  for (const s of ['180x180', '192x192', '512x512']) assert.ok(by(s), s);
  assert.ok(by('512x512', 'maskable'));
  for (const i of m.icons) assert.ok(read(i.src).length > 0, i.src);
});
