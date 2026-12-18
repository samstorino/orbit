// Daily Log sheet (design/v2/variant-1.html "Daily log" frame), route #/log?date=YYYY-MM-DD.
// Draft editing and saving live in log-model.js. Apply saves through ctx.commit: 'period' when the
// periods moved (syncs), 'tags' otherwise (never syncs).
import { registerRoute } from './registry.js';
import {
  FLOWS, SYMPTOMS, MOODS, GLYPHS, draftFor, toggleFlow, toggleTag, applyDraft, logChange, sheetTitle, validDate, matches, draftChanged,
} from './log-model.js';
import { esc, icon, openSheet, confirmDiscard } from './dom.js';

const glyph = (label) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[label]}</svg>`;

const chip = (kind, value, label, on) => `<button class="ch ${kind}${on ? ' on' : ''}" data-act="${kind}" data-v="${esc(value)}" ` +
  `aria-pressed="${on}" data-label="${esc(label)}"><span class="o">${glyph(label)}</span>${esc(label)}</button>`;

const row = (html) => `<div class="scr-x">${html}</div>`;
// Symptoms and moods: one horizontal scroller holding a 2-row grid (filled column by column), so
// both rows move together.
const rows2 = (html) => `<div class="scr-x two">${html}</div>`;

function body(draft, future) {
  if (future) return '<p>You can log days up to today. Predicted days fill in once they happen.</p>';
  const sym = (list) => list.map((x) => chip('sym', x, x, draft.symptoms.includes(x))).join('');
  return `<label class="srch">${icon('search', 20)}<input type="search" placeholder="Search symptoms and moods" aria-label="Search symptoms and moods"></label>
<section class="sec" data-sec="flow"><h3>Flow</h3>${row(FLOWS.map((f) => chip('flow', f.id, f.label, draft.flow === f.id)).join(''))}
<p class="unspec"${draft.flow === 'unspecified' ? '' : ' hidden'}>Period day, no flow level set. Pick a level, or <button class="btn link" data-act="clearflow">it wasn't a period day</button>.</p></section>
<p class="nomatch" hidden>No matches</p>
<section class="sec" data-sec="sym"><h3>Symptoms</h3>${rows2(sym(SYMPTOMS))}</section>
<section class="sec" data-sec="mood"><h3>Mood</h3>${rows2(MOODS.map((x) => chip('mood', x, x, draft.moods.includes(x))).join(''))}</section>
<section class="sec"><h3><label for="log-note">Note</label></h3><textarea id="log-note" class="note" maxlength="500" rows="3" placeholder="Anything else to remember?">${esc(draft.note)}</textarea></section>
<div class="apply"><button class="btn block" data-act="apply">Apply</button></div>`;
}

registerRoute('log', {
  sheet: true,
  render(_root, ctx, params) {
    const iso = validDate(params.date) ? params.date : ctx.todayIso;
    const future = iso > ctx.todayIso;
    const saved = draftFor(ctx.state, iso);
    let draft = saved;
    let leaving = false; // closed by the router: don't navigate again

    const sync = (el) => {
      for (const b of el.querySelectorAll('.ch')) {
        const v = b.dataset.v, k = b.dataset.act;
        const on = k === 'flow' ? draft.flow === v : (k === 'sym' ? draft.symptoms : draft.moods).includes(v);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      }
      el.querySelector('.unspec').hidden = draft.flow !== 'unspecified';
    };

    const sheet = openSheet({
      title: sheetTitle(iso, ctx.todayIso),
      body: body(draft, future),
      full: !future,
      onClose: () => { if (!leaving) ctx.back(); },
      // X, dim area or swipe with unsaved edits: ask first.
      canClose: () => {
        const note = sheet?.el.querySelector('.note')?.value ?? draft.note;
        return future || !draftChanged(saved, { ...draft, note }) || confirmDiscard();
      },
      onAction: async (act, b, { el, close }) => {
        if (act === 'flow') draft = toggleFlow(draft, b.dataset.v);
        else if (act === 'clearflow') draft = { ...draft, flow: null };
        else if (act === 'sym') draft = toggleTag(draft, 'symptoms', b.dataset.v);
        else if (act === 'mood') draft = toggleTag(draft, 'moods', b.dataset.v);
        else if (act === 'apply') {
          draft = { ...draft, note: el.querySelector('.note').value };
          const next = applyDraft(ctx.state, iso, draft);
          const change = logChange(ctx.state, next);
          close();
          if (change) await ctx.commit(next, change);
          return;
        }
        sync(el);
      },
    });
    sheet.el.classList.add('log');
    sheet.el.querySelector('input')?.blur(); // openSheet focuses the search field; don't pop the keyboard

    sheet.el.querySelector('input[type=search]')?.addEventListener('input', (e) => {
      const q = e.target.value;
      for (const sec of sheet.el.querySelectorAll('[data-sec="sym"], [data-sec="mood"]')) {
        let any = false;
        for (const b of sec.querySelectorAll('.ch')) {
          const hit = matches(b.dataset.label, q);
          b.hidden = !hit;
          any ||= hit;
        }
        sec.hidden = !any;
      }
      sheet.el.querySelector('[data-sec="flow"]').hidden = q.trim() !== '';
      // Nothing matched: say so instead of an empty gap above the note (release QA M5).
      sheet.el.querySelector('.nomatch').hidden = [...sheet.el.querySelectorAll('[data-sec="sym"], [data-sec="mood"]')].some((x) => !x.hidden);
    });

    return () => { leaving = true; sheet.close(); };
  },
});
