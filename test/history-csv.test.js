import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyCsv, csvFileName } from '../src/ui/history-csv.js';

const BOM = '\uFEFF';
const rows = (csv) => csv.slice(1).split('\r\n');

test('csv: header, one row per logged day, sorted by date, CRLF', () => {
  const csv = historyCsv({
    days: {
      '2026-12-03': { flow: 'heavy', symptoms: ['Cramps', 'Back pain'], moods: ['Low'], note: '' },
      '2026-11-30': { flow: 'spotting', symptoms: [], moods: [] },
      '2026-12-01': { symptoms: [], moods: ['Calm'], note: 'walk' },
    },
  });
  assert.ok(csv.startsWith(BOM), 'BOM so spreadsheet apps read UTF-8');
  assert.ok(csv.endsWith('\r\n'));
  assert.deepEqual(rows(csv), [
    'date,flow,symptoms,moods,note',
    '2026-11-30,Spotting,,,',
    '2026-12-01,,,Calm,walk',
    '2026-12-03,Heavy,Cramps; Back pain,Low,',
    '',
  ]);
});

test('csv: RFC 4180 quoting for commas, quotes and line breaks', () => {
  const csv = historyCsv({ days: { '2026-01-02': { flow: 'light', symptoms: [], moods: [], note: 'said "ouch", then\nslept' } } });
  assert.equal(rows(csv)[1], '2026-01-02,Light,,,"said ""ouch"", then\nslept"');
});

test('csv: period days without a level and estimated days are labeled; empty days skipped', () => {
  const csv = historyCsv({
    days: {
      '2026-02-01': { flow: 'unspecified', symptoms: [], moods: [] },
      '2026-02-02': { flow: 'unspecified', est: true, symptoms: [], moods: [], periodEnd: true },
      '2026-02-03': { symptoms: [], moods: [] },
      '2026-02-04': { flow: 'medium', symptoms: [], moods: [], note: 'é ✓ 🌸' },
    },
  });
  assert.deepEqual(rows(csv).slice(1, -1), ['2026-02-01,Period,,,', '2026-02-02,Period (estimated),,,', '2026-02-04,Medium,,,é ✓ 🌸']);
});

test('csv: never includes anything but the five columns (no key, settings or sync data)', () => {
  const csv = historyCsv({ days: { '2026-02-04': { flow: 'medium', symptoms: [], moods: [] } }, settings: { backupProtection: 'password' }, key: 'SECRET', sync: { lastSentAt: 'x' } });
  assert.doesNotMatch(csv, /SECRET|password|lastSentAt/);
  assert.equal(historyCsv({ days: {} }), `${BOM}date,flow,symptoms,moods,note\r\n`);
  assert.equal(historyCsv({}), `${BOM}date,flow,symptoms,moods,note\r\n`);
});

test('csv file name', () => {
  assert.equal(csvFileName('2026-12-17'), 'petal-history-2026-12-17.csv');
});

test('csv: cells that a spreadsheet would run as a formula get a leading apostrophe', () => {
  const notes = ['=SUM(A1)', '@cmd', '\tx', '\rx', '+x', '-x', '-2 kg', '+1 day', '-', 'a=b', ''];
  const days = Object.fromEntries(notes.map((note, i) => [`2026-03-${String(i + 1).padStart(2, '0')}`, { flow: 'light', symptoms: [], moods: [], note }]));
  const got = rows(historyCsv({ days })).slice(1, -1).map((r) => r.split(',').slice(4).join(','));
  assert.deepEqual(got, ["'=SUM(A1)", "'@cmd", "'\tx", `"'\rx"`, "'+x", "'-x", '-2 kg', '+1 day', "'-", 'a=b', '']);
  assert.equal(rows(historyCsv({ days: { '2026-01-01': { symptoms: ['=x'], moods: [] } } }))[1], "2026-01-01,,'=x,,");
});
