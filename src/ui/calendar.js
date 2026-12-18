// Calendar tab (design/v2/variant-1.html "Calendar" frame). Logic lives in calendar-model.js;
// this file draws the month and wires taps, arrows and swipes.
// Hash params: m = 'YYYY-MM' shown month, d = selected ISO day, edit = '1' in "Edit period dates"
// mode. They survive a re-render and the Log sheet closing (ctx.back keeps the tab's params), and
// change with location.replace so Back doesn't walk through months.
// The month pages like an app (pager.js, device feedback #7): it follows the finger with the
// neighbor months alongside, and the arrows slide it the same way.
import { toDay } from '../core/dates.js';
import { registerRoute, routeHash } from './registry.js';
import { calendarMonth, dayInfo, monthOf, monthSelection, togglePeriodDay, isPeriodDay, stampOf, draftFits } from './calendar-model.js';
import { logChange } from './log-model.js';
import { fmtShort } from './format.js';
import { esc, icon, openSheet } from './dom.js';
import { attachPager } from './pager.js';

// Edit mode's working copy of state.days. Only used while the hash also says edit=1, so leaving
// through the tab bar (#/calendar) ends edit mode.
let editDays = null;
let editAt = null; // stampOf(state) the working copy started from
// The working copy is also kept in sessionStorage, so a reload during edit mode (iOS relaunching
// the Home Screen app) keeps the taps (release QA I5). It is tied to the saved state it started
// from (lastChangeAt): a draft over different data is dropped. Cleared on Save, Cancel and leaving.
const DRAFT_KEY = 'orbit.editDraft';
const saveDraft = (state) => {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at: stampOf(state), days: editDays })); } catch { /* ignored */ }
};
const loadDraft = (state) => {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    return d && draftFits(d.at, state) && d.days && typeof d.days === 'object' ? d.days : null;
  } catch { return null; }
};
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignored */ } };
// Window scroll to keep across a month change (the router scrolls a new route to the top).
let keepScroll = null;
const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
// Set by a tap that selects a day: on short screens the panel isn't sticky, so the re-render
// scrolls it into view (after the router's scroll to the top).
let revealPanel = false;

const LABEL = {
  logged: 'period', spot: 'spotting', pred: 'predicted period', 'pred-ml': 'predicted start, most likely',
  late: 'period expected', fert: 'fertile, most likely', ov: 'ovulation, estimated',
};
const FLOW_NAME = { light: 'Light', medium: 'Medium', heavy: 'Heavy' };

function cellHtml(c, selected) {
  const cls = ['c', c.out ? 'out' : '', c.iso === selected ? 'sel' : ''].filter(Boolean).join(' ');
  const mark = `dk ${c.kind || 'none'}${c.today && c.kind !== 'logged' ? ' now' : ''}`;
  const aria = [c.iso, c.today ? 'today' : '', LABEL[c.kind] ?? '', c.tagged ? 'has log' : ''].filter(Boolean).join(', ');
  return `<button class="${cls}" data-day="${c.iso}" aria-label="${aria}"${c.iso === selected ? ' aria-pressed="true"' : ''}>` +
    `<span class="${mark}">${c.num}</span>${c.tagged ? '<i></i>' : ''}</button>`;
}

// Edit mode: period days filled, others an empty ring to tap; future days can't be marked.
function editCellHtml(c, days) {
  const on = isPeriodDay(days[c.iso]);
  const spot = days[c.iso]?.flow === 'spotting';
  const cls = ['c', 'edit', c.out ? 'out' : ''].filter(Boolean).join(' ');
  return `<button class="${cls}" data-day="${c.iso}" aria-pressed="${on}" aria-label="${c.iso}${on ? ', period' : ''}"${c.future ? ' disabled' : ''}>` +
    `<span class="dk ${on ? 'logged' : spot ? 'spot' : 'off'}${c.today && !on ? ' now' : ''}">${c.num}</span></button>`;
}

const LEGEND = (fertile, late) => '<div class="legend">' +
  '<span><em class="lg-period"></em>Period</span>' +
  '<span><em class="lg-pred-ml"></em>Predicted start</span>' +
  '<span><em class="lg-pred"></em>Predicted</span>' +
  '<span><em class="lg-spot"></em>Spotting</span>' +
  (late ? '<span><em class="lg-late"></em>Late</span>' : '') +
  (fertile ? '<span><em class="lg-fert"></em>Fertile, most likely</span>' +
    '<span><em class="lg-ov"></em>Ovulation (est.)</span>' : '') +
  '<span><em class="lg-tag"></em>Logged</span></div>' +
  (fertile ? '<p class="cal-note">Fertile days: Estimate, not birth control.</p>' : '');

