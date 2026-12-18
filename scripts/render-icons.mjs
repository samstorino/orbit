// Renders icons/icon.svg into the app's PNG icons: opaque RGB (no alpha channel), sRGB-tagged,
// exact sizes. The repo has no dependencies, so Playwright comes from wherever it is installed:
//
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/render-icons.mjs
//
// (e.g. a scratch folder where `npm i playwright && npx playwright install webkit` was run).
// The maskable icon is the same art with the mark (<g id="mark" … scale(1)>) shrunk into the
// maskable safe zone (the central 80% circle). Run `npm run stamp` afterwards.
import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MASKABLE_SCALE = 0.8;

export const OUTPUTS = [
  { file: 'icons/apple-touch-icon.png', size: 180 },
  { file: 'icons/icon-180.png', size: 180 },
  { file: 'icons/icon-192.png', size: 192 },
  { file: 'icons/icon-512.png', size: 512 },
  { file: 'icons/icon-maskable-512.png', size: 512, maskable: true },
];

export const maskableSvg = (svg) => {
  const out = svg.replace(/(<g id="mark"[^>]*scale\()1(\))/, `$1${MASKABLE_SCALE}$2`);
  if (out === svg) throw new Error('icon.svg needs <g id="mark" transform="… scale(1)">');
  return out;
};

// ---- minimal PNG writer: 8-bit RGB (color type 2), with an sRGB chunk ----
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// rgba: Uint8Array of size*size*4 (alpha is dropped; the art is opaque edge to edge).
export function encodeRgbPng(rgba, size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4, o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = rgba[i]; raw[o + 1] = rgba[i + 1]; raw[o + 2] = rgba[i + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('sRGB', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Draws each SVG onto a canvas at the exact pixel size and returns RGB PNG buffers.
export async function renderSvgs(jobs) {
  const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
  const { webkit } = pw.default ?? pw;
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage();
    const out = [];
    for (const { svg, size } of jobs) {
      const px = await page.evaluate(async ({ svg, size }) => {
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, size, size);
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, size, size);
        return Array.from(g.getImageData(0, 0, size, size).data);
      }, { svg, size });
      out.push(encodeRgbPng(Uint8Array.from(px), size));
    }
    return out;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const svg = readFileSync(`${ROOT}icons/icon.svg`, 'utf8');
  const pngs = await renderSvgs(OUTPUTS.map((o) => ({ svg: o.maskable ? maskableSvg(svg) : svg, size: o.size })));
  OUTPUTS.forEach((o, i) => { writeFileSync(`${ROOT}${o.file}`, pngs[i]); console.log(`${o.file} ${o.size}×${o.size}`); });
}
