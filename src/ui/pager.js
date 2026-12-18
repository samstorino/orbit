// Month paging for the Calendar (device feedback #7): the month follows the finger with the
// previous and next months alongside, and on release it snaps to a neighbor or springs back.
// settle() and rubberBand() are the pure gesture math (tested); attachPager() wires the DOM.
//
// Markup: viewport (.pager) > .track > .page.prev, .page.cur, .page.next. Only .cur is in the flow,
// so the viewport is as tall as the shown month; the neighbors sit to its left and right.

export const SNAP_MS = 250;
const EASE = 'cubic-bezier(.22, .8, .3, 1)';
const PAGE_AT = 0.3;   // release past 30% of the width pages
const FLICK = 0.35;    // px/ms: a quick flick pages from a short drag
const FLICK_MIN = 16;  // px: ...but not a twitch
const LOCK_AT = 10;    // px of movement before deciding horizontal (page) or vertical (scroll)

// Where a released drag goes: 'next' (finger moved left), 'prev' (right) or null (spring back).
// dx: drag distance, vx: release velocity in px/ms (same sign convention), width: page width.
export function settle({ dx, vx, width, canPrev, canNext }) {
  if (!dx) return null;
  const dir = dx < 0 ? 'next' : 'prev';
  if (!(dir === 'next' ? canNext : canPrev)) return null;
  const fast = Math.abs(vx) >= FLICK;
  const sameWay = Math.sign(vx) === Math.sign(dx);
  if (fast && !sameWay) return null; // flicked back toward the start
  if (fast && Math.abs(dx) >= FLICK_MIN) return dir;
  return Math.abs(dx) >= PAGE_AT * width ? dir : null;
}

// Past the first or last month the page moves less and less as the finger goes on (never more
// than about a third of the width).
export function rubberBand(dx, width) {
  if (!dx || !width) return 0;
  const r = (1 - 1 / ((Math.abs(dx) * 0.55) / width + 1)) * width * 0.6;
  return Math.sign(dx) * r;
}

