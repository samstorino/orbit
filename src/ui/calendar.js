// Calendar tab (design/v2/variant-1.html "Calendar" frame). Logic lives in calendar-model.js;
// this file draws the month and wires taps, arrows and swipes.
// Hash params: m = 'YYYY-MM' shown month, d = selected ISO day, edit = '1' in "Edit period dates"
// mode. They survive a re-render and the Log sheet closing (ctx.back keeps the tab's params), and
// change with location.replace so Back doesn't walk through months.
import { toDay } from '../core/dates.js';
import { registerRoute, routeHash } from './registry.js';
import { calendarMonth, dayInfo, monthOf, monthSelection, togglePeriodDay, isPeriodDay, closeEditedRuns } from './calendar-model.js';
import { logChange } from './log-model.js';
import { fmtShort } from './format.js';
import { esc, icon, openSheet } from './dom.js';

// Edit mode's working copy of state.days. Only used while the hash also says edit=1, so leaving
// through the tab bar (#/calendar) ends edit mode.
let editDays = null;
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

const LEGEND = (fertile) => '<div class="legend">' +
  '<span><em class="lg-period"></em>Period</span>' +
  '<span><em class="lg-pred-ml"></em>Predicted start</span>' +
  '<span><em class="lg-pred"></em>Predicted</span>' +
  '<span><em class="lg-spot"></em>Spotting</span>' +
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

function monthHead(m) {
  return `<div class="mh"><button class="ib" data-act="prev" aria-label="Previous month"${m.prev ? '' : ' disabled'}>${icon('chevl', 22)}</button>` +
    `<h2 aria-live="polite">${m.title}</h2>` +
    `<button class="ib" data-act="next" aria-label="Next month"${m.next ? '' : ' disabled'}>${icon('chev', 22)}</button></div>`;
}

function draw(ctx, m, selected, editing) {
  const head = `<div class="bg"></div><div class="in">
<header class="hdr"><div class="top"><span class="side"></span><h1>${editing ? 'Edit period dates' : 'Calendar'}</h1>` +
    `${editing ? '<span class="side"></span>' : '<button class="ib cal-today" data-act="today">Today</button>'}</div>
<div class="cal-h" aria-hidden="true">${'SMTWTFS'.split('').map((x) => `<div>${x}</div>`).join('')}</div></header>`;
  if (editing) {
    return `${head}<div class="mon">${monthHead(m)}<div class="grid">${m.cells.map((c) => editCellHtml(c, editDays)).join('')}</div></div>
<p class="cal-hint">Tap the days you had your period. Spotting stays separate.</p>
<div class="dpanel edit"><div class="row2"><button class="btn o" data-act="cancel">Cancel</button><button class="btn" data-act="save">Save</button></div></div></div>`;
  }
  return `${head}<div class="mon">${monthHead(m)}<div class="grid">${m.cells.map((c) => cellHtml(c, selected)).join('')}</div></div>
${LEGEND(m.fertile)}${panelHtml(dayInfo({ state: ctx.state, ...ctx.model }, toDay(selected)), selected)}</div>`;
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
    const editing = params.edit === '1' && editDays != null;
    if (params.edit !== '1') editDays = null;
    const selected = /^\d{4}-\d{2}-\d{2}$/.test(params.d ?? '') ? params.d : ctx.todayIso;
    const m = calendarMonth(mctx, params.m ?? monthOf(toDay(selected)));
    root.className = `screen cal${editing ? ' editing' : ''}`;
    const paint = () => { root.innerHTML = draw(ctx, m, selected, editing); };
    paint();
    if (revealPanel) {
      revealPanel = false;
      setTimeout(() => {
        const panel = root.querySelector('.dpanel');
        if (panel && getComputedStyle(panel).position !== 'sticky') panel.scrollIntoView({ block: 'nearest' });
      }, 0);
    }

    const go = (next) => location.replace(routeHash('calendar', next));
    const at = (d, extra = {}) => go({ m: m.month, d, ...(editing ? { edit: '1' } : {}), ...extra });
    const show = (month) => month && go({ m: month, d: monthSelection(month, ctx.todayIso), ...(editing ? { edit: '1' } : {}) });

    const tapEdit = async (iso) => {
      let r = togglePeriodDay(editDays, iso);
      if (r.confirm) {
        if (!(await confirmRemove(iso, editDays[iso].flow))) return;
        r = togglePeriodDay(editDays, iso, { confirmed: true });
      }
      editDays = r.days;
      paint();
    };

    const actions = {
      prev: () => show(m.prev),
      next: () => show(m.next),
      today: () => go({}),
      log: (b) => ctx.navigate('log', { date: b.dataset.arg }),
      edit: () => { editDays = { ...ctx.state.days }; at(selected, { edit: '1' }); },
      cancel: () => { editDays = null; go({ m: m.month, d: selected }); },
      save: async () => {
        // Finished runs the user marked are ended where marked (calendar-model.js closeEditedRuns).
        const next = { ...ctx.state, days: closeEditedRuns(ctx.state.days, editDays, ctx.todayIso) };
        const change = logChange(ctx.state, next); // 'period' syncs; null = nothing changed
        editDays = null;
        go({ m: m.month, d: selected });
        if (change) await ctx.commit(next, change);
      },
    };

    const onClick = (e) => {
      const cell = e.target.closest('[data-day]');
      if (cell && !cell.disabled) {
        const iso = cell.dataset.day;
        if (editing) return tapEdit(iso);
        // First tap selects; tapping the selected day again opens its log (today and earlier).
        if (iso === selected) return toDay(iso) <= ctx.today && ctx.navigate('log', { date: iso });
        revealPanel = true;
        return at(iso);
      }
      const b = e.target.closest('[data-act]');
      if (b && !b.disabled) actions[b.dataset.act]?.(b);
    };

    let x0 = null, y0 = null;
    const onStart = (e) => {
      if (!e.target.closest('.grid')) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    };
    const onEnd = (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(dx < 0 ? m.next : m.prev);
    };
    root.addEventListener('click', onClick);
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchend', onEnd);
    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchend', onEnd);
    };
  },
});
