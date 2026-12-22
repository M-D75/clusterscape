import assert from 'node:assert/strict';
import test from 'node:test';
import {advanceResourceFill, resourceFill, RESOURCE_TRANSITION_SECONDS as duration} from './resource-fill';

test('both rising and falling fills reach the target smoothly in finite time', () => {
  for (const [start, target] of [[0, .5], [1, 0]]) {
    const fill = resourceFill(start);
    advanceResourceFill(fill, target, duration / 2);
    assert.equal(fill.value, start);
    advanceResourceFill(fill, target, duration / 2);
    assert.equal(fill.value, (target + start) / 2);
    advanceResourceFill(fill, target, duration / 2);
    assert.equal(fill.value, target);
    assert.equal(advanceResourceFill(fill, target, duration), false);
  }
});

test('a new sample reverses cleanly from the displayed value', () => {
  const fill = resourceFill(0);
  advanceResourceFill(fill, 1, 0);
  advanceResourceFill(fill, 1, duration / 2);
  assert.equal(fill.value, .5);
  advanceResourceFill(fill, 0, duration / 2);
  assert.equal(fill.value, .5);
  advanceResourceFill(fill, 0, duration / 2);
  assert.equal(fill.value, .25);
});

test('unknown, initial data and reduced motion or replay are immediate', () => {
  const fill = resourceFill(null);
  assert.equal(advanceResourceFill(fill, .6, 0), true);
  assert.equal(fill.value, .6);
  assert.equal(advanceResourceFill(fill, null, 0), true);
  assert.equal(fill.value, null);
  advanceResourceFill(fill, 0, 0);
  advanceResourceFill(fill, 1, 0);
  advanceResourceFill(fill, .5, 0, true);
  assert.equal(fill.value, .5);
  assert.equal(fill.target, .5);
});
