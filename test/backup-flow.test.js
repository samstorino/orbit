import { DEFAULT_EVENT_NAME } from '../src/core/sync.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  summarizeState, openBackup, replaceText, verifyText, restoreFromFile, exportBackup, deliverFile,
  changePassword, checkPassword, applyProtection,
} from '../src/ui/backup-flow.js';
import { newKeyMaterial, encryptState, packState, BackupError } from '../src/core/backup.js';

const day = (flow) => ({ flow, symptoms: [], moods: [] });
const current = () => ({
  v: 1,
  days: { '2026-11-02': day('medium'), '2026-12-01': day('heavy') },
  answers: {},
  settings: { eventName: '🌸', alert: '1 day before', horizon: 3, factors: [], syncMode: 'shortcut', backupProtection: 'password' },
  sync: { lastSentAt: '2026-12-01T09:00:00.000Z' },
});
const incoming = () => ({
  v: 1,
  days: { '2024-03-01': day('light'), '2025-06-10': day('medium'), '2026-10-05': { symptoms: ['cramps'], moods: [] } },
  answers: { '2025-06-10': 'confirmedReal' },
  settings: { eventName: 'P', alert: 'None', horizon: 2, factors: [], syncMode: 'manual', birthYear: 1990 },
  sync: { lastSentAt: '2026-10-05T09:00:00.000Z', lastTrim: { mode: 'trimmed', droppedYears: [2014] } },
});

function fakeStore(state = current(), key = { old: true }) {
  const log = [];
  return {
    log, state, key,
    async loadState() { return structuredClone(this.state); },
    async saveState(s) { log.push('saveState'); this.state = s; },
    async loadKey() { return this.key; },
    async saveKey(k) { log.push('saveKey'); this.key = k; },
  };
}

test('summarizeState: logged days, years and newest log date', () => {
  assert.deepEqual(summarizeState(incoming()), { days: 3, years: [2024, 2025, 2026], newest: '2026-10-05', periods: 2 });
  assert.deepEqual(summarizeState({ days: {} }), { days: 0, years: [], newest: null, periods: 0 });
});

test('openBackup: real encrypted text round-trips; wrong password and junk are reported', async () => {
  const km = await newKeyMaterial('correct horse', 1000);
  const text = await encryptState(incoming(), km);
  const ok = await openBackup(text, 'correct horse');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.summary.years, [2024, 2025, 2026]);
  assert.equal(ok.state.settings.birthYear, 1990);

  const bad = await openBackup(text, 'wrong');
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'wrong_password');
  assert.match(bad.message, /password/i);

  const junk = await openBackup('hello', 'x');
  assert.equal(junk.error, 'bad_format');
  assert.match(junk.message, /Orbit backup/);
});

test('openBackup rejects decrypted data that is not an Orbit state', async () => {
  const r = await openBackup('x', 'pw', { decrypt: async () => ({ state: { hello: 1 }, years: [] }) });
  assert.equal(r.error, 'bad_format');
});

