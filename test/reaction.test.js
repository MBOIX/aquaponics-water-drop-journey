import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { trackAt, waterPose, reaction, facing } from '../src/reaction.js';

test('un atome attend entre deux déplacements et reste sur ses poses extrêmes', () => {
  const keys = [[0.2, [0, 0, 0]], [0.4, [2, 0, 0]], [0.6, [2, 0, 0]]];
  assert.deepEqual([0, 0.3, 0.5, 1].map((p) => Math.round(trackAt(keys, p).x * 1e6) / 1e6), [0, 1, 2, 2]);
});

test('une molécule d’eau garde ses longueurs de liaison et son angle', () => {
  const [o, a, b] = waterPose([1, 2, 3], 40).map((p) => new THREE.Vector3(...p));
  const angle = THREE.MathUtils.radToDeg(a.clone().sub(o).angleTo(b.clone().sub(o)));
  assert.ok(Math.abs(a.distanceTo(o) - b.distanceTo(o)) < 1e-9);
  assert.ok(Math.abs(angle - 104) < 1, `${angle}°`);
});

test('une réaction conserve ses atomes : seules les liaisons changent', () => {
  const parent = new THREE.Group();
  const { nodes, links, update } = reaction(parent, { atoms: { n: ['N', [[0, [0, 0, 0]]]], h: ['H', [[0, [1, 0, 0]], [1, [2, 0, 0]]]], o: ['O', [[0, [3, 0, 0]]]] }, bonds: [['n', 'h', 0, 0.5], ['o', 'h', 0.5]] });
  const state = (p) => { update(p); return [Object.values(nodes).every((n) => n.visible), ...links.map((l) => l.mesh.visible)]; };
  assert.deepEqual(state(0.2), [true, true, false]);
  assert.deepEqual(state(0.8), [true, false, true]);
});

test('l’eau tourne son oxygène vers un cation et un hydrogène vers un anion', () => {
  const ion = new THREE.Vector3(-1, 0.4, 0.2).normalize(), hydrogens = [[0.46, 0.36, 0], [-0.46, 0.36, 0]];
  const towards = (pole) => hydrogens.map((h) => new THREE.Vector3(...h).normalize().applyQuaternion(facing(ion, pole)).dot(ion));
  assert.ok(towards('O').every((cosine) => cosine < 0));
  assert.ok(Math.max(...towards('H')) > 0.999);
});
