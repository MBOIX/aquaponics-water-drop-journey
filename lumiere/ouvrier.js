import { parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { serre } from '../src/scenes/serre.js';
import { random } from '../src/kit.js';
import { Tracer } from './traceur.js';
import { gridSize, gridPoint } from './grille.js';

const { grid, rays, share, workers } = workerData, { scene } = serre(), tracer = new Tracer(scene, random(100 + share)), size = gridSize(grid), count = size[0] * size[1] * size[2], point = new THREE.Vector3(), found = [];
for (let i = share; i < count; i += workers) found.push([i, tracer.probe(point.fromArray(gridPoint(grid, size, i)), rays)]);
parentPort.postMessage({ found, triangles: tracer.triangles, reference: share === 0 && tracer.probe(scene.userData.probe, rays * 8) });
