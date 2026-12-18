// Today screen (design/v2/variant-1.html "Home" frames). Copy and state logic live in the pure
// home-model.js; this file only draws it and wires the buttons.
import { startPeriod, endPeriod, endDateProblem } from '../core/periods.js';
import { registerRoute } from './registry.js';
import { homeModel } from './home-model.js';
import { retagAsSpotting } from './model.js';
import { esc, icon, openSheet, pickDate, toast } from './dom.js';
import { historySheet } from './history-form.js';
import { startShortcutSetup } from './onboarding-model.js';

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

  const prompts = m.prompts.map((p) => `<div class="card prompt" data-start="${p.cycleStart}" data-next="${p.nextStart ?? ''}" data-guess="${p.guessIso ?? ''}">` +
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
  const answer = (start, value) => ctx.commit({ ...state, answers: { ...state.answers, [start]: value } }, 'answer');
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
    // "Yes" writes no answer: the user logs the missed period and the long cycle splits in two.
    missedYes: (card) => ctx.navigate('log', { date: card.dataset.guess }),
    missedNo: (card) => answer(card.dataset.start, 'confirmedReal'),
    missedSkip: (card) => answer(card.dataset.start, 'excluded'),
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
