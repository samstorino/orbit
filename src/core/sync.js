import { encryptState } from './backup.js';
import { fromDay } from './dates.js';
import { SHORTCUT_VERSION } from '../version.js';

const URL_PREFIX = 'shortcuts://run-shortcut?name=Cycle%20Sync&input=text&text=';
export const URL_CAP = 46080;

function buildCalendar(state, prediction) {
  const { eventName, alert, horizon } = state.settings;
  const events = (prediction.upcoming || []).slice(0, horizon).map((u) => ({
    start: fromDay(u.start),
    end: fromDay(u.start + prediction.periodLen - 1),
  }));
  return { name: eventName, alert, events };
}

const makeUrl = (payload) => URL_PREFIX + encodeURIComponent(JSON.stringify(payload));

// lastStartDay is unused: upcoming[].start are absolute day numbers.
export async function buildSyncLink(state, keyMaterial, prediction, lastStartDay) {
  const calendar = buildCalendar(state, prediction);
  const base = { v: 1, sv: SHORTCUT_VERSION };
  const days = { ...state.days };
  const droppedYears = [];
  const years = [...new Set(Object.keys(days).map((d) => Number(d.slice(0, 4))))].sort((a, b) => a - b);

  for (;;) {
    const backup = await encryptState({ ...state, days }, keyMaterial);
    const url = makeUrl({ ...base, backup, calendar });
    if (url.length <= URL_CAP) {
      return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'full', droppedYears };
    }
    if (years.length <= 1) break;
    const oldest = years.shift();
    droppedYears.push(oldest);
    for (const d of Object.keys(days)) if (d.startsWith(`${oldest}-`)) delete days[d];
  }

  const url = makeUrl({ ...base, calendar });
  return { url, payloadBytes: url.length - URL_PREFIX.length, mode: 'calendar-only', droppedYears };
}
