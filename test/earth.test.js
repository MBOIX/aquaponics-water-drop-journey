import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { earth, place, spin } from '../src/earth.js';
import { steps } from '../src/content.js';

const SUN = new THREE.Vector3(-9, 3, 7), { dur } = steps.find((s) => s.id === 'atomes');
const maps = () => Object.fromEntries(['colour', 'relief', 'clouds', 'night'].map((name) => [name, new THREE.Texture()]));
const degrees = THREE.MathUtils.radToDeg;

/** Le globe à un instant du plan, et la position à l'écran d'un lieu : x vers la droite, y vers le haut, z vers la caméra. */
function at(seconds) {
  const world = earth(maps(), SUN, 3.4); world.turn(seconds); world.updateMatrixWorld(true);
  const [globe] = world.children; return { globe, seen: (latitude, longitude) => place(latitude, longitude).transformDirection(globe.matrixWorld) };
}

test('un lieu tombe au même endroit sur la sphère et sur la carte', () => {
  const { position, uv } = new THREE.SphereGeometry(1, 36, 18).attributes;
  for (let i = 0; i < uv.count; i++) assert.ok(place(uv.getY(i) * 180 - 90, uv.getX(i) * 360 - 180).distanceTo(new THREE.Vector3().fromBufferAttribute(position, i)) < 1e-5);
});

test('la France et l’Afrique restent face à la caméra pendant tout le plan', () => {
  [0, dur / 2, dur].forEach((seconds) => { const { seen } = at(seconds); [[46, 2], [5, 20]].forEach(([latitude, longitude]) => assert.ok(seen(latitude, longitude).z > 0.45, `${latitude}, ${longitude} à ${seconds} s`)); });
});

test('le nord est en haut, l’est à droite, et la Terre tourne vers l’est', () => {
  const { seen } = at(0), [paris, dakar, nairobi] = [seen(49, 2), seen(15, -17), seen(-1, 37)];
  assert.ok(paris.y > dakar.y && dakar.y > nairobi.y && nairobi.x > dakar.x);
  assert.ok(at(5).seen(15, -17).x > dakar.x && spin(5) > spin(0));
});

test('le soleil éclaire l’hémisphère nord comme en juillet, mois de la carte', () => {
  const { globe } = at(0), sun = SUN.clone().normalize().transformDirection(globe.matrixWorld.clone().invert()), latitude = degrees(Math.asin(sun.y));
  assert.ok(latitude > 18 && latitude < 23.5, `${latitude}°`);
});

test('chaque carte est transmise au dessin du globe, et le liseré d’air l’entoure', () => {
  const given = maps(), [globe] = earth(given, SUN, 3.4).children, [halo] = globe.children;
  Object.entries(given).forEach(([name, texture]) => assert.equal(globe.material.uniforms[name].value, texture));
  assert.ok(halo.geometry.parameters.radius > globe.geometry.parameters.radius);
});
