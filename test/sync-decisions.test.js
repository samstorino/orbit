import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldSync, staleBackup, trimNotice, calendarEvents, applySyncResult, STALE_MS, syncGate, syncModeOf, keptEvent, firstEvent,
} from '../src/core/sync.js';

test('shouldSync: period, calendar/cycle settings, answers and Back up now sync; tags never do', () => {
  for (const c of ['period', 'calendarSettings', 'cycleSettings', 'answer', 'backupNow']) {
    assert.equal(shouldSync(c), true, c);
  }
  for (const c of ['tags', 'restore', undefined, 'whatever']) assert.equal(shouldSync(c), false, String(c));
});

test('staleBackup: shown only when unsent changes are more than 7 days newer than the last send', () => {
  const sent = '2026-12-01T10:00:00.000Z';
  const plus = (ms) => new Date(Date.parse(sent) + ms).toISOString();
  const sh = (sync) => staleBackup(sync, 'shortcut');
  assert.equal(sh({}), null, 'nothing changed yet');
  assert.equal(sh({ lastSentAt: sent }), null);
  assert.equal(sh({ lastSentAt: sent, lastChangeAt: plus(STALE_MS) }), null, 'exactly 7 days is not stale');
  assert.deepEqual(sh({ lastSentAt: sent, lastChangeAt: plus(STALE_MS + 1) }), { since: sent, mode: 'shortcut' });
  assert.equal(sh({ lastSentAt: sent, lastChangeAt: plus(-5) }), null);
  assert.deepEqual(sh({ lastChangeAt: sent }), { since: null, mode: 'shortcut' }, 'never sent but has changes');
});

test('staleBackup in manual mode keys off the last export, not the last send', () => {
  const t0 = '2026-12-01T10:00:00.000Z';
  const late = new Date(Date.parse(t0) + STALE_MS + 1).toISOString();
  const now = Date.parse(late);
  assert.deepEqual(staleBackup({ lastSentAt: late, lastExportAt: t0, lastChangeAt: late }, 'manual', { now }), { since: t0, mode: 'manual' });
  assert.equal(staleBackup({ lastSentAt: t0, lastExportAt: late, lastChangeAt: late }, 'manual', { now }), null);
  assert.deepEqual(staleBackup({ lastChangeAt: t0 }, 'manual', { now, loggedDays: 7 }), { since: null, mode: 'manual' });
});

// Final review item 20: the manual prompt doesn't wait for an edit made 7+ days after the export.
test('staleBackup (manual): changes since the export + export 7+ days old, at any time', () => {
  const exp = '2026-12-01T10:00:00.000Z';
  const at = (ms) => new Date(Date.parse(exp) + ms).toISOString();
  const DAY = 86400000;
  const m = (sync, now, loggedDays = 7) => staleBackup(sync, 'manual', { now: Date.parse(exp) + now, loggedDays });
  // An edit the day after exporting, looked at 8 days later: stale (old rule needed a later edit).
  assert.deepEqual(m({ lastExportAt: exp, lastChangeAt: at(DAY) }, 8 * DAY), { since: exp, mode: 'manual' });
  // Same edit, only 3 days later: not yet.
  assert.equal(m({ lastExportAt: exp, lastChangeAt: at(DAY) }, 3 * DAY), null);
  // Exactly 7 days old counts.
  assert.deepEqual(m({ lastExportAt: exp, lastChangeAt: at(DAY) }, 7 * DAY), { since: exp, mode: 'manual' });
  // No changes since the export (the export commit stamps lastChangeAt a moment later): never stale.
  assert.equal(m({ lastExportAt: exp, lastChangeAt: at(800) }, 30 * DAY), null);
  assert.equal(m({ lastExportAt: exp, lastChangeAt: exp }, 30 * DAY), null);
  // Never exported: stale once a week of days is logged (release QA M1), not on an empty phone.
  assert.deepEqual(m({ lastChangeAt: exp }, 0), { since: null, mode: 'manual' });
  assert.equal(m({ lastChangeAt: exp }, 0, 6), null);
  assert.equal(m({}, 0, 0), null);
});

