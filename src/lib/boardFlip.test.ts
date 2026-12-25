import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeFlipIn,
  completeFlipOut,
  createInitialFlipState,
  FLIP_IN_MS,
  FLIP_OUT_MS,
  FLIP_TOTAL_MS,
  requestFlipTransition,
} from './boardFlip';

test('board flip timing adds up to 750ms cinematic duration', () => {
  assert.equal(FLIP_OUT_MS, 350);
  assert.equal(FLIP_IN_MS, 400);
  assert.equal(FLIP_TOTAL_MS, 750);
});

test('requestFlipTransition runs idle -> out -> in -> idle cleanly', () => {
  const s0 = createInitialFlipState(false);

  const noop = requestFlipTransition(s0, false, false);
  assert.equal(noop.action, 'none');
  assert.deepEqual(noop.next, s0);

  const start = requestFlipTransition(s0, true, false);
  assert.equal(start.action, 'start-out');
  assert.equal(start.next.phase, 'out');
  assert.equal(start.next.displayFlipped, false);
  assert.equal(start.next.pendingTarget, true);

  const mid = completeFlipOut(start.next, true);
  assert.equal(mid.phase, 'in');
  assert.equal(mid.displayFlipped, true);
  assert.equal(mid.pendingTarget, null);

  const done = completeFlipIn(mid, true);
  assert.equal(done.restartOut, false);
  assert.equal(done.next.phase, 'idle');
  assert.equal(done.next.displayFlipped, true);
});

test('reducedMotion swaps immediately without 3D phases', () => {
  const s0 = createInitialFlipState(false);
  const res = requestFlipTransition(s0, true, true);
  assert.equal(res.action, 'instant');
  assert.equal(res.next.phase, 'idle');
  assert.equal(res.next.displayFlipped, true);
});

test('rapid target change during out applies latest orientation at midpoint', () => {
  const s0 = createInitialFlipState(false);
  const start = requestFlipTransition(s0, true, false);
  const reverted = requestFlipTransition(start.next, false, false);
  assert.equal(reverted.action, 'none');
  assert.equal(reverted.next.pendingTarget, false);

  const mid = completeFlipOut(reverted.next, false);
  assert.equal(mid.displayFlipped, false);
  assert.equal(mid.phase, 'in');

  const end = completeFlipIn(mid, false);
  assert.equal(end.restartOut, false);
  assert.equal(end.next.displayFlipped, false);
});

test('target change during in restarts flip cleanly so final orientation matches', () => {
  const s0 = createInitialFlipState(false);
  const start = requestFlipTransition(s0, true, false);
  const mid = completeFlipOut(start.next, true);
  const queued = requestFlipTransition(mid, false, false);
  assert.equal(queued.next.pendingTarget, false);

  const end = completeFlipIn(queued.next, false);
  assert.equal(end.restartOut, true);
  assert.equal(end.next.phase, 'out');
  assert.equal(end.next.displayFlipped, true);
  assert.equal(end.next.pendingTarget, false);

  const mid2 = completeFlipOut(end.next, false);
  assert.equal(mid2.displayFlipped, false);
  const finalEnd = completeFlipIn(mid2, false);
  assert.equal(finalEnd.restartOut, false);
  assert.equal(finalEnd.next.phase, 'idle');
  assert.equal(finalEnd.next.displayFlipped, false);
});
