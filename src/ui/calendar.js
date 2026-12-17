// Calendar tab (design/v2/variant-1.html "Calendar" frame). Logic lives in calendar-model.js;
// this file draws the month and wires taps, arrows and swipes.
// Hash params: m = 'YYYY-MM' shown month, d = selected ISO day. Both survive a re-render and the
// Log sheet closing (ctx.back keeps the tab's params).
import { toDay } from '../core/dates.js';
import { registerRoute, routeHash } from './registry.js';
import { calendarMonth, dayInfo, monthOf } from './calendar-model.js';
import { esc, icon } from './dom.js';

// A tapped past day is selected first (hash replace), then the Log sheet opens from the next render,
// so only one hash change is in flight at a time.
let pendingLog = null;

const LABEL = {
  logged: 'period', spot: 'spotting', pred: 'predicted period', 'pred-ml': 'period most likely starts',
  late: 'period expected', fert: 'fertile, most likely', poss: 'possibly fertile', ov: 'ovulation, estimated',
};

function cellHtml(c, selected) {
  const cls = ['c', c.out ? 'out' : '', c.iso === selected ? 'sel' : ''].filter(Boolean).join(' ');
  const mark = `dk ${c.kind || 'none'}${c.today && c.kind !== 'logged' ? ' now' : ''}`;
  const aria = [c.iso, c.today ? 'today' : '', LABEL[c.kind] ?? '', c.tagged ? 'has log' : ''].filter(Boolean).join(', ');
  return `<button class="${cls}" data-day="${c.iso}" aria-label="${aria}"${c.iso === selected ? ' aria-pressed="true"' : ''}>` +
    `<span class="${mark}">${c.num}</span>${c.tagged ? '<i></i>' : ''}</button>`;
}

const LEGEND = (fertile) => '<div class="legend">' +
  '<span><em class="lg-period"></em>Period</span>' +
  '<span><em class="lg-pred"></em>Predicted</span>' +
  '<span><em class="lg-spot"></em>Spotting</span>' +
  (fertile ? '<span><em class="lg-fert"></em>Fertile, most likely</span>' +
    '<span><b class="lg-poss">5</b>Possibly fertile</span>' +
    '<span><em class="lg-ov"></em>Ovulation (est.)</span>' : '') +
  '<span><em class="lg-tag"></em>Logged</span></div>' +
  (fertile ? '<p class="cal-note">Fertile days: Estimate, not birth control.</p>' : '');

function panelHtml(info, iso) {
  const tags = info.tags.length ? `<div class="chips">${info.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : '';
  const note = info.note ? `<p class="dp-note">${esc(info.note)}</p>` : '';
  return `<div class="dpanel"><h3>${esc(info.title)}</h3>${info.lines.map((l) => `<p>${esc(l)}</p>`).join('')}` +
    `${tags}${note}${info.fertileNote ? '<p><b>Fertile days are estimates, not birth control.</b></p>' : ''}` +
    (info.canLog ? `<div class="row2"><button class="btn" data-act="log" data-arg="${iso}">${info.logged ? 'Edit log' : 'Log day'}</button></div>` : '') +
    '</div>';
}

function draw(ctx, m, selected) {
  const sel = toDay(selected);
  return `<div class="bg"></div><div class="in">
<div class="top"><span class="side"></span><h1>Calendar</h1><button class="ib cal-today" data-act="today">Today</button></div>
<div class="cal-h" aria-hidden="true">${'SMTWTFS'.split('').map((x) => `<div>${x}</div>`).join('')}</div>
<div class="mon"><div class="mh"><button class="ib" data-act="prev" aria-label="Previous month"${m.prev ? '' : ' disabled'}>${icon('chevl', 22)}</button>` +
    `<h2 aria-live="polite">${m.title}</h2>` +
    `<button class="ib" data-act="next" aria-label="Next month"${m.next ? '' : ' disabled'}>${icon('chev', 22)}</button></div>` +
    `<div class="grid">${m.cells.map((c) => cellHtml(c, selected)).join('')}</div></div>
${LEGEND(m.fertile)}${panelHtml(dayInfo({ state: ctx.state, ...ctx.model }, sel), selected)}</div>`;
}

registerRoute('calendar', {
  render(root, ctx, params) {
    const mctx = { state: ctx.state, ...ctx.model };
    const selected = /^\d{4}-\d{2}-\d{2}$/.test(params.d ?? '') ? params.d : ctx.todayIso;
    const m = calendarMonth(mctx, params.m ?? monthOf(toDay(selected)));
    root.className = 'screen cal';
    root.innerHTML = draw(ctx, m, selected);

    // Month and selection changes replace the history entry so Back doesn't walk through months.
    const go = (next) => location.replace(routeHash('calendar', next));
    const show = (month) => month && go({ m: month, d: selected });
    const pick = (iso) => {
      if (toDay(iso) <= ctx.today) pendingLog = iso;
      if (iso === selected && pendingLog) { pendingLog = null; return ctx.navigate('log', { date: iso }); }
      go({ m: m.month, d: iso });
    };
    if (pendingLog && pendingLog === selected) {
      pendingLog = null;
      setTimeout(() => ctx.navigate('log', { date: selected }));
    }

    const onClick = (e) => {
      const cell = e.target.closest('[data-day]');
      if (cell) return pick(cell.dataset.day);
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'prev') show(m.prev);
      if (b.dataset.act === 'next') show(m.next);
      if (b.dataset.act === 'today') go({});
      if (b.dataset.act === 'log') ctx.navigate('log', { date: b.dataset.arg });
    };

    let x0 = null, y0 = null;
    const grid = root.querySelector('.grid');
    const onStart = (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    const onEnd = (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(dx < 0 ? m.next : m.prev);
    };
    root.addEventListener('click', onClick);
    grid.addEventListener('touchstart', onStart, { passive: true });
    grid.addEventListener('touchend', onEnd);
    return () => root.removeEventListener('click', onClick);
  },
});
