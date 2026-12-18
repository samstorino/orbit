// Pure view model for the Today screen (variant 1, Flo-style). Wording: research §2.10 and §6.
// Input ctx: { state, today, todayIso, periods, prediction } (see model.js predictFromState).
// Strings may hold <b> markup; everything user-entered is escaped by the renderer.
import { fromDay, toDay, todayIso as isoOf } from '../core/dates.js';
import { activeFactor } from '../core/predict.js';
import { staleBackup, trimNotice, syncModeOf } from '../core/sync.js';
import { PERIOD_FLOWS } from '../core/periods.js';
import { yearsText, shortcutOutdated } from './settings-model.js';
import { fmtShort, fmtWeekday, fmtLong, fmtRange, plural, weekdayOf } from './format.js';

const FLOW_LABEL = { unspecified: 'Period', spotting: 'Spotting', light: 'Light flow', medium: 'Medium flow', heavy: 'Heavy flow' };

export const PHASES = {
  menstrual: { title: 'Period', text: 'Cramps and tiredness are common in the first two days. Most periods last 3 to 7 days.' },
  follicular: { title: 'Follicular phase', text: 'In the days after a period, many people notice their energy and mood lifting. It varies a lot from person to person.' },
  ovulation: { title: 'Around ovulation', text: 'Some people notice clearer, stretchy discharge or a mild one-sided ache around ovulation. It can\'t be confirmed from period dates.' },
  luteal: { title: 'Luteal phase', text: 'In the week or so before a period, many people notice bloating, tender breasts, skin changes or lower energy. It varies a lot from person to person.' },
};

const ADD_HISTORY = 'addHistory';
const FERTILE_NOTE = 'Teal dates are estimated fertile days, not birth control.';
const FERTILE_KINDS = new Set(['fert', 'ov']);

// The period view (berry circle, "Period ended" buttons) applies while the period is in progress:
// until the user ends it, or through its usual length + 2 days (predict.js periodState; release QA
// C1/I1), whatever flow days were logged.
const inPeriod = (ctx) => Boolean(ctx.prediction.inProgress) && ctx.prediction.status !== 'paused';

// ---------- day classification (shared with the calendar) ----------

// Days the calendar draws for an upcoming period: the most likely start plus the usual period
// length, exactly the event sent to the phone calendar (sync.js). The range of possible starts is
// given in words (day panel, Today), not painted.
export const predictedSpan = (u, periodLen) => [u.start, u.start + periodLen - 1];

// Fertile windows on screen: the current cycle's, then one for each cycle an upcoming period starts.
export const fertileWindows = (p) => [p.fertility, ...(p.upcoming ?? []).map((u) => u.fertility)].filter(Boolean);

// Precedence: logged > spotting > predicted start > predicted > ovulation > fertile. The wider "possible" band is not painted.
// A period in progress paints start..today as period days (logged look) and the rest of its usual
// length as predicted; a never-ended period closed at its usual length (estimatedEnds) paints its
// estimated days as period days too (release QA I1).
export function dayKind(day, ctx) {
  const { state, today, prediction: p } = ctx;
  const flow = state.days?.[fromDay(day)]?.flow;
  if (PERIOD_FLOWS.has(flow)) return 'logged';
  if (flow === 'spotting') return 'spot'; // spotting stays spotting inside any span (= calendar)
  // The span is start..max(last flow day, start + usual − 1): the 2 grace days of the end window are
  // painted only when flow is logged on them (fix round 1 ruling 6).
  const cur = p.current;
  if (p.inProgress && cur && day >= cur.start && day <= Math.max(cur.end, cur.start + p.periodLen - 1)) {
    return day <= today ? 'logged' : 'pred';
  }
  if ((p.estimatedEnds ?? []).some((e) => day >= e.start && day <= e.end)) return 'logged';
  const up = p.upcoming ?? [];
  const lateFirst = p.status === 'late';
  if (lateFirst && up[0] && day >= today && day >= up[0].earliest && day <= up[0].latest) return 'late';
  // While late, upcoming[0] (the only period left, predict.js) keeps its fixed most likely span, the
  // same event the phone calendar keeps (release QA I2, I3 + M8).
  if (up.some((u) => day === u.start)) return 'pred-ml';
  if (up.some((u) => {
    const [a, b] = predictedSpan(u, p.periodLen);
    return day >= a && day <= b;
  })) return 'pred';
  const wins = fertileWindows(p);
  if (wins.some((f) => day === f.ovulation)) return 'ov';
  if (wins.some((f) => day >= f.likely[0] && day <= f.likely[1])) return 'fert';
  return '';
}

