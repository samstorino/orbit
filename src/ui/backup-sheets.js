// Backup file UI shared by Settings and onboarding: export (backup file and CSV), verify, restore,
// backup protection (password or none), change password. The logic lives in backup-flow.js; this
// file only draws sheets and forms around it.
import { registerAction } from './registry.js';
import { startShortcutSetup } from './onboarding-model.js';
import { backupsSupported, needsPassword, protectionOf, UNSUPPORTED_TEXT } from '../core/backup.js';
import { esc, openSheet, toast } from './dom.js';
import {
  exportBackup, deliverFile, browserDownload, openBackup, restoreFromFile, summarizeState, verifyText, changePassword, applyProtection,
} from './backup-flow.js';
import {
  syncModeOf, yearsText, needsFirstSyncConfirm, FIRST_SYNC_WARNING, validatePassword, turnOffText, copyablePassword,
} from './settings-model.js';
import { historyCsv, csvFileName } from './history-csv.js';

const FILE_HINT = 'Pick <b>backup.enc</b> (iCloud Drive › Shortcuts › Petal) or an exported <b>petal-backup</b> file.';

// While slow work runs (key derivation takes about a second), the button says so and can't be tapped twice.
async function busy(button, label, fn) {
  const old = button.textContent;
  button.disabled = true;
  button.textContent = label;
  try { return await fn(); } finally { button.disabled = false; button.textContent = old; }
}

const showErr = (el, text) => {
  const e = el.querySelector('.err');
  e.textContent = text ?? '';
  e.hidden = !text;
};

// ---------- export ----------

// Changes to state.sync made after slow or async work go through this action: ctx.action() hands it
// a fresh ctx, so the commit applies to the current state, not the snapshot a screen rendered with.
registerAction('updateSync', (fresh, update, change) => fresh.commit({ ...fresh.state, sync: update({ ...fresh.state.sync }) }, change));
const recordExport = (ctx) => ctx.action('updateSync', (s) => ({ ...s, lastExportAt: new Date().toISOString() }), 'export');

// ---------- backup protection ----------

const SAVE_IT = "Save it somewhere safe — a password manager, Notes, or written down. It can't be recovered.";

// Saves the choice (and for 'password' a key from it, first) into the current state. From Settings
// (fromSettings) it also marks the last export as out of date in manual mode, so the stale-backup
// prompt asks for a file in the new format; change 'protection' re-sends the backup in Shortcut mode.
// Resolves to the new state, or null when saving failed.
registerAction('applyProtection', async (fresh, choice, password, { change = 'settings', fromSettings = false } = {}) => {
  let next = await applyProtection({ store: fresh.store, state: fresh.state, choice, password });
  if (fromSettings && syncModeOf(next) === 'manual') {
    const { lastExportAt, ...sync } = next.sync ?? {};
    next = { ...next, sync };
  }
  return (await fresh.commit(next, change)) ? next : null;
});

// Username field for iOS's Save Password / Strong Password offer: visually hidden (.vh), never
// `hidden` or display:none, which iOS ignores.
const USERNAME = '<input class="vh" type="text" name="username" autocomplete="username" value="Petal backup" tabindex="-1" aria-hidden="true">';

const passwordFormHtml = () => '<form class="pp-form" novalidate>' + USERNAME +
  '<label class="lbl" for="pp1">Password</label><input class="field" id="pp1" name="password" type="password" autocomplete="new-password" minlength="8">' +
  '<label class="lbl" for="pp2">Password again</label><input class="field" id="pp2" type="password" autocomplete="new-password">' +
  `<p class="hint">${esc(SAVE_IT)}</p>` +
  '<button type="button" class="btn o sm pp-copy" data-act="copy" disabled>Copy password</button>' +
  '<label class="chk"><input type="checkbox" id="pp-saved"> I saved it</label>' +
  '<p class="err" role="alert" hidden></p><button type="submit" class="btn block">Continue</button></form>';