test('replaceText names what is on the phone and what the backup has', () => {
  const t = replaceText(summarizeState(current()), summarizeState(incoming()));
  assert.match(t, /2 days logged on this phone \(2026\)/);
  assert.match(t, /3 days \(2024–2026,/);
  assert.match(t, /newest Oct 5, 2026/);
  assert.match(replaceText(summarizeState({ days: {} }), summarizeState(incoming())), /nothing logged on this phone yet/i);
});

test('verifyText reports the newest date and years, and warns when the phone has newer logs', () => {
  const t = verifyText(summarizeState(incoming()), summarizeState(current()));
  assert.match(t, /newest log Oct 5, 2026/);
  assert.match(t, /2024–2026/);
  assert.match(t, /newer logs \(Dec 1, 2026\)/);
  assert.doesNotMatch(verifyText(summarizeState(current()), summarizeState(current())), /newer/);
});

test('restore with the wrong password leaves existing data and key untouched', async () => {
  const store = fakeStore();
  const before = structuredClone(store.state);
  const confirm = async () => { throw new Error('must not ask'); };
  const r = await restoreFromFile({
    store, text: 'CT1...', password: 'nope', confirm,
    decrypt: async () => { throw new BackupError('wrong_password'); },
    derive: async () => { throw new Error('must not derive'); },
  });
  assert.equal(r.error, 'wrong_password');
  assert.deepEqual(store.log, []);
  assert.deepEqual(store.state, before);
  assert.deepEqual(store.key, { old: true });
});

test('restore canceled at the confirm step changes nothing', async () => {
  const store = fakeStore();
  let asked;
  const r = await restoreFromFile({
    store, text: 't', password: 'pw', confirm: async (text) => { asked = text; return false; },
    decrypt: async () => ({ state: incoming(), years: [2024, 2025, 2026] }), derive: async () => ({}),
  });
  assert.equal(r.canceled, true);
  assert.match(asked, /2 days logged on this phone/);
  assert.deepEqual(store.log, []);
});

test('confirmed restore saves the backup state and a key from the password', async () => {
  const store = fakeStore();
  const r = await restoreFromFile({
    store, text: 't', password: 'pw-1234', confirm: async () => true,
    decrypt: async (text, pw) => { assert.equal(pw, 'pw-1234'); return { state: incoming(), years: [2024, 2025, 2026] }; },
    derive: async (pw) => ({ derivedFrom: pw }),
  });
  assert.deepEqual(r.years, [2024, 2025, 2026]);
  assert.deepEqual(store.log, ['saveKey', 'saveState'], 'key first: a state without its key would sync with the old password');
  assert.deepEqual(store.key, { derivedFrom: 'pw-1234' });
  assert.deepEqual(store.state.days, incoming().days);
  assert.deepEqual(store.state.answers, incoming().answers);
  assert.equal(store.state.settings.birthYear, 1990);
  assert.equal(store.state.settings.syncMode, 'manual');
  assert.deepEqual(Object.keys(store.state.sync).sort(), ['restoredAt', 'restoredFromICloud'], 'old phone sync history dropped');
  assert.equal(r.hadShortcut, false);
});

test('restored state gets defaults for missing fields', async () => {
  const store = fakeStore({ v: 1, days: {}, answers: {}, settings: {}, sync: {} }, null);
  await restoreFromFile({
    store, text: 't', password: 'pw', confirm: async () => true,
    decrypt: async () => ({ state: { v: 1, days: {} }, years: [] }), derive: async () => ({}),
  });
  assert.deepEqual(store.state.answers, {});
  assert.equal(store.state.settings.eventName, DEFAULT_EVENT_NAME);
  assert.deepEqual(store.state.settings.factors, []);
  assert.equal(store.state.settings.syncMode, 'manual');
});

test('restore never turns on Shortcut mode; reports that the backup had it so the UI can offer setup', async () => {
  const store = fakeStore({ v: 1, days: {}, answers: {}, settings: {}, sync: {} }, null);
  const inc = incoming();
  inc.settings.syncMode = 'shortcut';
  const r = await restoreFromFile({ store, text: 't', password: 'pw', confirm: async () => true, decrypt: async () => ({ state: inc, years: [] }), derive: async () => ({}) });
  assert.equal(store.state.settings.syncMode, 'manual');
  assert.equal(r.hadShortcut, true);
});

test('only a file named exactly backup.enc counts as the iCloud copy (skips the first-sync confirm)', async () => {
  const run = async (fileName) => {
    const store = fakeStore();
    await restoreFromFile({ store, text: 't', password: 'pw', fileName, confirm: async () => true, decrypt: async () => ({ state: incoming(), years: [] }), derive: async () => ({}) });
    return store.state.sync.restoredFromICloud;
  };
  assert.equal(await run('backup.enc'), true);
  assert.equal(await run('orbit-backup-2026-03-01.enc'), false);
  assert.equal(await run('petal-backup-2026-03-01.enc'), false, 'exports from before the rename restore as files');
  assert.equal(await run('backup 2.enc'), false);
  assert.equal(await run(undefined), false);
});

test('exportBackup: encrypts with the stored key, delivers the named file, records lastExportAt', async () => {
  const store = fakeStore();
  const delivered = [];
  const r = await exportBackup({
    store, state: current(), todayIso: '2026-12-17', now: () => new Date('2026-12-17T10:00:00.000Z'),
    askPassword: async () => { throw new Error('key is stored'); },
    encode: async (s, k) => { assert.deepEqual(k, { old: true }); return `ENC(${Object.keys(s.days).length})`; },
    deliver: async (text, name) => { delivered.push([text, name]); return 'shared'; },
  });
  assert.deepEqual(delivered, [['ENC(2)', 'orbit-backup-2026-12-17.enc']]);
  assert.equal(r.how, 'shared');
  assert.equal(r.state.sync.lastExportAt, '2026-12-17T10:00:00.000Z');
  assert.equal(r.state.sync.lastSentAt, '2026-12-01T09:00:00.000Z');
});

test('exportBackup: no key asks for the password; cancel or a canceled share records nothing', async () => {
  const store = fakeStore(current(), null);
  const common = { store, state: current(), todayIso: '2026-12-17', encode: async () => 'E', now: () => new Date() };
  assert.equal(await exportBackup({ ...common, askPassword: async () => null, deliver: async () => 'shared' }), null);
  assert.deepEqual(store.log, []);
  const r = await exportBackup({ ...common, askPassword: async () => 'pw', derive: async (pw) => ({ d: pw }), deliver: async () => null });
  assert.equal(r, null);
  assert.deepEqual(store.key, { d: 'pw' }, 'derived key is kept for next time');
});

test('deliverFile: share sheet when files can be shared, download otherwise', async () => {
  const calls = [];
  const nav = { canShare: ({ files }) => files.length === 1, share: async (d) => { calls.push(['share', d.files[0].name, await d.files[0].text()]); } };
  assert.equal(await deliverFile('DATA', 'a.enc', { nav, download: () => calls.push(['dl']) }), 'shared');
  assert.deepEqual(calls, [['share', 'a.enc', 'DATA']]);

  const aborted = { canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } };
  assert.equal(await deliverFile('D', 'a.enc', { nav: aborted, download: () => {} }), null);

  const blocked = { canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); } };
  assert.equal(await deliverFile('D', 'a.enc', { nav: blocked, download: () => {} }), 'needs_tap');

  const dl = [];
  assert.equal(await deliverFile('D', 'a.enc', { nav: {}, download: (file) => dl.push(file.name) }), 'downloaded');
  assert.deepEqual(dl, ['a.enc']);
});

