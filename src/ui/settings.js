// Settings screen (design/v2/variant-1.html "Settings & backup"). Validation and reducers live in
// settings-model.js; backup file sheets in backup-sheets.js.
import { registerRoute } from './registry.js';
import { esc, icon, openSheet, toast } from './dom.js';
import { SHORTCUT_VERSION } from '../version.js';
import { backupsSupported, UNSUPPORTED_TEXT } from '../core/backup.js';
import {
  ALERTS, HORIZONS, FACTORS, syncModeOf, setSyncMode, editSetting, activeFactor, startFactor, endFactor,
  factorSummary, backupStatus, backupFoot, protectionOf, shortcutOutdated,
} from './settings-model.js';
import { startShortcutSetup } from './onboarding-model.js';
import { getShortcutLink } from './get-shortcut.js';
import {
  exportFlow, verifySheet, restoreSheet, passwordSheet, confirmFirstSync, togglePasswordSheet, csvFlow,
} from './backup-sheets.js';

export const DEFAULT_CALENDAR_HELP = 'Orbit Sync adds events to your default calendar. To choose it, open the Settings app, ' +
  'then Apps › Calendar › Default Calendar (on iOS 17: Settings › Calendar › Default Calendar).';

const chev = `<span class="chev">${icon('chev', 18)}</span>`;
const row = (act, label, value = '', { arrow = true, sub = '' } = {}) =>
  `<button class="r" data-act="${act}"><span class="tx">${esc(label)}${sub ? `<span class="sub2">${esc(sub)}</span>` : ''}</span>` +
  `${value !== '' ? `<span class="v">${esc(value)}</span>` : ''}${arrow ? chev : ''}</button>`;
const link = (act, label) => `<button class="r" data-act="${act}"><span class="a">${esc(label)}</span></button>`;
const ico = (name, color) => `<span class="ico" style="background:${color}">${icon(name, 18, 2)}</span>`;
const alertText = (a) => (a === 'None' ? 'None' : `${a}, 9 AM`);

