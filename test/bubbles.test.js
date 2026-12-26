import test from 'node:test';
import assert from 'node:assert/strict';
import { bubblePlume } from '../src/bubbles.js';

const options = { count: 500, radius: 1.15, hose: 0.1, rise: 5.8, duration: 2.5, seed: 5 };

test('chaque bulle naît sur la moitié haute du tuyau', () => {
  const { position } = bubblePlume(options).geometry.attributes; assert.equal(position.count, options.count);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], fromAxis = Math.hypot(Math.hypot(x, z) - options.radius, y);
    assert.ok(Math.abs(fromAxis - options.hose) < 1e-5); assert.ok(y > 0);
  }
});

test('le même panache est rendu à chaque lecture', () => {
  const [first, second] = [bubblePlume(options), bubblePlume(options)].map((plume) => plume.geometry.attributes.position.array);
  assert.deepEqual(first, second);
});
