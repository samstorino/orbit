// Onboarding (first run) and the Orbit Sync setup started from Settings. The step machine lives in
// onboarding-model.js; the step and choices ride in the route params so a re-render, or a trip to
// Shortcuts and back, returns to the same step.
import { registerRoute } from './registry.js';
import { esc, icon, toast } from './dom.js';
import { backupsSupported, protectionOf, UNSUPPORTED_TEXT } from '../core/backup.js';
import {
  parseOnboarding, nextParams, backParams, progress, savesAnswers, validatePeriodStarts, applyPeriodStarts, testSyncDone, resetsTestOnBack, setupStart,
  validateLastStart, validateEarlierStarts, stepValue, fillLength, CYCLE_RANGE, PERIOD_RANGE,
} from './onboarding-model.js';
import { historyFormHtml, wireHistoryForm } from './history-form.js';
import { ALERTS, HORIZONS, editSetting, setSyncMode, shortcutOutdated, syncModeOf, yearsText, REMOVAL_WARNING } from './settings-model.js';
import { filePasswordForm, wireFileForm, runRestore, confirmFirstSync, restoreSheet, protectSheet } from './backup-sheets.js';
import { buildPeriods } from '../core/periods.js';
import { SHORTCUT_URL, DEFAULT_CALENDAR_HELP } from './settings.js';

// Unsaved answers kept across re-renders until they are saved on the way to the mode step.
// cycleLen / periodLen: undefined = not answered yet (stepper shows the default), null = "Not sure".
// testRan is set only after a test sync was actually sent.
const draft = { last: '', cycleLen: undefined, periodLen: undefined, history: [], testRan: false };
const clearAnswers = () => Object.assign(draft, { last: '', cycleLen: undefined, periodLen: undefined, history: [] });

const testDone = (ctx) => testSyncDone({
  testRan: draft.testRan, lastSentAt: ctx.state.sync?.lastSentAt, setupStartedAt: setupStart.get(),
});

