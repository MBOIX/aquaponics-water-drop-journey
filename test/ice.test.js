import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EXIT, caveGeometry, scallops, tunnel } from '../src/ice.js';
import { PATH } from '../src/scenes/glacier.js';

const cave = caveGeometry(60, 80), { position, normal } = cave.attributes;

test('la paroi est finie, et sa couture au sol est invisible', () => {
  assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
  for (let k = 0; k <= 80; k++) { const a = k * 61, b = a + 60; for (let axis = 0; axis < 3; axis++) { assert.equal(position.getComponent(a, axis), position.getComponent(b, axis)); assert.equal(normal.getComponent(a, axis), normal.getComponent(b, axis)); } }
});

test('les faces regardent vers l’intérieur de la grotte', () => {
  let inward = 0;
  for (let i = 0; i < position.count; i++) { const { x, y } = tunnel(position.getZ(i)); if ((x - position.getX(i)) * normal.getX(i) + (y - position.getY(i)) * normal.getY(i) > 0) inward++; }
  assert.ok(inward > position.count * 0.95, `${inward} sur ${position.count}`);
});

test('la paroi laisse libres le trajet de la caméra et le cristal', () => {
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y, z]) => new THREE.Vector3(x, y, z))), wall = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
  const room = (p) => Math.min(...wall.map((w) => w.distanceTo(p)));
  curve.getPoints(12).forEach((eye) => assert.ok(room(eye) > 1.5)); assert.ok(room(new THREE.Vector3()) > 4.5);
});

test('un coude cache la sortie : la grotte n’est pas un tube droit', () => {
  assert.ok(EXIT.x > tunnel(EXIT.z).radius); assert.ok(Math.abs(tunnel(0).x) < 0.01);
});

test('les coupoles varient de 0 à 1, sans saut d’un point au suivant', () => {
  let last = scallops(0, 0, 0, 2.7, 3.7), lowest = 1, highest = 0;
  for (let x = 0.01; x < 30; x += 0.01) { const v = scallops(x, x * 0.3, x * 0.7, 2.7, 3.7); assert.ok(Math.abs(v - last) < 0.05); lowest = Math.min(lowest, v); highest = Math.max(highest, v); last = v; }
  assert.ok(lowest >= 0 && lowest < 0.4 && highest > 0.8 && highest <= 1);
});
