import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { limb, mesh } from '../src/implicit.js';
import { sauropodGeometry, sauropod } from '../src/sauropod.js';

/** Nombre d'arêtes bordant un trou : zéro pour une surface fermée. */
function openEdges({ index: { array } }) {
  const uses = new Map(); for (let i = 0; i < array.length; i += 3) [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const key = [array[i + a], array[i + b]].sort((p, q) => p - q).join('-'); uses.set(key, (uses.get(key) ?? 0) + 1); });
  return [...uses.values()].filter((n) => n % 2).length;
}

test('un volume maillé est fermé, à la bonne taille et tourné vers l’extérieur', () => {
  const center = [0.013, 0.027, 0.041], ball = mesh({ parts: [{ limbs: [limb(center, 1, center, 1)] }] }, [-1.5, -1.5, -1.5], [1.5, 1.5, 1.5], 0.1), p = ball.attributes.position, n = ball.attributes.normal;
  assert.equal(openEdges(ball), 0);
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).sub(new THREE.Vector3(...center)); assert.ok(Math.abs(v.length() - 1) < 0.03); assert.ok(v.dot(new THREE.Vector3().fromBufferAttribute(n, i)) > 0.8); }
});

test('une patte fondue dans un corps ne laisse aucun trou', () => {
  const joined = mesh({ parts: [{ limbs: [limb([-1, 2, 0], 0.8, [1, 2, 0], 0.8)] }, { limbs: [limb([0, 2, 0.4], 0.5, [0, 0.2, 0.5], 0.3)], soft: 0.5, floor: 0 }] }, [-2.2, -0.4, -1.3], [2.2, 3.2, 1.3], 0.1);
  assert.equal(openEdges(joined), 0); joined.computeBoundingBox(); assert.ok(Math.abs(joined.boundingBox.min.y) < 0.06, 'plante du pied à plat');
});

test('le sauropode suit le terrain, boit à la surface et reste fini', () => {
  const slope = (x) => x * -0.05, { skin, eyes, muzzle } = sauropodGeometry('drinking', slope, -0.6);
  [skin, eyes].forEach((g) => { assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.equal(g.morphAttributes.position.length, 2); });
  assert.ok(Math.abs(muzzle.y + 0.6) < 0.15, `museau à ${muzzle.y}`);
  const animal = sauropod({ skin, eyes, muzzle }); animal.tick(2); assert.ok(animal.children.every((m) => m.morphTargetInfluences.every((k) => Math.abs(k) <= 1)));
});