const LOCAL_ICONS = {
  flower: '<circle cx="12" cy="6.6" r="3.4"/><circle cx="17.1" cy="10.3" r="3.4"/><circle cx="15.2" cy="16.3" r="3.4"/>' +
    '<circle cx="8.8" cy="16.3" r="3.4"/><circle cx="6.9" cy="10.3" r="3.4"/><circle cx="12" cy="12" r="1.6"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  sync: '<path d="M19 8a7.5 7.5 0 0 0-13.4-1.5M5 16a7.5 7.5 0 0 0 13.4 1.5"/><path d="M5 3v4h4M19 21v-4h-4"/>',
};
const glyph = (name, size = 40) => (LOCAL_ICONS[name]
  ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LOCAL_ICONS[name]}</svg>`
  : icon(name, size, 1.6));

// − 28 days + : value is the current answer (undefined → the range's default).
const stepper = (value, r, what) => {
  const v = value ?? r.def;
  return `<div class="stepper" role="group" aria-label="${what}">` +
    `<button type="button" class="st-btn" data-act="dec" aria-label="One day less"${v <= r.min ? ' disabled' : ''}>−</button>` +
    `<div class="st-val"><output id="st-v" aria-live="polite">${v}</output><span>days</span></div>` +
    `<button type="button" class="st-btn" data-act="inc" aria-label="One day more"${v >= r.max ? ' disabled' : ''}>+</button></div>`;
};

const steps = (items) => `<ol class="ob-steps">${items.map((t) => `<li>${t}</li>`).join('')}</ol>`;
const err = '<p class="err" role="alert" hidden></p>';
const showErr = (root, text) => { const e = root.querySelector('.err'); e.textContent = text ?? ''; e.hidden = !text; };

// Each step: { icon, title, lead, body, foot } (trusted app HTML). icon null: no hero circle.
function stepView(o, ctx) {
  const s = ctx.state.settings;
  const shortcutFlow = o.flow === 'shortcut';
  switch (o.step) {
    case 'install': return {
      icon: 'phone', title: 'Add Orbit to your Home Screen',
      lead: 'Orbit works offline and keeps everything on this phone. Install it first: Safari and the Home Screen app keep separate data.',
      body: steps([
        `In Safari, tap <b>⋯</b> and then <b>Share</b>. On older iOS, tap the Share button <span class="kbd">${icon('share', 16)}</span>.`,
        'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.',
        'Open <b>Orbit</b> from your Home Screen to continue there.',
      ]) + '<p class="ob-note">Moving from another phone? Install first, then choose <b>Restore from backup</b>.</p>' +
        `<p class="ob-note">${REMOVAL_WARNING}</p>`,
      foot: '<button class="btn link" data-act="next">Continue in Safari anyway</button>',
    };
    case 'welcome': return {
      icon: 'flower', title: 'Welcome to Orbit',
      lead: 'A private period tracker. Your data stays on this phone, and predictions get better with every period you log.',
      body: '',
      foot: '<button class="btn block" data-act="next">Get started</button>' +
        '<button class="btn o block" data-act="restore">Restore from backup</button><p class="ob-sub">New phone? Use your Orbit backup file.</p>',
    };
    case 'last': return {
      icon: 'drop', title: 'When did your last period start?',
      lead: 'A rough date is fine. You can change it later.',
      body: `<label class="lbl" for="last">First day of your last period</label>` +
        `<input class="field" id="last" type="date" max="${ctx.todayIso}" value="${esc(draft.last)}">` + err,
      foot: '<button class="btn block" data-act="last">Continue</button><button class="btn link" data-act="skipLast">I\'m not sure / skip</button>',
    };
    case 'cycle': return {
      icon: 'cal', title: 'How long is your cycle usually?',
      lead: 'Count from the first day of one period to the first day of the next. Coming from Flo? It shows your average cycle length.',
      body: stepper(draft.cycleLen, CYCLE_RANGE, 'cycle length'),
      foot: '<button class="btn block" data-act="cycle">Continue</button><button class="btn link" data-act="cycleUnsure">Not sure</button>',
    };
    case 'period': return {
      icon: 'drop', title: 'How long does your period usually last?',
      lead: 'Count the days you bleed. Orbit adjusts as you log.',
      body: stepper(draft.periodLen, PERIOD_RANGE, 'period length'),
      foot: '<button class="btn block" data-act="period">Continue</button><button class="btn link" data-act="periodUnsure">Not sure</button>',
    };
    case 'history': return {
      icon: null, title: 'More accurate from day one', // no hero: room for the dates and both buttons
      lead: 'Add the start dates of your previous periods. Even two or three make a big difference.',
      body: `<div class="ob-form">${historyFormHtml(draft.history, ctx.todayIso)}</div>` + err,
      foot: '<button class="btn block" data-act="history">Continue</button><button class="btn link" data-act="skipHistory">Skip for now</button>',
    };
    case 'restore': return {
      icon: 'cloud', title: 'Restore from backup',
      lead: 'Load your Orbit backup onto this phone. You\'ll see what it holds before anything is saved.',
      body: `<div class="ob-form">${filePasswordForm('Open backup')}</div>`,
      foot: '',
    };
    case 'mode': return {
      icon: 'cal', title: 'How do you want to back up?',
      lead: 'You can change this later in Settings.',
      body: '<button class="card choice" data-act="chooseShortcut"><span class="badge">Recommended</span><h3>Calendar + automatic iCloud backup</h3>' +
        '<p>Predicted periods appear in your calendar, and a backup saves to iCloud Drive each time you log a period. Uses the free Orbit Sync Shortcut; setup takes about two minutes.</p></button>' +
        '<button class="card choice" data-act="chooseManual"><h3>Just track in the app</h3>' +
        '<p>No Shortcut and no calendar. Export a backup file from Settings now and then.</p></button>',
      foot: '',
    };
    case 'restoreOffer': return {
      icon: 'cloud', title: 'Used Orbit before?',
      lead: 'This phone has no periods logged. If you have an Orbit backup, restore it first: the first sync replaces the backup in iCloud with what\'s on this phone.',
      body: '',
      foot: '<button class="btn block" data-act="restoreNow">Restore from backup</button><button class="btn o block" data-act="next">Start fresh</button>',
    };
    case 'shortcut': return {
      icon: 'bolt', title: 'Install Orbit Sync',
      lead: 'Orbit Sync is a small Shortcut that saves your backup to iCloud Drive and puts predicted periods in your calendar. A web app can\'t do either on its own.',
      body: steps([
        'Tap <b>Get Orbit Sync</b> below.',
        'In Shortcuts, tap <b>Add Shortcut</b>. Keep the name <b>Orbit Sync</b>.',
        'Come back to Orbit.',
      ]),
      foot: `<a class="btn block" href="${SHORTCUT_URL}" target="_blank" rel="noopener">Get Orbit Sync</a>` +
        '<button class="btn o block" data-act="next">I added it</button>',
    };
    case 'allowDelete': return {
      icon: 'gear', title: 'Let Orbit Sync update your calendar',
      lead: 'Each sync replaces Orbit\'s predicted events. Without this setting, iPhone asks you to confirm every deletion.',
      body: steps([
        'Open the <b>Settings</b> app.',
        'Go to <b>Apps</b> › <b>Shortcuts</b> › <b>Advanced</b>.',
        'Turn on <b>Allow Deleting Without Confirmation</b>.',
      ]) + `<p class="ob-note">Orbit Sync only removes events named <b>${esc(s.eventName)}</b>, from today on.</p>`,
      foot: '<button class="btn block" data-act="next">Done, it\'s on</button>',
    };
    case 'testSync': { const done = testDone(ctx); return {
      icon: 'sync', title: 'Run a test sync',
      lead: 'Orbit opens Shortcuts and Orbit Sync runs once. The first time, iPhone asks for permission.',
      body: steps([
        'Tap <b>Always Allow</b> each time Orbit Sync asks, for Calendar and for saving to iCloud Drive.',
        'Wait for the <b>Synced ✓</b> notification.',
        'Come back to Orbit.',
      ]) + (done
        ? '<div class="card ob-card"><h3>Did you see “Synced ✓”?</h3><p>If iPhone asked to confirm deleting events, turn on Allow Deleting Without Confirmation and run it again. If nothing happened, check the Shortcut is named exactly <b>Orbit Sync</b>.</p></div>'
        : ''),
      foot: done
        ? '<button class="btn block" data-act="worked">It worked</button><button class="btn o block" data-act="test">Run it again</button>'
        : '<button class="btn block" data-act="test">Run test sync</button>',
    }; }
    case 'calendar': return {
      icon: 'cal', title: 'Calendar settings',
      lead: esc(DEFAULT_CALENDAR_HELP),
      body: '<label class="lbl" for="c-name">Event name</label>' +
        `<input class="field" id="c-name" maxlength="40" value="${esc(s.eventName)}">` +
        '<label class="lbl" for="c-alert">Alert (at 9 AM)</label>' +
        `<select class="field" id="c-alert">${ALERTS.map((a) => `<option${a === s.alert ? ' selected' : ''}>${a}</option>`).join('')}</select>` +
        '<label class="lbl" for="c-hor">Periods ahead</label>' +
        `<select class="field" id="c-hor">${HORIZONS.map((h) => `<option${h === (s.horizon ?? 3) ? ' selected' : ''}>${h}</option>`).join('')}</select>` +
        '<p class="ob-note">Events are all-day and show as Busy.</p>' + err,
      foot: '<button class="btn block" data-act="calendar">Finish</button>',
    };
    default: { // done
      const auto = syncModeOf(ctx.state) === 'shortcut';
      return {
        icon: 'check', title: shortcutFlow ? 'Orbit Sync is set up' : 'You\'re all set',
        lead: auto
          ? 'Predicted periods are in your calendar, and Orbit backs up to iCloud Drive each time you log a period.'
          : 'Log your period from Today. Now and then, export a backup from Settings and keep it somewhere safe, like iCloud Drive.',
        body: '',
        foot: `<button class="btn block" data-act="finish">${shortcutFlow ? 'Back to Settings' : 'Go to Today'}</button>`,
      };
    }
  }
}

function draw(o, ctx) {
  const v = stepView(o, ctx);
  const p = progress(o);
  const back = o.step !== 'done' && (backParams(o) || o.flow === 'shortcut');
  const bar = o.step === 'done' ? '' : `<div class="ob-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${p.of}" aria-valuenow="${p.n}"` +
    ` aria-label="Step ${p.n} of ${p.of}"><i style="width:${Math.round((p.n / p.of) * 100)}%"></i></div>`;
  return `<div class="bg"></div><div class="in">
