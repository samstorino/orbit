// Small DOM helpers shared by every screen: escaping, icons, bottom sheets, toasts.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const P = {
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chev: '<path d="M9.5 6l6 6-6 6"/>',
  chevl: '<path d="M14.5 6l-6 6 6 6"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
  today: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.7 1.3A3.4 3.4 0 0 0 7 18.5z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  drop: '<path d="M12 3.5c3.5 4.4 6 7.8 6 10.7a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.7z"/>',
  share: '<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 12v7.5h14V12"/>',
};

export function icon(name, size = 24, sw = 1.8) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? ''}</svg>`;
}

// Bottom sheet. `body` is trusted HTML. Buttons with data-act call onAction(act, button, sheet).
// Returns { el, close }. Closing via the X, the dim area or close() calls onClose once.
export function openSheet({ title, body, full = false, onAction = () => {}, onClose = () => {} }) {
  const dim = document.createElement('div');
  dim.className = 'dim';
  const el = document.createElement('div');
  el.className = `sheet${full ? ' full' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="grab"></div><div class="sh-top"><button class="ib" data-close aria-label="Close">${icon('x')}</button>` +
    `<h2>${esc(title)}</h2><span class="side" style="width:44px"></span></div><div class="sh-body">${body}</div>`;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dim.remove();
    el.remove();
    onClose();
  };
  dim.addEventListener('click', close);
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return close();
    const b = e.target.closest('[data-act]');
    if (b) onAction(b.dataset.act, b, { el, close });
  });
  document.body.append(dim, el);
  el.querySelector('input:not(.vh)')?.focus(); // .vh: a visually hidden username field for iOS autofill
  return { el, close };
}

const showErr = (el, msg) => { el.querySelector('.err').textContent = msg; };

// Resolves to the chosen ISO date, or null. iOS's date wheel ignores `max`, so it is checked here.
// validate(iso) may return an error message to keep the sheet open.
export function pickDate({ title, text, max, label = 'Save', validate = () => null }) {
  return new Promise((resolve) => {
    let value = null;
    openSheet({
      title,
      body: `${text ? `<p>${esc(text)}</p>` : ''}<input class="field" type="date" ${max ? `max="${esc(max)}"` : ''} value="${esc(max ?? '')}">` +
        `<p class="err" role="alert"></p><button class="btn block" data-act="ok">${esc(label)}</button>`,
      onAction: (act, _b, { el, close }) => {
        const v = el.querySelector('input').value;
        if (act !== 'ok') return;
        if (!v) return showErr(el, 'Pick a date.');
        if (max && v > max) return showErr(el, "That's in the future. Pick today or an earlier day.");
        const problem = validate(v);
        if (problem) return showErr(el, problem);
        value = v;
        close();
      },
      onClose: () => resolve(value),
    });
  });
}

// Resolves to the password, or null if canceled. With confirm: true (any time a new key is derived
// from it) the password must be typed twice, so a typo can't silently change the backup password.
export function askPassword({ confirm = false, text } = {}) {
  return new Promise((resolve) => {
    let value = null;
    openSheet({
      title: 'Backup password',
      body: `<p>${esc(text ?? 'Enter your backup password.')}</p>` +
        '<input class="field" type="password" name="pw" autocomplete="current-password" placeholder="Password">' +
        (confirm ? '<input class="field" type="password" name="pw2" autocomplete="off" placeholder="Type it again" style="margin-top:8px">' : '') +
        '<p class="err" role="alert"></p><button class="btn block" data-act="ok">Continue</button>',
      onAction: (act, _b, { el, close }) => {
        if (act !== 'ok') return;
        const v = el.querySelector('[name=pw]').value;
        if (!v) return showErr(el, 'Enter your password.');
        if (confirm && v !== el.querySelector('[name=pw2]').value) return showErr(el, "The passwords don't match.");
        value = v;
        close();
      },
      onClose: () => resolve(value),
    });
  });
}

export function toast(text, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}
