// The "previous start dates" form, shared by onboarding's history step and the Today card's
// "Add past periods" sheet. Inputs only, never the calendar. The pure parts (labels, hints,
// validation, applying the dates) live in onboarding-model.js.
import { esc, openSheet, toast } from './dom.js';
import { fromDay } from '../core/dates.js';
import { fmtShort } from './format.js';
import {
  MAX_EARLIER, historyHints, hintText, historyLabel, validateEarlierStarts, applyPeriodStarts, fillLength,
} from './onboarding-model.js';

const row = (i, value, todayIso) => `<div class="hrow"><label class="lbl" for="hist${i}">${historyLabel(i)}</label>` +
  `<input class="field" id="hist${i}" type="date" max="${todayIso}" value="${esc(value ?? '')}">` +
  '<p class="hint hhint" aria-live="polite"></p></div>';

// values: dates entered so far (at least two rows are shown).
export function historyFormHtml(values, todayIso) {
  const n = Math.min(MAX_EARLIER, Math.max(2, values.length));
  return `<div class="hist">${Array.from({ length: n }, (_, i) => row(i, values[i], todayIso)).join('')}</div>` +
    `<button type="button" class="btn link hist-add" data-hist="add"${n >= MAX_EARLIER ? ' hidden' : ''}>Add another</button>`;
}

const readValues = (root) => [...root.querySelectorAll('.hist input')].map((i) => i.value);

// Keeps the "Around …" hints current and handles "Add another". onChange(values) runs after each edit.
// Returns { values() }.
export function wireHistoryForm(root, { refIso, cycleLen, todayIso, onChange = () => {} }) {
  const paint = () => {
    const values = readValues(root);
    const hints = historyHints(refIso, values, cycleLen);
    root.querySelectorAll('.hist .hhint').forEach((p, i) => { p.textContent = hints[i] ? hintText(hints[i], todayIso) : ''; });
    return values;
  };
  const list = root.querySelector('.hist');
  list.addEventListener('input', () => onChange(paint()));
  list.addEventListener('change', () => onChange(paint()));
  const add = root.querySelector('[data-hist="add"]');
  add.addEventListener('click', () => {
    const n = list.children.length;
    if (n >= MAX_EARLIER) return;
    list.insertAdjacentHTML('beforeend', row(n, '', todayIso));
    add.hidden = n + 1 >= MAX_EARLIER;
    onChange(paint());
    list.lastElementChild.querySelector('input').focus();
  });
  paint();
  return { values: () => readValues(root) };
}

// Today card: add starts before the earliest logged period.
export function historySheet(ctx) {
  const { state, todayIso, model } = ctx;
  const refIso = fromDay(model.periods[0].start);
  const s = state.settings ?? {};
  const cycleLen = s.typicalLength ?? model.prediction.typicalCycle ?? undefined;
  const { el } = openSheet({
    title: 'Add past periods',
    body: `<p>Add the start dates of the periods before ${esc(fmtShort(model.periods[0].start))}. ` +
      'Even two or three make a big difference. Rough dates are fine.</p>' +
      historyFormHtml([], todayIso) +
      '<p class="err" role="alert" hidden></p><button class="btn block" data-act="save">Save</button>',
    onAction: async (act, b, { el, close }) => {
      if (act !== 'save') return;
      const r = validateEarlierStarts(refIso, readValues(el), todayIso);
      const err = r.error ?? (r.value.length ? null : 'Enter at least one date.');
      if (err) {
        const e = el.querySelector('.err');
        e.textContent = err;
        e.hidden = false;
        return;
      }
      // Filled to the usual length (stated, else predicted) and marked estimated. The sheet stays
      // open with the typed dates if saving fails (commit already said "Couldn't save").
      const periodLen = fillLength(s.typicalPeriodLength, model.prediction.periodLen);
      const days = applyPeriodStarts(state.days, r.value, { periodLen, todayIso });
      b.disabled = true;
      const saved = await ctx.commit({ ...state, days }, 'period');
      b.disabled = false;
      if (!saved) return;
      close();
      toast(r.value.length === 1 ? 'Added 1 period.' : `Added ${r.value.length} periods.`);
    },
  });
  wireHistoryForm(el, { refIso, cycleLen, todayIso });
}