<header class="hdr"><div class="top ob-top">${back ? `<button class="ib" data-act="back" aria-label="Back">${icon('chevl')}</button>` : '<span class="side"></span>'}${bar}<span class="side"></span></div></header>
${v.icon ? `<div class="ob-hero">${glyph(v.icon)}</div>` : ''}<h1 class="ob-h${v.icon ? '' : ' nohero'}">${v.title}</h1><p class="ob-lead">${v.lead}</p>
<div class="ob-body">${v.body}</div><div class="ob-foot">${v.foot}</div></div>`;
}

// The answers so far, saved when leaving the last question for the mode step. No key is made here:
// backup protection is asked at the first backup. settings.onboarded marks onboarding as done even
// when every question was skipped (no data, no key). Resolves to false when saving failed.
async function saveAnswers(ctx) {
  const starts = draft.last ? validatePeriodStarts([draft.last, ...draft.history], ctx.todayIso).value ?? [] : [];
  // "Not sure" still fills past periods, with the current prediction's length (marked estimated).
  const periodLen = fillLength(draft.periodLen, ctx.model.prediction.periodLen);
  const days = applyPeriodStarts(ctx.state.days, starts, { periodLen, todayIso: ctx.todayIso });
  const settings = { ...ctx.state.settings, onboarded: true };
  if (draft.cycleLen != null) settings.typicalLength = draft.cycleLen;
  if (draft.periodLen != null) settings.typicalPeriodLength = draft.periodLen;
  if (!(await ctx.commit({ ...ctx.state, days, settings }, 'onboarding'))) return false; // commit said "Couldn't save."
  clearAnswers();
  return true;
}

function handlers(o, ctx, root) {
  let saving = false; // a second tap while the answers save does nothing
  const go = async (choice) => {
    if (savesAnswers(o)) { // choices made on these steps never move 'mode'
      if (saving) return;
      saving = true;
      const ok = await saveAnswers(ctx);
      saving = false;
      if (!ok) return;
    }
    const p = nextParams(o, choice);
    if (p) ctx.navigate('onboarding', p);
  };
  const range = o.step === 'cycle' ? CYCLE_RANGE : PERIOD_RANGE;
  const stepperValue = () => Number(root.querySelector('#st-v')?.textContent) || range.def;
  const bump = (delta) => {
    const v = stepValue(stepperValue(), delta, range);
    draft[o.step === 'cycle' ? 'cycleLen' : 'periodLen'] = v; // kept if the user goes Back
    root.querySelector('#st-v').textContent = String(v);
    root.querySelector('[data-act="dec"]').disabled = v <= range.min;
    root.querySelector('[data-act="inc"]').disabled = v >= range.max;
  };
  // History step: entries are kept in the draft as they are typed, so Back and forth keeps them.
  const form = o.step === 'history' && draft.last
    ? wireHistoryForm(root, { refIso: draft.last, cycleLen: draft.cycleLen, todayIso: ctx.todayIso, onChange: (v) => { draft.history = v; } })
    : null;
  return {
    next: () => go(),
    back: () => {
      const p = backParams(o);
      if (resetsTestOnBack(o.step)) { // backing out before "It worked": a new pass needs a new test
        draft.testRan = false;
        if (p) setupStart.restart(); else setupStart.clear();
      }
      return p ? ctx.navigate('onboarding', p) : ctx.navigate('settings');
    },
    restore: () => go({ path: 'restore' }),
    last: () => {
      const r = validateLastStart(root.querySelector('#last').value, ctx.todayIso);
      if (r.error) return showErr(root, r.error);
      draft.last = r.value;
      go({ noHistory: false });
    },
    skipLast: () => { draft.last = ''; draft.history = []; go({ noHistory: true }); },
    dec: () => bump(-1),
    inc: () => bump(1),
    cycle: () => { draft.cycleLen = stepperValue(); go(); },
    cycleUnsure: () => { draft.cycleLen = null; go(); },
    period: () => { draft.periodLen = stepperValue(); go(); },
    periodUnsure: () => { draft.periodLen = null; go(); },
    history: () => {
      const values = form.values();
      const r = validateEarlierStarts(draft.last, values, ctx.todayIso);
      if (r.error) return showErr(root, r.error);
      draft.history = values;
      go();
    },
    skipHistory: () => { draft.history = []; go(); },
    open: (b) => runRestore(ctx, root, b, { // the mode step that follows offers Orbit Sync again
      onRestored: (r) => { toast(`Restored ${yearsText(r.years)}.`); go(); },
    }),
    chooseShortcut: () => {
      if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
      setupStart.clear(); // a fresh setup (the Install step restarts the clock)
      go({ mode: 'shortcut' });
    },
    chooseManual: async () => {
      if (syncModeOf(ctx.state) !== 'manual') await ctx.commit(setSyncMode(ctx.state, 'manual'), 'settings');
      go({ mode: 'manual' });
    },
    restoreNow: () => restoreSheet(ctx, { offerShortcut: false }), // this step drops out once data exists
    // The test sync goes out while this phone is still in manual mode (forceShortcut); the mode only
    // becomes 'shortcut' on "It worked". The very first sync overwrites the iCloud backup, so it is
    // confirmed first.
    test: async () => {
      if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
      const c = await confirmFirstSync(ctx.state);
      if (c === 'restore') return restoreSheet(ctx, { offerShortcut: false });
      if (c !== 'send') return;
      // The first backup asks once whether to protect it with a password (a restore decided it).
      if (!protectionOf(ctx.state) && !(await protectSheet(ctx))) return;
      // A sent sync re-renders this step with the follow-up card (lastSentAt is newer than the setup
      // start). Without a key the restore-or-setup sheet appears and nothing is marked as run.
      if ((await ctx.sync('backupNow', { forceShortcut: true })) === 'sent') draft.testRan = true;
    },
    worked: async () => {
      const p = nextParams(o);
      ctx.navigate('onboarding', p);
      if (syncModeOf(ctx.state) !== 'shortcut' || shortcutOutdated(ctx.state)) await ctx.commit(setSyncMode(ctx.state, 'shortcut'), 'settings');
    },
    calendar: async () => {
      let state = ctx.state;
      const fields = { eventName: '#c-name', alert: '#c-alert', horizon: '#c-hor' };
      for (const [key, sel] of Object.entries(fields)) {
        const r = editSetting(state, key, root.querySelector(sel).value, ctx.todayIso);
        if (r.error) return showErr(root, r.error);
        state = r.state;
      }
      const changed = Object.keys(fields).some((k) => state.settings[k] !== ctx.state.settings[k]);
      const p = nextParams(o);
      if (changed) {
        // Navigate first so the re-render after commit lands on Done, then resend with the new settings.
        ctx.navigate('onboarding', p);
        await ctx.commit(state, 'calendarSettings');
      } else ctx.navigate('onboarding', p);
    },
    finish: () => {
      draft.testRan = false;
      setupStart.clear();
      ctx.navigate(o.flow === 'shortcut' ? 'settings' : 'home');
    },
  };
}

registerRoute('onboarding', {
  render(root, ctx, params) {
    const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    const empty = buildPeriods(ctx.state.days ?? {}).periods.length === 0;
    const o = parseOnboarding(params, standalone, { empty });
    // The answers live in memory only: after a reload, the history step has no last period to count
    // back from, so it asks for that again.
    if (o.step === 'history' && !draft.last) return void ctx.navigate('onboarding', { ...params, step: 'last' });
    // The Install step starts (or restarts) a setup; a deep link straight to the test starts it there.
    if (o.step === 'shortcut' || (o.step === 'testSync' && !setupStart.get())) {
      if (o.step === 'shortcut') draft.testRan = false;
      setupStart.restart();
    }
    root.className = 'screen ob';
    root.innerHTML = draw(o, ctx);
    if (o.step === 'restore') wireFileForm(root);
    const h = handlers(o, ctx, root);
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (b && root.contains(b)) h[b.dataset.act]?.(b);
    };
    const onInput = () => showErr(root, null); // a fix in progress hides the last error
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    return () => { root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); };
  },
});