test('checkPassword tells the current password from a wrong one', async () => {
  const km = await newKeyMaterial('first-pass', 1000);
  assert.equal(await checkPassword(km, 'first-pass'), true);
  assert.equal(await checkPassword(km, 'other-pass'), false);
});

test('changePassword: validates, checks the current one, stores new key material', async () => {
  const store = fakeStore(current(), { k: 'old' });
  const deps = { store, derive: async (pw) => ({ k: pw }), check: async (key, pw) => pw === 'current-pw' };
  assert.match((await changePassword({ ...deps, current: 'current-pw', next: 'short', confirm: 'short' })).error, /8/);
  assert.match((await changePassword({ ...deps, current: 'wrong-pw!', next: 'newpass-1', confirm: 'newpass-1' })).error, /current password/);
  assert.deepEqual(store.log, []);
  assert.deepEqual(await changePassword({ ...deps, current: 'current-pw', next: 'newpass-1', confirm: 'newpass-1' }), { ok: true });
  assert.deepEqual(store.key, { k: 'newpass-1' });

  const noKey = fakeStore(current(), null);
  const r = await changePassword({ store: noKey, derive: async (pw) => ({ k: pw }), check: async () => false, current: '', next: 'newpass-2', confirm: 'newpass-2' });
  assert.deepEqual(r, { ok: true }, 'no stored key: nothing to check against');
});

