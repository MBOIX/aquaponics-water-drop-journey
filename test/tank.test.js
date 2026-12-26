import test from 'node:test';
import assert from 'node:assert/strict';
import { boxLiner, tankLiner, tankProfile } from '../src/tank.js';
import { surfaceSize } from '../src/surfaces.js';

test('la paroi part du fond et monte sans jamais redescendre', () => {
  const heights = tankProfile(0.68, 0, 0.95).map(([, y]) => y);
  assert.equal(heights[0], 0);
  assert.ok(Math.abs(heights.at(-1) - 0.95) < 1e-9);
  heights.slice(1).forEach((y, i) => assert.ok(y > heights[i]));
});

test('une nervure avance vers l’intérieur, à sa hauteur seulement', () => {
  const plain = tankProfile(0.68, 0, 0.95), ribbed = tankProfile(0.68, 0, 0.95, [0.5]), gap = (at) => { const i = plain.findIndex(([, y]) => y >= at); return plain[i][0] - ribbed[i][0]; };
  assert.ok(gap(0.5) > 0.01);
  assert.equal(gap(0.3), 0);
});

test('la texture fait le tour de la cuve en un nombre entier de carreaux, et le fond touche la paroi', () => {
  const { wall, floor } = tankLiner(0.68, 0.42, 0.9), { uv } = wall.attributes, turns = Math.max(...Array.from({ length: uv.count }, (_, i) => uv.getX(i)));
  assert.ok(Math.abs(turns - Math.round(turns)) < 1e-6 && surfaceSize('polyethylene')[0] === 0.54);
  floor.computeBoundingBox(); wall.computeBoundingBox();
  assert.ok(Math.abs(floor.boundingBox.min.y - wall.boundingBox.min.y) < 1e-6);
});

test('le bac rectangulaire garde ses dimensions, sans trou ni sommet invalide', () => {
  const { wall } = boxLiner(1.05, 0.935, 0, 0.7, [0.2, 0.42]), { position } = wall.attributes; wall.computeBoundingBox();
  const { min, max } = wall.boundingBox;
  assert.ok(Array.from(position.array).every(Number.isFinite));
  [[max.x - min.x, 1.05], [max.z - min.z, 0.935], [max.y - min.y, 0.7]].forEach(([size, expected]) => assert.ok(Math.abs(size - expected) < 0.01, `${size} au lieu de ${expected}`));
  const columns = Array.from({ length: position.count }, (_, i) => position.getY(i)).filter((y) => y === position.getY(0)).length;
  [0, 1, 2].forEach((axis) => assert.ok(Math.abs(position.array[axis] - position.array[(columns - 1) * 3 + axis]) < 1e-6));
});
