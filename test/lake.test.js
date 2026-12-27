import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lake, mirrorCamera } from '../src/lake.js';

/** Caméra au-dessus de l'eau, cadrée de travers comme lorsque le panneau de texte est ouvert. */
function viewer(level) {
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 200); camera.position.set(3, level + 2, 9); camera.lookAt(0.5, level + 1, -4); camera.setViewOffset(1600, 1000, 140, 45, 1600, 1000); camera.updateMatrixWorld(true); return camera;
}
const seen = (camera, p) => p.clone().applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);

test('un objet se reflète là où on le verrait s’il était sous l’eau, image retournée de gauche à droite', () => {
  [0, 1.5].forEach((level) => {
    const camera = viewer(level), eye = mirrorCamera(camera, new THREE.PerspectiveCamera(), level), above = new THREE.Vector3(1.2, level + 1.7, -6), below = new THREE.Vector3(1.2, level - 1.7, -6);
    const [reflected, drowned] = [seen(eye, above), seen(camera, below)];
    assert.ok(Math.abs(reflected.x + drowned.x) < 1e-6 && Math.abs(reflected.y - drowned.y) < 1e-6);
  });
});

test('ce qui est sous la surface n’entre pas dans le reflet', () => {
  const camera = viewer(0), eye = mirrorCamera(camera, new THREE.PerspectiveCamera());
  assert.ok(seen(eye, new THREE.Vector3(0, -0.2, -5)).z < -1); assert.ok(seen(eye, new THREE.Vector3(0, 0.2, -5)).z > -1);
});

test('la caméra du reflet garde le sens des faces : sa matrice n’est pas un miroir', () => assert.ok(mirrorCamera(viewer(0), new THREE.PerspectiveCamera()).matrixWorld.determinant() > 0));

test('le lac se cache avec les objets trop bas pendant son reflet, puis tout réapparaît et le rendu reprend ses réglages', () => {
  const scene = new THREE.Scene(), pebble = new THREE.Object3D(), states = []; scene.fog = new THREE.FogExp2('#ffffff', 0.01);
  const water = lake({ width: 10, depth: 10, bed: () => -1, scene, sun: new THREE.Vector3(1, 1, 0), sip: new THREE.Vector3(), unseen: [pebble] });
  const renderer = { autoClear: false, shadowMap: { autoUpdate: true }, target: 'image', getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; }, render() { states.push([water.visible, pebble.visible, this.shadowMap.autoUpdate, this.target !== 'image']); } };
  water.onBeforeRender(renderer, scene, viewer(0));
  assert.deepEqual(states, [[false, false, false, true]]);
  assert.deepEqual([water.visible, pebble.visible, renderer.shadowMap.autoUpdate, renderer.autoClear, renderer.target], [true, true, true, false, 'image']);
});