const choiceHtml = () => '<p>Backups hold your whole history. A password keeps them private.</p><div class="pp-choices">' +
  '<button class="card choice" data-act="pw"><span class="badge">Recommended</span><h3>Add a password</h3>' +
  '<p>Only someone with the password can open your backups.</p></button>' +
  '<button class="card choice" data-act="none"><h3>No password</h3><p>Anyone who gets the backup file can read it.</p></button></div>';

// Asks "Protect your backups with a password?" (first backup) or, with only: 'password', goes
// straight to the password form (Settings › Backup password › On). Resolves to the state with the
// choice saved, or null if closed.
export function protectSheet(ctx, { only = null, change = 'settings', fromSettings = false } = {}) {
  return new Promise((resolve) => {
    let result = null;
    const save = (choice, password) => ctx.action('applyProtection', choice, password, { change, fromSettings });
    const showForm = (el, close) => {
      const body = el.querySelector('.sh-body');
      body.innerHTML = passwordFormHtml();
      el.querySelector('#pp1').focus();
      const form = body.querySelector('form');
      // Copy works once both fields match a valid password. Any change to either field unchecks
      // "I saved it": what was saved is no longer what will be used.
      const onEdit = (e) => {
        if (e.type === 'input') showErr(el, null);
        if (e.target.id !== 'pp1' && e.target.id !== 'pp2') return;
        el.querySelector('#pp-saved').checked = false;
        el.querySelector('.pp-copy').disabled = !copyablePassword(el.querySelector('#pp1').value, el.querySelector('#pp2').value);
      };
      form.addEventListener('input', onEdit);
      form.addEventListener('change', onEdit); // autofill (Strong Password) may fire only change
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = validatePassword(el.querySelector('#pp1').value, el.querySelector('#pp2').value);
        if (r.error) return showErr(el, r.error);
        if (!el.querySelector('#pp-saved').checked) return showErr(el, 'Save the password somewhere safe, then check “I saved it”.');
        showErr(el, null);
        const b = form.querySelector('[type=submit]');
        try {
          result = await busy(b, 'Saving…', () => save('password', r.value));
        } catch (err) {
          console.error(err);
          return showErr(el, "Couldn't save. Try again.");
        }
        if (result) close();
      });
    };
    const sheet = openSheet({
      title: only === 'password' ? 'Backup password' : 'Protect your backups with a password?',
      body: only === 'password' ? '' : choiceHtml(),
      onAction: async (act, _b, { el, close }) => {
        if (act === 'pw') return showForm(el, close);
        if (act === 'none') {
          result = await save('none');
          if (result) close();
          return;
        }
        if (act === 'copy') {
          const pw = copyablePassword(el.querySelector('#pp1').value, el.querySelector('#pp2').value);
          if (!pw) return; // the button is disabled until both fields match
          try {
            await navigator.clipboard.writeText(pw);
            toast('Copied. Paste it somewhere safe, then copy something else.', 4000);
          } catch {
            showErr(el, "Couldn't copy. Write the password down instead.");
          }
        }
      },
      onClose: () => resolve(result),
    });
    if (only === 'password') showForm(sheet.el, sheet.close);
  });
}

// Settings › Backup password. On → the password form; Off → confirm. Manual mode: the stale-backup
// prompt then asks for a new export; Shortcut mode: the change re-sends the backup at once.
export async function togglePasswordSheet(ctx) {
  if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
  const manual = syncModeOf(ctx.state) === 'manual';
  const opts = { change: 'protection', fromSettings: true };
  if (protectionOf(ctx.state) !== 'password') {
    if (await protectSheet(ctx, { only: 'password', ...opts })) {
      toast(manual ? 'Backup password on. Export a new backup so it uses it.' : 'Backup password on. Sending a new backup…');
    }
    return;
  }
  openSheet({
    title: 'Turn off backup password?',
    body: `<p>${esc(turnOffText(ctx.state))}</p>` +
      '<button class="btn block danger" data-act="off">Turn off password</button><button class="btn o block" data-act="no">Cancel</button>',
    onAction: async (act, _b, { close }) => {
      close();
      if (act !== 'off') return;
      if (await ctx.action('applyProtection', 'none', null, opts)) {
        toast(manual ? 'Backup password off. Export a new backup without it.' : 'Backup password off. Sending a new backup…');
      }
    },
  });
}

