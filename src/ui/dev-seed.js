// Dev-only fixture states for `?seed=<name>` on localhost. Never persisted, never cached by the
// service worker, never loaded in production (app.js imports this file only on localhost).
import { addDays } from '../core/dates.js';
import { defaultState } from '../store/db.js';
import { SHORTCUT_VERSION } from '../version.js';

export const SEEDS = ['on_track', 'fertile', 'period', 'due', 'late', 'very_late', 'long_gap', 'no_prediction', 'paused', 'awaiting',
  'no_data', 'stale', 'manual_stale', 'trim', 'shortcut_old'];

const LENGTHS = [28, 27, 29, 28, 30, 28]; // oldest → newest completed cycles

function history(lastStartIso, periodLen = 5) {
  const starts = [lastStartIso];
  for (const len of [...LENGTHS].reverse()) starts.unshift(addDays(starts[0], -len));
  const days = {};
  const heavy = ['medium', 'heavy', 'medium', 'light', 'light'];
  for (const s of starts) for (let i = 0; i < periodLen; i++) days[addDays(s, i)] = { flow: heavy[i] ?? 'light', symptoms: [], moods: [] };
  return days;
}

export function seedState(name, todayIso, now = new Date()) {
  if (!SEEDS.includes(name)) return null;
  const state = defaultState();
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600000).toISOString();
  state.sync = { lastSentAt: hoursAgo(20), lastChangeAt: hoursAgo(2) };
  state.settings.syncMode = 'shortcut';
  state.settings.shortcutVersion = SHORTCUT_VERSION;
  const T = (n) => addDays(todayIso, n);

  switch (name) {
    case 'no_data':
      state.sync = {};
      delete state.settings.syncMode;
      break;
    case 'on_track':
    case 'stale':
    case 'manual_stale':
    case 'trim':
    case 'shortcut_old':
      state.days = history(T(-22));
      state.days[todayIso] = { symptoms: ['Bloating', 'Tender breasts'], moods: ['Calm'] };
      if (name === 'stale') state.sync.lastSentAt = hoursAgo(24 * 20);
      if (name === 'manual_stale') {
        delete state.settings.syncMode;
        state.sync = { lastExportAt: hoursAgo(24 * 12), lastChangeAt: hoursAgo(2) };
      }
      if (name === 'shortcut_old') state.settings.shortcutVersion = SHORTCUT_VERSION - 1;
      if (name === 'trim') state.sync.lastTrim = { mode: 'full', droppedYears: [2014, 2015] };
      break;
    case 'fertile': // cycle day 12: inside the estimated fertile window
      state.days = history(T(-11));
      break;
    case 'period':
      state.days = history(T(-1));
      for (const n of [1, 2, 3]) delete state.days[T(n)];
      state.days[todayIso] = { flow: 'heavy', symptoms: ['Cramps', 'Tired'], moods: [] };
      break;
    case 'due':
      state.days = history(T(-29));
      break;
    case 'late':
      state.days = history(T(-35));
      break;
    case 'very_late':
      state.days = history(T(-50));
      break;
    case 'long_gap':
      state.days = history(T(-65));
      break;
    case 'no_prediction':
      state.days = history(T(-95));
      break;
    case 'paused':
      state.days = history(T(-40));
      state.settings.factors = [{ type: 'contraception', from: T(-20) }];
      break;
    case 'awaiting':
      state.days = history(T(-120));
      state.settings.factors = [{ type: 'contraception', from: T(-110), to: T(-14) }];
      break;
  }
  return state;
}
