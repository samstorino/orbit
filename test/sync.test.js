import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { buildSyncLink } from '../src/core/sync.js';
import { newKeyMaterial } from '../src/core/backup.js';
import { toDay } from '../src/core/dates.js';
import { SHORTCUT_VERSION } from '../src/version.js';

const CAP = 46080;
const PREFIX = 'shortcuts://run-shortcut?name=Orbit%20Sync&input=text&text=';
const km = await newKeyMaterial('pw', 1000);

const mkState = (days = {}) => ({
  v: 1,
  days,
  answers: {},
  settings: { eventName: '🌸', alert: '1 day before', horizon: 3, factors: [] },
  sync: {},
});
const prediction = (n = 3) => ({
  status: 'ok',
  periodLen: 5,
  upcoming: Array.from({ length: n }, (_, i) => {
    const start = toDay('2026-12-20') + i * 28;
    return { start, earliest: start - 2, latest: start + 2, length: 28 };
  }),
});
const decode = (url) => JSON.parse(decodeURIComponent(url.slice(PREFIX.length)));
const noisy = () => randomBytes(40).toString('base64');
const yearsState = (years, perYear) => {
  const days = {};
  for (let y = years[0]; y <= years[1]; y++) {
    for (let i = 0; i < perYear; i++) {
      const d = new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(0, 10);
      days[d] = { symptoms: [], moods: [], note: noisy() };
    }
  }
  return days;
};

test('url prefix and payload with inclusive end dates', async () => {
  const r = await buildSyncLink(mkState({ '2026-12-01': { symptoms: [], moods: [] } }), km, prediction());
  assert.ok(r.url.startsWith(PREFIX));
  assert.equal(r.mode, 'full');
  assert.deepEqual(r.droppedYears, []);
  const p = decode(r.url);
  assert.equal(p.v, 1);
  assert.equal(p.sv, SHORTCUT_VERSION);
  assert.equal(SHORTCUT_VERSION, 2, 'v2: Petal Sync renamed to Orbit Sync');
  assert.match(p.backup, /^CT1\./);
  assert.equal(p.calendar.name, '🌸');
  assert.equal(p.calendar.alert, '1 day before');
  assert.deepEqual(p.calendar.events[0], { start: '2026-12-20', end: '2026-12-24' });
  assert.equal(p.calendar.events.length, 3);
  assert.equal(r.payloadBytes, r.url.length - PREFIX.length);
});

test('events limited to settings.horizon', async () => {
  const s = mkState();
  s.settings.horizon = 2;
  const p = decode((await buildSyncLink(s, km, prediction(5))).url);
  assert.equal(p.calendar.events.length, 2);
});

test('15-year state is trimmed oldest-first under the cap', async () => {
  const r = await buildSyncLink(mkState(yearsState([2012, 2026], 60)), km, prediction());
  assert.ok(r.url.length <= CAP);
  assert.equal(r.mode, 'full');
  assert.ok(r.droppedYears.length > 0);
  assert.deepEqual(r.droppedYears, [...r.droppedYears].sort((a, b) => a - b));
  assert.equal(r.droppedYears[0], 2012);
  assert.ok(!r.droppedYears.includes(2026));
});

test('pathological single year falls back to calendar-only', async () => {
  const days = { '2026-03-01': { symptoms: [], moods: [], note: randomBytes(60000).toString('base64') } };
  const r = await buildSyncLink(mkState(days), km, prediction());
  assert.equal(r.mode, 'calendar-only');
  assert.ok(r.url.length <= CAP);
  const p = decode(r.url);
  assert.equal(p.backup, undefined);
  assert.equal(p.calendar.events.length, 3);
});

test('horizon defaults to 3 when unset', async () => {
  const s = mkState();
  delete s.settings.horizon;
  const p = decode((await buildSyncLink(s, km, prediction(5))).url);
  assert.equal(p.calendar.events.length, 3);
});

// Release QA I3 + M8 ruling: while overdue only the overdue period is synced (its start is fixed
// for the cycle, so sending it can't stack); later periods are left out until a new period.
test('late: only the overdue event is sent, and only while the phone does not keep one', async () => {
  const p = decode((await buildSyncLink(mkState(), km, { ...prediction(3), status: 'late' })).url);
  assert.deepEqual(p.calendar.events.map((e) => e.start), ['2026-12-20']);
  const days = { '2026-11-22': { flow: 'medium', symptoms: [], moods: [] } };
  const kept = { ...mkState(days), sync: { calendarFirst: { start: '2026-12-20', end: '2026-12-24', cycle: '2026-11-22' } } };
  const r = await buildSyncLink(kept, km, { ...prediction(3), status: 'late' }, { todayIso: '2026-12-28' });
  assert.deepEqual(decode(r.url).calendar.events, []);
  assert.deepEqual(r.calendarFirst, kept.sync.calendarFirst);
});

test('empty upcoming gives events: []', async () => {
  const p = decode((await buildSyncLink(mkState(), km, { status: 'very_late', upcoming: [], periodLen: 5 })).url);
  assert.deepEqual(p.calendar.events, []);
});