// ---------- export ----------

// Protection 'password' but no stored key: the typed password becomes the key, so it follows the
// same policy as setup (validatePassword: 8+ characters, typed twice). Resolves to the password or null.
function askExportPassword() {
  return new Promise((resolve) => {
    let value = null;
    openSheet({
      title: 'Backup password',
      body: '<p>Enter your backup password to encrypt the file.</p>' +
        '<input class="field" id="xp1" type="password" autocomplete="current-password" placeholder="Password">' +
        '<input class="field" id="xp2" type="password" autocomplete="off" placeholder="Type it again" style="margin-top:8px">' +
        '<p class="err" role="alert" hidden></p><button class="btn block" data-act="ok">Continue</button>',
      onAction: (act, _b, { el, close }) => {
        if (act !== 'ok') return;
        const r = validatePassword(el.querySelector('#xp1').value, el.querySelector('#xp2').value);
        if (r.error) return showErr(el, r.error);
        value = r.value;
        close();
      },
      onClose: () => resolve(value),
    });
  });
}
const doneText = (how) => (how === 'downloaded' ? 'Backup downloaded. Keep it somewhere safe, like iCloud Drive.' : 'Backup exported.');

export async function exportFlow(ctx) {
  if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
  let r;
  try {
    r = await exportBackup({
      store: ctx.store, state: ctx.state, todayIso: ctx.todayIso, askPassword: askExportPassword,
      chooseProtection: () => protectSheet(ctx), // first backup: asked once
    });
  } catch (e) {
    console.error(e);
    return toast("Couldn't make the backup file. Try again.");
  }
  if (!r) return;
  if (r.how !== 'needs_tap') {
    await recordExport(ctx);
    return toast(doneText(r.how));
  }
  // The share sheet needs a fresh tap after the slow encryption step.
  openSheet({
    title: 'Backup ready',
    body: `<p>Your backup <b>${esc(r.name)}</b> is ready. Save it to Files or iCloud Drive.</p>` +
      '<button class="btn block" data-act="share">Share backup file</button>',
    onAction: async (_act, _b, { close }) => {
      let how;
      try {
        how = await deliverFile(r.text, r.name);
      } catch (e) {
        console.error(e);
        return toast("Couldn't share the file. Try again.");
      }
      if (how === 'needs_tap') { // still refused: save it as a download instead
        browserDownload(new File([r.text], r.name, { type: 'application/octet-stream' }));
        how = 'downloaded';
      }
      if (!how) return;
      close();
      await recordExport(ctx);
      toast(doneText(how));
    },
  });
}

registerAction('export', (ctx) => exportFlow(ctx));

// History as a spreadsheet for viewing outside Petal. No encryption, so the share keeps its tap.
export async function csvFlow(ctx) {
  const name = csvFileName(ctx.todayIso);
  const text = historyCsv(ctx.state);
  let how;
  try {
    how = await deliverFile(text, name, { type: 'text/csv' });
    if (how === 'needs_tap') {
      browserDownload(new File([text], name, { type: 'text/csv' }));
      how = 'downloaded';
    }
  } catch (e) {
    console.error(e);
    return toast("Couldn't make the spreadsheet. Try again.");
  }
  if (how) toast(how === 'downloaded' ? 'Spreadsheet downloaded.' : 'Spreadsheet exported.');
}
registerAction('restore', (ctx) => restoreSheet(ctx));

// ---------- file + password form (verify and restore) ----------

// The password field shows unless the chosen file is an unprotected (CT0) backup; call
// wireFileForm(el) once the form is in the page.
export const filePasswordForm = (button) =>
  `<p class="hint">${FILE_HINT}</p>` +
  '<label class="lbl" for="bk-file">Backup file</label><input class="field file" id="bk-file" type="file">' +
  '<div class="bk-pw"><label class="lbl" for="bk-pw">Backup password</label>' +
  '<input class="field" id="bk-pw" type="password" autocomplete="current-password" placeholder="Password"></div>' +
  '<p class="hint bk-open" hidden>This backup has no password.</p>' +
  `<p class="err" role="alert" hidden></p><button class="btn block" data-act="open">${esc(button)}</button>`;

