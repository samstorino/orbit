import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragStart, dragMove, dragEnd, holdsScroll, DRAG_SLOP } from '../src/ui/sheet-drag.js';

const H = 600; // sheet height

test('dragStart: the grabber/header always can drag; the body only when scrolled to the top', () => {
  assert.equal(dragStart({ y: 100, t: 0, inHead: true, scrollTop: 80 }).armed, true);
  assert.equal(dragStart({ y: 100, t: 0, inHead: false, scrollTop: 0 }).armed, true);
  assert.equal(dragStart({ y: 100, t: 0, inHead: false, scrollTop: 1 }).armed, false);
});

test('dragMove: undecided inside the slop, then drags only for a mostly-downward move', () => {
  let g = dragStart({ y: 100, t: 0, inHead: false, scrollTop: 0 });
  g = dragMove(g, { dx: 2, y: 100 + DRAG_SLOP - 1, t: 10 });
  assert.equal(g.mode, null);
  g = dragMove(g, { dx: 2, y: 130, t: 20 });
  assert.equal(g.mode, 'drag');
  assert.equal(g.offset, 30);
  // upward past the start pins at 0 (the sheet never lifts off the bottom)
  g = dragMove(g, { dx: 2, y: 60, t: 30 });
  assert.equal(g.offset, 0);
});

test('dragMove: an upward or sideways first move leaves the gesture to scrolling', () => {
  const up = dragMove(dragStart({ y: 100, t: 0, inHead: false, scrollTop: 0 }), { dx: 0, y: 80, t: 10 });
  assert.equal(up.mode, 'scroll');
  const side = dragMove(dragStart({ y: 100, t: 0, inHead: true, scrollTop: 0 }), { dx: 40, y: 112, t: 10 });
  assert.equal(side.mode, 'scroll');
  // once scrolling, later downward movement doesn't start a drag
  assert.equal(dragMove(up, { dx: 0, y: 300, t: 40 }).mode, 'scroll');
  // a body touch while scrolled down never drags
  const scrolled = dragMove(dragStart({ y: 100, t: 0, inHead: false, scrollTop: 50 }), { dx: 0, y: 200, t: 10 });
  assert.equal(scrolled.mode, 'scroll');
});

test('dragEnd: past 25% of the height closes; less springs back', () => {
  const drag = (to, t) => dragMove(dragMove(dragStart({ y: 0, t: 0, inHead: true, scrollTop: 0 }), { dx: 0, y: 20, t: 1000 }), { dx: 0, y: to, t });
  assert.equal(dragEnd(drag(H * 0.25 + 1, 3000), H), 'close');
  assert.equal(dragEnd(drag(H * 0.2, 3000), H), 'back');
});

test('dragEnd: a quick downward flick closes even when short', () => {
  let g = dragStart({ y: 0, t: 0, inHead: true, scrollTop: 0 });
  g = dragMove(g, { dx: 0, y: 20, t: 20 });
  g = dragMove(g, { dx: 0, y: 70, t: 60 }); // 50 px in 40 ms
  assert.equal(dragEnd(g, H), 'close');
  // the same distance, then a pause before release: springs back
  let slow = dragMove(g, { dx: 0, y: 72, t: 400 });
  assert.equal(dragEnd(slow, H), 'back');
  // a flick back up doesn't close
  slow = dragMove(dragMove(g, { dx: 0, y: 140, t: 100 }), { dx: 0, y: 90, t: 120 });
  assert.equal(dragEnd(slow, H), 'back');
});

test('dragEnd: no drag means nothing to do', () => {
  assert.equal(dragEnd(dragStart({ y: 0, t: 0, inHead: false, scrollTop: 5 }), H), null);
  assert.equal(dragEnd(dragMove(dragStart({ y: 0, t: 0, inHead: true, scrollTop: 0 }), { dx: 0, y: -30, t: 5 }), H), null);
});

test('dragStart: a touch in a text field never arms a body drag (the header still can)', () => {
  assert.equal(dragStart({ y: 0, t: 0, inHead: false, scrollTop: 0, inField: true }).armed, false);
  assert.equal(dragStart({ y: 0, t: 0, inHead: true, scrollTop: 0, inField: true }).armed, true);
});

test('holdsScroll: an armed, undecided gesture moving down holds iOS scrolling even inside the slop', () => {
  const g = dragStart({ y: 100, t: 0, inHead: false, scrollTop: 0 });
  assert.equal(holdsScroll(g, { dx: 1, y: 103 }), true);
  assert.equal(holdsScroll(g, { dx: 3, y: 103 }), true); // dy >= |dx|
  assert.equal(holdsScroll(g, { dx: 5, y: 103 }), false); // sideways: the symptom rows scroll
  assert.equal(holdsScroll(g, { dx: 0, y: 97 }), false); // upward: the sheet scrolls
  assert.equal(holdsScroll(g, { dx: 0, y: 100 }), false); // no movement
  const scrolled = dragStart({ y: 100, t: 0, inHead: false, scrollTop: 40 });
  assert.equal(holdsScroll(scrolled, { dx: 0, y: 110 }), false);
  assert.equal(holdsScroll(dragMove(g, { dx: 0, y: 130, t: 10 }), { dx: 0, y: 140 }), true); // dragging
  assert.equal(holdsScroll(dragMove(g, { dx: 30, y: 102, t: 10 }), { dx: 0, y: 140 }), false); // decided: scroll
});
