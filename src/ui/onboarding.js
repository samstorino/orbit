// Onboarding (first run) and the Petal Sync setup started from Settings. The step machine lives in
// onboarding-model.js; the step and choices ride in the route params so a re-render, or a trip to
// Shortcuts and back, returns to the same step.
import { registerRoute } from './registry.js';
import { esc, icon, toast } from './dom.js';
import { newKeyMaterial, backupsSupported, UNSUPPORTED_TEXT } from '../core/backup.js';
import {
  parseOnboarding, nextParams, backParams, progress, validatePeriodStarts, applyPeriodStarts, testSyncDone, resetsTestOnBack, setupStart,
  validateLastStart, validateEarlierStarts, stepValue, fillLength, CYCLE_RANGE, PERIOD_RANGE,
} from './onboarding-model.js';
import { historyFormHtml, wireHistoryForm } from './history-form.js';
import { ALERTS, HORIZONS, editSetting, setSyncMode, syncModeOf, validatePassword, yearsText } from './settings-model.js';
import { filePasswordForm, runRestore, confirmFirstSync, restoreSheet } from './backup-sheets.js';
import { buildPeriods } from '../core/periods.js';
import { SHORTCUT_URL, DEFAULT_CALENDAR_HELP } from './settings.js';

// Unsaved answers kept across re-renders until the password step saves them with the key.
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
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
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
      icon: 'phone', title: 'Add Petal to your Home Screen',
      lead: 'Petal works offline and keeps everything on this phone. Install it first: Safari and the Home Screen app keep separate data.',
      body: steps([
        `In Safari, tap <b>⋯</b> and then <b>Share</b>. On older iOS, tap the Share button <span class="kbd">${icon('share', 16)}</span>.`,
        'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.',
        'Open <b>Petal</b> from your Home Screen to continue there.',
      ]) + '<p class="ob-note">Moving from another phone? Install first, then choose <b>Restore from backup</b>.</p>',
      foot: '<button class="btn link" data-act="next">Continue in Safari anyway</button>',
    };
    case 'welcome': return {
      icon: 'flower', title: 'Welcome to Petal',
      lead: 'A private period tracker. Your data stays on this phone, and predictions get better with every period you log.',
      body: '',
      foot: '<button class="btn block" data-act="next">Get started</button>' +
        '<button class="btn o block" data-act="restore">Restore from backup</button><p class="ob-sub">New phone? Use your Petal backup file.</p>',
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
      lead: 'Count the days you bleed. Petal adjusts as you log.',
      body: stepper(draft.periodLen, PERIOD_RANGE, 'period length'),
      foot: '<button class="btn block" data-act="period">Continue</button><button class="btn link" data-act="periodUnsure">Not sure</button>',
    };
    case 'history': return {
      icon: null, title: 'More accurate from day one', // no hero: room for the dates and both buttons
      lead: 'Add the start dates of your previous periods. Even two or three make a big difference.',
      body: `<div class="ob-form">${historyFormHtml(draft.history, ctx.todayIso)}</div>` + err,
      foot: '<button class="btn block" data-act="history">Continue</button><button class="btn link" data-act="skipHistory">Skip for now</button>',
    };
    case 'password': return {
      icon: 'lock', title: 'Create a backup password',
      lead: 'Petal encrypts every backup with this password, whether it saves to iCloud for you or you export a file.',
      body: '<form class="ob-form" onsubmit="return false">' +
        '<input type="text" name="username" autocomplete="username" value="Petal backup" hidden>' +
        '<label class="lbl" for="pw1">Password</label><input class="field" id="pw1" type="password" autocomplete="new-password" minlength="8">' +
        '<label class="lbl" for="pw2">Password again</label><input class="field" id="pw2" type="password" autocomplete="new-password">' +
        '<div class="card ob-card"><h3>Save it in Passwords</h3><p>When iPhone offers, tap <b>Save Password</b>. If it doesn\'t, open the <b>Passwords</b> app, tap <b>+</b>, and add it with the name <b>Petal backup</b>.</p></div>' +
        '<div class="card ob-warn"><h3>It can\'t be recovered</h3><p>No one can reset this password. Without it, your backups can\'t be opened.</p></div>' +
        '<label class="chk"><input type="checkbox" id="pw-saved"> I saved it in Passwords</label>' + err + '</form>',
      foot: '<button class="btn block" data-act="password">Continue</button>',
    };
    case 'restore': return {
      icon: 'cloud', title: 'Restore from backup',
      lead: 'Load your Petal backup onto this phone. You\'ll see what it holds before anything is saved.',
      body: `<div class="ob-form">${filePasswordForm('Open backup')}</div>`,
      foot: '',
    };
    case 'mode': return {
      icon: 'cal', title: 'How do you want to back up?',
      lead: 'You can change this later in Settings.',
      body: '<button class="card choice" data-act="chooseShortcut"><span class="badge">Recommended</span><h3>Calendar + automatic iCloud backup</h3>' +
        '<p>Predicted periods appear in your calendar, and a backup saves to iCloud Drive each time you log a period. Uses the free Petal Sync Shortcut; setup takes about two minutes.</p></button>' +
        '<button class="card choice" data-act="chooseManual"><h3>Just track in the app</h3>' +
        '<p>No Shortcut and no calendar. Export an encrypted backup file from Settings now and then.</p></button>',
      foot: '',
    };
    case 'restoreOffer': return {
      icon: 'cloud', title: 'Used Petal before?',
      lead: 'This phone has no periods logged. If you have a Petal backup, restore it first: the first sync replaces the backup in iCloud with what\'s on this phone.',
      body: '',
      foot: '<button class="btn block" data-act="restoreNow">Restore from backup</button><button class="btn o block" data-act="next">Start fresh</button>',
    };
    case 'shortcut': return {
      icon: 'bolt', title: 'Install Petal Sync',
      lead: 'Petal Sync is a small Shortcut that saves your encrypted backup to iCloud Drive and puts predicted periods in your calendar. A web app can\'t do either on its own.',
      body: steps([
        'Tap <b>Get Petal Sync</b> below.',
        'In Shortcuts, tap <b>Add Shortcut</b>. Keep the name <b>Petal Sync</b>.',
        'Come back to Petal.',
      ]),
      foot: `<a class="btn block" href="${SHORTCUT_URL}" target="_blank" rel="noopener">Get Petal Sync</a>` +
        '<button class="btn o block" data-act="next">I added it</button>',
    };
    case 'allowDelete': return {
      icon: 'gear', title: 'Let Petal Sync update your calendar',
      lead: 'Each sync replaces Petal\'s predicted events. Without this setting, iPhone asks you to confirm every deletion.',
      body: steps([
        'Open the <b>Settings</b> app.',
        'Go to <b>Apps</b> › <b>Shortcuts</b> › <b>Advanced</b>.',
        'Turn on <b>Allow Deleting Without Confirmation</b>.',
      ]) + `<p class="ob-note">Petal Sync only removes events named <b>${esc(s.eventName)}</b>, from today on.</p>`,
      foot: '<button class="btn block" data-act="next">Done, it\'s on</button>',
    };
    case 'testSync': { const done = testDone(ctx); return {
      icon: 'sync', title: 'Run a test sync',
      lead: 'Petal opens Shortcuts and Petal Sync runs once. The first time, iPhone asks for permission.',
      body: steps([
        'Tap <b>Always Allow</b> each time Petal Sync asks, for Calendar and for saving to iCloud Drive.',
        'Wait for the <b>Synced ✓</b> notification.',
        'Come back to Petal.',
      ]) + (done
        ? '<div class="card ob-card"><h3>Did you see “Synced ✓”?</h3><p>If iPhone asked to confirm deleting events, turn on Allow Deleting Without Confirmation and run it again. If nothing happened, check the Shortcut is named exactly <b>Petal Sync</b>.</p></div>'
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
        icon: 'check', title: shortcutFlow ? 'Petal Sync is set up' : 'You\'re all set',
        lead: auto
          ? 'Predicted periods are in your calendar, and Petal backs up to iCloud Drive each time you log a period.'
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
<div class="top ob-top">${back ? `<button class="ib" data-act="back" aria-label="Back">${icon('chevl')}</button>` : '<span class="side"></span>'}${bar}<span class="side"></span></div>
${v.icon ? `<div class="ob-hero">${glyph(v.icon)}</div>` : ''}<h1 class="ob-h${v.icon ? '' : ' nohero'}">${v.title}</h1><p class="ob-lead">${v.lead}</p>
<div class="ob-body">${v.body}</div><div class="ob-foot">${v.foot}</div></div>`;
}

function handlers(o, ctx, root) {
  const go = (choice) => { const p = nextParams(o, choice); if (p) ctx.navigate('onboarding', p); };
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
    password: async (b) => {
      const r = validatePassword(root.querySelector('#pw1').value, root.querySelector('#pw2').value);
      if (r.error) return showErr(root, r.error);
      if (!root.querySelector('#pw-saved').checked) return showErr(root, 'Save the password in Passwords first, then check the box.');
      showErr(root, null);
      b.disabled = true;
      b.textContent = 'Setting up…';
      try {
        const key = await newKeyMaterial(r.value);
        await ctx.store.saveKey(key);
        const starts = draft.last ? validatePeriodStarts([draft.last, ...draft.history], ctx.todayIso).value ?? [] : [];
        // "Not sure" still fills past periods, with the current prediction's length (marked estimated).
        const periodLen = fillLength(draft.periodLen, ctx.model.prediction.periodLen);
        const days = applyPeriodStarts(ctx.state.days, starts, { periodLen, todayIso: ctx.todayIso });
        const settings = { ...ctx.state.settings };
        if (draft.cycleLen != null) settings.typicalLength = draft.cycleLen;
        if (draft.periodLen != null) settings.typicalPeriodLength = draft.periodLen;
        if (!(await ctx.commit({ ...ctx.state, days, settings }, 'onboarding'))) {
          throw new Error('save failed'); // commit already said "Couldn't save. Try again."
        }
        clearAnswers();
        go();
      } catch (e) {
        console.error(e);
        b.disabled = false;
        b.textContent = 'Continue';
        showErr(root, "Couldn't save. Try again.");
      }
    },
    open: (b) => runRestore(ctx, root, b, { // the mode step that follows offers Petal Sync again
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
      // A sent sync re-renders this step with the follow-up card (lastSentAt is newer than the setup
      // start). Without a key the restore-or-setup sheet appears and nothing is marked as run.
      if ((await ctx.sync('backupNow', { forceShortcut: true })) === 'sent') draft.testRan = true;
    },
    worked: async () => {
      const p = nextParams(o);
      ctx.navigate('onboarding', p);
      if (syncModeOf(ctx.state) !== 'shortcut') await ctx.commit(setSyncMode(ctx.state, 'shortcut'), 'settings');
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
