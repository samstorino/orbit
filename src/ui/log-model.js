// Pure logic for the daily Log sheet: option lists, draft editing, and saving a draft into state.
// Symptom and mood tags are stored by label (state.days[iso].symptoms / .moods) and never affect
// predictions; only flow does, through buildPeriods.
import { toDay, fromDay } from '../core/dates.js';
import { buildPeriods } from '../core/periods.js';
import { fmtWeekday } from './format.js';

export const FLOWS = [
  { id: 'spotting', label: 'Spotting' },
  { id: 'light', label: 'Light' },
  { id: 'medium', label: 'Medium' },
  { id: 'heavy', label: 'Heavy' },
];
export const SYMPTOMS = ['Cramps', 'Headache', 'Bloating', 'Tender breasts', 'Back pain', 'Acne',
  'Tired', 'Cravings', 'Nausea', 'Trouble sleeping', 'Upset stomach', 'Discharge'];
export const MOODS = ['Calm', 'Happy', 'Energetic', 'Sensitive', 'Irritable', 'Anxious', 'Low', 'Mood swings'];

// 24-unit stroke glyphs, one per option (design/v2/_build/common.py GL).
export const GLYPHS = {
  Spotting: '<circle cx="9" cy="10" r="1.6"/><circle cx="15" cy="9" r="1.6"/><circle cx="12" cy="15" r="1.6"/>',
  Light: '<path d="M12 5c2.6 3.3 4.5 5.8 4.5 8a4.5 4.5 0 0 1-9 0c0-2.2 1.9-4.7 4.5-8z"/>',
  Medium: '<path d="M8.5 6c2 2.5 3.4 4.4 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.6 1.4-3.5 3.4-6zM15.5 9c2 2.5 3.4 4.4 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.6 1.4-3.5 3.4-6z"/>',
  Heavy: '<path d="M7 5c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0C4.1 8.7 5.3 7.1 7 5zM17 5c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0c0-1.4 1.2-3 2.9-5.1zM12 11c1.7 2.1 2.9 3.7 2.9 5.1a2.9 2.9 0 0 1-5.8 0c0-1.4 1.2-3 2.9-5.1z"/>',
  Cramps: '<path d="M4 12h3l2-5 3 10 2-6 2 3h4"/>',
  Headache: '<circle cx="12" cy="13" r="6"/><path d="M7 4l1.5 2.5M12 3v3M17 4l-1.5 2.5"/>',
  Bloating: '<ellipse cx="12" cy="13" rx="7" ry="6"/><path d="M12 7V4"/>',
  'Tender breasts': '<path d="M4 10c0 4 3 6 4 6s4-2 4-6M12 10c0 4 3 6 4 6s4-2 4-6"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/>',
  'Back pain': '<path d="M12 3v18M9 6h6M9 10h6M9 14h6M9 18h6"/>',
  Acne: '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1"/><circle cx="14.5" cy="9.5" r="1"/><circle cx="13" cy="14.5" r="1"/>',
  Tired: '<path d="M5 14h6l-6 6h6M13 5h6l-6 6h6"/>',
  Cravings: '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1.1"/><circle cx="14" cy="9" r="1.1"/><circle cx="10.5" cy="14.5" r="1.1"/><circle cx="15" cy="14" r="1.1"/>',
  Nausea: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 15.5c1-1 2-1 3.5 0s2.5 1 3.5 0M9 9.5h.1M15 9.5h.1"/>',
  'Trouble sleeping': '<path d="M18 14.5A7 7 0 0 1 9.5 6a7 7 0 1 0 8.5 8.5z"/><path d="M15 4l4 4M19 4l-4 4"/>',
  'Upset stomach': '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1-6 6"/>',
  Discharge: '<path d="M12 4c2.2 3 3.8 5.2 3.8 7a3.8 3.8 0 0 1-7.6 0c0-1.8 1.6-4 3.8-7z"/><path d="M8 19h8"/>',
  Calm: '<circle cx="12" cy="12" r="8.5"/><path d="M8 10.5q1 1 2 0M14 10.5q1 1 2 0M9.5 15q2.5 1.5 5 0"/>',
  Happy: '<circle cx="12" cy="12" r="8.5"/><path d="M8 13.5c1.2 3 6.8 3 8 0M9 9.5h.1M15 9.5h.1"/>',
  Energetic: '<path d="M13 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z"/>',
  Sensitive: '<circle cx="12" cy="12" r="8.5"/><path d="M9 15.5h6M9 9.5h.1M15 9.5h.1M16 11.5c.8 1 .8 2 0 2.5"/>',
  Irritable: '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 8.5l3 1.5M16.5 8.5l-3 1.5M9 16c1.5-1.5 4.5-1.5 6 0"/>',
  Anxious: '<circle cx="12" cy="12" r="8.5"/><path d="M8 15.5l1.3-1 1.4 1 1.3-1 1.3 1 1.4-1 1.3 1M9 9.5h.1M15 9.5h.1"/>',
  Low: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 16c1.8-2 5.2-2 7 0M9 10h.1M15 10h.1"/>',
  'Mood swings': '<path d="M5 9h12l-3-3M19 15H7l3 3"/>',
};

