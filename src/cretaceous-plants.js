/** Végétation plausible à la toute fin du Crétacé : fougères, prêles, palmiers et conifères proches des araucarias. Hauteurs en mètres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mat, mix, random, smooth } from './kit.js';

const UP = V(0, 1, 0);

/** Assemble des triangles colorés ; les normales sont fournies, pour un ombrage de feuillage doux. */
function sketch() {
  const position = [], normal = [], color = [], index = [], paint = (c, k) => color.push(c.r * k, c.g * k, c.b * k);
  return {
    /** Foliole en losange, de `base` à `tip`, large de `width` selon `side`. */
    blade(base, tip, side, width, tint, shade = 1, facing = UP) {
      const n = position.length / 3, middle = base.clone().lerp(tip, 0.42);
      [base, middle.clone().addScaledVector(side, width), tip, middle.clone().addScaledVector(side, -width)].forEach((p, i) => { position.push(p.x, p.y, p.z); normal.push(facing.x, facing.y, facing.z); paint(tint, shade * [0.7, 1, 1.15, 1][i]); });
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },
    /** Tige ronde passant par `points`, de rayon `radius(t)`. */
    stem(points, radius, tint, sides = 6, shade = () => 1) {
      const n = position.length / 3;
      points.forEach((p, i) => { const t = i / (points.length - 1); for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, out = V(Math.cos(a), 0, Math.sin(a)), q = p.clone().addScaledVector(out, radius(t)); position.push(q.x, q.y, q.z); normal.push(out.x, 0.15, out.z); paint(tint, shade(t)); if (i) { const k = n + (i - 1) * sides, next = (j + 1) % sides; index.push(k + j, k + j + sides, k + next, k + next, k + j + sides, k + next + sides); } } });
    },
    build() {
      const g = new THREE.BufferGeometry(); Object.entries({ position, normal, color }).forEach(([name, data]) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3)));
      g.setIndex(index); g.normalizeNormals(); return g;
    },
  };
}

/** Fronde plumeuse partant de `root` dans la direction `turn` : elle monte de `rise`, puis retombe de `fall`. */
function frond(s, root, turn, { length, rise, fall, width, pairs, tint, shade = 1, slack = 0.25, fine = 0.09 }) {
  const out = V(Math.cos(turn), 0, Math.sin(turn)), across = V(-out.z, 0, out.x), at = (t) => root.clone().addScaledVector(out, length * t * (1 - 0.18 * fall * t)).add(V(0, length * (rise * t - fall * t * t), 0));
  s.stem(Array.from({ length: 6 }, (_, i) => at(i / 5)), (t) => length * 0.011 * (1.1 - t), tint, 3, () => shade * 0.75);
  for (let i = 0; i < pairs; i++) {
    const t = 0.1 + 0.9 * (i + 0.5) / pairs, base = at(t), along = at(Math.min(1, t + 0.03)).sub(at(t - 0.03)).normalize(), reach = width * length * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
    [1, -1].forEach((k) => { const tip = base.clone().addScaledVector(across, k * reach * 0.88).addScaledVector(along, reach * 0.5).add(V(0, -slack * reach, 0)); s.blade(base, tip, along, length * fine * 0.5, tint, shade * (0.8 + 0.3 * t), V(across.x * k * 0.35 + out.x * 0.3, 1, across.z * k * 0.35 + out.z * 0.3)); });
  }
}

const GREEN = new THREE.Color('#6f9440'), DEEP = new THREE.Color('#4d7436'), DRY = new THREE.Color('#9a7a48'), BARK = new THREE.Color('#77644c'), PINE = new THREE.Color('#416339');

/** Touffe de fougère, d'un rayon voisin d'un mètre. */
export function fern(seed = 1) {
  const s = sketch(), r = random(seed), count = 13;
  for (let k = 0; k < count; k++) frond(s, V(0, 0.02, 0), k * 2.4 + r.around(0.3), { length: r.between(0.8, 1.15), rise: mix(0.55, 1.35, k / count), fall: mix(0.62, 0.8, r()), width: 0.2, pairs: 17, tint: k < 2 ? DRY : GREEN, shade: r.between(0.75, 1.1), fine: 0.05 });
  return s.build();
}

/** Touffe de prêles géantes : tiges à nœuds et verticilles de rameaux fins. Haute d'environ 1,5 m. */
export function horsetail(seed = 1) {
  const s = sketch(), r = random(seed);
  for (let k = 0; k < 9; k++) {
    const a = r() * 6.28, q = r.between(0.03, 0.42), foot = V(Math.cos(a) * q, -0.15, Math.sin(a) * q), tall = r.between(0.7, 1.65), lean = V(r.around(0.12), 1, r.around(0.12)), nodes = Math.round(tall * 9), at = (t) => foot.clone().addScaledVector(lean, tall * t);
    s.stem(Array.from({ length: nodes * 2 }, (_, i) => at(i / (nodes * 2 - 1))), (t) => 0.014 * (1.15 - t), GREEN, 5, (t) => (Math.round(t * (nodes * 2 - 1)) % 2 ? 1.1 : 0.45));
    for (let i = Math.floor(nodes * 0.3); i < nodes; i++) { const t = (i + 0.5) / nodes, base = at(t), reach = 0.24 * (1.12 - t); for (let j = 0; j < 9; j++) { const b = j * 0.698 + i, out = V(Math.cos(b), 0, Math.sin(b)); s.blade(base, base.clone().addScaledVector(out, reach).add(V(0, reach * 0.55, 0)), V(-out.z, 0, out.x), 0.006, GREEN, 0.95, V(out.x, 0.8, out.z)); } }
  }
  return s.build();
}

