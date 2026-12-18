// Today screen (design/v2/variant-1.html "Home" frames). Copy and state logic live in the pure
// home-model.js; this file only draws it and wires the buttons.
import { startPeriod, endPeriod, endDateProblem } from '../core/periods.js';
import { registerRoute } from './registry.js';
import { homeModel } from './home-model.js';
import { retagAsSpotting } from './model.js';
import { esc, icon, openSheet, pickDate, toast } from './dom.js';
import { toDay } from '../core/dates.js';
import { fmtShort } from './format.js';
import { historySheet } from './history-form.js';
import { startShortcutSetup, fillLength, addMissedStart, addMissedPeriod } from './onboarding-model.js';

const DISMISS_KEY = 'petal.dismissed';
const loadDismissed = () => {
  try { return new Set(JSON.parse(localStorage.getItem(DISMISS_KEY) ?? '[]')); } catch { return new Set(); }
};
const saveDismissed = (set) => localStorage.setItem(DISMISS_KEY, JSON.stringify([...set]));

const btnHtml = (a, extra = '') =>
  `<button class="btn ${a.style ?? ''} ${extra}" data-act="${a.act}"${a.data ? ` data-arg="${esc(a.data)}"` : ''}>${esc(a.label)}</button>`;

function draw(m) {
  const c = m.circle;
  const week = m.week.map((w) => `<div><div class="l">${w.label}</div>` +
    `<div class="d dk ${w.kind}${w.today && w.kind !== 'logged' ? ' now' : ''}">${w.num}</div>` +
    `<div class="t">${w.today ? 'TODAY' : ''}</div></div>`).join('');

  const banners = m.banners.map((b) => `<div class="banner ${b.kind === 'install' ? 'info' : ''}" data-banner="${b.kind}">` +
    `${b.kind === 'install' ? icon('share', 22) : ''}<span>${esc(b.text)}</span>${b.action ? btnHtml(b.action) : ''}</div>`).join('');

  const prompts = m.prompts.map((p) => `<div class="card prompt" data-start="${p.cycleStart}" data-next="${p.nextStart ?? ''}" ` +
    `data-guess="${p.guessIso ?? ''}" data-min="${p.minIso ?? ''}" data-max="${p.maxIso ?? ''}" data-open="${p.open ? '1' : ''}">` +
    `${p.dismiss ? `<button class="ib x" data-act="missedSkip" aria-label="Skip this gap">${icon('x', 20)}</button>` : ''}` +
    `<h3>${p.type === 'short_cycle?' ? 'Short cycle' : 'Missed a period?'}</h3><p>${esc(p.text)}</p>` +
    `<div class="q">${p.actions.map((a) => btnHtml(a)).join('')}</div></div>`).join('');

  const log = m.todayLog ? `<button class="card logc" data-act="openLog"><span class="pl">${icon('plus', 24, 2.4)}</span>` +
    `<span class="tx"><h3 style="margin:0">Today's log</h3>${m.todayLog.chips.length
      ? `<span class="chips">${m.todayLog.chips.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</span>`
      : '<span class="sub">Add flow, symptoms or mood</span>'}</span></button>` : '';

  // Card titles/texts are app copy (may contain <b>/<span class="sub">); flag texts come from predict.js.
  const cards = m.cards.map((k) => `<div class="card">${k.dismissKey
    ? `<button class="ib x" data-act="dismiss" data-arg="${esc(k.dismissKey)}" aria-label="Dismiss">${icon('x', 20)}</button>` : ''}` +
    `<h3>${k.title}</h3><p>${k.text}</p>${k.foot ? `<p class="foot">${k.foot}</p>` : ''}` +
    `${k.action ? `<div class="q">${btnHtml(k.action, 'sm')}</div>` : ''}</div>`).join('');

  return `<div class="bg"></div><div class="in">
<header class="hdr"><div class="top"><span class="side"></span><h1>${esc(m.title)}</h1><span class="side"></span></div></header>
<div class="wk">${week}</div>${m.weekNote ? `<p class="wk-note">${esc(m.weekNote)}</p>` : ''}${banners}
<div class="circ ${c.tone}"><div class="k">${esc(c.kicker)}</div><div class="n ${c.size ?? ''}">${esc(c.big)}</div>
<div class="s">${c.lines.join('<br>')}</div>${c.estimate ? `<div class="e">${esc(c.estimate)}</div>` : ''}
<div class="acts">${c.actions.map((a) => btnHtml(a)).join('')}</div></div>
<div class="cards">${prompts}${log}${cards}</div></div>`;
}

function logPeriodSheet(ctx) {
  const startOn = (iso) => {
    const days = startPeriod(ctx.state.days, iso);
    if (days === ctx.state.days) return toast('That day is already logged as a period day.'); // nothing changed: no sync
    return ctx.commit({ ...ctx.state, days }, 'period');
  };
  openSheet({
    title: 'Log period',
    body: '<p>When did it start?</p><button class="btn block" data-act="today">Started today</button>' +
      '<button class="btn o block" data-act="other">Started another day</button>',
    onAction: async (act, _b, { close }) => {
      close();
      if (act === 'today') return startOn(ctx.todayIso);
      const iso = await pickDate({ title: 'Period started', max: ctx.todayIso });
      if (iso) startOn(iso);
    },
  });
}

function handlers(ctx, rerender) {
  const { state } = ctx;
  const answer = async (start, value, ack) => {
    if (await ctx.commit({ ...state, answers: { ...state.answers, [start]: value } }, 'answer') && ack) toast(ack);
  };
  // The date of a missed period, between the card's bounds (home-model prompts()).
  // check(v) adds the action's own reason to refuse a day, shown inline like the range error.
  const missedDate = (card, title, check = () => null) => pickDate({
    title, text: 'Pick the day it started. Rough is fine.', min: card.dataset.min, max: card.dataset.max, value: card.dataset.guess,
    validate: (v) => (v < card.dataset.min || v > card.dataset.max
      ? `Pick a day from ${fmtShort(toDay(card.dataset.min))} to ${fmtShort(toDay(card.dataset.max))}.` : check(v)),
  });
  const MISSED_PROBLEMS = {
    future: "That's in the future. Pick today or an earlier day.",
    already: 'That day is already logged as a period day.',
    joins: 'That would run into a period next to it. Pick a day further away.',
  };
  const missedProblem = (v) => MISSED_PROBLEMS[addMissedStart(state.days, v, { todayIso: ctx.todayIso }).problem] ?? null;
  // periodLen lets an open period end on day 4 or 5 even when only its start was logged.
  const endOpts = { periodLen: ctx.model.prediction.periodLen, todayIso: ctx.todayIso };
  const END_PROBLEMS = {
    outside: "That's not within your current period.",
    future: "That's in the future. Pick today or an earlier day.",
    before_last_flow: 'Pick a day on or after your last logged period day.',
  };
  const endOn = async (iso) => {
    const problem = endDateProblem(state.days, iso, endOpts);
    if (problem) return toast(END_PROBLEMS[problem]);
    const days = endPeriod(state.days, iso, endOpts);
    if (days === state.days) return; // already recorded: no toast, no sync
    toast('Period end saved.');
    await ctx.commit({ ...state, days }, 'period');
  };
  return {
    logPeriod: () => logPeriodSheet(ctx),
    endToday: () => endOn(ctx.todayIso),
    endOther: async () => {
      const iso = await pickDate({
        title: 'Period ended', text: 'Pick the last day you bled.', max: ctx.todayIso,
        validate: (v) => END_PROBLEMS[endDateProblem(state.days, v, endOpts)] ?? null,
      });
      if (iso) endOn(iso);
    },
    settings: () => ctx.navigate('settings'),
    onboarding: () => ctx.navigate('onboarding'),
    backup: () => ctx.sync(),
    updateShortcut: () => startShortcutSetup(ctx.navigate),
    export: () => ctx.action('export'),
    openLog: () => ctx.navigate('log', { date: ctx.todayIso }),
    addHistory: () => historySheet(ctx),
    // "Yes" writes no answer: the user picks the day and a period start is saved there at once
    // (flow 'unspecified', like "Log period"), so the long cycle splits in two even if the Log sheet
    // that opens next is closed (release QA re-run N5). The sheet is for optional details; undo is
    // the usual edit flows.
    // The date sheet refuses a day that wouldn't start a new period (addMissedStart), inline.
    missedYes: async (card) => {
      const iso = await missedDate(card, 'When did it start?', missedProblem);
      if (!iso) return;
      const { days, problem } = addMissedStart(state.days, iso, { todayIso: ctx.todayIso });
      if (problem) return toast(MISSED_PROBLEMS[problem]); // unreachable: validate already refused it
      if (!(await ctx.commit({ ...state, days }, 'period'))) return;
      toast(`Added a period on ${fmtShort(toDay(iso))}.`);
      ctx.navigate('log', { date: iso });
    },
    // A past gap: the missed period is added like "Add past periods" (filled to the usual length,
    // marked estimated).
    // The date sheet refuses a day whose filled period would touch a neighbor (addMissedPeriod), inline.
    missedAdd: async (card) => {
      const opts = { periodLen: fillLength(state.settings?.typicalPeriodLength, ctx.model.prediction.periodLen), todayIso: ctx.todayIso };
      const iso = await missedDate(card, 'Missed period', (v) => MISSED_PROBLEMS[addMissedPeriod(state.days, v, opts).problem] ?? null);
      if (!iso) return;
      const { days, problem } = addMissedPeriod(state.days, iso, opts);
      if (problem) return toast(MISSED_PROBLEMS[problem]); // unreachable: validate already refused it
      if (await ctx.commit({ ...state, days }, 'period')) toast(`Added the period on ${fmtShort(toDay(iso))}.`);
    },
    missedNo: (card) => answer(card.dataset.start, 'confirmedReal', card.dataset.open === '1'
      ? 'Got it. It counts as one long cycle.' : 'Got it. That gap stays as it is.'),
    missedSkip: (card) => answer(card.dataset.start, 'excluded', "Got it. It won't count toward your averages."),
    shortPeriod: (card) => answer(card.dataset.start, 'confirmedReal'),
    shortSpotting: (card) => ctx.commit({ ...state, days: retagAsSpotting(state.days, card.dataset.next) }, 'period'),
    dismiss: (_card, arg) => {
      const set = loadDismissed();
      set.add(arg);
      saveDismissed(set);
      rerender();
    },
  };
}

registerRoute('home', {
  render(root, ctx) {
    const paint = () => {
      const m = homeModel({ state: ctx.state, ...ctx.model }, { standalone: navigator.standalone, dismissed: loadDismissed() });
      root.className = `screen ${m.tone}`;
      root.innerHTML = draw(m);
    };
    const h = handlers(ctx, paint);
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || !root.contains(b)) return;
      h[b.dataset.act]?.(b.closest('.prompt') ?? b, b.dataset.arg);
    };
    root.addEventListener('click', onClick);
    paint();
    return () => root.removeEventListener('click', onClick);
  },
});
