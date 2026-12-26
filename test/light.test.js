import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { encode, fillBuried, gridPoint, gridSize } from '../lumiere/grille.js';
import { Tracer } from '../lumiere/traceur.js';
import { applyLightField, lightField } from '../src/lightfield.js';
import { random } from '../src/kit.js';

const probe = (mean, aim = [0, 0, 0], buried = 0) => ({ mean, aim, buried });
/** Petit décor : un sol de la teinte donnée sous un soleil vertical blanc et un ciel noir. */
function stageWith(ground, ...others) {
  const scene = new THREE.Scene(), keyPos = new THREE.Vector3(0, 1, 0);
  scene.userData = { envSpec: { top: '#000', mid: '#000', bottom: '#000', key: '#ffffff' }, key: { intensity: Math.PI }, keyPos }; scene.environmentIntensity = 1e-9;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: ground })), ...others); return scene;
}

test('un sol rouge ensoleillé renvoie une lumière rouge, venue du bas', () => {
  const { mean, aim, buried } = new Tracer(stageWith('#ff0000'), random(1)).probe(new THREE.Vector3(0, 1, 0), 2000);
  assert.ok(mean[0] > 0.3 && mean[1] < 1e-6 && mean[2] < 1e-6, String(mean));
  assert.ok(aim[1] < -0.35, String(aim));
  assert.equal(buried, 0);
});

test('un point enfermé dans un solide est reconnu', () => {
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()); box.position.y = 2;
  assert.equal(new Tracer(stageWith('#ffffff', box), random(1)).probe(new THREE.Vector3(0, 2, 0), 64).buried, 1);
});

test('un point enfermé reprend la moyenne de ses voisins valables', () => {
  const [, middle] = fillBuried([probe([1, 0, 0]), probe([9, 9, 9], [1, 1, 1], 1), probe([3, 0, 0])], [3, 1, 1]);
  assert.deepEqual(middle.mean, [2, 0, 0]);
  assert.deepEqual(middle.aim, [0, 0, 0]);
});

test('la grille couvre son étendue, du premier au dernier point', () => {
  const grid = { min: [0, 0, 0], max: [1, 0.5, 2], cell: 0.5 }, size = gridSize(grid);
  assert.deepEqual(size, [3, 2, 5]);
  assert.deepEqual(gridPoint(grid, size, 29), [1, 0.5, 2]);
});

test('le fichier de lumière se relit tel qu’il a été écrit', () => {
  const grid = { min: [-1, 0, 2], cell: 0.5 }, field = lightField(encode(grid, [2, 1, 1], [probe([4, 1, 0], [0, 1, 0]), probe([0, 0, 0])], probe([1, 1, 1])));
  assert.deepEqual(field.fieldMin.value.toArray(), [-1, 0, 2]);
  assert.deepEqual(field.fieldSize.value.toArray(), [2, 1, 1]);
  assert.equal(field.fieldLevels.value.x, 4);
  assert.deepEqual([...field.fieldTone.value.image.data].slice(0, 4), [255, 128, 0, 255]);
  assert.deepEqual([...field.fieldAim.value.image.data].slice(0, 3), [128, 255, 128]);
});

test('le champ de lumière complète un matériau sans effacer ses propres réglages', () => {
  const material = new THREE.MeshStandardMaterial(), scene = new THREE.Scene(), field = { fieldCell: { value: 1 } }; let own = 0;
  material.onBeforeCompile = () => { own++; }; material.customProgramCacheKey = () => 'bois'; scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material), new THREE.Mesh(new THREE.BoxGeometry(), material));
  applyLightField(scene, field);
  const shader = { uniforms: {}, fragmentShader: '#include <lights_physical_pars_fragment>\n#include <lights_fragment_end>' }; material.onBeforeCompile(shader);
  assert.equal(own, 1);
  assert.equal(shader.uniforms.fieldCell, field.fieldCell);
  assert.equal(shader.fragmentShader.split('vec3 fieldIrradiance(').length, 2);
  assert.equal(material.customProgramCacheKey(), 'bois|lumière');
});
