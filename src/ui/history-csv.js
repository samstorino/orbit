// "Export as spreadsheet (CSV)": the logged history as a plain CSV anyone can open in Numbers,
// Excel or Google Sheets. Backup files open only in Petal; this is the way to view data elsewhere.
// Only the five columns below are written (never a key, settings or sync data). RFC 4180: comma
// separated, CRLF line ends, fields quoted when they hold a comma, quote or line break.
// Formula-like cells are neutralized (see FORMULA).
const FLOW = { spotting: 'Spotting', light: 'Light', medium: 'Medium', heavy: 'Heavy', unspecified: 'Period' };
const HEADER = ['date', 'flow', 'symptoms', 'moods', 'note'];
const BOM = '\uFEFF'; // lets Excel read UTF-8 (accents, emoji); Numbers and Sheets ignore it

// A cell a spreadsheet would run as a formula gets a leading apostrophe. "+"/"-" followed by a digit
// stays as typed, so notes like "-2 kg" are kept exact.
const FORMULA = /^(?:[=@\t\r]|[+-](?!\d))/;

const cell = (v) => {
  let s = String(v ?? '');
  if (FORMULA.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const flowText = (e) => {
  if (!e.flow) return '';
  const label = FLOW[e.flow] ?? e.flow;
  return e.est && e.flow === 'unspecified' ? `${label} (estimated)` : label;
};

const logged = (e) => e && (e.flow || e.symptoms?.length || e.moods?.length || e.note);

export function historyCsv(state) {
  const days = state?.days ?? {};
  const lines = [HEADER];
  for (const iso of Object.keys(days).sort()) {
    const e = days[iso];
    if (!logged(e)) continue;
    lines.push([iso, flowText(e), (e.symptoms ?? []).join('; '), (e.moods ?? []).join('; '), e.note ?? '']);
  }
  return BOM + lines.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

export const csvFileName = (todayIso) => `petal-history-${todayIso}.csv`;