export function weekStrip(ctx) {
  const start = ctx.today - weekdayOf(ctx.today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = start + i;
    return { day, label: 'SMTWTFS'[i], num: Number(fromDay(day).slice(8)), kind: dayKind(day, ctx), today: day === ctx.today };
  });
}

// ---------- pieces ----------

const btn = (act, label, style = '', data) => ({ act, label, style, ...(data ? { data } : {}) });
const LOG = btn('logPeriod', 'Log period');

function banners(state, opts) {
  const out = [];
  const stale = staleBackup(state.sync, syncModeOf(state), {
    now: opts.now ?? Date.now(), hasData: Object.keys(state.days ?? {}).length > 0,
  });
  if (stale) {
    const since = stale.since ? `Not backed up since ${fmtShort(toDay(isoOf(new Date(stale.since))))}.` : 'Not backed up yet.';
    out.push({ kind: 'stale', text: since,
      action: stale.mode === 'manual' ? btn('export', 'Export backup') : btn('backup', 'Back up') });
  }
  const trim = trimNotice(state.sync);
  if (trim) {
    const text = trim.mode === 'calendar-only'
      ? 'Your history is too big to send, so only the calendar was updated. Export a file to keep it safe.'
      : `Your backup leaves out ${yearsText(trim.years)} to fit. They're still on this phone; export a file to keep them.`;
    out.push({ kind: 'trim', text, action: btn('export', 'Export') });
  }
  if (shortcutOutdated(state)) {
    out.push({ kind: 'shortcut', text: 'Update your Orbit Sync Shortcut. Until you do, backups and calendar updates won\'t run.',
      action: btn('updateShortcut', 'Update') });
  }
  if (opts.standalone === false) {
    out.push({ kind: 'install', text: 'Install Orbit: in Safari, tap ⋯ › Share (or the Share button), then Add to Home Screen. Safari and the installed app keep separate data, so log from the Home Screen app.' });
  }
  return out;
}

function nextPeriodText(p) {
  const u = p.upcoming[0];
  return `Most likely <b>${fmtWeekday(u.start)}</b> (${fmtRange(u.earliest, u.latest)}). Estimate.`;
}

const PAUSED_TEXT = {
  contraception: 'On hormonal contraception. You can still log bleeding and symptoms.',
  pregnancy: 'Pregnancy is turned on. You can still log symptoms.',
  postpartum: 'Postpartum. Predictions start again after your first period.',
};

