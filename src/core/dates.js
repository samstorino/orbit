// How far back history can be entered or browsed (onboarding's date check, the calendar's back arrow).
export const HISTORY_YEARS = 2;

const MS_PER_DAY = 86400000;
const pad = (n, w = 2) => String(n).padStart(w, '0');

export function toDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / MS_PER_DAY;
}

export function fromDay(n) {
  const dt = new Date(n * MS_PER_DAY);
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function todayIso(now = new Date()) {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(iso, n) {
  return fromDay(toDay(iso) + n);
}
