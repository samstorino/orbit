import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALERTS, HORIZONS, syncModeOf, editSetting, setSyncMode, validatePassword,
  migrateProtection, setProtection, turnOffText, copyablePassword, protectionOf, backupFoot, TURN_OFF_TEXT,
  shortcutOutdated, activeFactor, startFactor, needsFirstSyncConfirm, endFactor, factorSummary, backupStatus, exportFileName, yearsText,
} from '../src/ui/settings-model.js';
import { SHORTCUT_VERSION } from '../src/version.js';

const base = () => ({
  v: 1, days: {}, answers: {},
  settings: { eventName: '🌸', alert: '1 day before', horizon: 3, factors: [] },
  sync: {},
});
const TODAY = '2026-12-17';

test('alert values are exactly the five the Shortcut understands', () => {
  assert.deepEqual(ALERTS, ['None', 'At time of event', '1 day before', '2 days before', '1 week before']);
  assert.ok(HORIZONS.includes(3));
});

test('sync mode defaults to manual until set to shortcut', () => {
  assert.equal(syncModeOf(base()), 'manual');
  assert.equal(syncModeOf({}), 'manual');
  assert.equal(syncModeOf({ settings: { syncMode: 'shortcut' } }), 'shortcut');
  assert.equal(syncModeOf({ settings: { syncMode: 'bogus' } }), 'manual');
  const s = setSyncMode(base(), 'shortcut');
  assert.equal(s.settings.syncMode, 'shortcut');
  assert.equal(setSyncMode(s, 'manual').settings.syncMode, 'manual');
  assert.throws(() => setSyncMode(s, 'x'));
});

test('finishing the Shortcut setup records its version; older or unrecorded setups are outdated', () => {
  const s = setSyncMode(base(), 'shortcut');
  assert.equal(s.settings.shortcutVersion, SHORTCUT_VERSION);
  assert.equal(shortcutOutdated(s), false);
  // Set up before v2 (Petal Sync): no version recorded.
  const old = { ...base(), settings: { ...base().settings, syncMode: 'shortcut' } };
  assert.equal(shortcutOutdated(old), true);
  assert.equal(shortcutOutdated({ ...old, settings: { ...old.settings, shortcutVersion: 1 } }), true);
  assert.equal(shortcutOutdated(setSyncMode(old, 'shortcut')), false, 'running the setup again clears it');
  assert.equal(shortcutOutdated(base()), false, 'manual mode never asks');
  assert.equal(shortcutOutdated(setSyncMode(old, 'manual')), false);
});

test('event name: trimmed, required, at most 40 characters; a calendar change', () => {
  const r = editSetting(base(), 'eventName', '  Period  ', TODAY);
  assert.equal(r.state.settings.eventName, 'Period');
  assert.equal(r.change, 'calendarSettings');
  assert.ok(editSetting(base(), 'eventName', '   ', TODAY).error);
  assert.ok(editSetting(base(), 'eventName', 'x'.repeat(41), TODAY).error);
});

test('alert and horizon accept only known values', () => {
  assert.equal(editSetting(base(), 'alert', '1 week before', TODAY).state.settings.alert, '1 week before');
  assert.ok(editSetting(base(), 'alert', '3 days before', TODAY).error);
  const h = editSetting(base(), 'horizon', '2', TODAY);
  assert.equal(h.state.settings.horizon, 2);
  assert.equal(h.change, 'calendarSettings');
  assert.ok(editSetting(base(), 'horizon', '0', TODAY).error);
  assert.ok(editSetting(base(), 'horizon', '4', TODAY).error, 'predict gives three periods at most');
  assert.ok(editSetting(base(), 'horizon', '99', TODAY).error);
});

test('birth year: 8 to 60 years before today, empty clears it; a cycle change', () => {
  const r = editSetting(base(), 'birthYear', '1994', TODAY);
  assert.equal(r.state.settings.birthYear, 1994);
  assert.equal(r.change, 'cycleSettings');
  assert.ok(editSetting(base(), 'birthYear', '2020', TODAY).error);
  assert.ok(editSetting(base(), 'birthYear', '1900', TODAY).error);
  assert.ok(editSetting(base(), 'birthYear', '19x4', TODAY).error);
  const cleared = editSetting(r.state, 'birthYear', '', TODAY);
  assert.ok(!('birthYear' in cleared.state.settings));
});

test('typical length: whole days 21 to 45, empty clears it', () => {
  assert.equal(editSetting(base(), 'typicalLength', '30', TODAY).state.settings.typicalLength, 30);
  assert.ok(editSetting(base(), 'typicalLength', '20', TODAY).error);
  assert.ok(editSetting(base(), 'typicalLength', '46', TODAY).error);
  assert.ok(editSetting(base(), 'typicalLength', '28.5', TODAY).error);
  const s = editSetting(base(), 'typicalLength', '30', TODAY).state;
  assert.ok(!('typicalLength' in editSetting(s, 'typicalLength', ' ', TODAY).state.settings));
});

