import * as THREE from 'three';
import { V, mat, add, group, instances, random, motes, lightShafts, blob, mix, smooth, animateInstances } from '../kit.js';
import { fish } from '../fish.js';
import { tankLiner } from '../tank.js';

/** Cuve partagée par « La bonde sans moteur » et « Vitesse lumière » : le second décor reprend la dernière image du premier, agrandie. */

/** Le décor est agrandi d'autant par rapport à la vraie cuve de 68 cm de rayon. */
const TANK_SCALE = 9.4, FLOOR = -4.4;
/** Lumière et brume sous l'eau de la cuve. */
export const TANK_LOOK = { top: '#2fa19a', mid: '#0c4a50', bottom: '#041d24', fog: 0.055, noise: 0.5, key: '#e9fff2', keyPower: 3.4, keyPos: [2, 10, 3], rimLight: '#8fc4c8', rimPower: 0.7, ambient: 0.7 };
/** Colonne à crépine : `slots` fentes par tour sur cinq rangs, les plus basses entamant le bord du tube. */
export const STRAINER = { radius: 0.3, bottom: -3.95, height: 1.4, rows: 5, gap: 0.19, slots: 16, open: 0.075, tall: 0.05 };

/** Rotation lente des fèces sur le fond : [angle, avancée vers le drain de 0 à 1] ; elles serrent leur spirale en approchant. */
export function wasteDrift(t, [angle, start]) { const life = (start + t * 0.011) % 1; return { life, turn: angle + t * 0.07 + life * 2.4 }; }

/** Découpe des fentes, blanche où le PVC est plein. */
function slotMask() {
  const c = document.createElement('canvas'), { radius, height, rows, gap, slots, open, tall } = STRAINER; c.width = 4096; c.height = 1024;
  const x = c.getContext('2d'), across = c.width / (2 * Math.PI * radius), up = c.height / height; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let k = 0; k <= slots; k++) for (let row = 0; row < rows; row++) { x.beginPath(); x.roundRect(k / slots * c.width - open * across / 2, c.height - (row * gap + tall / 2) * up, open * across, tall * up, tall * up * 0.3); x.fill(); }
  const mask = new THREE.CanvasTexture(c); mask.wrapS = THREE.RepeatWrapping; mask.anisotropy = 8; return mask;
}

/** Tube percé et son intérieur sombre, dont la couleur s'éclaircit quand on y entre. */
function strainer(parent, look, height) {
  const { radius, bottom, height: slotted } = STRAINER, alphaMap = slotMask(), rest = height - slotted, inner = radius / 1.08;
  const pvc = look({ color: '#8d9696', rough: 0.35, coat: 0.4, caustic: 0.5 }), pierced = look({ color: '#8d9696', rough: 0.35, coat: 0.4, caustic: 0.5 }), lining = look({ color: '#0b1112', rough: 0.6, side: THREE.BackSide });
  Object.assign(pierced, { alphaMap, alphaTest: 0.5 }); Object.assign(lining, { alphaMap, alphaTest: 0.5 });
  add(parent, new THREE.CylinderGeometry(radius, radius, slotted, 96, 1, true), pierced, 0, bottom + slotted / 2, 0);
  add(parent, new THREE.CylinderGeometry(inner, inner, slotted, 96, 1, true), lining, 0, bottom + slotted / 2, 0);
  add(parent, new THREE.CylinderGeometry(radius, radius, rest, 96, 1, true), pvc, 0, bottom + slotted + rest / 2, 0);
  return { pvc, lining };
}

/** Bancs : espèce, longueur, rayon de nage, hauteur et vitesse. */
const SCHOOL = [['carpe', 3, 2.2, -0.8, 0.13], ['carassin', 1.9, 3.15, 0.6, 0.15], ['tanche', 2.4, 4.1, -2.9, 0.17], ['carpe', 2.5, 2.2, 1.3, 0.13], ['carassin', 1.6, 3.15, -0.2, 0.15], ['tanche', 2.1, 4.1, -2.3, 0.17], ['carassin', 1.7, 2.2, 1.9, 0.13]];

/** Construit la cuve à l'échelle `zoom`, relevée de `lift`. `update(t)` fait nager les poissons et tourner les déchets. */
export function tankBottom({ zoom = 1, lift = 0, column = 8.6 } = {}) {
  const tank = group(null, 0, lift, 0), r = random(31); tank.scale.setScalar(zoom);
  // Les caustiques sont calculées dans le repère du monde : on les agrandit et on les relève avec la cuve.
  const look = ({ causticScale = 0.55, causticSlant = 0.12, ...o }) => mat({ ...o, causticScale: causticScale / zoom, causticSlant: causticSlant / zoom, causticBase: lift });
  const liner = tankLiner(0.68, 0, 0.95, [0.24, 0.5, 0.76]), plastic = { surface: 'polyethylene', rough: 1, coat: 0.45, causticScale: 0.8, causticSlant: 0.95 };
  add(tank, liner.wall, look({ ...plastic, color: '#1f3d40', side: THREE.BackSide, caustic: 0.4 }), 0, FLOOR, 0).scale.setScalar(TANK_SCALE);
  add(tank, liner.floor, look({ ...plastic, color: '#294a4c', caustic: 1.4 }), 0, FLOOR, 0).scale.setScalar(TANK_SCALE);
  tank.add(lightShafts(12, 9, 4.6, '#c9fff1', 0.2), motes({ count: 900, box: [12, 8, 12], size: 0.03 * zoom, color: '#d8fff2', speed: [0.1, -0.03, 0.06], opacity: 0.5 }));
  const { pvc, lining } = strainer(tank, look, column);
  const school = SCHOOL.map(([kind, length, orbit, height, speed], i) => { const f = fish(kind, length); tank.add(f); return { f, start: i * 0.95, orbit, height, speed }; });
  const waste = instances(blob(0.07, 2, 0.4, 2, 2), mat({ color: '#6d5230', color2: '#3f2e18', freq: 9, rough: 1, bump: 0.8 }), 170, () => {}); tank.add(waste);
  const seeds = Array.from({ length: 170 }, () => [r() * 6.283, r(), r()]);

  const swim = (t) => school.forEach(({ f, start, orbit, height, speed }) => {
    const turn = start + t * speed; f.position.set(Math.cos(turn) * orbit, height + Math.sin(t * 0.4 + start) * 0.18, Math.sin(turn) * orbit); f.rotation.set(0, -turn, Math.sin(t * 0.5 + start) * 0.05);
  });
  const drift = (t) => animateInstances(waste, (d, i) => {
    const size = seeds[i][2], { life, turn } = wasteDrift(t, seeds[i]), away = mix(5, 0.3, life ** 0.7);
    d.position.set(Math.cos(turn) * away, FLOOR + 0.1 + size * 0.08 + 0.35 * smooth(0.96, 1, life), Math.sin(turn) * away); d.rotation.set(i, turn, i * 2); d.scale.setScalar((0.35 + size * 0.6) * smooth(0, 0.08, life) * smooth(1, 0.985, life) + 0.001);
  });
  return { tank, pvc, lining, school, update(t) { swim(t); drift(t); } };
}

/** Dernière image de l'étape du drain, dans le repère de la cuve : caméra, point visé, goutte. */
export const DRAIN_END = { eye: V(-0.9, -3.5, 1.9), target: V(0, -3.5, 0), drop: V(-0.3, -3.55, 0.34), size: 0.15, fov: 44, aperture: 0.45, bloom: 0.42 };
