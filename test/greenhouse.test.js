import test from 'node:test';
import assert from 'node:assert/strict';
import { FILTERS, BIOFILTERS, BIOFILTER, BUCKETS, TROUGH, SAND, SUMP, TANKS, TANK, PUMP, LOOP, BRANCHES } from '../src/scenes/serre-plan.js';
import { pipeline } from '../src/scenes/serre-equipement.js';
import { tomato, TOMATOES } from '../src/plants.js';

const box = (x, z, width, depth) => ({ x0: x - width / 2, x1: x + width / 2, z0: z - depth / 2, z1: z + depth / 2 });
const indoors = [...FILTERS.map(([x, z]) => box(x, z, 0.57, 0.57)), ...BIOFILTERS.map(([x, z]) => box(x, z, BIOFILTER.width, BIOFILTER.depth)), ...[TROUGH, SAND, SUMP].map((e) => box(e.x, e.z, e.width, e.depth))];

test('l’équipement tient dans les 6 × 4 m sans se chevaucher', () => {
  indoors.forEach((e) => assert.ok(e.x0 > -3 && e.x1 < 3 && e.z0 > -2 && e.z1 < 2, JSON.stringify(e)));
  indoors.forEach((a, i) => indoors.slice(i + 1).forEach((b) => assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `${JSON.stringify(a)} / ${JSON.stringify(b)}`)));
});

test('le plan compte deux cuves dehors, douze seaux et 3 m² de sable au plus', () => {
  assert.equal(BUCKETS.length, 12);
  TANKS.forEach(([, z]) => assert.ok(z + TANK.insulated < -2));
  assert.ok(SAND.width * SAND.depth > 2.6 && SAND.width * SAND.depth <= 3);
});

test('l’eau descend par gravité des cuves jusqu’à la pompe', () => {
  const heights = LOOP.slice(0, LOOP.indexOf(PUMP) + 1).map(([, y]) => y);
  assert.ok(heights.length > 10);
  heights.slice(1).forEach((y, i) => assert.ok(y <= heights[i], `remontée au point ${i + 1}`));
});

test('un tuyau relie ses extrémités malgré ses coudes arrondis', () => {
  [LOOP, ...BRANCHES.map((b) => b.points)].forEach((points) => {
    const curve = pipeline(points), ends = [curve.getPointAt(0), curve.getPointAt(1)].map((p) => p.toArray());
    ends.forEach((end, i) => end.forEach((v, axis) => assert.ok(Math.abs(v - points.at(i ? -1 : 0)[axis]) < 1e-6)));
  });
});

test('deux plants de tomate de même variété diffèrent, et un plant est reproductible', () => {
  const fruits = (seed) => { const mesh = tomato(1.4, seed, TOMATOES[0]).children.at(-1).children[1]; return [mesh.count, ...mesh.instanceMatrix.array.slice(0, 16)]; };
  assert.deepEqual(fruits(4), fruits(4));
  assert.notDeepEqual(fruits(4), fruits(5));
});