function draw(ctx) {
  const { state, todayIso } = ctx;
  const s = state.settings;
  const mode = syncModeOf(state);
  const b = backupStatus(state);
  const shortcut = mode === 'shortcut';
  const passwordOn = protectionOf(state) === 'password';
  const protectRow = row('protect', 'Backup password', passwordOn ? 'On' : 'Off');

  const backup = shortcut
    ? `<div class="r">${ico('cloud', 'var(--plum)')}<span class="tx">${b.title}<span class="sub2">${esc(b.detail)}</span></span><span class="v okv">On</span></div>` +
      protectRow + link('backupNow', 'Back up now') + link('verify', 'Verify backup…') +
      (shortcutOutdated(state)
        ? `<div class="r"><span class="tx">Orbit Sync is out of date<span class="sub2">Backups and calendar updates are paused until you get the latest.</span></span></div>` +
          link('updateShortcut', 'Get the latest Orbit Sync')
        : `<div class="r"><span class="tx">Orbit Sync Shortcut</span><span class="v">v${SHORTCUT_VERSION}</span></div>` +
          getShortcutLink('<span class="a">Reinstall Orbit Sync</span>', 'r'))
    : `<div class="r">${ico('share', 'var(--sea)')}<span class="tx">${b.title}<span class="sub2">${esc(b.detail)}</span></span></div>` +
      protectRow + link('export', 'Export backup file') + link('verify', 'Verify backup…');

  const calendar = shortcut
    ? `<div class="gh">Calendar</div><div class="grp">${row('calHelp', 'Calendar', 'Default calendar')}` +
      `${row('eventName', 'Event name', s.eventName)}${row('alert', 'Alert', alertText(s.alert))}` +
      `${row('horizon', 'Periods ahead', String(s.horizon ?? 3))}${link('manual', 'Use manual backups instead')}</div>` +
      '<div class="gf">Predicted periods only, as all-day events. They show as Busy.</div>'
    : `<div class="gh">Calendar &amp; automatic backup</div><div class="grp">` +
      `<button class="r" data-act="setup">${ico('cal', 'var(--plum)')}<span class="tx">Set up calendar &amp; automatic backup` +
      `<span class="sub2">Uses the free Orbit Sync Shortcut</span></span>${chev}</button></div>` +
      '<div class="gf">Puts predicted periods in your calendar and saves a backup to iCloud Drive each time you log a period.</div>';

  const factors = FACTORS.map((f) => {
    const on = Boolean(activeFactor(state, f.type, todayIso));
    const sub = factorSummary(state, f.type, todayIso);
    return `<button class="r" data-act="factor" data-arg="${f.type}" role="switch" aria-checked="${on}">` +
      `<span class="tx wrap">${esc(f.label)}${sub ? `<span class="sub2">${esc(sub)}</span>` : ''}</span><span class="tg${on ? ' on' : ''}"></span></button>`;
  }).join('');

  return `<div class="bg"></div><div class="in"><header class="hdr"></header><div class="lt">Settings</div>
${b.warning ? `<div class="banner set-warn"><span>${esc(b.warning)}</span><button class="btn" data-act="export">Export</button></div>` : ''}
<div class="gh">Backup</div><div class="grp">${backup}</div><div class="gf">${esc(backupFoot(state))}</div>
${calendar}
<div class="gh">Your cycle</div><div class="grp">
${row('typicalLength', 'Usual cycle length', s.typicalLength ? `${s.typicalLength} days` : 'Not set')}
${row('typicalPeriodLength', 'Usual period length', s.typicalPeriodLength ? `${s.typicalPeriodLength} days` : 'Not set')}
${row('birthYear', 'Birth year', s.birthYear ? String(s.birthYear) : 'Not set')}</div>
<div class="gf">All optional. They tune predictions until Orbit has a few cycles of your own.</div>
<div class="gh">Cycle factors</div><div class="grp">${factors}</div>
<div class="gf">Factors pause predictions and fertile days while they apply.</div>
<div class="gh">Your data</div><div class="grp">
${shortcut ? link('export', 'Export backup file') : ''}${link('restore', 'Restore from backup…')}${passwordOn ? link('password', 'Change backup password…') : ''}${link('csv', 'Export as spreadsheet (CSV)')}</div>
<div class="gf">Estimates only. Don't use Orbit to prevent pregnancy. Orbit v${esc(ctx.version)}</div></div>`;
}

// ---------- edit sheets ----------

function editSheet(ctx, key, { title, text = '', control, note = '' }) {
  openSheet({
    title,
    body: `${text ? `<p>${text}</p>` : ''}${control}${note ? `<p class="hint">${note}</p>` : ''}` +
      '<p class="err" role="alert" hidden></p><button class="btn block" data-act="save">Save</button>',
    onAction: async (act, _b, { el, close }) => {
      if (act !== 'save') return;
      const r = editSetting(ctx.state, key, el.querySelector('[name=v]').value, ctx.todayIso);
      if (r.error) {
        const e = el.querySelector('.err');
        e.textContent = r.error;
        e.hidden = false;
        return;
      }
      close();
      await ctx.commit(r.state, r.change);
    },
  });
}

