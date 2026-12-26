import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { plankBox, surface, surfaceSize, surfaceTone, tile } from '../src/surfaces.js';
import { cullStill, instances } from '../src/kit.js';

const span = ({ attributes: { uv } }, axis) => { const v = Array.from({ length: uv.count }, (_, i) => uv.getComponent(i, axis)); return Math.max(...v) - Math.min(...v); };

test('une matière est partagée entre les objets, et une matière inconnue est refusée', () => {
  assert.equal(surface('bardage').map, surface('bardage').map);
  assert.match(surfaceTone(surface('bardage').map), /^#[0-9a-f]{6}$/);
  assert.throws(() => surface('marbre'), /marbre/);
});

test('le fil du bois suit la plus grande longueur, à l’échelle réelle', () => {
  const [length] = surfaceSize('charpente');
  [[3, 0.1, 0.1], [0.1, 3, 0.1], [0.1, 0.1, 3]].forEach((size) => assert.ok(Math.abs(span(plankBox(size), 0) - 3 / length) < 1e-6));
});

test('le fil peut être imposé, comme sur un bardage plus haut que large', () => {
  const { uv, normal } = plankBox([0.5, 0.78, 0.02], { name: 'bardage', along: 0 }).attributes, front = [...Array(uv.count).keys()].filter((i) => normal.getZ(i) > 0.5).map((i) => uv.getX(i));
  assert.ok(Math.abs(Math.max(...front) - Math.min(...front) - 0.5 / surfaceSize('bardage')[0]) < 1e-6);
});

test('un plan est pavé en vraie grandeur', () => {
  const g = tile(new THREE.PlaneGeometry(6, 4), 'gravier', 6, 4), [w, h] = surfaceSize('gravier');
  assert.ok(Math.abs(span(g, 0) - 6 / w) < 1e-6 && Math.abs(span(g, 1) - 4 / h) < 1e-6);
});

test('un groupe d’instances immobiles est cadré par une sphère qui les contient toutes', () => {
  const scene = new THREE.Scene(), mesh = instances(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial(), 2, (d, i) => { d.position.x = i * 10; });
  scene.add(mesh); cullStill(scene);
  assert.equal(mesh.frustumCulled, true);
  assert.ok(mesh.boundingSphere.radius >= 5.1);
});
