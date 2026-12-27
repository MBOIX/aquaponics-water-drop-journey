import * as THREE from 'three';
import { V, stage, group, instances, motes, heroDrop, atomMaterial } from '../kit.js';
import { caveGeometry, iceMaterial } from '../ice.js';
import { iceLattice, latticeParts } from '../lattice.js';

/** Molécule désignée par l'étiquette : la plus proche de ce point, en haut à droite, face à la caméra. */
const LABELLED = V(1.9, 1.9, 2.2);

/** Cristal de glace Ih, ses canaux hexagonaux tournés vers la caméra. */
function crystal(scene) {
  const g = group(scene), lattice = iceLattice({ bond: 1.12, radius: 3.4, depth: 2.4 }), parts = latticeParts(lattice);
  const ball = (size) => new THREE.SphereGeometry(size, 24, 16), rod = (size) => new THREE.CylinderGeometry(size, size, 1, 8), dash = new THREE.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.75 });
  g.add(instances(ball(0.235), atomMaterial('O'), ...parts.oxygens), instances(ball(0.15), atomMaterial('H'), ...parts.hydrogens), instances(rod(0.06), atomMaterial('H'), ...parts.covalent), instances(rod(0.02), dash, ...parts.dashes));
  const marked = lattice.oxygens.reduce((best, p) => (p.distanceTo(LABELLED) < best.distanceTo(LABELLED) ? p : best));
  g.marker = group(g, ...marked);
  return g;
}

/** Trajet de la caméra, tournée vers le cristal. */
export const PATH = [[-1, 0.6, 17, 0, 0, 0], [-4.4, 1.9, 11, 0, 0, 0], [1.5, 0.6, 9.2, 0, 0, 0]];

/** Glace : grotte de glacier, puis réseau hexagonal. */
export function glacier() {
  const scene = stage({ top: '#e4f6ff', mid: '#a4d6ef', bottom: '#0b3355', fog: 0.012, noise: 0.35, key: '#f2fbff', keyPower: 2.6, rimLight: '#8fd8ff', rimPower: 2.2, ambient: 0.22, exposure: 0.6, keyPos: [-3, 9, 7], shadow: 8 });
  scene.add(new THREE.Mesh(caveGeometry(), iceMaterial()));
  scene.add(motes({ count: 260, box: [15, 11, 24], size: 0.028, color: '#eaf8ff', speed: [0.03, -0.05, 0], opacity: 0.7 }));
  const ice = crystal(scene), drop = heroDrop(0.34); scene.add(drop);
  return {
    scene, shots: { glace: { path: PATH, fov: 44, aperture: 0.14, bloom: 0.3 } },
    labels: { glace: [['Glace Ih', 'réseau hexagonal, 4 liaisons par molécule', ice.marker]] },
    update({ t, p }) { ice.rotation.set(0.12, -0.12 + Math.sin(t * 0.09) * 0.3, 0); drop.position.set(-3.2 + p, 2.3, 4.6); drop.tick(t); },
  };
}