test('usual period length: whole days 2 to 10, empty clears it; a cycle change', () => {
  const r = editSetting(base(), 'typicalPeriodLength', '6', TODAY);
  assert.equal(r.state.settings.typicalPeriodLength, 6);
  assert.equal(r.change, 'cycleSettings');
  assert.ok(editSetting(base(), 'typicalPeriodLength', '1', TODAY).error);
  assert.ok(editSetting(base(), 'typicalPeriodLength', '11', TODAY).error);
  assert.ok(editSetting(base(), 'typicalPeriodLength', '4.5', TODAY).error);
  assert.ok(!('typicalPeriodLength' in editSetting(r.state, 'typicalPeriodLength', '', TODAY).state.settings));
});

test('editSetting does not mutate its input and rejects unknown keys', () => {
  const s = base();
  editSetting(s, 'eventName', 'P', TODAY);
  assert.equal(s.settings.eventName, '🌸');
  assert.throws(() => editSetting(s, 'syncMode', 'shortcut', TODAY));
});

test('password: at least 8 characters and both entries match', () => {
  assert.ok(validatePassword('short', 'short').error);
  assert.ok(validatePassword('longenough', 'longenougH').error);
  assert.deepEqual(validatePassword('longenough', 'longenough'), { value: 'longenough' });
});

test('factors: start an ongoing one, then end it; history kept', () => {
  const r1 = startFactor(base(), 'contraception', '2026-03-04', TODAY);
  assert.equal(r1.change, 'cycleSettings');
  assert.deepEqual(r1.state.settings.factors, [{ type: 'contraception', from: '2026-03-04' }]);
  assert.deepEqual(activeFactor(r1.state, 'contraception', TODAY), { type: 'contraception', from: '2026-03-04' });
  assert.equal(activeFactor(r1.state, 'pregnancy', TODAY), null);
  assert.equal(factorSummary(r1.state, 'contraception', TODAY), 'Since Mar 4, 2026');

  const r2 = endFactor(r1.state, 'contraception', '2026-11-30', TODAY);
  assert.deepEqual(r2.state.settings.factors, [{ type: 'contraception', from: '2026-03-04', to: '2026-11-30' }]);
  assert.equal(activeFactor(r2.state, 'contraception', TODAY), null);
  assert.equal(factorSummary(r2.state, 'contraception', TODAY), 'Last: Mar 4, 2026 – Nov 30, 2026');
  assert.equal(factorSummary(base(), 'contraception', TODAY), '');
});

test('factors: dates must be valid, not in the future, and not overlap', () => {
  assert.ok(startFactor(base(), 'pregnancy', '2026-12-18', TODAY).error, 'future start');
  assert.ok(startFactor(base(), 'pregnancy', '', TODAY).error);
  assert.throws(() => startFactor(base(), 'vitamins', '2026-01-01', TODAY));
  const on = startFactor(base(), 'pregnancy', '2026-05-01', TODAY).state;
  assert.ok(startFactor(on, 'pregnancy', '2026-06-01', TODAY).error, 'already ongoing');
  assert.ok(endFactor(on, 'pregnancy', '2026-04-30', TODAY).error, 'end before start');
  assert.ok(endFactor(on, 'pregnancy', '2026-12-18', TODAY).error, 'future end');
  assert.ok(endFactor(base(), 'pregnancy', '2026-12-01', TODAY).error, 'nothing ongoing');
  const ended = endFactor(on, 'pregnancy', '2026-10-01', TODAY).state;
  assert.ok(startFactor(ended, 'pregnancy', '2026-09-01', TODAY).error, 'overlaps the last one');
  assert.ok(startFactor(ended, 'pregnancy', '2026-10-02', TODAY).state);
});

test('factors: turning off with today as the end date turns it off now', () => {
  const on = startFactor(base(), 'postpartum', '2026-08-01', TODAY).state;
  const off = endFactor(on, 'postpartum', TODAY, TODAY).state;
  assert.equal(activeFactor(off, 'postpartum', TODAY), null);
  assert.ok(startFactor(off, 'postpartum', TODAY, TODAY).error, 'same day overlaps');
});

test('backup status, shortcut mode: last sent and trim warnings', () => {
  const s = setSyncMode(base(), 'shortcut');
  assert.deepEqual(backupStatus(s), { mode: 'shortcut', title: 'iCloud backup', detail: 'Not sent yet', warning: null });
  s.sync = { lastSentAt: '2026-12-17T09:12:00', lastTrim: { mode: 'trimmed', droppedYears: [2014, 2015] } };
  const b = backupStatus(s);
  assert.match(b.detail, /^Last sent Dec 17, 2026/);
  assert.match(b.warning, /leaves out 2014–2015/);
  s.sync.lastTrim = { mode: 'calendar-only', droppedYears: [2014, 2015, 2016] };
  assert.match(backupStatus(s).warning, /only the calendar was updated/);
});

