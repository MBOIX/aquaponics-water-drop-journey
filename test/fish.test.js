import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fish, characterOf, SPECIES } from '../src/fish.js';
import { profile } from '../src/kit.js';

const depth = ({ top, bottom }) => { const [t, b] = [top, bottom].map(profile); return Math.max(...Array.from({ length: 50 }, (_, i) => t(i / 49) - b(i / 49))); };

test('le profil passe par ses cotes et ne les dépasse pas', () => {
  const curve = profile([[0, 0], [0.4, 1], [1, 0]]);
  assert.equal(curve(0), 0);
  assert.equal(curve(0.4), 1);
  assert.ok(Array.from({ length: 101 }, (_, i) => curve(i / 100)).every((y) => y >= -1e-9 && y <= 1 + 1e-9));
});

test('chaque espèce garde ses caractères distinctifs', () => {
  const { carpe, carassin, tanche } = SPECIES;
  assert.deepEqual([carpe, carassin, tanche].map((s) => s.barbels.length * 2), [4, 0, 2]);
  assert.ok(depth(carassin) > depth(carpe) && depth(carpe) > depth(tanche));
  assert.ok(carpe.scales.along >= 32 && carpe.scales.along <= 38);
  assert.ok(carassin.scales.along >= 31 && carassin.scales.along <= 35);
  assert.ok(tanche.scales.along >= 95 && tanche.scales.along <= 120);
  assert.ok(carpe.fins.caudal.outer / carpe.fins.caudal.middle > 1.6, 'caudale de carpe fourchue');
  assert.ok(tanche.fins.caudal.outer / tanche.fins.caudal.middle < 1.1, 'caudale de tanche carrée');
});

test('un poisson est fini, symétrique, et ses géométries sont partagées entre individus', () => {
  Object.keys(SPECIES).forEach((kind) => {
    const [first, second] = [fish(kind, 1), fish(kind, 2)], box = new THREE.Box3().setFromObject(first);
    first.children.forEach(({ geometry }, i) => { assert.ok(geometry.attributes.position.array.every(Number.isFinite), kind); assert.equal(geometry, second.children[i].geometry); });
    assert.ok(Math.abs(box.min.x + box.max.x) < 0.02, kind);
  });
});

test('deux individus d’une même espèce diffèrent, sans sortir du gabarit de l’espèce', () => {
  const characters = Array.from({ length: 12 }, (_, i) => characterOf(i));
  assert.equal(new Set(characters.map((c) => JSON.stringify(c))).size, 12);
  characters.forEach(({ girth, depth, hue }) => assert.ok(Math.abs(girth - 1) < 0.1 && Math.abs(depth - 1) < 0.1 && Math.abs(hue) < 0.03));
});
