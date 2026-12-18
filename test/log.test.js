import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOWS, SYMPTOMS, MOODS, GLYPHS, draftFor, toggleFlow, toggleTag, applyDraft, logChange, sheetTitle, validDate, matches, draftChanged,
} from '../src/ui/log-model.js';
import { seedState } from '../src/ui/dev-seed.js';
import { addDays } from '../src/core/dates.js';

const TODAY = '2027-01-08';
const NOW = new Date('2027-01-08T12:00:00');

test('option lists: 4 flows, 12 symptoms, 8 moods, every one has a glyph', () => {
  assert.deepEqual(FLOWS.map((f) => f.id), ['spotting', 'light', 'medium', 'heavy']);
  assert.deepEqual(FLOWS.map((f) => f.label), ['Spotting', 'Light', 'Medium', 'Heavy']);
  assert.equal(SYMPTOMS.length, 12);
  assert.equal(MOODS.length, 8);
  for (const x of [...FLOWS.map((f) => f.label), ...SYMPTOMS, ...MOODS]) assert.ok(GLYPHS[x], x);
});

test('draftFor copies the day without aliasing; missing days are empty', () => {
  const day = { flow: 'light', symptoms: ['Cramps'], moods: [], note: 'x' };
  const d = draftFor({ days: { [TODAY]: day } }, TODAY);
  assert.deepEqual(d, { flow: 'light', symptoms: ['Cramps'], moods: [], note: 'x' });
  d.symptoms.push('Acne');
  assert.deepEqual(day.symptoms, ['Cramps']);
  assert.deepEqual(draftFor({ days: {} }, TODAY), { flow: null, symptoms: [], moods: [], note: '' });
});

test('toggleFlow: picks one, tapping the selected flow clears it', () => {
  const d0 = { flow: null, symptoms: [], moods: [], note: '' };
  const d1 = toggleFlow(d0, 'heavy');
  assert.equal(d1.flow, 'heavy');
  assert.equal(d0.flow, null);
  assert.equal(toggleFlow(d1, 'light').flow, 'light');
  assert.equal(toggleFlow(d1, 'heavy').flow, null);
});

test('toggleTag adds and removes in either list', () => {
  const d0 = { flow: null, symptoms: ['Cramps'], moods: [], note: '' };
  const d1 = toggleTag(d0, 'symptoms', 'Acne');
  assert.deepEqual(d1.symptoms, ['Cramps', 'Acne']);
  assert.deepEqual(toggleTag(d1, 'symptoms', 'Cramps').symptoms, ['Acne']);
  assert.deepEqual(toggleTag(d0, 'moods', 'Calm').moods, ['Calm']);
  assert.deepEqual(d0.symptoms, ['Cramps']);
});

test('applyDraft writes the day, trims the note, and removes a day left empty', () => {
  const state = { v: 1, days: { '2027-01-01': { flow: 'light', symptoms: [], moods: [] } }, answers: {}, settings: {} };
  const next = applyDraft(state, TODAY, { flow: 'medium', symptoms: ['Cramps'], moods: [], note: '  sore  ' });
  assert.deepEqual(next.days[TODAY], { flow: 'medium', symptoms: ['Cramps'], moods: [], note: 'sore' });
  assert.ok(!('note' in applyDraft(state, TODAY, { flow: 'light', symptoms: [], moods: [], note: ' ' }).days[TODAY]));
  assert.ok(!('flow' in applyDraft(state, TODAY, { flow: null, symptoms: ['Acne'], moods: [], note: '' }).days[TODAY]));
  const cleared = applyDraft(state, '2027-01-01', { flow: null, symptoms: [], moods: [], note: '' });
  assert.ok(!('2027-01-01' in cleared.days));
  assert.ok('2027-01-01' in state.days); // input untouched
});

test('logChange: period edits sync, tag-only and spotting-only edits never do', () => {
  const state = seedState('on_track', TODAY, NOW);
  const withDraft = (iso, patch) => applyDraft(state, iso, { ...draftFor(state, iso), ...patch });

  assert.equal(logChange(state, state), null);
  assert.equal(logChange(state, withDraft(TODAY, { symptoms: ['Cramps'] })), 'tags');
  assert.equal(logChange(state, withDraft(TODAY, { note: 'hi' })), 'tags');
  // flow intensity inside an existing period: same periods → no sync
  assert.equal(logChange(state, withDraft('2026-12-18', { flow: 'light' })), 'tags');
  // start a new period
  assert.equal(logChange(state, withDraft(TODAY, { flow: 'medium' })), 'period');
  // extend a period by a day
  assert.equal(logChange(state, withDraft('2026-12-22', { flow: 'light' })), 'period');
  // clearing middle days keeps one period (buildPeriods joins bleeds < 10 days apart)
  let gap = withDraft('2026-12-18', { flow: null });
  gap = applyDraft(gap, '2026-12-19', { ...draftFor(gap, '2026-12-19'), flow: null });
  assert.equal(logChange(state, gap), 'tags');
  // shorten a period: its end moves
  assert.equal(logChange(state, withDraft('2026-12-21', { flow: null })), 'period');
  // split one long bleed into two periods
  const long = { ...state, days: { ...state.days } };
  for (let i = 0; i < 16; i++) long.days[addDays('2026-12-17', i)] = { flow: 'light', symptoms: [], moods: [] };
  let split = long;
  for (let i = 5; i < 12; i++) split = applyDraft(split, addDays('2026-12-17', i), { flow: null, symptoms: [], moods: [], note: '' });
  assert.equal(logChange(long, split), 'period');
  // delete a period's first day: the start moves
  assert.equal(logChange(state, withDraft('2026-12-17', { flow: null })), 'period');
  // spotting never starts a period
  assert.equal(logChange(state, withDraft(TODAY, { flow: 'spotting' })), 'tags');
});

