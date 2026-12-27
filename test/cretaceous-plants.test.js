import test from 'node:test';
import assert from 'node:assert/strict';
import { araucaria, driftwood, fern, horsetail, palm } from '../src/cretaceous-plants.js';

const box = (geometry) => { geometry.computeBoundingBox(); return geometry.boundingBox; };

test('chaque plante est finie, colorée, et ses normales sont unitaires', () => {
  [fern(1), horsetail(1), palm(1), araucaria(1)].forEach(({ attributes: { position, normal, color }, index }) => {
    assert.ok([position, normal, color].every(({ array }) => array.every(Number.isFinite)) && position.count === color.count && index.count % 3 === 0);
    for (let i = 0; i < normal.count; i += 7) assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-4);
  });
});

test('les tailles sont plausibles, en mètres', () => {
  const height = (g) => box(g).max.y; const between = (v, low, high) => assert.ok(v > low && v < high, `${v}`);
  between(height(fern(2)), 0.3, 1.1); between(height(horsetail(2)), 0.9, 2.2); between(height(palm(2, 7)), 7, 10); between(height(araucaria(2, 16)), 15, 19);
  const log = box(driftwood(1)); between(log.max.x - log.min.x, 3.5, 5.5);
});

test('une plante est identique d’une ouverture à l’autre, et deux graines diffèrent', () => {
  assert.deepEqual(palm(3).attributes.position.array, palm(3).attributes.position.array);
  assert.notDeepEqual(palm(3).attributes.position.array, palm(4).attributes.position.array);
});
