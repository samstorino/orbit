// Date formatting for UI copy. Works on day numbers (dates.js) so no time zone can shift a date.
import { fromDay } from '../core/dates.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];

// Day 0 (1970-01-01) was a Thursday.
export const weekdayOf = (day) => (((day + 4) % 7) + 7) % 7;

const parts = (day) => {
  const [y, m, d] = fromDay(day).split('-').map(Number);
  return { y, m: m - 1, d };
};

export function fmtShort(day) {
  const { m, d } = parts(day);
  return `${MONTHS[m].slice(0, 3)} ${d}`;
}

export const fmtWeekday = (day) => `${DAYS[weekdayOf(day)].slice(0, 3)}, ${fmtShort(day)}`;

export function fmtLong(day) {
  const { m, d } = parts(day);
  return `${DAYS[weekdayOf(day)]}, ${MONTHS[m]} ${d}`;
}

export function fmtRange(a, b) {
  if (a === b) return fmtShort(a);
  const pa = parts(a), pb = parts(b);
  return pa.m === pb.m && pa.y === pb.y ? `${fmtShort(a)} – ${pb.d}` : `${fmtShort(a)} – ${fmtShort(b)}`;
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
