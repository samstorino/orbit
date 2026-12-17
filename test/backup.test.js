import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/core/dates.js';
import { newKeyMaterial, encryptState, decryptBackup, BackupError, b64url, unb64url } from '../src/core/backup.js';

const IT = 1000;

function emptyState(days = {}) {
  return { v: 1, days, answers: {}, settings: { eventName: '🌸', alert: '1 day before', horizon: 3, factors: [] }, sync: {} };
}

test('round-trips a state with 2 years of days', async () => {
  const state = emptyState({
    '2024-12-30': { flow: 'light', symptoms: ['cramps'], moods: [] },
    '2025-01-02': { symptoms: [], moods: ['calm'], note: 'héllo ✓' },
  });
  const km = await newKeyMaterial('pw', IT);
  const text = await encryptState(state, km);
  const out = await decryptBackup(text, 'pw');
  assert.deepEqual(out.state, state);
  assert.deepEqual(out.years, [2024, 2025]);
});

test('iteration counts above 10,000,000 are rejected as bad_format before deriving', async () => {
  const km = await newKeyMaterial('pw', IT);
  const text = await encryptState(emptyState(), km);
  const huge = text.replace(/^CT1\.1000\./, 'CT1.10000001.');
  await assert.rejects(decryptBackup(huge, 'pw'), (e) => e instanceof BackupError && e.code === 'bad_format');
  const atCap = text.replace(/^CT1\.1000\./, 'CT1.10000000.');
  assert.notEqual(atCap, text);
});

test('wrong password -> wrong_password', async () => {
  const km = await newKeyMaterial('pw', IT);
  const text = await encryptState(emptyState(), km);
  await assert.rejects(decryptBackup(text, 'nope'), (e) => e instanceof BackupError && e.code === 'wrong_password');
});

test('corrupted text -> bad_format', async () => {
  for (const bad of ['', 'garbage', 'CT1.x.y.z.w', 'CT2.1000.aa.bb.cc', 'CT1.1000.a!.b.c', 'CT1.1000.AAAA']) {
    await assert.rejects(decryptBackup(bad, 'pw'), (e) => e instanceof BackupError && e.code === 'bad_format', bad);
  }
});

test('output format has no + / =', async () => {
  const km = await newKeyMaterial('pw', IT);
  const text = await encryptState(emptyState({ '2025-01-01': { symptoms: [], moods: [] } }), km);
  assert.match(text, /^CT1\.\d+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
});

test('b64url round-trips', () => {
  const b = Uint8Array.from([251, 255, 254, 0, 1]);
  assert.deepEqual(unb64url(b64url(b)), b);
});

test('10 years of daily logs encrypt under 40 KiB', async () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const tags = ['cramps', 'headache', 'bloating', 'fatigue', 'acne', 'tender'];
  const flows = ['light', 'medium', 'heavy', 'medium', 'light'];
  const days = {};
  let day = '2016-01-01';
  for (let i = 0; i < 3650; i++) {
    const inPeriod = i % 28 < 5;
    const e = { symptoms: [], moods: [] };
    if (inPeriod) e.flow = flows[i % 28];
    if (rnd() < 0.3) {
      e.symptoms.push(tags[Math.floor(rnd() * tags.length)]);
      e.moods.push(['calm', 'low', 'irritable', 'happy'][Math.floor(rnd() * 4)]);
    }
    days[day] = e;
    day = addDays(day, 1);
  }
  const km = await newKeyMaterial('pw', IT);
  const text = await encryptState(emptyState(days), km);
  console.log(`10-year backup size: ${text.length} chars`);
  assert.ok(text.length < 40 * 1024, `size ${text.length}`);
});

test('default iterations is 600000', async () => {
  const km = await newKeyMaterial('pw');
  assert.equal(km.iterations, 600000);
});

test('backupsSupported: needs CompressionStream and DecompressionStream (iOS 16.4+)', async () => {
  const { backupsSupported, UNSUPPORTED_TEXT } = await import('../src/core/backup.js');
  assert.equal(backupsSupported(), true, 'Node has both');
  assert.equal(backupsSupported({}), false);
  assert.equal(backupsSupported({ CompressionStream: function () {} }), false);
  assert.equal(UNSUPPORTED_TEXT, 'Backups need iOS 16.4 or later.');
});

// ---------- unprotected backups (CT0) ----------

test('CT0: unprotected backups round-trip without a password', async () => {
  const { packState, needsPassword } = await import('../src/core/backup.js');
  const state = emptyState({ '2025-03-01': { flow: 'light', symptoms: ['Cramps'], moods: [], note: 'héllo ✓' } });
  state.settings.backupProtection = 'none';
  const text = await packState(state);
  assert.match(text, /^CT0\.[A-Za-z0-9_-]+$/);
  assert.equal(needsPassword(text), false);
  const out = await decryptBackup(text);
  assert.deepEqual(out.state, state);
  assert.deepEqual(out.years, [2025]);
  assert.deepEqual((await decryptBackup(`  ${text}\n`, 'ignored')).state, state, 'any typed password is ignored');
});

test('needsPassword: CT1 (and anything that is not CT0) asks for one', async () => {
  const { needsPassword } = await import('../src/core/backup.js');
  const km = await newKeyMaterial('pw', IT);
  assert.equal(needsPassword(await encryptState(emptyState(), km)), true);
  assert.equal(needsPassword('garbage'), true, 'unknown files still show the password field');
  assert.equal(needsPassword(''), true);
});

test('CT0: damaged or non-gzip payloads are bad_format', async () => {
  for (const bad of ['CT0.', 'CT0.a!b', 'CT0.AAAA', 'CT0.aGVsbG8', 'CT0.x.y']) {
    await assert.rejects(decryptBackup(bad), (e) => e instanceof BackupError && e.code === 'bad_format', bad);
  }
});

test('makeBackup: CT0 when protection is none (no key needed), CT1 otherwise, never CT0 by accident', async () => {
  const { makeBackup } = await import('../src/core/backup.js');
  const km = await newKeyMaterial('pw', IT);
  const none = { ...emptyState(), settings: { ...emptyState().settings, backupProtection: 'none' } };
  assert.match(await makeBackup(none, null), /^CT0\./);
  assert.match(await makeBackup(none, km), /^CT0\./, 'a leftover key is not used once protection is off');
  const pw = { ...emptyState(), settings: { ...emptyState().settings, backupProtection: 'password' } };
  assert.match(await makeBackup(pw, km), /^CT1\./);
  await assert.rejects(makeBackup(pw, null), /key/);
  await assert.rejects(makeBackup(emptyState(), null), /key/, 'undecided never falls back to unprotected');
});

test('protectionOf: password | none | null (undecided)', async () => {
  const { protectionOf } = await import('../src/core/backup.js');
  assert.equal(protectionOf({ settings: { backupProtection: 'password' } }), 'password');
  assert.equal(protectionOf({ settings: { backupProtection: 'none' } }), 'none');
  assert.equal(protectionOf({ settings: {} }), null);
  assert.equal(protectionOf({ settings: { backupProtection: 'bogus' } }), null);
  assert.equal(protectionOf(undefined), null);
});
