import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COVALENT, iceLattice, latticeParts } from '../src/lattice.js';

const near = (a, b, tolerance = 1e-6) => Math.abs(a - b) < tolerance, count = (list, key) => list.reduce((sums, item) => sums.set(item[key], (sums.get(item[key]) ?? 0) + 1), new Map());

test('chaque molécule porte exactement deux hydrogènes, à 0,96 Å pour 2,76 Å entre oxygènes', () => {
  const { oxygens, hydrogens } = iceLattice({ bond: 1.12 }), carried = count(hydrogens, 'donor');
  assert.equal(hydrogens.length, oxygens.length * 2);
  oxygens.forEach((_, i) => assert.equal(carried.get(i), 2));
  hydrogens.forEach(({ donor, position }) => assert.ok(near(position.distanceTo(oxygens[donor]), 1.12 * COVALENT)));
});

test('une liaison ne porte qu’un hydrogène, et aucune molécule n’en reçoit plus de deux', () => {
  const { links } = iceLattice(), pairs = links.map(({ donor, acceptor }) => [donor, acceptor].sort((a, b) => a - b).join('-'));
  assert.equal(new Set(pairs).size, links.length);
  count(links, 'acceptor').forEach((received) => assert.ok(received <= 2));
});

test('au cœur du cristal, quatre voisines en tétraèdre', () => {
  const { oxygens } = iceLattice(), heart = oxygens.reduce((a, b) => (a.length() < b.length() ? a : b)), arms = oxygens.filter((p) => p !== heart && near(p.distanceTo(heart), 1, 0.01)).map((p) => p.clone().sub(heart));
  assert.equal(arms.length, 4);
  arms.forEach((a, i) => arms.slice(i + 1).forEach((b) => assert.ok(near(THREE.MathUtils.radToDeg(a.angleTo(b)), 109.47, 0.5))));
});

test('le désordre des hydrogènes dépend du tirage, pas la place des oxygènes', () => {
  const [one, same, other] = [3, 3, 4].map((seed) => iceLattice({ seed })), places = ({ hydrogens }) => hydrogens.map(({ position }) => position.toArray());
  assert.deepEqual(places(one), places(same)); assert.notDeepEqual(places(one), places(other)); assert.deepEqual(one.oxygens, other.oxygens);
});

test('les tirets d’une liaison hydrogène restent entre l’hydrogène et l’oxygène receveur', () => {
  const lattice = iceLattice(), { dashes: [total, place], covalent } = latticeParts(lattice);
  assert.equal(total % lattice.links.length, 0); assert.equal(covalent[0], lattice.hydrogens.length);
  for (let i = 0; i < total; i++) { const d = new THREE.Object3D(), { from } = lattice.links[Math.floor(i / (total / lattice.links.length))]; place(d, i); const middle = d.position.distanceTo(from); assert.ok(middle - d.scale.y / 2 > COVALENT && middle + d.scale.y / 2 < 0.8); }
});
