// Small DOM helpers shared by every screen: escaping, icons, bottom sheets, toasts.
import { dragStart, dragMove, dragEnd, holdsScroll } from './sheet-drag.js';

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

// Background scroll lock while any sheet is open (counted: sheets can stack). iOS ignores
// overflow:hidden on body for touch scrolling, so the body is pinned with position:fixed at the
// current offset and the scroll position is restored when the last sheet closes.
let locks = 0;
let lockedY = 0;
function lockScroll() {
  if (locks++) return;
  lockedY = window.scrollY;
  const b = document.body.style;
  Object.assign(b, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0', width: '100%' });
}
function unlockScroll() {
  if (--locks > 0) return;
  locks = 0;
  const b = document.body.style;
  Object.assign(b, { position: '', top: '', left: '', right: '', width: '' });
  window.scrollTo(0, lockedY);
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const SPRING = 'transform .28s cubic-bezier(.2, .9, .3, 1)';

// Swipe down on the grabber/header, or on the body while it's scrolled to the top, to close
// (sheet-drag.js decides). Uses touch events: only a non-passive touchmove can stop iOS from
// scrolling while the sheet follows the finger.
function wireDrag(el, dim, requestClose) {
  let g = null;
  const setY = (y, anim) => {
    el.style.transition = anim && !reducedMotion() ? SPRING : 'none';
    el.style.transform = y ? `translateY(${y}px)` : '';
    dim.style.transition = el.style.transition.replace('transform', 'opacity');
    dim.style.opacity = y ? String(Math.max(0, 1 - y / el.offsetHeight)) : '';
  };
  el.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { g = null; return; }
    const t = e.touches[0];
    g = dragStart({
      y: t.clientY, t: e.timeStamp, scrollTop: el.scrollTop,
      inHead: Boolean(e.target.closest('.grab, .sh-top')), inField: Boolean(e.target.closest('input, textarea, select')),
    });
    g.x0 = t.clientX;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const x0 = g.x0, dx = t.clientX - x0;
    if (holdsScroll(g, { dx, y: t.clientY })) e.preventDefault();
    g = { ...dragMove(g, { dx, y: t.clientY, t: e.timeStamp }), x0 };
    if (g.mode === 'drag') setY(g.offset, false);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const r = dragEnd(g, el.offsetHeight);
    g = null;
    if (r === 'close') {
      requestClose({
        slide: (done) => {
          if (reducedMotion()) return done();
          setY(el.offsetHeight, true);
          setTimeout(done, 200);
        },
        keep: () => setY(0, true), // "Keep editing": spring back
      });
    } else if (r === 'back') setY(0, true);
  };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}

// Bottom sheet. `body` is trusted HTML. Buttons with data-act call onAction(act, button, sheet).
// Returns { el, close }. Closing via the X, the dim area, a swipe down or close() calls onClose once.
// canClose (optional): asked before the X, the dim area or a swipe closes the sheet (not close());
// resolves to false to keep it open, e.g. after "Discard changes?" → Keep editing.
export function openSheet({ title, body, full = false, onAction = () => {}, onClose = () => {}, canClose = null }) {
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
    unlockScroll();
    onClose();
  };
  // The user's own ways out (X, dim, swipe) all go through here, so they behave the same.
  let asking = false;
  const requestClose = async ({ slide = (done) => done(), keep = () => {} } = {}) => {
    if (closed || asking) return;
    if (canClose) {
      asking = true;
      const ok = await canClose();
      asking = false;
      if (!ok) return keep();
    }
    slide(close);
  };
  dim.addEventListener('click', () => requestClose());
  // Touches on the dim area never scroll the page behind.
  dim.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return requestClose();
    const b = e.target.closest('[data-act]');
    if (b) onAction(b.dataset.act, b, { el, close });
  });
  wireDrag(el, dim, requestClose);
  lockScroll();
  document.body.append(dim, el);
  el.querySelector('input:not(.vh)')?.focus(); // .vh: a visually hidden username field for iOS autofill
  return { el, close };
}

// "Discard changes?" for a sheet with unsaved edits. Resolves to true to discard.
export function confirmDiscard() {
  return new Promise((resolve) => {
    let discard = false;
    openSheet({
      title: 'Discard changes?',
      body: "<p>Your changes to this day haven't been applied.</p>" +
        '<button class="btn danger block" data-act="discard">Discard</button><button class="btn o block" data-act="keep">Keep editing</button>',
      onAction: (act, _b, { close }) => { discard = act === 'discard'; close(); },
      onClose: () => resolve(discard),
    });
  });
}

const showErr = (el, msg) => { el.querySelector('.err').textContent = msg; };

// Resolves to the chosen ISO date, or null. iOS's date wheel ignores `max`, so it is checked here.
// validate(iso) may return an error message to keep the sheet open.
// value: the date shown at first (default max); min: the earliest date allowed.
export function pickDate({ title, text, max, min, value: initial, label = 'Save', validate = () => null }) {
  return new Promise((resolve) => {
    let value = null;
    openSheet({
      title,
      body: `${text ? `<p>${esc(text)}</p>` : ''}<input class="field" type="date" ${min ? `min="${esc(min)}" ` : ''}${max ? `max="${esc(max)}"` : ''} value="${esc(initial ?? max ?? '')}">` +
        `<p class="err" role="alert"></p><button class="btn block" data-act="ok">${esc(label)}</button>`,
      onAction: (act, _b, { el, close }) => {
        const v = el.querySelector('input').value;
        if (act !== 'ok') return;
        if (!v) return showErr(el, 'Pick a date.');
        const problem = validate(v); // first: it knows what a date past max means here
        if (problem) return showErr(el, problem);
        if (max && v > max) return showErr(el, "That's in the future. Pick today or an earlier day.");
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