test('syncModeOf: manual unless the Shortcut was set up', () => {
  assert.equal(syncModeOf({ settings: {} }), 'manual');
  assert.equal(syncModeOf({ settings: { syncMode: 'manual' } }), 'manual');
  assert.equal(syncModeOf({ settings: { syncMode: 'shortcut' } }), 'shortcut');
  assert.equal(syncModeOf({}), 'manual');
});

test('syncGate: skip, manual, no key, send (no period-count guard)', () => {
  const base = { change: 'period', mode: 'shortcut', hasKey: true, protection: 'password' };
  assert.equal(syncGate({ ...base, change: 'tags' }), 'skip');
  assert.equal(syncGate({ ...base, mode: 'manual' }), 'manual');
  assert.equal(syncGate({ ...base, mode: 'manual', change: 'backupNow' }), 'manual');
  assert.equal(syncGate({ ...base, hasKey: false }), 'no_key', 'never derive a key behind an automatic sync');
  assert.equal(syncGate({ ...base, hasKey: false, change: 'backupNow' }), 'no_key');
  assert.equal(syncGate(base), 'send');
  assert.equal(syncGate({ ...base, change: 'backupNow' }), 'send');
});

test('syncGate: forceShortcut sends a backupNow from manual mode (setup test sync) and nothing else', () => {
  const base = { change: 'backupNow', mode: 'manual', hasKey: true, protection: 'password', forceShortcut: true };
  assert.equal(syncGate(base), 'send');
  assert.equal(syncGate({ ...base, change: 'period' }), 'manual', 'only the explicit test sync');
  assert.equal(syncGate({ ...base, hasKey: false }), 'no_key');
});

test('syncGate: no protection decision, or a password with no key, never sends (restore-or-setup)', () => {
  const base = { change: 'period', mode: 'shortcut' };
  assert.equal(syncGate({ ...base, hasKey: true }), 'no_key', 'undecided: a wiped phone has no decision either');
  assert.equal(syncGate({ ...base, hasKey: false, protection: null }), 'no_key');
  assert.equal(syncGate({ ...base, hasKey: false, protection: 'password' }), 'no_key');
  assert.equal(syncGate({ ...base, hasKey: true, protection: 'password' }), 'send');
  assert.equal(syncGate({ ...base, hasKey: false, protection: 'none' }), 'send', 'no password: no key needed');
  assert.equal(syncGate({ ...base, hasKey: false, protection: 'none', mode: 'manual' }), 'manual', 'manual rules unchanged');
  assert.equal(syncGate({ change: 'backupNow', mode: 'manual', hasKey: false, protection: 'none', forceShortcut: true }), 'send');
  assert.equal(syncGate({ ...base, change: 'protection', hasKey: false, protection: 'none' }), 'send', 'a protection change re-saves the backup');
});

test('trimNotice: calendar-only wins; dropped years listed; none otherwise', () => {
  assert.equal(trimNotice({}), null);
  assert.equal(trimNotice({ lastTrim: { mode: 'full', droppedYears: [] } }), null);
  assert.deepEqual(trimNotice({ lastTrim: { mode: 'full', droppedYears: [2012, 2013] } }),
    { mode: 'trimmed', years: [2012, 2013] });
  assert.deepEqual(trimNotice({ lastTrim: { mode: 'calendar-only', droppedYears: [2025] } }),
    { mode: 'calendar-only', years: [2025] });
  assert.deepEqual(trimNotice({ lastTrim: { droppedYears: [2011] } }), { mode: 'trimmed', years: [2011] });
});

const up = (n) => Array.from({ length: n }, (_, i) => ({ start: 100 + i * 28, earliest: 98 + i * 28, latest: 102 + i * 28 }));

test('calendarEvents: horizon defaults to 3 and caps the list', () => {
  assert.deepEqual(calendarEvents({ status: 'on_track', upcoming: up(3) }, undefined).map((u) => u.start), [100, 128, 156]);
  assert.deepEqual(calendarEvents({ status: 'on_track', upcoming: up(3) }, 2).map((u) => u.start), [100, 128]);
  assert.deepEqual(calendarEvents({ status: 'due', upcoming: up(3) }, 3).length, 3, 'due, nothing kept');
  assert.deepEqual(calendarEvents({ status: 'due', upcoming: up(3) }, 3, true).length, 2, 'due, earlier event kept');
});

