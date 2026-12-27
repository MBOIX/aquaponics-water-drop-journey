import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LONGEST, cladding, layBoards, supports } from '../src/cladding.js';

const joints = (length, height, row) => layBoards(length, height).filter((b) => b.row === row && b.to < length).map((b) => b.to);

test('les joints d’un rang ne tombent jamais en face de ceux du rang voisin', () => {
  [6, 4, 4.4, 3.7].forEach((length) => [0, 1, 2, 3, 4].forEach((row) => {
    const [mine, next] = [joints(length, 0.78, row), joints(length, 0.78, row + 1)]; assert.equal(mine.length, 1);
    assert.ok(mine.every((a) => next.every((b) => Math.abs(a - b) >= 0.5)), `${length} m, rang ${row}`);
  }));
});

test('un rang sur deux reprend le même joint : c’est le quinconce', () => assert.deepEqual(joints(6, 0.78, 0), joints(6, 0.78, 2)));

test('chaque joint repose sur un appui, et aucune lame ne dépasse la longueur livrée', () => {
  [6, 4, 4.4, 3.7].forEach((length) => layBoards(length, 0.78).forEach(({ from, to }) => { assert.ok(supports(length).includes(from) && supports(length).includes(to)); assert.ok(to > from && to - from <= LONGEST); }));
});

test('les lames couvrent chaque rang d’un bord à l’autre ; une paroi courte n’a pas de joint', () => {
  [6, 4.4, 1.6, 0.28].forEach((length) => [0, 5].forEach((row) => { const mine = layBoards(length, 0.78).filter((b) => b.row === row); assert.ok(Math.abs(mine.reduce((sum, b) => sum + b.to - b.from, 0) - length) < 1e-9); }));
  assert.equal(layBoards(1.6, 0.78).length, 6);
});

test('la paroi garde ses dimensions, et les vis dépassent à peine du bois', () => {
  const wall = cladding(6, 0.78, 0.03, new THREE.MeshStandardMaterial()), size = new THREE.Box3().setFromObject(wall).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 6) < 1e-6 && Math.abs(size.y - 0.78) < 1e-6 && size.z < 0.032);
  assert.ok(wall.children.every((m) => m.castShadow && [...m.geometry.attributes.position.array].every(Number.isFinite)));
});