test('backup status, manual mode: last export', () => {
  assert.deepEqual(backupStatus(base()), { mode: 'manual', title: 'Backup file', detail: 'Not exported yet', warning: null });
  const s = base();
  s.sync = { lastExportAt: '2026-12-01T20:00:00' };
  assert.match(backupStatus(s).detail, /^Last exported Dec 1, 2026/);
});

test('first Shortcut sync from this phone needs a confirm (it overwrites the iCloud backup)', () => {
  assert.equal(needsFirstSyncConfirm(base()), true);
  assert.equal(needsFirstSyncConfirm({ ...base(), sync: { lastSentAt: '2026-12-01T09:00:00Z' } }), false);
  assert.equal(needsFirstSyncConfirm({ ...base(), sync: { restoredAt: '2026-12-01T09:00:00Z', restoredFromICloud: true } }), false,
    'data came from the iCloud backup.enc itself');
  assert.equal(needsFirstSyncConfirm({ ...base(), sync: { restoredAt: '2026-12-01T09:00:00Z', restoredFromICloud: false } }), true,
    'an exported file may be older than the iCloud copy');
});

test('export file name and year ranges', () => {
  assert.equal(exportFileName('2026-12-17'), 'orbit-backup-2026-12-17.enc');
  assert.equal(yearsText([2014]), '2014');
  assert.equal(yearsText([2014, 2015, 2016]), '2014–2016');
  assert.equal(yearsText([2014, 2016]), '2014, 2016');
  assert.equal(yearsText([]), 'none');
});

test('Periods ahead: choices are 1 to 3; a stored value above 3 is clamped to 3 on load', async () => {
  const { normalizeLoaded } = await import('../src/ui/settings-model.js');
  assert.deepEqual(HORIZONS, [1, 2, 3]);
  const old = { ...base(), settings: { ...base().settings, horizon: 6 } };
  const n = normalizeLoaded(old);
  assert.equal(n.settings.horizon, 3);
  assert.equal(old.settings.horizon, 6, 'input untouched');
  const fine = base();
  assert.equal(normalizeLoaded(fine), fine, 'unchanged state is returned as is');
  const two = { ...base(), settings: { ...base().settings, horizon: 2 } };
  assert.equal(normalizeLoaded(two).settings.horizon, 2);
});

// ---------- backup protection ----------

test('migration: a phone that already has a key keeps password-protected backups, no prompt', () => {
  const s = base();
  assert.equal(migrateProtection(s, true).settings.backupProtection, 'password');
  assert.equal(migrateProtection(s, false), s, 'no key: undecided, asked at the first backup');
  const none = setProtection(base(), 'none');
  assert.equal(migrateProtection(none, true), none, 'a choice already made is kept');
  assert.equal(s.settings.backupProtection, undefined, 'not mutated');
});

test('setProtection: password | none only', () => {
  assert.equal(protectionOf(setProtection(base(), 'password')), 'password');
  assert.equal(protectionOf(setProtection(base(), 'none')), 'none');
  assert.equal(protectionOf(base()), null);
  assert.throws(() => setProtection(base(), 'maybe'));
});

test('backup footer: says whether files are protected and how to view history elsewhere', () => {
  const tail = 'Backup files open only in Orbit. To view your history elsewhere, export a spreadsheet. ' +
    'Removing Orbit from your Home Screen deletes its data on this phone. Back up first.';
  assert.equal(backupFoot(setProtection(base(), 'password')), `Backup files are encrypted with your backup password. Save them to Files or iCloud Drive. ${tail}`);
  assert.equal(backupFoot(setProtection(base(), 'none')), `Backup files aren't password-protected. Save them to Files or iCloud Drive. ${tail}`);
  assert.equal(backupFoot(base()), `Save backup files to Files or iCloud Drive. ${tail}`);
  const sc = setSyncMode(setProtection(base(), 'none'), 'shortcut');
  assert.equal(backupFoot(sc), `Orbit Sync keeps one copy in iCloud Drive › Shortcuts › Orbit › backup.enc, without a password, each time you log a period. ${tail}`);
  assert.match(backupFoot(setProtection(sc, 'password')), /^Orbit Sync keeps one encrypted copy in iCloud Drive/);
  assert.equal(TURN_OFF_TEXT, "Future backups won't be password-protected. Existing backup files keep their password.");
});

test('turn-off confirm: Shortcut mode also says the iCloud backup gets replaced', () => {
  const tail = 'Your iCloud backup will be replaced with an unprotected copy at the next sync.';
  assert.equal(turnOffText(setProtection(base(), 'password')), TURN_OFF_TEXT);
  assert.equal(turnOffText(setSyncMode(setProtection(base(), 'password'), 'shortcut')), `${TURN_OFF_TEXT} ${tail}`);
});

test('copyablePassword: only two valid, matching passwords can be copied', () => {
  assert.equal(copyablePassword('', ''), null);
  assert.equal(copyablePassword('short', 'short'), null);
  assert.equal(copyablePassword('long enough', 'long enoug'), null);
  assert.equal(copyablePassword('long enough', 'long enough'), 'long enough');
});