// Final review item 5 (QA #1): once the predicted window has begun, an event sent earlier that
// starts before today survives the Shortcut (it deletes only events from today on); re-sending the
// rolled-forward upcoming[0] would stack a second event on it. See also test/sync.test.js.
test('calendarEvents: while due, upcoming[0] is omitted when an earlier event for it is kept', () => {
  for (let today = 100; today <= 104; today++) {
    const upcoming = [{ start: today + 1, earliest: 98, latest: today + 3 }, { start: 128 }, { start: 156 }];
    assert.deepEqual(calendarEvents({ status: 'due', upcoming }, 3, true).map((u) => u.start), [128, 156], `day ${today}`);
    assert.deepEqual(calendarEvents({ status: 'due', upcoming }, 3, false).map((u) => u.start), [today + 1, 128, 156],
      'nothing kept (the earlier event starts today or later and is deleted): re-send it');
  }
  assert.deepEqual(calendarEvents({ status: 'on_track', upcoming: up(3) }, 3, true).map((u) => u.start), [100, 128, 156]);
});

test('keptEvent: the first event sent for this cycle starts before today', () => {
  const sync = { calendarFirst: { start: '2026-12-24', cycle: '2026-11-24' } };
  assert.equal(keptEvent(sync, '2026-11-24', '2026-12-25'), true);
  assert.equal(keptEvent(sync, '2026-11-24', '2026-12-24'), false, 'starts today: Orbit Sync deletes it');
  assert.equal(keptEvent(sync, '2026-12-26', '2026-12-30'), false, 'a new period was logged since');
  assert.equal(keptEvent({}, '2026-11-24', '2026-12-30'), false);
  assert.equal(firstEvent(sync, '2026-11-24', '2026-12-24'), 'pending');
  assert.equal(firstEvent(sync, '2026-11-24', '2026-12-25'), 'kept');
  assert.equal(firstEvent(sync, '2026-12-26', '2026-12-20'), null);
});

test('calendarEvents: horizon above 3 is capped at 3', () => {
  assert.equal(calendarEvents({ status: 'on_track', upcoming: up(5) }, 6).length, 3);
});

test('calendarEvents: while overdue only upcoming[0] is sent, and not once the phone keeps it', () => {
  assert.deepEqual(calendarEvents({ status: 'late', upcoming: up(3) }, 3).map((u) => u.start), [100]);
  assert.deepEqual(calendarEvents({ status: 'late', upcoming: up(3) }, 3, true), []);
  assert.deepEqual(calendarEvents({ status: 'due', overdue: true, upcoming: up(3) }, 3).map((u) => u.start), [100]);
  assert.deepEqual(calendarEvents({ status: 'due', overdue: true, upcoming: up(3) }, 3, true), []);
  assert.deepEqual(calendarEvents({ status: 'very_late', upcoming: [] }, 3), []);
  assert.deepEqual(calendarEvents({ status: 'paused' }, 3), []);
});

test('applySyncResult: records lastSentAt and the trim, without mutating the input', () => {
  const state = { v: 1, days: {}, sync: { lastChangeAt: 'x', lastTrim: { mode: 'full', droppedYears: [2010] } } };
  const now = '2026-12-17T09:00:00.000Z';
  const a = applySyncResult(state, { mode: 'full', droppedYears: [] }, now);
  assert.deepEqual(a.sync, { lastChangeAt: 'x', lastSentAt: now });
  const b = applySyncResult(state, { mode: 'calendar-only', droppedYears: [] }, now);
  assert.deepEqual(b.sync.lastTrim, { mode: 'calendar-only', droppedYears: [] });
  const first = { start: '2026-12-24', cycle: '2026-11-24' };
  assert.deepEqual(applySyncResult(state, { mode: 'full', droppedYears: [], calendarFirst: first }, now).sync.calendarFirst, first);
  assert.equal('calendarFirst' in applySyncResult({ ...state, sync: { calendarFirst: first } }, { mode: 'full', droppedYears: [] }, now).sync, false);
  const c = applySyncResult(state, { mode: 'full', droppedYears: [2012] }, now);
  assert.deepEqual(c.sync.lastTrim, { mode: 'full', droppedYears: [2012] });
  assert.deepEqual(state.sync.lastTrim, { mode: 'full', droppedYears: [2010] });
});
