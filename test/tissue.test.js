import test from 'node:test';
import assert from 'node:assert/strict';
import { borderedPit, borders, cellTissue, fibrilWall, outline, pitPlaces } from '../src/tissue.js';

const cell = (at, o) => ({ at, wall: 0.05, rim: '#ffffff', inside: '#88aa44', floor: '#446622', ...o });
const bounds = (geometry) => { geometry.computeBoundingBox(); return geometry.boundingBox; };

test('deux cellules voisines partagent la même frontière, sans se chevaucher', () => {
  const left = [0, 0, 0.5], right = [1.2, 0, 0.7], [[, a]] = borders(left, [left, right]), [[, b]] = borders(right, [left, right]);
  assert.ok(Math.abs(a + b - 1.2) < 1e-9);
  assert.ok(a < b, 'la plus grande prend plus de place');
});

test('un contour arrondi ou épaissi reste à l’intérieur du contour vif', () => {
  const edges = [0, 1, 2, 3].map((i) => [i * Math.PI / 2, 1]), corner = Math.PI / 4;
  assert.ok(Math.abs(outline(edges, 0, 0, 40) - 1) < 1e-6);
  assert.ok(outline(edges, corner, 0, 6) < outline(edges, corner, 0, 60));
  assert.ok(outline(edges, 0, 0.2, 40) < 0.81);
});

test('un tissu est fini, reproductible, et ses cellules ne débordent pas l’une sur l’autre', () => {
  const ghosts = [[-1, 0, 0.5], [2, 0, 0.5], [0, 1, 0.5], [0, -1, 0.5], [1, 1, 0.5], [1, -1, 0.5]], build = () => cellTissue([cell([0, 0, 0.5]), cell([1, 0, 0.5])], ghosts, 3), g = build(), { position } = g.attributes, half = position.count / 2;
  assert.ok(position.array.every(Number.isFinite));
  assert.deepEqual(position.array, build().attributes.position.array);
  const xs = Array.from({ length: position.count }, (_, i) => position.getX(i));
  assert.ok(Math.max(...xs.slice(0, half)) < 0.505 && Math.min(...xs.slice(half)) > 0.495);
});

test('les ponctuations évitent les bourrelets de lignine', () => {
  const pitch = 2.6, places = pitPlaces(90, pitch, 0.31);
  assert.ok(places.length > 500);
  places.forEach(([a, y]) => { const turn = ((((y + 45) / pitch - a / (2 * Math.PI)) * 2 % 1) + 1) % 1; assert.ok(turn > 0.2 && turn < 0.8, `à ${turn} d'un bourrelet`); });
  assert.ok(bounds(borderedPit()).max.z > 0.05);
});

test('les fibrilles couvrent la paroi demandée', () => {
  const g = fibrilWall({ radius: 9, from: 0, sweep: 0.9, height: 10, count: 6 }), { min, max } = bounds(g);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(max.y - min.y > 8 && max.z > 7);
});
