import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canElementScrollInDirection,
  shouldBlockKeyScroll,
  type ScrollContainerMetrics,
} from './scrollLock';

function makeMetrics(overrides: Partial<ScrollContainerMetrics> = {}): ScrollContainerMetrics {
  return {
    scrollTop: 0,
    scrollHeight: 600,
    clientHeight: 300,
    scrollLeft: 0,
    scrollWidth: 400,
    clientWidth: 400,
    overflowY: 'auto',
    overflowX: 'hidden',
    ...overrides,
  };
}

test('canElementScrollInDirection allows scroll inside overflow container and blocks at edges', () => {
  // At top edge: can scroll down, cannot scroll up (prevents scroll chaining to background)
  const atTop = makeMetrics({ scrollTop: 0 });
  assert.equal(canElementScrollInDirection(atTop, 40), true);
  assert.equal(canElementScrollInDirection(atTop, -40), false);

  // In the middle: can scroll both ways
  const inMiddle = makeMetrics({ scrollTop: 150 });
  assert.equal(canElementScrollInDirection(inMiddle, 40), true);
  assert.equal(canElementScrollInDirection(inMiddle, -40), true);

  // At bottom edge: can scroll up, cannot scroll down
  const atBottom = makeMetrics({ scrollTop: 300 });
  assert.equal(canElementScrollInDirection(atBottom, 40), false);
  assert.equal(canElementScrollInDirection(atBottom, -40), true);

  // Non-scrollable container (overflow visible or content fits)
  assert.equal(canElementScrollInDirection(makeMetrics({ overflowY: 'visible' }), 40), false);
  assert.equal(canElementScrollInDirection(makeMetrics({ scrollHeight: 300 }), 40), false);
});

test('shouldBlockKeyScroll blocks background scroll keys while preserving inputs, buttons, and dialog scrolling', () => {
  // Outside dialog: block all scroll keys
  assert.equal(
    shouldBlockKeyScroll({
      key: 'PageDown',
      targetInDialog: false,
      targetIsEditable: false,
      targetIsInteractiveButton: false,
      targetInScrollableInsideDialog: false,
    }),
    true
  );

  // Inside editable input: never block
  assert.equal(
    shouldBlockKeyScroll({
      key: ' ',
      targetInDialog: true,
      targetIsEditable: true,
      targetIsInteractiveButton: false,
      targetInScrollableInsideDialog: false,
    }),
    false
  );

  // Focused button inside dialog: allow Space to click button, block PageDown
  assert.equal(
    shouldBlockKeyScroll({
      key: ' ',
      targetInDialog: true,
      targetIsEditable: false,
      targetIsInteractiveButton: true,
      targetInScrollableInsideDialog: false,
    }),
    false
  );
  assert.equal(
    shouldBlockKeyScroll({
      key: 'PageDown',
      targetInDialog: true,
      targetIsEditable: false,
      targetIsInteractiveButton: true,
      targetInScrollableInsideDialog: false,
    }),
    true
  );

  // Inside scrollable dialog pane: allow scroll keys
  assert.equal(
    shouldBlockKeyScroll({
      key: 'ArrowDown',
      targetInDialog: true,
      targetIsEditable: false,
      targetIsInteractiveButton: false,
      targetInScrollableInsideDialog: true,
    }),
    false
  );
});
