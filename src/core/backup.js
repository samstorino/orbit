const subtle = globalThis.crypto.subtle;
const DEFAULT_ITERATIONS = 600000;
const B64URL = /^[A-Za-z0-9_-]*$/;
const MAX_ITERATIONS = 10000000; // a hostile file can't make PBKDF2 run for minutes

export class BackupError extends Error {
  constructor(code) {
    super(code);
    this.name = 'BackupError';
    this.code = code;
  }
}

export function b64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64url(str) {
  if (!B64URL.test(str) || str.length % 4 === 1) throw new BackupError('bad_format');
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function deriveKey(password, salt, iterations = DEFAULT_ITERATIONS) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function newKeyMaterial(password, iterations = DEFAULT_ITERATIONS) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { key: await deriveKey(password, salt, iterations), salt, iterations };
}

// Backups gzip before encrypting; CompressionStream arrived in iOS 16.4. Callers check this before
// any backup, export, restore or Petal Sync setup and show UNSUPPORTED_TEXT instead of failing.
export const backupsSupported = (g = globalThis) =>
  typeof g.CompressionStream === 'function' && typeof g.DecompressionStream === 'function';
export const UNSUPPORTED_TEXT = 'Backups need iOS 16.4 or later.';

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encryptState(state, { key, salt, iterations }) {
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(state)), new CompressionStream('gzip'));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, packed));
  return `CT1.${iterations}.${b64url(salt)}.${b64url(iv)}.${b64url(ct)}`;
}

export async function decryptBackup(text, password) {
  const parts = String(text).trim().split('.');
  if (parts.length !== 5 || parts[0] !== 'CT1' || !/^[1-9]\d*$/.test(parts[1])) throw new BackupError('bad_format');
  const iterations = Number(parts[1]);
  if (iterations > MAX_ITERATIONS) throw new BackupError('bad_format');
  const [salt, iv, ct] = parts.slice(2).map(unb64url);
  if (!salt.length || iv.length !== 12 || ct.length < 16) throw new BackupError('bad_format');

  let packed;
  try {
    const key = await deriveKey(password, salt, iterations);
    packed = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
  } catch {
    throw new BackupError('wrong_password');
  }

  let state;
  try {
    state = JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream('gzip'))));
  } catch {
    throw new BackupError('bad_format');
  }
  const years = [...new Set(Object.keys(state.days ?? {}).map((d) => Number(d.slice(0, 4))))].sort((a, b) => a - b);
  return { state, years };
}
