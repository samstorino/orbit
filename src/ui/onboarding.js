// Onboarding (first run) and the Petal Sync setup started from Settings. The step machine lives in
// onboarding-model.js; the step and choices ride in the route params so a re-render, or a trip to
// Shortcuts and back, returns to the same step.
import { registerRoute } from './registry.js';
import { esc, icon, toast } from './dom.js';
import { newKeyMaterial, backupsSupported, UNSUPPORTED_TEXT } from '../core/backup.js';
import {
  parseOnboarding, nextParams, backParams, progress, validatePeriodStarts, applyPeriodStarts, testSyncDone, resetsTestOnBack,
} from './onboarding-model.js';
import { ALERTS, HORIZONS, editSetting, setSyncMode, syncModeOf, validatePassword, yearsText } from './settings-model.js';
import { filePasswordForm, runRestore, confirmFirstSync, restoreSheet } from './backup-sheets.js';
import { buildPeriods } from '../core/periods.js';
import { SHORTCUT_URL, DEFAULT_CALENDAR_HELP } from './settings.js';

// Unsaved answers kept across re-renders until the password step saves them with the key.
// testRan is set only after a test sync was actually sent.
const draft = { starts: [], testRan: false };

// When this Petal Sync setup started (the Install step showed). Kept in localStorage, not memory:
// iOS may reload the app on the way back from Shortcuts, and "It worked" must still be offered when
// a sync went out after this moment (testSyncDone).
const SETUP_KEY = 'petal.setupStartedAt';
const setupStart = {
  get: () => { try { return localStorage.getItem(SETUP_KEY); } catch { return null; } },
  restart: () => { try { localStorage.setItem(SETUP_KEY, new Date().toISOString()); } catch { /* ignored */ } },
  clear: () => { try { localStorage.removeItem(SETUP_KEY); } catch { /* ignored */ } },
};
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

const steps = (items) => `<ol class="ob-steps">${items.map((t) => `<li>${t}</li>`).join('')}</ol>`;
const err = '<p class="err" role="alert" hidden></p>';
const showErr = (root, text) => { const e = root.querySelector('.err'); e.textContent = text ?? ''; e.hidden = !text; };

// Each step: { icon, title, lead, body, foot } (trusted app HTML).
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
    case 'periods': {
      const labels = ['Most recent', 'The one before', 'And before that'];
      return {
        icon: 'drop', title: 'When did your last periods start?',
        lead: 'Add up to three start dates. Rough dates are fine, and you can fix them later in the calendar.',
        body: labels.map((l, i) => `<label class="lbl" for="st${i}">${l}</label>` +
          `<input class="field" id="st${i}" type="date" max="${ctx.todayIso}" value="${esc(draft.starts[i] ?? '')}">`).join('') + err,
        foot: '<button class="btn block" data-act="periods">Continue</button><button class="btn link" data-act="skipPeriods">Skip, I\'ll log my next one</button>',
      };
    }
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
<div class="ob-hero">${glyph(v.icon)}</div><h1 class="ob-h">${v.title}</h1><p class="ob-lead">${v.lead}</p>
<div class="ob-body">${v.body}</div><div class="ob-foot">${v.foot}</div></div>`;
}

function handlers(o, ctx, root) {
  const go = (choice) => { const p = nextParams(o, choice); if (p) ctx.navigate('onboarding', p); };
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
    periods: () => {
      const values = [0, 1, 2].map((i) => root.querySelector(`#st${i}`).value);
      const r = validatePeriodStarts(values, ctx.todayIso);
      if (r.error) return showErr(root, r.error);
      draft.starts = values;
      go();
    },
    skipPeriods: () => { draft.starts = []; go(); },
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
        const starts = validatePeriodStarts(draft.starts, ctx.todayIso).value ?? [];
        if (!(await ctx.commit({ ...ctx.state, days: applyPeriodStarts(ctx.state.days, starts) }, 'onboarding'))) {
          throw new Error('save failed'); // commit already said "Couldn't save. Try again."
        }
        draft.starts = [];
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
    chooseShortcut: () => (backupsSupported() ? go({ mode: 'shortcut' }) : toast(UNSUPPORTED_TEXT)),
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
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  },
});