/** Palmier : stipe annelé un peu arqué, couronne de palmes, jupe de palmes sèches. */
export function palm(seed = 1, height = 7) {
  const s = sketch(), r = random(seed), bow = r.between(0.3, 0.9), turn = r() * 6, at = (t) => V(Math.cos(turn) * bow * t * t, height * t, Math.sin(turn) * bow * t * t), rings = 34, top = at(1);
  s.stem(Array.from({ length: rings * 2 }, (_, i) => at(i / (rings * 2 - 1)).add(V(0, i ? 0 : -0.5, 0))), (t) => (0.17 + 0.1 * Math.exp(-t * 14)) * (Math.round(t * (rings * 2 - 1)) % 2 ? 1 : 0.88), BARK, 9, (t) => (Math.round(t * (rings * 2 - 1)) % 2 ? 1.05 : 0.6) * (1 - 0.25 * t));
  for (let k = 0; k < 9; k++) frond(s, top.clone().add(V(0, -0.25, 0)), k * 2.4 + r(), { length: r.between(1.6, 2.2), rise: -0.75, fall: 0.55, width: 0.13, pairs: 14, tint: DRY, shade: r.between(0.5, 0.8), slack: 0.8 });
  for (let k = 0; k < 24; k++) { const age = k / 24; frond(s, top, k * 2.4 + r.around(0.2), { length: r.between(2.5, 3.1), rise: mix(0.05, 1.25, age), fall: mix(0.62, 0.72, r()), width: 0.2, pairs: 26, tint: age < 0.3 ? DEEP : GREEN, shade: mix(0.7, 1.1, age), slack: 0.55, fine: 0.034 }); }
  return s.build();
}

/** Conifère de type araucaria : fût droit, verticilles de branches relevées au bout, houppier en parasol chez les vieux sujets (`crown` : part du fût dégarnie). */
export function araucaria(seed = 1, height = 16, crown = 0.45) {
  const s = sketch(), r = random(seed), tiers = 15;
  s.stem(Array.from({ length: 9 }, (_, i) => V(0, i ? height * i / 8 : -0.6, 0)), (t) => height * 0.021 * (1.05 - t), BARK, 8, (t) => 0.8 - 0.35 * t);
  for (let k = 0; k < tiers; k++) {
    const level = k / (tiers - 1), y = height * mix(crown, 0.985, level), reach = height * 0.24 * (1 - level * 0.72) * smooth(-0.25, 0.3, level), arms = 7;
    for (let j = 0; j < arms; j++) {
      const a = k * 1.1 + j / arms * 6.28 + r.around(0.25), out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), long = reach * r.between(0.8, 1.15), at = (t) => V(0, y, 0).addScaledVector(out, long * t).add(V(0, long * (-0.28 * t + 0.42 * t * t), 0));
      s.stem([at(0), at(0.5), at(1)], (t) => height * 0.0045 * (1.2 - t), BARK, 3, () => 0.55);
      for (let i = 0; i < 9; i++) { const t = 0.3 + 0.7 * i / 8, base = at(t), size = long * 0.3 * (1.1 - 0.4 * t); [[1, 0.2], [-1, 0.2], [0.25, 0.8], [-0.3, 0.7]].forEach(([q, lift]) => { const tip = base.clone().addScaledVector(side, q * size).addScaledVector(out, size * 0.55).add(V(0, lift * size, 0)); s.blade(base, tip, out, size * 0.2, PINE, r.between(0.6, 1.1) * (0.75 + 0.4 * level) * (0.7 + 0.4 * t), V(out.x * 0.6, 0.9, out.z * 0.6)); }); }
    }
  }
  return s.build();
}

/** Tronc échoué, blanchi, avec ses moignons de branches et de racines ; couché le long de x, long d'environ 4 m. */
export function driftwood(seed = 1) {
  const r = random(seed), logs = [], limb = (from, to, thick, thin) => { const v = to.clone().sub(from), g = new THREE.CylinderGeometry(thin, thick, v.length(), 24, 16, true).translate(0, v.length() / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.05 * Math.sin(a * 5 + seed) + 0.05 * Math.sin(p.getY(i) * 3.1 + a * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())).translate(from.x, from.y, from.z); logs.push(g); };
  limb(V(-2, 0.18, 0), V(0.2, 0.2, 0.12), 0.24, 0.19); limb(V(0.2, 0.2, 0.12), V(2.1, 0.32, -0.15), 0.19, 0.08);
  [[-0.4, 1, 0.5], [0.9, -1, 0.7], [1.4, 1, 0.45]].forEach(([x, k, long]) => limb(V(x, 0.22, 0), V(x + long * 0.7, 0.3 + long * 0.6, k * long * 0.6), 0.07, 0.025));
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + r.around(0.3); limb(V(-1.95, 0.2, 0), V(-2.25 - r() * 0.25, 0.22 + Math.sin(a) * 0.5, Math.cos(a) * 0.5), 0.09, 0.02); }
  return mergeGeometries(logs);
}

/** Matière commune des feuillages, dont les teintes sont dans la géométrie. */
export const greenery = (wind = 0.004) => mat({ color: '#ffffff', vertexColors: true, rough: 0.7, side: THREE.DoubleSide, wind, rim: 0.05, rimColor: '#ffe9b0', rimPow: 2 });