// opts: { canPrev, canNext, onPage(dir) (called once the slide has ended), reduced () => bool }.
// Returns { go(dir) for the arrow buttons, destroy() }.
export function attachPager(viewport, { canPrev, canNext, onPage, reduced = () => false }) {
  const track = viewport.querySelector('.track');
  const page = (k) => track.querySelector(`.page.${k}`);
  let g = null;         // the gesture in progress
  let busy = false;     // a slide is running: ignore new input
  let swallowUntil = 0; // a drag just ended: the click it produces is not a tap
  let dead = false;     // destroyed (route changed): no pending slide may still act
  let pending = null;   // the running slide's { timer, onEnd }

  const heightOf = (k) => page(k)?.offsetHeight ?? 0;
  const place = (x, h, ms = 0) => {
    const t = ms ? `transform ${ms}ms ${EASE}, height ${ms}ms ${EASE}` : 'none';
    track.style.transition = t;
    viewport.style.transition = t;
    track.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
    viewport.style.height = h == null ? '' : `${h}px`;
  };
  // Runs fn once the slide ends (transitionend, or a timer in case it never fires).
  // destroy() cancels it, so a slide never navigates after the user has left the Calendar.
  const cancelPending = () => {
    if (!pending) return;
    clearTimeout(pending.timer);
    track.removeEventListener('transitionend', pending.onEnd);
    pending = null;
  };
  const after = (ms, fn) => {
    cancelPending();
    const end = () => { cancelPending(); if (!dead) fn(); };
    const onEnd = (e) => { if (e.target === track && e.propertyName === 'transform') end(); };
    track.addEventListener('transitionend', onEnd);
    pending = { timer: setTimeout(end, ms + 80), onEnd };
  };

  function slide(dir) {
    if (busy) return;
    const width = viewport.clientWidth;
    busy = true;
    if (reduced()) { onPage(dir); return; }
    const k = dir === 'next' ? 'next' : 'prev';
    place(dir === 'next' ? -width : width, heightOf(k), SNAP_MS);
    after(SNAP_MS, () => onPage(dir));
  }

  function springBack() {
    if (reduced()) { place(0, null); return; }
    busy = true;
    place(0, heightOf('cur'), SNAP_MS);
    after(SNAP_MS, () => { busy = false; place(0, null); });
  }

  const onStart = (e) => {
    if (busy) return;
    if (e.touches.length !== 1) {
      // A second finger mid-drag: give up the gesture and put the month back.
      const wasDragging = g?.lock === 'x';
      g = null;
      if (wasDragging) springBack();
      return;
    }
    const t = e.touches[0];
    g = { x0: t.clientX, y0: t.clientY, dx: 0, lock: null, width: viewport.clientWidth,
      h: { cur: heightOf('cur'), prev: heightOf('prev'), next: heightOf('next') }, samples: [[e.timeStamp, t.clientX]] };
  };
  const onMove = (e) => {
    if (!g) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
    if (!g.lock) {
      if (Math.abs(dx) < LOCK_AT && Math.abs(dy) < LOCK_AT) return;
      // An uncancelable move means iOS already started scrolling: let it scroll.
      g.lock = Math.abs(dx) > Math.abs(dy) && e.cancelable !== false ? 'x' : 'y';
    }
    if (g.lock !== 'x') return; // vertical: the page scrolls as usual
    e.preventDefault();
    g.dx = dx;
    g.samples.push([e.timeStamp, t.clientX]);
    while (g.samples.length > 1 && e.timeStamp - g.samples[0][0] > 100) g.samples.shift();
    const k = dx < 0 ? 'next' : 'prev';
    const open = k === 'next' ? canNext : canPrev;
    const x = open ? Math.max(-g.width, Math.min(g.width, dx)) : rubberBand(dx, g.width);
    // The height moves toward the neighbor's as it slides in (months have 4 to 6 weeks).
    const f = open ? Math.min(1, Math.abs(x) / g.width) : 0;
    place(x, g.h.cur + (g.h[k] - g.h.cur) * f);
  };
  const onEnd = (e) => {
    if (!g) return;
    const gest = g;
    g = null;
    if (gest.lock !== 'x') return;
    if (e.touches?.length > 0) { springBack(); return; } // another finger still down: not a release
    swallowUntil = (e.timeStamp || 0) + 400;
    // Release velocity over the last 100 ms, counting the release itself: a finger held still before
    // lifting is not a flick.
    const lastX = e.changedTouches?.[0]?.clientX ?? gest.samples[gest.samples.length - 1][1];
    const samples = [...gest.samples, [e.timeStamp, lastX]].filter(([t]) => e.timeStamp - t <= 100);
    const [t0, x0] = samples[0], [t1, x1] = samples[samples.length - 1];
    const vx = samples.length > 1 && t1 > t0 ? (x1 - x0) / (t1 - t0) : 0;
    const dir = e.type === 'touchcancel' ? null : settle({ dx: gest.dx, vx, width: gest.width, canPrev, canNext });
    if (dir) slide(dir);
    else springBack();
  };
  // The click a drag ends with must not select a day (or mark one in edit mode).
  const onClick = (e) => {
    if (busy || e.timeStamp < swallowUntil) { e.stopPropagation(); e.preventDefault(); }
  };

  viewport.addEventListener('touchstart', onStart, { passive: true });
  viewport.addEventListener('touchmove', onMove, { passive: false });
  viewport.addEventListener('touchend', onEnd);
  viewport.addEventListener('touchcancel', onEnd);
  viewport.addEventListener('click', onClick, true);
  return {
    go: (dir) => { if ((dir === 'next' ? canNext : canPrev)) slide(dir); },
    destroy() {
      dead = true;
      cancelPending();
      viewport.removeEventListener('touchstart', onStart);
      viewport.removeEventListener('touchmove', onMove);
      viewport.removeEventListener('touchend', onEnd);
      viewport.removeEventListener('touchcancel', onEnd);
      viewport.removeEventListener('click', onClick, true);
    },
  };
}
