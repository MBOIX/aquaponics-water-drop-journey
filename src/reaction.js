import * as THREE from 'three';
import { V, add, mix, smooth, molecule, atomGeometry, atomMaterial, bondGeometry, ATOMS } from './kit.js';

const UP = V(0, 1, 0), HALF_ANGLE = 52 * Math.PI / 180, BOND = 0.6;

/** Position à l'instant p sur une suite de poses [instant, [x, y, z]] ; l'atome attend entre deux déplacements. */
export function trackAt(keys, p, out = V(0, 0, 0)) {
  const next = keys.findIndex(([at]) => at > p);
  if (next <= 0) return out.set(...keys.at(next === 0 ? 0 : -1)[1]);
  const [[start, a], [end, b]] = [keys[next - 1], keys[next]], k = smooth(start, end, p);
  return out.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k));
}

/** Les trois atomes d'une molécule d'eau : oxygène en o, hydrogènes de part et d'autre de la direction donnée (degrés). */
export function waterPose([x, y, z], degrees) {
  const a = degrees * Math.PI / 180, arm = (side) => [x + BOND * Math.cos(a + side * HALF_ANGLE), y + BOND * Math.sin(a + side * HALF_ANGLE), z];
  return [[x, y, z], arm(1), arm(-1)];
}
/** Trajet d'une molécule d'eau entière : [instant, oxygène, direction] → un trajet par atome. */
export const waterTracks = (keys) => [0, 1, 2].map((atom) => keys.map(([at, o, degrees]) => [at, waterPose(o, degrees)[atom]]));

/**
 * Réaction jouée atome par atome : aucun atome n'apparaît ni ne disparaît, seules les liaisons changent.
 * atoms : { nom: [élément, trajet] } ; bonds : [[nom, nom, début, fin]].
 */
export function reaction(parent, { atoms, bonds }) {
  const group = new THREE.Group(), nodes = {}, axis = V(0, 0, 0); parent.add(group);
  Object.entries(atoms).forEach(([name, [element]]) => { nodes[name] = add(group, atomGeometry, atomMaterial(element)); nodes[name].scale.setScalar(ATOMS[element][1]); });
  const links = bonds.map(([from, to, start = -1, end = 2]) => ({ from, to, start, end, mesh: add(group, bondGeometry, atomMaterial('H')) }));
  const update = (p) => {
    Object.entries(atoms).forEach(([name, [, keys]]) => trackAt(keys, p, nodes[name].position));
    links.forEach(({ from, to, start, end, mesh }) => {
      mesh.visible = p >= start && p < end; if (!mesh.visible) return;
      const a = nodes[from].position, b = nodes[to].position; axis.subVectors(b, a);
      mesh.position.addVectors(a, b).multiplyScalar(0.5); mesh.scale.y = axis.length(); mesh.quaternion.setFromUnitVectors(UP, axis.normalize());
    });
  };
  update(0); return { group, nodes, links, update };
}

/** Orientation d'une molécule d'eau : l'oxygène (« O ») vers un cation, un hydrogène (« H ») vers un anion. */
export const facing = (direction, pole) => new THREE.Quaternion().setFromUnitVectors(pole === 'H' ? V(0.46, 0.36, 0).normalize() : V(0, -1, 0), direction.clone().normalize());

/** Couronne d'hydratation : slots = [[place, atome visé]] ; chaque molécule finit par céder sa place à une autre. */
export function hydrationShell(parent, slots, pole, period = 7) {
  const items = slots.map(([at, toward], i) => { const m = molecule('H2O'); parent.add(m); return { m, at, away: at.clone().multiplyScalar(0.9).add(V(Math.sin(i * 2.3), Math.cos(i * 1.7), 0.5)), pose: facing(toward.clone().sub(at), pole), i }; });
  const tilt = new THREE.Quaternion(), wobble = new THREE.Euler();
  return {
    items,
    update(t, gain = 1) {
      items.forEach(({ m, at, away, pose, i }) => {
        const life = (t / period + i * 0.381) % 1, gone = 1 - smooth(0, 0.14, life) * smooth(1, 0.86, life);
        m.position.copy(at).addScaledVector(away, gone + (1 - gain) * 1.5);
        m.quaternion.copy(pose).multiply(tilt.setFromEuler(wobble.set(Math.sin(t * 2.1 + i) * 0.12 + gone * 1.6, Math.sin(t * 1.7 + i * 2) * 0.16 + gone * 2, Math.sin(t * 2.6 + i) * 0.1)));
        m.scale.setScalar((1 - gone) * gain + 1e-4); m.visible = (1 - gone) * gain > 0.02;
      });
    },
  };
}
