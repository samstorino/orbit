// Swipe-down-to-dismiss for bottom sheets: the gesture as plain data, so it can be tested without a
// DOM (dom.js wires it to touch events). A gesture starts armed when it begins on the grabber/header,
// or on the body while the sheet is scrolled to the top. Its first clear move decides: mostly
// downward → 'drag' (the sheet follows the finger), anything else → 'scroll' (left to the browser).

export const DRAG_SLOP = 8;        // px before a direction is decided
export const CLOSE_FRACTION = 0.25; // of the sheet's height
export const FLICK_SPEED = 0.5;    // px/ms downward at release

// inField: the touch began in a text field (the note), which keeps its own touch behavior.
export const dragStart = ({ y, t, inHead, scrollTop, inField = false }) => ({
  armed: inHead || (scrollTop <= 0 && !inField), mode: null, y0: y, y, t, vy: 0, offset: 0,
});

// Whether this touchmove must be preventDefault()ed. iOS commits to scrolling (or rubber-banding)
// on the first moves, inside the slop, so an armed gesture heading down (dy > 0, dy >= |dx|) holds
// scrolling from the start. Sideways moves (the symptom rows) and upward ones are left alone.
export function holdsScroll(g, { dx, y }) {
  if (g.mode === 'drag') return true;
  if (g.mode || !g.armed) return false;
  const dy = y - g.y0;
  return dy > 0 && dy >= Math.abs(dx);
}

export function dragMove(g, { dx, y, t }) {
  if (g.mode === 'scroll') return g;
  const dy = y - g.y0;
  let { mode } = g;
  if (!mode) {
    if (Math.abs(dy) < DRAG_SLOP && Math.abs(dx) < DRAG_SLOP) return g;
    mode = g.armed && dy > 0 && dy > Math.abs(dx) ? 'drag' : 'scroll';
    if (mode === 'scroll') return { ...g, mode };
  }
  const vy = t > g.t ? (y - g.y) / (t - g.t) : g.vy;
  return { ...g, mode, y, t, vy, offset: Math.max(0, dy) };
}

// 'close' | 'back' (spring back) | null (it was never a drag).
export function dragEnd(g, height) {
  if (g.mode !== 'drag') return null;
  if (g.offset > height * CLOSE_FRACTION) return 'close';
  if (g.offset > 0 && g.vy > FLICK_SPEED) return 'close';
  return 'back';
}
