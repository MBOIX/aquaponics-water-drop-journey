import test from 'node:test';
import assert from 'node:assert/strict';
import { colonies, epidermis, filaments, grow, hairRoots, rootShape, rootSkin, soilGrains } from '../src/root.js';
import { V, random } from '../src/kit.js';

const shape = rootShape([0, 13, 0], [0.2, 4, 0], [0.2, -7, 0]);
const finite = (geometry) => geometry.attributes.position.array.every(Number.isFinite);

test('l’épiderme se raccorde sur le tour et alterne sillons et bombements', () => {
  const around = Array.from({ length: 400 }, (_, i) => epidermis(i / 400 * 2 * Math.PI, 3).bulge);
  assert.ok(Math.min(...around) < 0.2 && Math.max(...around) > 0.95);
  assert.equal(epidermis(0.3, 3).cell, epidermis(0.3 + 2 * Math.PI, 3).cell);
});

test('la surface de la racine est finie et ses normales sortent', () => {
  const g = rootSkin(shape), { position: p, normal: n } = g.attributes, k = Math.floor(p.count / 2);
  assert.ok(finite(g));
  assert.ok(p.getX(k) * n.getX(k) + p.getZ(k) * n.getZ(k) > 0);
});

test('les poils naissent près de la pointe et sont mûrs plus haut', () => {
  const roots = hairRoots(shape), ripeness = (keep) => { const some = roots.filter(({ at }) => keep(at.y)); return some.reduce((sum, { ripe }) => sum + ripe, 0) / some.length; };
  assert.ok(roots.length > 200);
  assert.ok(ripeness((y) => y < -4) < ripeness((y) => y > 0));
});

test('un poil contourne les grains sans les traverser', () => {
  const grains = [{ p: V(2, 0, 0), s: 0.8 }], { points, contacts } = grow({ from: V(0, 0.1, 0), direction: V(1, 0, 0), length: 4, wander: 0, grains, r: random(1) });
  assert.ok(contacts.length > 0);
  points.forEach((q) => assert.ok(q.distanceTo(grains[0].p) > 0.8));
});

test('le sol laisse la place à la racine, et les microbes sont tous posés', () => {
  const r = random(5), grains = soilGrains(shape, 80, r), hairs = [{ thickness: 0.02, ...grow({ from: V(1, 0, 0), direction: V(1, 0, 0), length: 2, grains: [], r }) }];
  grains.forEach(({ p, s }, i) => grains.slice(i + 1).forEach((o) => assert.ok(o.p.distanceTo(p) > (o.s + s) * 0.93)));
  assert.ok(finite(filaments(hairs)));
  const life = colonies({ shape, hairs, grains, count: 300, r }); assert.equal(life.length, 300);
  life.forEach(({ at, along }) => assert.ok(Number.isFinite(at.x + at.y + at.z) && Math.abs(along.length() - 1) < 1e-6));
});