export function wireFileForm(el) {
  const input = el.querySelector('#bk-file');
  input?.addEventListener('change', async () => {
    const file = input.files?.[0];
    const locked = file ? needsPassword(await file.text()) : true;
    if (input.files?.[0] !== file) return; // another file was picked meanwhile
    el.querySelector('.bk-pw').hidden = !locked;
    el.querySelector('.bk-open').hidden = locked;
  });
}

async function readForm(el) {
  const file = el.querySelector('#bk-file').files?.[0];
  if (!file) return { error: 'Choose your backup file first.' };
  const text = await file.text();
  const password = needsPassword(text) ? el.querySelector('#bk-pw').value : '';
  if (needsPassword(text) && !password) return { error: 'Enter your backup password.' };
  return { text, password, fileName: file.name };
}

export function verifySheet(ctx) {
  if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
  const s = openSheet({
    title: 'Verify backup',
    body: '<p>Check that a backup opens and see what it holds. Nothing on this phone changes.</p>' +
      `<div class="bk-form">${filePasswordForm('Check backup')}</div><div class="bk-result" hidden></div>`,
    onAction: async (act, b, { el, close }) => {
      if (act === 'done') return close();
      if (act !== 'open') return;
      const input = await readForm(el);
      if (input.error) return showErr(el, input.error);
      showErr(el, null);
      const r = await busy(b, 'Checking…', () => openBackup(input.text, input.password));
      if (!r.ok) return showErr(el, r.message);
      el.querySelector('.bk-form').hidden = true;
      const out = el.querySelector('.bk-result');
      out.hidden = false;
      out.innerHTML = `<div class="okbox">${esc(verifyText(r.summary, summarizeState(ctx.state), { locked: r.locked }))}</div>` +
        `<p class="hint">Years in this backup: ${esc(yearsText(r.years))}</p><button class="btn block" data-act="done">Done</button>`;
    },
  });
  wireFileForm(s.el);
}

// Confirm step: names what will be replaced and the years the backup holds. Resolves true/false.
export function confirmReplace(text, opened) {
  return new Promise((resolve) => {
    let ok = false;
    openSheet({
      title: 'Replace data?',
      body: `<p>${esc(text)}</p><p class="hint">Years in the backup: <b>${esc(yearsText(opened.years))}</b></p>` +
        '<button class="btn block danger" data-act="yes">Replace with backup</button><button class="btn o block" data-act="no">Cancel</button>',
      onAction: (act, _b, { close }) => { ok = act === 'yes'; close(); },
      onClose: () => resolve(ok),
    });
  });
}

// Wires a file + password form inside `el` (a sheet or the onboarding restore step).
// onRestored(result) runs after the data and key are saved.
// After a restore this phone is always in manual mode. If the backup came from a phone using
// Petal Sync, offer to set it up here (install, Allow Deleting, test sync).
function offerShortcutSetup(ctx, restoredYears) {
  openSheet({
    title: 'Turn automatic backup back on?',
    body: `<p><b>Restored ${esc(restoredYears)}.</b></p>` + '<p>This backup came from a phone that used Petal Sync for calendar events and iCloud backups. ' +
      'Set it up on this phone to turn automatic backup back on. Until then, back up by exporting a file.</p>' +
      '<button class="btn block" data-act="setup">Turn automatic backup back on</button><button class="btn o block" data-act="later">Not now</button>',
    onAction: (act, _b, { close }) => {
      close();
      if (act === 'setup') startShortcutSetup(ctx.navigate);
    },
  });
}