test('restoring a backup from an older build clamps Periods ahead to 3', async () => {
  const store = fakeStore();
  const old = { ...incoming(), settings: { ...incoming().settings, horizon: 6 } };
  const r = await restoreFromFile({
    store, text: 'CT1...', password: 'pw', confirm: async () => true,
    decrypt: async () => ({ state: old, years: [2026] }), derive: async () => ({ k: 1 }),
  });
  assert.equal(r.state.settings.horizon, 3);
});

test('replaceText on an empty phone: "Orbit will load the backup\'s …" (no "with")', () => {
  const t = replaceText(summarizeState({ days: {} }), summarizeState(incoming()));
  assert.match(t, /Orbit will load the backup's 3 days/);
  assert.doesNotMatch(t, /load with/);
});

// ---------- optional password: CT0 backups and the protection choice ----------

const unprotected = () => ({ ...incoming(), settings: { ...incoming().settings, backupProtection: 'none' } });

test('openBackup: a CT0 file opens without a password; a CT1 file with no password asks for one', async () => {
  const ok = await openBackup(await packState(unprotected()));
  assert.equal(ok.ok, true);
  assert.equal(ok.locked, false);
  assert.deepEqual(ok.summary.years, [2024, 2025, 2026]);

  const km = await newKeyMaterial('correct horse', 1000);
  const text = await encryptState(incoming(), km);
  const none = await openBackup(text, '');
  assert.equal(none.ok, false);
  assert.equal(none.error, 'needs_password');
  assert.equal(none.message, 'Enter your backup password.');
  assert.equal((await openBackup(text, 'correct horse')).locked, true);
});

test('wrong-password copy never mentions the Passwords app', async () => {
  const km = await newKeyMaterial('correct horse', 1000);
  const r = await openBackup(await encryptState(incoming(), km), 'nope');
  assert.equal(r.message, "That password doesn't open this backup. Check where you saved it.");
});

test('restore of a CT0 file: no password, no key derived, backups stay unprotected', async () => {
  const store = fakeStore(current(), null);
  const r = await restoreFromFile({
    store, text: await packState(unprotected()), fileName: 'orbit-backup-2026-12-01.enc', confirm: async () => true,
    derive: async () => { throw new Error('must not derive'); },
  });
  assert.deepEqual(r.years, [2024, 2025, 2026]);
  assert.deepEqual(store.log, ['saveState'], 'no key saved');
  assert.equal(store.key, null);
  assert.equal(store.state.settings.backupProtection, 'none');
  assert.equal(store.state.settings.onboarded, true);
  assert.deepEqual(store.state.days, incoming().days);
});

test('restore of a CT1 file still needs its password, and keeps backups password-protected', async () => {
  const km = await newKeyMaterial('correct horse', 1000);
  const inner = { ...incoming(), settings: { ...incoming().settings, backupProtection: 'none' } }; // whatever it said
  const text = await encryptState(inner, km);
  const store = fakeStore(current(), null);
  const confirm = async () => { throw new Error('must not ask'); };
  assert.equal((await restoreFromFile({ store, text, password: '', confirm })).error, 'needs_password');
  assert.deepEqual(store.log, []);
  const r = await restoreFromFile({ store, text, password: 'correct horse', confirm: async () => true, derive: async (pw) => ({ d: pw }) });
  assert.deepEqual(r.years, [2024, 2025, 2026]);
  assert.deepEqual(store.key, { d: 'correct horse' });
  assert.equal(store.state.settings.backupProtection, 'password');
});

test('verifyText: an unprotected backup says so instead of "The password works"', () => {
  const t = verifyText(summarizeState(incoming()), summarizeState({ days: {} }), { locked: false });
  assert.match(t, /^This backup isn't password-protected\. It has 3 logged days, newest log Oct 5, 2026/);
  assert.match(verifyText(summarizeState(incoming()), summarizeState({ days: {} })), /^The password works/);
});

test('exportBackup: protection none makes a CT0 file without asking for a password or a key', async () => {
  const store = fakeStore(current(), null);
  const state = { ...current(), settings: { ...current().settings, backupProtection: 'none' } };
  let text;
  const r = await exportBackup({
    store, state, todayIso: '2026-12-17', now: () => new Date('2026-12-17T10:00:00.000Z'),
    askPassword: async () => { throw new Error('no password'); },
    chooseProtection: async () => { throw new Error('already decided'); },
    deliver: async (t) => { text = t; return 'shared'; },
  });
  assert.equal(r.how, 'shared');
  assert.match(text, /^CT0\./);
  assert.deepEqual(store.log, []);
});

test('exportBackup: undecided asks once (chooseProtection) and uses the answer; canceled → nothing', async () => {
  const store = fakeStore(current(), null);
  const state = { ...current(), settings: { ...current().settings, backupProtection: undefined } };
  const common = { store, state, todayIso: '2026-12-17', askPassword: async () => { throw new Error('no'); }, now: () => new Date() };
  assert.equal(await exportBackup({ ...common, chooseProtection: async () => null, deliver: async () => { throw new Error('no'); } }), null);
  let text;
  const r = await exportBackup({
    ...common,
    chooseProtection: async (s) => ({ ...s, settings: { ...s.settings, backupProtection: 'none' } }),
    deliver: async (t) => { text = t; return 'downloaded'; },
  });
  assert.match(text, /^CT0\./);
  assert.equal(r.state.settings.backupProtection, 'none', 'the returned state carries the choice');
});

test('applyProtection: password saves a key from it first; none saves no key', async () => {
  const store = fakeStore(current(), null);
  const s1 = await applyProtection({ store, state: current(), choice: 'password', password: 'long-enough', derive: async (pw) => ({ d: pw }) });
  assert.equal(s1.settings.backupProtection, 'password');
  assert.deepEqual(store.key, { d: 'long-enough' });
  const s2 = await applyProtection({ store, state: s1, choice: 'none', derive: async () => { throw new Error('no'); } });
  assert.equal(s2.settings.backupProtection, 'none');
  assert.deepEqual(store.log, ['saveKey']);
  await assert.rejects(applyProtection({ store, state: s1, choice: 'password', password: 'short' }), /8/);
});

test('restore of a CT0 file onto a phone with a backup password keeps the password and its key', async () => {
  const phone = current(); // backupProtection 'password'
  const store = fakeStore(phone, { old: true });
  let asked;
  const r = await restoreFromFile({
    store, text: await packState(unprotected()), confirm: async (text) => { asked = text; return true; },
    derive: async () => { throw new Error('must not derive'); },
  });
  assert.deepEqual(r.years, [2024, 2025, 2026]);
  assert.match(asked, / This backup has no password\. Future backups will still use this phone's backup password\.$/);
  assert.deepEqual(store.log, ['saveState'], 'key untouched');
  assert.deepEqual(store.key, { old: true });
  assert.equal(store.state.settings.backupProtection, 'password');
});

test('restore of a CT0 file onto a keyed phone from before the choice existed (migrated) also keeps the password', async () => {
  const phone = current();
  delete phone.settings.backupProtection;
  const store = fakeStore(phone, { old: true });
  await restoreFromFile({ store, text: await packState(unprotected()), confirm: async () => true });
  assert.equal(store.state.settings.backupProtection, 'password');
  assert.deepEqual(store.key, { old: true });
});

test('restore of a CT0 file onto a phone that chose no password, or has no key, sets none with no extra line', async () => {
  for (const [protection, key] of [['none', { old: true }], [undefined, null]]) {
    const phone = current();
    phone.settings.backupProtection = protection;
    const store = fakeStore(phone, key);
    let asked;
    await restoreFromFile({ store, text: await packState(unprotected()), confirm: async (t) => { asked = t; return true; } });
    assert.equal(store.state.settings.backupProtection, 'none', String(protection));
    assert.doesNotMatch(asked, /no password/);
  }
});