function panelHtml(info, iso) {
  const tags = info.tags.length ? `<div class="chips">${info.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : '';
  const note = info.note ? `<p class="dp-note">${esc(info.note)}</p>` : '';
  return `<div class="dpanel"><h3>${esc(info.title)}</h3>${info.lines.map((l) => `<p>${esc(l)}</p>`).join('')}` +
    `${tags}${note}${info.fertileNote ? '<p><b>Fertile days are estimates, not birth control.</b></p>' : ''}` +
    '<div class="row2"><button class="btn" data-act="edit">Edit period dates</button>' +
    (info.canLog ? `<button class="btn o" data-act="log" data-arg="${iso}">${info.logged ? 'Edit log' : 'Log day'}</button>` : '') +
    '</div></div>';
}

// The title row (title and arrows), weekday letters and grid slide as one page (release QA M9: the
// month title sits above the weekday letters).
function monthHead(m, cur) {
  return `<div class="mh"><h2${cur ? ' aria-live="polite"' : ''}>${m.title}</h2>` +
    `<button class="ib" data-act="prev" aria-label="Previous month"${m.prev ? '' : ' disabled'}>${icon('chevl', 22)}</button>` +
    `<button class="ib" data-act="next" aria-label="Next month"${m.next ? '' : ' disabled'}>${icon('chev', 22)}</button></div>`;
}

const WEEKDAYS = `<div class="cal-h" aria-hidden="true">${'SMTWTFS'.split('').map((x) => `<div>${x}</div>`).join('')}</div>`;

// One month page. The neighbors (prev/next) are drawn for the drag only: hidden from assistive
// tech and not focusable. Their selection is the one the month gets once paged to.
function pageHtml(ctx, m, cls, editing) {
  if (!m) return `<section class="page ${cls}" aria-hidden="true"></section>`;
  const cur = cls === 'cur';
  const sel = cur ? ctx.selected : monthSelection(m.month, ctx.todayIso);
  const cells = m.cells.map((c) => (editing ? editCellHtml(c, editDays) : cellHtml(c, sel))).join('');
  return `<section class="page ${cls}"${cur ? '' : ' aria-hidden="true" inert'}>` +
    `${monthHead(m, cur)}${WEEKDAYS}<div class="grid">${cells}</div></section>`;
}

function monthHtml(ctx, m, pm, nm, editing) {
  return `<div class="mon"><div class="pager"><div class="track">` +
    `${pageHtml(ctx, pm, 'prev', editing)}${pageHtml(ctx, m, 'cur', editing)}${pageHtml(ctx, nm, 'next', editing)}</div></div></div>`;
}

function draw(ctx, m, pm, nm, editing) {
  const head = `<div class="bg"></div><div class="in">
<header class="hdr"><div class="top"><span class="side"></span><h1>${editing ? 'Edit period dates' : 'Calendar'}</h1>` +
    `${editing ? '<span class="side"></span>' : '<button class="ib cal-today" data-act="today">Today</button>'}</div></header>`;
  if (editing) {
    return `${head}${monthHtml(ctx, m, pm, nm, true)}
<p class="cal-hint">Tap the days you had your period. Spotting stays separate.</p>
<div class="dpanel edit"><div class="row2"><button class="btn o" data-act="cancel">Cancel</button><button class="btn" data-act="save">Save</button></div></div></div>`;
  }
  return `${head}${monthHtml(ctx, m, pm, nm, false)}
${LEGEND(m.fertile, m.late)}${panelHtml(dayInfo({ state: ctx.state, ...ctx.model }, toDay(ctx.selected)), ctx.selected)}</div>`;
}

function confirmRemove(iso, flow) {
  return new Promise((resolve) => {
    let ok = false;
    openSheet({
      title: 'Remove period day?',
      body: `<p>${esc(fmtShort(toDay(iso)))} has ${esc(FLOW_NAME[flow] ?? '')} flow logged. Remove it? Symptoms, moods and notes stay.</p>` +
        '<button class="btn block" data-act="ok">Remove</button><button class="btn o block" data-act="keep">Keep</button>',
      onAction: (act, _b, { close }) => { ok = act === 'ok'; close(); },
      onClose: () => resolve(ok),
    });
  });
}

registerRoute('calendar', {
  render(root, ctx, params) {
    const mctx = { state: ctx.state, ...ctx.model };
    // A working copy over data that changed since (e.g. a log made after leaving edit mode, then
    // back to edit=1 by history) would overwrite that change on Save: drop it (review finding 7).
    if (editDays != null && !draftFits(editAt, ctx.state)) editDays = null;
    if (params.edit === '1' && editDays == null) { editDays = loadDraft(ctx.state); editAt = stampOf(ctx.state); }
    if (params.edit === '1' && editDays == null) {
      // Edit mode with no working copy (a reload without a draft): show the normal calendar and
      // drop edit=1 from the address, or "Edit period dates" would set the same hash and do
      // nothing (release QA I5). params is this screen's own copy (ctx.back reuses it).
      delete params.edit;
      history.replaceState(null, '', routeHash('calendar', params));
    }
    if (params.edit !== '1') { editDays = null; clearDraft(); }
    const editing = params.edit === '1';
    const selected = /^\d{4}-\d{2}-\d{2}$/.test(params.d ?? '') ? params.d : ctx.todayIso;
    const m = calendarMonth(mctx, params.m ?? monthOf(toDay(selected)));
    const neighbors = () => [m.prev && calendarMonth(mctx, m.prev), m.next && calendarMonth(mctx, m.next)];
    const dctx = { ...ctx, selected };
    root.className = `screen cal${editing ? ' editing' : ''}`;
    let pager = null;
    let pages = { cur: m }; // the months drawn on each page, for redrawing grids after an edit tap
    const paint = () => {
      pager?.destroy();
      const [pm, nm] = neighbors();
      pages = { prev: pm, cur: m, next: nm };
      root.innerHTML = draw(dctx, m, pm, nm, editing);
      pager = attachPager(root.querySelector('.pager'), {
        canPrev: Boolean(m.prev), canNext: Boolean(m.next), reduced: reducedMotion,
        onPage: (dir) => show(dir === 'next' ? m.next : m.prev),
      });
    };
    paint();
    if (keepScroll != null) {
      // After the router's scroll to the top (same task), before the next frame.
      const y = keepScroll;
      keepScroll = null;
      queueMicrotask(() => window.scrollTo(0, y));
    }
    if (revealPanel) {
      revealPanel = false;
      setTimeout(() => {
        const panel = root.querySelector('.dpanel');
        if (panel && getComputedStyle(panel).position !== 'sticky') panel.scrollIntoView({ block: 'nearest' });
      }, 0);
    }

    const go = (next) => location.replace(routeHash('calendar', next));
    const at = (d, extra = {}) => go({ m: m.month, d, ...(editing ? { edit: '1' } : {}), ...extra });
    function show(month) {
      if (!month) return;
      keepScroll = window.scrollY;
      go({ m: month, d: monthSelection(month, ctx.todayIso), ...(editing ? { edit: '1' } : {}) });
    }

    const tapEdit = async (iso) => {
      let r = togglePeriodDay(editDays, iso);
      if (r.confirm) {
        if (!(await confirmRemove(iso, editDays[iso].flow))) return;
        r = togglePeriodDay(editDays, iso, { confirmed: true });
      }
      editDays = r.days;
      saveDraft(ctx.state);
      // Only the grids showing that day are redrawn: the shown month, and a neighbor whose spill-over
      // days include it (review finding 6; release QA re-run parked Minor).
      const cur = root.querySelector('.page.cur .grid');
      if (!cur) return paint();
      for (const k of ['prev', 'cur', 'next']) {
        const pm = pages[k];
        const grid = root.querySelector(`.page.${k} .grid`);
        if (pm && grid && pm.cells.some((c) => c.iso === iso)) grid.innerHTML = pm.cells.map((c) => editCellHtml(c, editDays)).join('');
      }
    };

    const actions = {
      prev: () => pager.go('prev'),
      next: () => pager.go('next'),
      today: () => go({}),
      log: (b) => ctx.navigate('log', { date: b.dataset.arg }),
      edit: () => { editDays = { ...ctx.state.days }; editAt = stampOf(ctx.state); saveDraft(ctx.state); at(selected, { edit: '1' }); },
      cancel: () => { editDays = null; clearDraft(); go({ m: m.month, d: selected }); },
      save: async () => {
        const next = { ...ctx.state, days: editDays };
        const change = logChange(ctx.state, next); // 'period' syncs; null = nothing changed
        editDays = null;
        clearDraft();
        go({ m: m.month, d: selected });
        if (change) await ctx.commit(next, change);
      },
    };

    const onClick = (e) => {
      const cell = e.target.closest('[data-day]');
      if (cell && !cell.disabled) {
        if (cell.closest('[inert]')) return; // a neighbor month mid-slide
        const iso = cell.dataset.day;
        if (editing) return tapEdit(iso);
        // First tap selects; tapping the selected day again opens its log (today and earlier).
        if (iso === selected) return toDay(iso) <= ctx.today && ctx.navigate('log', { date: iso });
        revealPanel = true;
        return at(iso);
      }
      const b = e.target.closest('[data-act]');
      if (b && !b.disabled && !b.closest('[inert]')) actions[b.dataset.act]?.(b);
    };
    root.addEventListener('click', onClick);
    return () => {
      pager?.destroy();
      root.removeEventListener('click', onClick);
    };
  },
});