export async function runRestore(ctx, el, button, { beforeConfirm = () => {}, onRestored }) {
  if (!backupsSupported()) return showErr(el, UNSUPPORTED_TEXT);
  const input = await readForm(el);
  if (input.error) return showErr(el, input.error);
  showErr(el, null);
  const r = await busy(button, 'Opening…', () => restoreFromFile({
    store: ctx.store, text: input.text, password: input.password, fileName: input.fileName,
    confirm: (text, opened) => { beforeConfirm(); return confirmReplace(text, opened); },
  }));
  if (r.error) return showErr(el, r.message);
  if (r.canceled) return;
  await ctx.commit(r.state, 'restore');
  onRestored(r);
}

// Before the first Petal Sync from this phone: it overwrites whatever backup.enc is in iCloud.
// Resolves 'send', 'restore' or null (canceled). Resolves 'send' at once when no confirm is needed.
export function confirmFirstSync(state) {
  if (!needsFirstSyncConfirm(state)) return Promise.resolve('send');
  return new Promise((resolve) => {
    let choice = null;
    openSheet({
      title: 'Replace iCloud backup?',
      body: `<p>${esc(FIRST_SYNC_WARNING)}</p><p class="hint">Used Petal before on another phone? Restore that backup first.</p>` +
        '<button class="btn block danger" data-act="send">Replace iCloud backup</button>' +
        '<button class="btn o block" data-act="restore">Restore from backup instead</button>',
      onAction: (act, _b, { close }) => { choice = act; close(); },
      onClose: () => resolve(choice),
    });
  });
}

export function restoreSheet(ctx, { offerShortcut = true } = {}) {
  if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
  const s = openSheet({
    title: 'Restore from backup',
    body: '<p>Load a backup onto this phone. You\'ll see what it holds before anything is replaced.</p>' + filePasswordForm('Open backup'),
    onAction: (act, b, { el, close }) => {
      if (act === 'open') {
        runRestore(ctx, el, b, {
          beforeConfirm: () => { el.style.visibility = 'hidden'; },
          onRestored: (r) => {
            close();
            if (offerShortcut && r.hadShortcut) offerShortcutSetup(ctx, yearsText(r.years));
            else toast(`Restored ${yearsText(r.years)}.`);
          },
        }).finally(() => { el.style.visibility = ''; });
      }
    },
  });
  wireFileForm(s.el);
  return s;
}

// ---------- change password ----------

export async function passwordSheet(ctx) {
  if (!backupsSupported()) return toast(UNSUPPORTED_TEXT);
  const hasKey = Boolean(await ctx.store.loadKey());
  const manual = syncModeOf(ctx.state) === 'manual';
  openSheet({
    title: 'Backup password',
    body: '<form class="pw-form" onsubmit="return false">' +
      USERNAME +
      (hasKey ? '<label class="lbl" for="pw-cur">Current password</label><input class="field" id="pw-cur" type="password" autocomplete="current-password">' : '') +
      '<label class="lbl" for="pw-new">New password</label><input class="field" id="pw-new" type="password" autocomplete="new-password" minlength="8">' +
      '<label class="lbl" for="pw-new2">New password again</label><input class="field" id="pw-new2" type="password" autocomplete="new-password">' +
      `<p class="hint">${esc(SAVE_IT)} Backups you made before keep the old password.</p>` +
      '<p class="err" role="alert" hidden></p><button class="btn block" data-act="save">Change password</button></form>',
    onAction: async (act, b, { el, close }) => {
      if (act !== 'save') return;
      const val = (id) => el.querySelector(id)?.value ?? '';
      const r = await busy(b, 'Encrypting…', () => changePassword({
        store: ctx.store, current: val('#pw-cur'), next: val('#pw-new'), confirm: val('#pw-new2'),
      }));
      if (r.error) return showErr(el, r.error);
      close();
      if (manual) {
        // Older files use the old password: clear the export date so the stale banner asks for a new one.
        await ctx.action('updateSync', ({ lastExportAt, ...rest }) => rest, 'settings');
        toast('Password changed. Export a new backup so it uses the new password.');
      } else {
        toast('Password changed. Sending a new backup…');
        await ctx.sync();
      }
    },
  });
}
