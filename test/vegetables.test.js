import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lettuce, leek, eggplant, squash, sapling, tomatoLeaf, SALADS, SAPLINGS } from '../src/vegetables.js';

const sizeOf = (plant) => { const g = new THREE.Group(); g.add(plant); plant.traverse((o) => o.isInstancedMesh && o.computeBoundingBox()); return new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); };

test('chaque légume et chaque jeune arbre a une taille plausible, sans valeur aberrante', () => {
  const plants = [...Object.keys(SALADS).map((k) => lettuce(0.14, 3, k)), leek(0.45, 2), eggplant(0.6, 2), squash(0.26, 1), ...Object.keys(SAPLINGS).map((k) => sapling(k, 0.5, 2))];
  plants.forEach((plant, i) => { const { x, y, z } = sizeOf(plant); [x, y, z].forEach((v) => assert.ok(v > 0.08 && v < 0.95, `plante ${i} : ${x} × ${y} × ${z}`)); });
});
test('une plante est reproductible d’une ouverture à l’autre', () => assert.deepEqual(sizeOf(eggplant(0.6, 4)), sizeOf(eggplant(0.6, 4))));
test('la feuille de tomate est composée, plus longue que large', () => { const g = tomatoLeaf(1); g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); assert.ok(s.x > 0.95 && s.z < s.x, `${s.x} × ${s.z}`); });
