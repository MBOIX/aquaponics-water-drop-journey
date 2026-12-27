import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVE, spot, star } from '../src/star.js';

const RADIUS = 3;

test('la longitude 90° fait face à la caméra, le nord est en haut', () => {
  assert.ok(spot(0, 90).z > 0.999); assert.ok(spot(90, 0).y > 0.999);
  ACTIVE.forEach(([latitude, longitude]) => assert.ok(Math.abs(spot(latitude, longitude).length() - 1) < 1e-9));
});

test('les groupes de taches restent aux latitudes moyennes et ne se chevauchent pas', () => {
  ACTIVE.forEach(([latitude, longitude, size], i) => {
    assert.ok(Math.abs(latitude) > 5 && Math.abs(latitude) < 40);
    ACTIVE.slice(i + 1).forEach(([a, b, other]) => assert.ok(spot(latitude, longitude).distanceTo(spot(a, b)) > size + other));
  });
});

test('les arches partent de la surface et y reviennent, sans dépasser la couronne', () => {
  const [surface, corona, arches] = star(RADIUS).children, { position } = arches.geometry.attributes, heights = Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getY(i), position.getZ(i)) / RADIUS);
  assert.ok(heights.every(Number.isFinite) && Math.min(...heights) > 0.97 && Math.min(...heights) < 1.001);
  assert.ok(Math.max(...heights) > 1.08 && Math.max(...heights) * RADIUS < corona.geometry.parameters.radius);
  assert.equal(surface.geometry.parameters.radius, RADIUS);
});

test('l’étoile est identique d’une ouverture à l’autre, et tourne lentement', () => {
  const [first, second] = [star(RADIUS), star(RADIUS)], points = (s) => s.children[2].geometry.attributes.position.array;
  assert.deepEqual(points(first), points(second));
  first.turn(10); assert.ok(first.rotation.y > 0 && first.rotation.y < 0.5);
});
