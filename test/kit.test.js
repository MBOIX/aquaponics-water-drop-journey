import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { treeGeometry } from '../src/plants.js';
import { castShadows, grain, protein } from '../src/kit.js';

const finite = (geometry) => geometry.attributes.position.array.every(Number.isFinite);

test('un grain de sable est fini, déterministe et raboté par rapport au galet', () => {
  const first = grain(3), second = grain(3);
  first.computeBoundingSphere();
  assert.ok(finite(first));
  assert.deepEqual(first.attributes.position.array, second.attributes.position.array);
  assert.ok(first.boundingSphere.radius < 1.2);
});

test('une protéine compte autant de sous-unités que demandé et laisse le pore libre', () => {
  const channel = protein({ units: 4, radius: 1.6, height: 3 });
  assert.equal(channel.children.length, 4);
  channel.children.forEach((unit) => assert.ok(Math.hypot(unit.position.x, unit.position.z) > 1));
});

test('seuls les objets opaques et éclairés projettent une ombre ; un corps qui nage n’en reçoit pas', () => {
  const scene = new THREE.Scene(), geometry = new THREE.BoxGeometry(), mesh = (o) => new THREE.Mesh(geometry, new THREE.MeshStandardMaterial(o));
  const solid = mesh({}), glass = mesh({ transparent: true }), swimmer = mesh({}); swimmer.material.defines = { F_SWIM: 1 };
  scene.add(solid, glass, swimmer);
  castShadows(scene);
  assert.deepEqual([solid, glass, swimmer].map((m) => [m.castShadow, m.receiveShadow]), [[true, true], [false, false], [true, false]]);
});

test('un arbre de paysage est fini, teinté, et reste dans son gabarit d’une unité', () => {
  const tree = treeGeometry(2, 60, 0.1);
  tree.computeBoundingBox();
  assert.ok(finite(tree) && tree.attributes.color.count === tree.attributes.position.count);
  assert.ok(tree.boundingBox.min.y > -0.1 && tree.boundingBox.max.y < 1.25);
});
