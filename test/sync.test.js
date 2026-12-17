import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { buildSyncLink } from '../src/core/sync.js';
import { newKeyMaterial } from '../src/core/backup.js';
import { toDay } from '../src/core/dates.js';

const CAP = 46080;
const PREFIX = 'shortcuts://run-shortcut?name=Petal%20Sync&input=text&text=';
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
  const r = await buildSyncLink(mkState({ '2026-12-01': { symptoms: [], moods: [] } }), km, prediction(), toDay('2026-11-22'));
  assert.ok(r.url.startsWith(PREFIX));
  assert.equal(r.mode, 'full');
  assert.deepEqual(r.droppedYears, []);
  const p = decode(r.url);
  assert.equal(p.v, 1);
  assert.equal(p.sv, 1);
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
  const p = decode((await buildSyncLink(s, km, prediction(5), 0)).url);
  assert.equal(p.calendar.events.length, 2);
});

test('15-year state is trimmed oldest-first under the cap', async () => {
  const r = await buildSyncLink(mkState(yearsState([2012, 2026], 60)), km, prediction(), 0);
  assert.ok(r.url.length <= CAP);
  assert.equal(r.mode, 'full');
  assert.ok(r.droppedYears.length > 0);
  assert.deepEqual(r.droppedYears, [...r.droppedYears].sort((a, b) => a - b));
  assert.equal(r.droppedYears[0], 2012);
  assert.ok(!r.droppedYears.includes(2026));
});

test('pathological single year falls back to calendar-only', async () => {
  const days = { '2026-03-01': { symptoms: [], moods: [], note: randomBytes(60000).toString('base64') } };
  const r = await buildSyncLink(mkState(days), km, prediction(), 0);
  assert.equal(r.mode, 'calendar-only');
  assert.ok(r.url.length <= CAP);
  const p = decode(r.url);
  assert.equal(p.backup, undefined);
  assert.equal(p.calendar.events.length, 3);
});

test('horizon defaults to 3 when unset', async () => {
  const s = mkState();
  delete s.settings.horizon;
  const p = decode((await buildSyncLink(s, km, prediction(5), 0)).url);
  assert.equal(p.calendar.events.length, 3);
});

test('late: upcoming[0] is not sent', async () => {
  const p = decode((await buildSyncLink(mkState(), km, { ...prediction(3), status: 'late' }, 0)).url);
  assert.deepEqual(p.calendar.events.map((e) => e.start), ['2027-01-17', '2027-02-14']);
});

test('empty upcoming gives events: []', async () => {
  const p = decode((await buildSyncLink(mkState(), km, { status: 'very_late', upcoming: [], periodLen: 5 }, 0)).url);
  assert.deepEqual(p.calendar.events, []);
});