function circle(ctx) {
  const { state, today, periods, prediction: p } = ctx;
  const last = periods[periods.length - 1];
  const tilde = p.label === 'variable' ? '~' : '';
  const est = (prefix = 'Estimate') => `${prefix} · cycle day ${p.cycleDay}`;

  if (inPeriod(ctx)) {
    return { tone: 'mens', kicker: 'Period', big: `Day ${p.cycleDay}`, lines: [`Usually lasts about ${plural(p.periodLen, 'day')}`],
      actions: [btn('endToday', 'Period ended today', 'w'), btn('endOther', 'Ended another day', 'link')] };
  }
  switch (p.status) {
    case 'on_track': {
      const u = p.upcoming[0], n = u.start - today;
      return { tone: '', kicker: 'Period in', big: n > 0 ? `${tilde}${plural(n, 'day')}` : 'Any day',
        lines: [`Most likely <b>${fmtWeekday(u.start)}</b>`, `Could be <span class="nw">${fmtRange(u.earliest, u.latest)}</span>`],
        estimate: est(p.cyclesUsed === 0 ? 'Based on typical cycles' : 'Estimate'), actions: [LOG] };
    }
    case 'due': { // the range is upcoming[0]'s, clipped to today: the same one the Calendar shows
      const u = p.upcoming[0];
      return { tone: '', kicker: 'Period expected', big: 'Any day', size: 'md',
        lines: ['Your period could start any day now.',
          `Still within your usual range, <span class="nw">${fmtRange(u.earliest, u.latest)}</span>.`],
        estimate: est(), actions: [LOG] };
    }
    case 'late':
      return { tone: 'late', kicker: `Cycle day ${p.cycleDay}`, big: `${plural(p.lateBy, 'day')} late`, size: 'md',
        lines: [`Expected ${fmtWeekday(last.start + p.typicalCycle)}. It could still start any day; stress, illness and travel can delay a period.`],
        actions: [LOG] };
    case 'very_late':
    case 'long_gap':
    case 'no_prediction': {
      // One short line; the longer doctor text goes in a card (cards()).
      const line = { very_late: 'Later than usual · no dates shown', long_gap: 'Long gap · no dates shown',
        no_prediction: '90+ days · no dates shown' }[p.status];
      return { tone: 'late', kicker: 'Cycle day', big: String(p.cycleDay), lines: [line], actions: [LOG] };
    }
    case 'paused': {
      const f = activeFactor((state.settings?.factors ?? []).map((x) => ({ ...x, from: toDay(x.from), to: x.to ? toDay(x.to) : undefined })), today);
      return { tone: 'late', kicker: 'Predictions', big: 'Paused', lines: [PAUSED_TEXT[f?.type] ?? PAUSED_TEXT.contraception],
        actions: [btn('settings', 'Change in Settings', 'o'), btn('logPeriod', 'Log period', 'link')] };
    }
    case 'awaiting_first_period':
      return { tone: '', kicker: 'Waiting for', big: 'First period', size: 'md',
        lines: ['Log your period when it starts and predictions will begin.'], estimate: 'Cycles can take a few months to settle.', actions: [LOG] };
    default: // no_data
      return { tone: '', kicker: 'No periods yet', big: 'Welcome', size: 'md',
        lines: ['Log your last period and Orbit will estimate the next one.'],
        actions: [LOG, btn('onboarding', 'Set up Orbit', 'link')] };
  }
}

function prompts({ periods, prediction: p }) {
  const nextAfter = (start) => periods.find((x) => x.start > start);
  const last = periods[periods.length - 1];
  return p.prompts.map((q) => {
    const cycleStart = fromDay(q.cycleStart);
    const next = nextAfter(q.cycleStart);
    if (q.type === 'short_cycle?') {
      return { type: q.type, cycleStart, nextStart: fromDay(next.start),
        text: `Your cycle starting ${fmtShort(q.cycleStart)} was only ${next.start - q.cycleStart} days. Was the bleeding on ${fmtShort(next.start)} a period or spotting between periods?`,
        actions: [btn('shortPeriod', 'A period', 'o'), btn('shortSpotting', 'Spotting', 'o')] };
    }
    const open = q.cycleStart === last.start;
    return { type: q.type, cycleStart, guessIso: fromDay(q.cycleStart + p.typicalCycle),
      text: open ? "Did you have a period you didn't log?"
        : `Your cycle starting ${fmtShort(q.cycleStart)} was ${next.start - q.cycleStart} days. Did you have a period you didn't log?`,
      actions: [btn('missedYes', 'Yes, I missed one'), btn('missedNo', 'No, it really was that long', 'o'), btn('missedSkip', 'Skip this cycle', 'link')] };
  });
}