const select = (options, current) => `<select class="field" name="v">${options.map(([v, label]) =>
  `<option value="${esc(v)}"${String(v) === String(current) ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>`;

const EDITS = {
  eventName: (s) => ({
    title: 'Event name', text: 'The title of each predicted period in your calendar.',
    control: `<input class="field" name="v" maxlength="40" value="${esc(s.eventName)}">`,
    note: "Events already in your calendar under the old name stay there; delete them in Calendar if you don't want them.",
  }),
  alert: (s) => ({
    title: 'Alert', text: 'A reminder before each predicted period, at 9 AM.',
    control: select(ALERTS.map((a) => [a, a]), s.alert),
  }),
  horizon: (s) => ({
    title: 'Periods ahead', text: 'How many predicted periods to put in your calendar.',
    control: select(HORIZONS.map((h) => [h, String(h)]), s.horizon ?? 3),
  }),
  typicalLength: (s) => ({
    title: 'Usual cycle length', text: 'Days from the start of one period to the start of the next. Leave empty if you\'re not sure.',
    control: `<input class="field" name="v" inputmode="numeric" placeholder="28" value="${esc(s.typicalLength ?? '')}">`,
  }),
  typicalPeriodLength: (s) => ({
    title: 'Usual period length', text: 'How many days you usually bleed, 2 to 10. Leave empty if you\'re not sure.',
    control: `<input class="field" name="v" inputmode="numeric" placeholder="5" value="${esc(s.typicalPeriodLength ?? '')}">`,
  }),
  birthYear: (s) => ({
    title: 'Birth year', text: 'Cycles change with age; this tunes the typical range. Leave empty to skip.',
    control: `<input class="field" name="v" inputmode="numeric" placeholder="1994" value="${esc(s.birthYear ?? '')}">`,
  }),
};

function factorSheet(ctx, type) {
  const f = FACTORS.find((x) => x.type === type);
  const on = activeFactor(ctx.state, type, ctx.todayIso);
  openSheet({
    title: f.label,
    body: `<p>${on ? 'When did it end?' : 'When did it start? Rough dates are fine.'}</p>` +
      `<input class="field" type="date" name="d" max="${ctx.todayIso}" value="${ctx.todayIso}">` +
      '<p class="err" role="alert" hidden></p>' +
      `<button class="btn block" data-act="save">${on ? 'Turn off' : 'Turn on'}</button>`,
    onAction: async (act, _b, { el, close }) => {
      if (act !== 'save') return;
      const d = el.querySelector('[name=d]').value;
      const r = on ? endFactor(ctx.state, type, d, ctx.todayIso) : startFactor(ctx.state, type, d, ctx.todayIso);
      if (r.error) {
        const e = el.querySelector('.err');
        e.textContent = r.error;
        e.hidden = false;
        return;
      }
      close();
      await ctx.commit(r.state, r.change);
    },
  });
}

function manualSheet(ctx) {
  openSheet({
    title: 'Use manual backups?',
    body: '<p>Orbit stops opening Orbit Sync. Your calendar and iCloud backup stop updating; back up by exporting a file from Settings instead.</p>' +
      "<p>Events already in your calendar stay there. Delete them in Calendar if you don't want them.</p>" +
      '<button class="btn block" data-act="yes">Use manual backups</button><button class="btn o block" data-act="no">Cancel</button>',
    onAction: async (act, _b, { close }) => {
      close();
      if (act === 'yes') {
        await ctx.commit(setSyncMode(ctx.state, 'manual'), 'settings');
        toast('Manual backups on.');
      }
    },
  });
}

function handlers(ctx) {
  return {
    backupNow: async () => {
      if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
      const c = await confirmFirstSync(ctx.state);
      if (c === 'send') ctx.sync('backupNow');
      else if (c === 'restore') restoreSheet(ctx);
    },
    verify: () => verifySheet(ctx),
    export: () => exportFlow(ctx),
    restore: () => restoreSheet(ctx),
    password: () => passwordSheet(ctx),
    protect: () => togglePasswordSheet(ctx),
    csv: () => csvFlow(ctx),
    updateShortcut: () => startShortcutSetup(ctx.navigate),
    setup: () => (backupsSupported() ? startShortcutSetup(ctx.navigate) : toast(UNSUPPORTED_TEXT)),
    manual: () => manualSheet(ctx),
    calHelp: () => openSheet({ title: 'Calendar', body: `<p>${esc(DEFAULT_CALENDAR_HELP)}</p>` }),
    factor: (arg) => factorSheet(ctx, arg),
    ...Object.fromEntries(Object.entries(EDITS).map(([k, def]) => [k, () => editSheet(ctx, k, def(ctx.state.settings))])),
  };
}

registerRoute('settings', {
  render(root, ctx) {
    root.className = 'screen settings';
    root.innerHTML = draw(ctx);
    const h = handlers(ctx);
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (b && root.contains(b)) h[b.dataset.act]?.(b.dataset.arg);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  },
});