// Final review item 5 (QA #1). Emulates Orbit Sync, which deletes only events starting today or
// later and then adds the payload's events, from on_track through due, late and very_late, with a
// sync every 1-7 days at every offset. No two events may overlap, and the current cycle must keep
// an event the whole time (no real period is logged in this walk).
test('Shortcut emulation: no stacked events and the current cycle keeps its event, any cadence and offset', async () => {
  const { seedState } = await import('../src/ui/dev-seed.js');
  const { predictFromState } = await import('../src/ui/model.js');
  const { applySyncResult } = await import('../src/core/sync.js');
  const { addDays, fromDay } = await import('../src/core/dates.js');
  const T0 = '2026-12-17';
  const seen = new Set();
  for (let every = 1; every <= 7; every++) {
    for (let offset = 0; offset < every; offset++) {
      let state = seedState('on_track', T0);
      state.sync = {};
      let cal = [];
      let synced = false;
      for (let k = offset; k <= 40; k += every) {
        const t = addDays(T0, k);
        const m = predictFromState(state, t);
        const s = m.prediction.status;
        if (!['on_track', 'due', 'late', 'very_late'].includes(s)) break;
        seen.add(s);
        const r = await buildSyncLink(state, km, m.prediction, { todayIso: t });
        cal = cal.filter((e) => e.start < t).concat(decode(r.url).calendar.events);
        state = applySyncResult(state, r, `${t}T09:00:00.000Z`);
        synced = true;
        const where = `every ${every}d offset ${offset}, ${t} (${s})`;
        const sorted = [...cal].sort((a, b) => (a.start < b.start ? -1 : 1));
        for (let i = 1; i < sorted.length; i++) {
          assert.ok(sorted[i].start > sorted[i - 1].end, `${where}: ${JSON.stringify(sorted)}`);
        }
        const lastStart = m.periods.at(-1).start;
        const nextCycle = m.prediction.upcoming[1]?.earliest ?? Infinity;
        assert.ok(cal.some((e) => e.start > fromDay(lastStart + 10) && (nextCycle === Infinity || e.start < fromDay(nextCycle))),
          `${where}: current cycle has no event: ${JSON.stringify(cal)}`);
      }
      assert.ok(synced);
    }
  }
  for (const s of ['due', 'late', 'very_late']) assert.ok(seen.has(s), [...seen].join(','));
});

test('late: an earlier event that starts today or later is re-sent unchanged (never the rolled estimate)', async () => {
  const days = { '2026-11-24': { flow: 'medium', symptoms: [], moods: [] } };
  const s = { ...mkState(days), sync: { calendarFirst: { start: '2026-12-28', end: '2027-01-01', cycle: '2026-11-24' } } };
  const late = { ...prediction(3), status: 'late' };
  const r = await buildSyncLink(s, km, late, { todayIso: '2026-12-28' });
  assert.deepEqual(decode(r.url).calendar.events, [{ start: '2026-12-28', end: '2027-01-01' }], 'pinned event only (overdue: no later periods)');
  assert.deepEqual(r.calendarFirst, s.sync.calendarFirst);
  // Once it starts before today Orbit Sync keeps it: nothing for this cycle is sent again.
  const r2 = await buildSyncLink(s, km, late, { todayIso: '2026-12-29' });
  assert.ok(decode(r2.url).calendar.events.every((e) => e.start !== '2026-12-28'));
  assert.deepEqual(r2.calendarFirst, s.sync.calendarFirst);
});

// ---------- unprotected (CT0) sync links ----------

const noneState = (days = {}) => { const s = mkState(days); s.settings.backupProtection = 'none'; return s; };

test('backupProtection none: the link carries a CT0 backup and needs no key', async () => {
  const { decryptBackup } = await import('../src/core/backup.js');
  const s = noneState({ '2026-12-01': { flow: 'medium', symptoms: [], moods: [] } });
  const r = await buildSyncLink(s, null, prediction());
  const p = decode(r.url);
  assert.match(p.backup, /^CT0\./);
  assert.deepEqual((await decryptBackup(p.backup)).state, s);
  assert.equal(p.calendar.events.length, 3);
});

test('backupProtection password: CT1; no key throws instead of sending an unprotected backup', async () => {
  const s = mkState({ '2026-12-01': { symptoms: [], moods: [] } });
  s.settings.backupProtection = 'password';
  assert.match(decode((await buildSyncLink(s, km, prediction())).url).backup, /^CT1\./);
  await assert.rejects(buildSyncLink(s, null, prediction()), /key/);
});

test('CT0: 15-year state is trimmed oldest-first under the 45 KB cap', async () => {
  const r = await buildSyncLink(noneState(yearsState([2012, 2026], 60)), null, prediction());
  assert.ok(r.url.length <= CAP);
  assert.equal(r.mode, 'full');
  assert.ok(r.droppedYears.length > 0);
  assert.equal(r.droppedYears[0], 2012);
  assert.match(decode(r.url).backup, /^CT0\./);
});

test('CT0: a single oversized year falls back to calendar-only', async () => {
  const days = { '2026-03-01': { symptoms: [], moods: [], note: randomBytes(60000).toString('base64') } };
  const r = await buildSyncLink(noneState(days), null, prediction());
  assert.equal(r.mode, 'calendar-only');
  assert.ok(r.url.length <= CAP);
  assert.equal(decode(r.url).backup, undefined);
});