function cards(ctx, opts) {
  const { state, today, periods, prediction: p } = ctx;
  const out = [];
  const last = periods[periods.length - 1];
  const fertileShown = p.fertility && p.status !== 'paused';
  const phase = p.phase === 'menstrual' && !inPeriod(ctx) ? null : p.phase;

  // Few periods logged: earlier start dates make the first predictions much better (opens the
  // same form as onboarding's history step, not the calendar).
  if (periods.length > 0 && periods.length < 3 && !opts.dismissed?.has(ADD_HISTORY)) {
    out.push({ title: 'Add past periods for better predictions',
      text: 'Enter the start dates of a few earlier periods. Even two or three make a big difference.',
      dismissKey: ADD_HISTORY, action: btn('addHistory', 'Add past periods', 'o') });
  }

  if (inPeriod(ctx) && p.upcoming[0]) {
    out.push({ title: 'Next period', text: nextPeriodText(p) });
  }
  if (p.status === 'long_gap') {
    const age = state.settings?.birthYear ? Number(fromDay(today).slice(0, 4)) - state.settings.birthYear : null;
    out.push({ title: 'Worth knowing', text: `It's been ${p.cycleDay - 1} days since your last logged period. No dates are shown for now. ` +
      "If this isn't expected (pregnancy, birth control, breastfeeding), it's worth mentioning to a doctor." +
      (age != null && age >= 40 ? ' After 40, perimenopause is a common cause.' : '') });
  }
  if (p.status === 'no_prediction') {
    out.push({ title: 'Worth knowing', text: "It's been 90+ days since your last logged period. If this isn't expected " +
      "(pregnancy, contraception, breastfeeding, menopause), it's worth talking to a doctor. This app can't diagnose anything." });
  }
  if (p.status === 'on_track' && p.cyclesUsed === 0 && !inPeriod(ctx)) {
    out.push({ title: 'Getting started', text: 'Based on typical cycles. This gets more personal as you log.' });
  }
  if (p.status === 'late') {
    out.push({ title: 'If pregnancy is possible', text: 'A home test is reliable from the first day of a missed period.' });
    out.push({ title: 'Ovulation this cycle', text: "Unknown. It was probably later than estimated, or didn't happen." });
  }
  if (fertileShown && (phase === 'follicular' || phase === 'ovulation') && p.fertility.likely[1] >= today) {
    const f = p.fertility;
    out.push({ title: 'Fertile days <span class="sub">(estimated)</span>',
      text: `Estimated fertile days ${fmtRange(f.likely[0], f.likely[1])}. From dates alone this can be off by several days (possible range ${fmtRange(f.possible[0], f.possible[1])}). Ovulation can't be confirmed from period dates.`,
      foot: 'Estimates only. Do not use this app to prevent pregnancy.' });
  }
  if (phase && phase !== 'menstrual') {
    const ph = PHASES[phase];
    out.push({ title: `${ph.title} <span class="sub">(estimated)</span>`, text: ph.text, foot: fertileShown ? FERTILE_NOTE : undefined });
  }
  for (const f of p.flags ?? []) {
    if (f.id === 'variable') {
      out.push({ title: 'Your cycles vary', text: "Your cycles vary more than average, so we show a wider range and don't estimate ovulation." });
      continue;
    }
    if (f.id === 'gap_90' && p.status === 'no_prediction') continue; // the circle already says it
    const dismissKey = `${f.id}:${last ? fromDay(last.start) : ''}`;
    if (opts.dismissed?.has(dismissKey)) continue;
    out.push({ title: 'Worth knowing', text: f.text, flag: f.id, dismissKey });
  }
  return out;
}

function todayLog({ state, todayIso, prediction: p }) {
  if (p.status === 'no_data') return null;
  const day = state.days?.[todayIso];
  const chips = day ? [...(day.flow ? [FLOW_LABEL[day.flow]] : []), ...(day.symptoms ?? []), ...(day.moods ?? [])] : [];
  return { chips };
}

export function homeModel(ctx, opts = {}) {
  const c = circle(ctx);
  const week = weekStrip(ctx);
  return {
    title: fmtLong(ctx.today),
    tone: c.tone,
    circle: c,
    week,
    weekNote: week.some((w) => FERTILE_KINDS.has(w.kind)) ? 'Estimate, not birth control.' : null,
    banners: banners(ctx.state, opts),
    prompts: ctx.prediction.status === 'no_data' ? [] : prompts(ctx),
    cards: cards(ctx, opts),
    todayLog: todayLog(ctx),
  };
}