test('sheetTitle and validDate', () => {
  assert.equal(sheetTitle(TODAY, TODAY), 'Fri, Jan 8 · Today');
  assert.equal(sheetTitle('2027-01-07', TODAY), 'Thu, Jan 7 · Yesterday');
  assert.equal(sheetTitle('2026-12-17', TODAY), 'Thu, Dec 17, 2026');
  assert.equal(sheetTitle('2027-01-02', TODAY), 'Sat, Jan 2');
  assert.equal(validDate('2027-01-08'), true);
  assert.equal(validDate('2027-02-30'), false);
  assert.equal(validDate('nope'), false);
  assert.equal(validDate(undefined), false);
});

test('matches: case-insensitive search over option labels', () => {
  assert.equal(matches('Tender breasts', 'BREAST'), true);
  assert.equal(matches('Cramps', ''), true);
  assert.equal(matches('Cramps', 'head'), false);
});

test("unspecified flow (period day, no level): a level replaces it, clearing removes it, periodEnd is kept", () => {
  const state = { days: { [TODAY]: { flow: 'unspecified', periodEnd: true, symptoms: [], moods: [] } } };
  const d = draftFor(state, TODAY);
  assert.equal(d.flow, 'unspecified');
  assert.equal(toggleFlow(d, 'light').flow, 'light');
  const kept = applyDraft(state, TODAY, toggleFlow(d, 'heavy'));
  assert.deepEqual(kept.days[TODAY], { flow: 'heavy', symptoms: [], moods: [], periodEnd: true });
  const tagged = applyDraft(state, TODAY, toggleTag(d, 'moods', 'Calm'));
  assert.deepEqual(tagged.days[TODAY], { flow: 'unspecified', symptoms: [], moods: ['Calm'], periodEnd: true });
  // clearing the flow drops the end marker too, and an empty day goes away
  assert.ok(!(TODAY in applyDraft(state, TODAY, { ...d, flow: null }).days));
});

test('applyDraft drops the periodEnd marker when the flow becomes spotting or is cleared', () => {
  const state = { days: { [TODAY]: { flow: 'medium', periodEnd: true, symptoms: ['Acne'], moods: [] } } };
  const d = draftFor(state, TODAY);
  assert.ok(!('periodEnd' in applyDraft(state, TODAY, toggleFlow(d, 'spotting')).days[TODAY]));
  assert.ok(!('periodEnd' in applyDraft(state, TODAY, { ...d, flow: null }).days[TODAY]));
  assert.equal(applyDraft(state, TODAY, toggleFlow(d, 'light')).days[TODAY].periodEnd, true);
});

test('logging or changing a day\'s flow drops the estimated marker; tags alone keep it', () => {
  const state = { days: { [TODAY]: { flow: 'unspecified', est: true, symptoms: [], moods: [] } } };
  const d = draftFor(state, TODAY);
  assert.ok(!('est' in applyDraft(state, TODAY, toggleFlow(d, 'heavy')).days[TODAY]));
  assert.ok(!('est' in applyDraft(state, TODAY, toggleFlow(toggleTag(d, 'moods', 'Calm'), 'spotting')).days[TODAY]));
  assert.ok(!('est' in applyDraft(state, TODAY, toggleTag({ ...d, flow: null }, 'moods', 'Calm')).days[TODAY]));
  assert.equal(applyDraft(state, TODAY, toggleTag(d, 'moods', 'Calm')).days[TODAY].est, true);
});

test('draftChanged: compares flow, tags (any order) and note, ignoring note whitespace at the ends', () => {
  const a = { flow: 'medium', symptoms: ['Cramps', 'Acne'], moods: ['Calm'], note: 'hi' };
  assert.equal(draftChanged(a, { ...a }), false);
  assert.equal(draftChanged(a, { ...a, symptoms: ['Acne', 'Cramps'] }), false);
  assert.equal(draftChanged(a, { ...a, note: ' hi ' }), false);
  assert.equal(draftChanged(a, { ...a, flow: null }), true);
  assert.equal(draftChanged(a, { ...a, moods: [] }), true);
  assert.equal(draftChanged(a, { ...a, note: 'hello' }), true);
  // toggling a tag on and off again is no change
  assert.equal(draftChanged(a, toggleTag(toggleTag(a, 'moods', 'Low'), 'moods', 'Low')), false);
});