export const validDate = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso ?? '')) && fromDay(toDay(iso)) === iso;

export function sheetTitle(iso, todayIso) {
  const day = toDay(iso), diff = toDay(todayIso) - day;
  const base = fmtWeekday(day);
  if (diff === 0) return `${base} · Today`;
  if (diff === 1) return `${base} · Yesterday`;
  return iso.slice(0, 4) === todayIso.slice(0, 4) ? base : `${base}, ${iso.slice(0, 4)}`;
}

export function draftFor(state, iso) {
  const e = state.days?.[iso] ?? {};
  return { flow: e.flow ?? null, symptoms: [...(e.symptoms ?? [])], moods: [...(e.moods ?? [])], note: e.note ?? '' };
}

// Unsaved edits in the Log sheet? Tag order and note whitespace at the ends don't count.
export function draftChanged(a, b) {
  const key = (d) => JSON.stringify([d.flow ?? null, [...d.symptoms].sort(), [...d.moods].sort(), String(d.note ?? '').trim()]);
  return key(a) !== key(b);
}

export const toggleFlow = (draft, id) => ({ ...draft, flow: draft.flow === id ? null : id });

export function toggleTag(draft, list, label) {
  const cur = draft[list];
  return { ...draft, [list]: cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label] };
}

// Other fields on the day (periodEnd, set by endPeriod) are kept while the day is still a period day.
// est (an estimated, filled-in day) goes once the user logs or changes its flow.
export function applyDraft(state, iso, draft) {
  const note = draft.note.trim();
  const { flow: prevFlow, symptoms: _s, moods: _m, note: _n, est: _est, ...extra } = state.days?.[iso] ?? {};
  // A filled-in (estimated) day stays estimated only while its flow is untouched.
  if (_est && draft.flow === prevFlow) extra.est = true;
  const entry = { ...(draft.flow ? { flow: draft.flow } : {}), symptoms: [...draft.symptoms], moods: [...draft.moods],
    ...(note ? { note } : {}), ...(draft.flow && draft.flow !== 'spotting' ? extra : {}) };
  const days = { ...state.days };
  if (entry.flow || entry.symptoms.length || entry.moods.length || note) days[iso] = entry;
  else delete days[iso];
  return { ...state, days };
}

const periodKey = (days) => buildPeriods(days ?? {}).periods.map((p) => `${p.start}-${p.end}`).join(',');

// The commit change type: 'period' when the periods moved (start, extend, split, delete; syncs),
// 'tags' otherwise (never syncs), null when nothing changed.
export function logChange(prev, next) {
  const a = prev.days ?? {}, b = next.days ?? {};
  const same = (iso) => JSON.stringify(draftFor(prev, iso)) === JSON.stringify(draftFor(next, iso));
  if (Object.keys({ ...a, ...b }).every(same)) return null;
  return periodKey(prev.days) === periodKey(next.days) ? 'tags' : 'period';
}

export const matches = (label, query) => label.toLowerCase().includes(String(query ?? '').trim().toLowerCase());
