import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mat, random, leafGeometry, instances, group, add, spline, mix } from './kit.js';

const UP = V(0, 1, 0);
/** Le limbe peint est plus sombre que ses nervures : cette teinte au-delà du blanc lui rend sa clarté. */
const BLADE = new THREE.Color(1.4, 1.4, 1.4);
/** Feuillage dont la teinte vient de chaque instance : elle n'est pas délavée par une seconde couleur. */
export const foliage = (o) => mat({ color: BLADE, rough: 1, coat: 0.2, side: THREE.DoubleSide, surface: 'feuille', rim: 0.08, rimColor: '#c8ff9a', ...o });
/** Les feuilles palmées ont des coordonnées de texture à part : elles gardent leurs nervures calculées. */
const palmateFoliage = (o) => foliage({ color: '#ffffff', surface: undefined, veins: 1, ...o });
const tinted = (color, r, spread = 0.03) => new THREE.Color(color).offsetHSL(r.around(0.012), r.around(0.05), r.around(spread));

/** Nappe de points (t : le long de la feuille, s : en travers, de −1 à 1) placés par la fonction shape. */
function sheet(columns, rows, shape) {
  const g = new THREE.PlaneGeometry(1, 2, columns, rows), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...shape(uv.getX(i), p.getY(i)));
  g.computeVertexNormals(); return g;
}

/** Foliole de tomate : bord découpé en dents irrégulières, limbe cloqué, pointe retombante. */
export function leaflet(length, width, seed) {
  const phase = seed * 1.7;
  return sheet(18, 4, (t, s) => {
    const tooth = (t * 4.2 + (s > 0 ? 0.35 : 0) + phase) % 1, half = width * Math.sin(Math.PI * t ** 0.62) ** 0.85 * (0.68 + 0.42 * tooth ** 1.6);
    return [t * length, Math.abs(s) * half * 0.35 - 0.38 * t * t * length + 0.03 * length * Math.sin(t * 21 + phase) * Math.sin(s * 5), s * half];
  });
}

/** Feuille composée de tomate : un axe, trois paires de grandes folioles, de petites entre elles et une au bout. */
export function tomatoLeaf(seed = 1) {
  const r = random(seed + 40), axis = spline([0, 0, 0], [0.35, 0.05, r.around(0.03)], [0.7, -0.02, r.around(0.05)], [0.92, -0.14, r.around(0.05)]), parts = [new THREE.TubeGeometry(axis, 10, 0.011, 5)], d = new THREE.Object3D();
  const attach = (at, side, length) => {
    axis.getPoint(at, d.position); d.rotation.set(side * r.between(0.1, 0.4), -side * r.between(0.95, 1.3), r.around(0.18) - 0.12, 'YXZ'); d.updateMatrix();
    parts.push(leaflet(length, length * r.between(0.27, 0.34), r() * 9).translate(0.03, 0, 0).applyMatrix4(d.matrix));
  };
  [[0.36, 0.3], [0.6, 0.37], [0.83, 0.32]].forEach(([at, length]) => [-1, 1].forEach((side) => attach(at + r.around(0.03), side, length * r.between(0.85, 1.12))));
  [0.48, 0.71].forEach((at) => [-1, 1].forEach((side) => attach(at, side, r.between(0.09, 0.14)))); attach(1, 0, 0.42);
  return mergeGeometries(parts);
}

/** Feuille palmée : lobes disposés en éventail, échancrée au pétiole (courge peu découpée, figuier très découpé). */
export function palmateLeaf(lobes, depth, droop = 0.35) {
  const rings = 7, turns = 70, pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= turns; j++) {
    const k = i / rings, a = (j / turns) * 2 * Math.PI - Math.PI, step = 5.2 / lobes, off = Math.abs(a / step - Math.round(a / step)) * 2;
    const edge = (1 - depth * off ** 1.3) * (1 - 0.18 * Math.abs(a) / Math.PI) * (1 - 0.72 * Math.exp(-(((Math.PI - Math.abs(a)) / 0.3) ** 2))) * (1 + 0.035 * Math.sin(a * 31)), q = k * edge;
    pos.push(Math.cos(a) * q, 0.16 * q - droop * q * q + 0.05 * q * Math.cos(off * Math.PI), Math.sin(a) * q); uv.push(0.275 * Math.min(1, off), 0.5 + 0.5 * Math.min(1, off)); // nervures au milieu des lobes seulement
    if (i < rings && j < turns) { const n = i * (turns + 1) + j, m = n + turns + 1; idx.push(n, n + 1, m, m, n + 1, m + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Feuille de salade : étroite à la base, large et frisée au bord. */
const saladLeaf = (ruffle, width) => sheet(16, 10, (along, s) => {
  const t = 1 - (1 - along) ** 1.7, half = width * t ** 0.55 * Math.sqrt(Math.max(0.0004, 1 - t ** 4)), edge = Math.max(Math.abs(s) ** 3 * t, t ** 6);
  return [t * (1 - 0.2 * s * s), 0.22 * s * s * half + 0.12 * t - 0.2 * t ** 3 + ruffle * edge * Math.sin(t * 13 + s * 5), s * half];
});
/** Salades : teinte des feuilles extérieures, teinte du cœur, frisure, largeur et port. */
export const SALADS = {
  batavia: { outer: '#3f9a2b', heart: '#a6dc55', ruffle: 0.06, width: 0.56, lift: [0.28, 1.62] },
  rouge: { outer: '#7a2338', heart: '#8fc24a', ruffle: 0.075, width: 0.5, lift: [0.3, 1.6] },
  romaine: { outer: '#2f8a2c', heart: '#9ed34f', ruffle: 0.03, width: 0.4, lift: [0.75, 1.6] },
};
/** Salade pommée et ferme : couronne de feuilles serrées autour d'un cœur clair. */
export function lettuce(size = 0.14, seed = 1, kind = 'batavia') {
  const { outer, heart, ruffle, width, lift } = SALADS[kind], r = random(seed), count = 28;
  return instances(saladLeaf(ruffle, width), foliage({ coat: 0.05 }), count, (d, i) => {
    const inner = i / (count - 1); d.rotation.set(0, i * 2.4 + r.around(0.15), mix(...lift, inner ** 0.8) + r.around(0.08)); d.scale.setScalar(size * mix(1.1, 0.62, inner) * r.between(0.92, 1.08)); d.position.y = 0.006 + inner * size * 0.12;
    return tinted(outer, r).lerp(new THREE.Color(heart), inner ** 1.5);
  });
}

/** Poireau : fût blanc, puis feuilles rubanées bleu-vert rangées en éventail sur deux côtés. */
export function leek(height = 0.42, seed = 1) {
  const g = group(), r = random(seed), ribbon = sheet(16, 2, (t, s) => { const lean = 0.12 + 1.5 * t * t, half = 0.045 * Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.68)) ** 0.7; return [Math.sin(lean) * t * 0.62, Math.cos(lean * 0.72) * t + Math.abs(s) * half * 0.5, s * half]; });
  add(g, new THREE.CylinderGeometry(0.012, 0.014, height * 0.42, 14), mat({ color: '#f1f3df', color2: '#cfe0ae', freq: 9, rough: 0.35, coat: 0.4 }), 0, height * 0.2, 0);
  g.add(instances(ribbon, foliage({ color: '#ffffff', surface: undefined, rough: 0.55 }), 9, (d, i) => { d.position.y = height * (0.26 + 0.025 * i); d.rotation.y = (i % 2) * Math.PI + r.around(0.22); d.scale.setScalar(height * mix(0.95, 0.6, i / 8) * r.between(0.9, 1.1)); return tinted(i < 6 ? '#3f7f63' : '#6ba86a', r); }));
  g.rotation.y = r() * 6; return g;
}

/** Aubergine : port ramifié, larges feuilles mates, fruits violet-noir sous leur calice, fleurs mauves. */
export function eggplant(height = 0.6, seed = 1) {
  const g = group(), r = random(seed * 5 + 1), stem = mat({ color: '#5b4a52', color2: '#6f8a4a', freq: 6, rough: 0.7 }), leaves = [], fruits = [], flowers = [];
  const trunk = spline([0, 0, 0], [r.around(0.012), height * 0.5, r.around(0.012)], [r.around(0.03), height, r.around(0.03)]);
  const branches = [trunk, ...[1, 2, 3, 4].map((k) => { const a = k * 1.57 + r.around(0.4), reach = height * r.between(0.22, 0.34), from = trunk.getPoint(0.2 + 0.07 * k); return spline(from, [Math.cos(a) * reach * 0.6, mix(from.y, height, 0.45), Math.sin(a) * reach * 0.6], [Math.cos(a) * reach, height * r.between(0.78, 0.98), Math.sin(a) * reach]); })];
  branches.forEach((line, k) => {
    add(g, new THREE.TubeGeometry(line, 14, k ? 0.0055 : 0.008, 6), stem);
    for (let i = 0; i < 6; i++) leaves.push({ at: line.getPoint(0.25 + 0.15 * i), a: k * 1.57 + i * 2.4, s: r.between(0.12, 0.19) * (1 - 0.06 * i) });
    fruits.push({ at: line.getPoint(r.between(0.45, 0.7)), a: k * 1.57 + 0.8, s: r.between(0.75, 1.2) }); flowers.push({ at: line.getPoint(0.93), a: k * 2.1 });
  });
  g.add(instances(leafGeometry(1, 0.36, 0.1, 0.05), foliage({ coat: 0 }), leaves.length, (d, i) => { const { at, a, s } = leaves[i]; d.position.copy(at); d.rotation.set(0, a, r.between(-0.35, 0.3)); d.scale.setScalar(s); return tinted('#4c8a45', r, 0.05); }));
  const skin = new THREE.SphereGeometry(0.03, 24, 20), p = skin.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.03, slim = 0.82 - 0.24 * y; p.setXYZ(i, p.getX(i) * slim, y * 0.062, p.getZ(i) * slim); } skin.computeVertexNormals();
  const hang = ({ at, a, s }, d) => { d.position.copy(at).add(V(Math.cos(a) * 0.035, -0.045 * s, Math.sin(a) * 0.035)); d.scale.setScalar(s); };
  g.add(instances(skin, mat({ color: '#2a1033', color2: '#431a4d', freq: 6, rough: 0.12, coat: 1 }), fruits.length, (d, i) => { hang(fruits[i], d); d.position.y -= 0.045 * fruits[i].s; }));
  g.add(instances(leafGeometry(0.036, 0.014, -0.5), stem.clone(), fruits.length * 5, (d, i) => { hang(fruits[Math.floor(i / 5)], d); d.position.y += 0.014; d.rotation.set(0, i * 1.257, -0.5); return '#7fa35a'; }));
  g.add(instances(leafGeometry(0.02, 0.009, 0.1), mat({ color: '#a77bd6', rough: 0.6, side: THREE.DoubleSide }), flowers.length * 5, (d, i) => { const { at, a } = flowers[Math.floor(i / 5)]; d.position.copy(at); d.rotation.set(0.5, a + i * 1.257, 0.2); }));
  return g;
}

/** Courge : pétioles dressés, grandes feuilles palmées, fleurs jaunes et fruits côtelés posés au sol. */
export function squash(spread = 0.24, seed = 1, skin = '#e0701c') {
  const g = group(), r = random(seed * 3 + 2), stalk = mat({ color: '#7fae52', rough: 0.8 }), tops = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4 + r.around(0.3), q = spread * mix(1, 0.25, i / 10) * r.between(0.85, 1.1); return { p: V(Math.cos(a) * q, spread * mix(0.45, 1.05, i / 10), Math.sin(a) * q), a, s: spread * mix(0.5, 0.34, i / 10) }; });
  const blooms = [0, 1, 2].map((k) => V(Math.cos(0.5 + k * 2.1) * spread * 0.4, spread * 1.12, Math.sin(0.5 + k * 2.1) * spread * 0.4));
  g.add(new THREE.Mesh(mergeGeometries([...tops.map(({ p }) => p), ...blooms].map((p) => new THREE.TubeGeometry(spline([0, 0, 0], [p.x * 0.35, p.y * 0.75, p.z * 0.35], p.toArray()), 9, 0.0045, 6))), stalk));
  g.add(instances(palmateLeaf(5, 0.24), palmateFoliage({ rough: 0.7, coat: 0 }), tops.length, (d, i) => { const { p, a, s } = tops[i]; d.position.copy(p); d.rotation.set(0, -a, -0.22 + r.around(0.15)); d.scale.setScalar(s); return tinted('#3d8a35', r, 0.05); }));
  const rind = new THREE.SphereGeometry(1, 48, 24), q = rind.attributes.position; for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], rib = 1 - 0.09 * Math.abs(Math.cos(Math.atan2(z, x) * 5)) ** 3, dip = 1 - 0.3 * Math.max(0, Math.abs(y) - 0.7); q.setXYZ(i, x * rib, y * 0.74 * dip, z * rib); } rind.computeVertexNormals();
  [[1.15, 1.02, 0.055], [2.3, 0.95, 0.045]].forEach(([a, k, s]) => { const x = Math.cos(a) * spread * k, z = Math.sin(a) * spread * k; add(g, rind, mat({ color: skin, color2: new THREE.Color(skin).multiplyScalar(0.75), freq: 1.6, rough: 0.35, coat: 0.5 }), x, s * 0.7, z).scale.setScalar(s); add(g, new THREE.CylinderGeometry(0.004, 0.007, 0.028, 7), stalk, x, s * 1.45, z).rotation.z = 0.35; });
  g.add(instances(leafGeometry(0.045, 0.021, 0.5), mat({ color: '#f7b81c', rough: 0.55, side: THREE.DoubleSide }), 15, (d, i) => { d.position.copy(blooms[Math.floor(i / 5)]); d.rotation.set(0, i * 1.257, 0.75); }));
  return g;
}

const lemon = new THREE.SphereGeometry(0.02, 18, 14).scale(1, 1.3, 1), fig = new THREE.SphereGeometry(0.016, 16, 12).scale(1, 1.25, 1);
/** Jeunes arbres de pépinière : silhouette, feuille, couleur et fruits de chaque espèce. */
export const SAPLINGS = {
  figuier: { branches: 4, reach: 0.34, leaves: 6, size: [0.075, 0.11], leaf: () => palmateLeaf(5, 0.62, 0.25), color: '#4f9038', bark: '#8d8578', rough: 0.75, fruit: [fig, '#5d3a5e', 4] },
  olivier: { branches: 8, reach: 0.3, leaves: 26, size: [0.035, 0.055], leaf: () => leafGeometry(1, 0.13, 0.08), color: '#8ba57c', bark: '#8a8071', rough: 0.95, fruit: [fig, '#46513a', 7] },
  citronnier: { branches: 7, reach: 0.27, leaves: 15, size: [0.05, 0.078], leaf: () => leafGeometry(1, 0.3, 0.2), color: '#2f7f2b', bark: '#6d6a4c', rough: 0.75, fruit: [lemon, '#f4cf26', 6] },
};
export function sapling(kind, height = 0.5, seed = 1) {
  const { branches, reach, leaves, size, leaf, color, bark, rough, fruit: [fruit, hue, crop] } = SAPLINGS[kind], g = group(), r = random(seed * 11 + 5), trunk = height * 0.42;
  const lines = Array.from({ length: branches }, (_, k) => { const a = k * 2.4 + r.around(0.3), q = height * reach * r.between(0.75, 1.1), y = trunk * r.between(0.75, 1.05); return spline([0, k ? y : 0, 0], [Math.cos(a) * q * 0.5, mix(y, height, 0.45), Math.sin(a) * q * 0.5], [Math.cos(a) * q, height * r.between(0.72, 1), Math.sin(a) * q]); });
  g.add(new THREE.Mesh(mergeGeometries([new THREE.TubeGeometry(spline([0, 0, 0], [r.around(0.008), trunk * 0.6, r.around(0.008)], [0, trunk * 1.05, 0]), 8, height * 0.017, 7), ...lines.map((line) => new THREE.TubeGeometry(line, 10, height * 0.007, 5))]), mat({ color: bark, rough: 0.95, bump: 0.7, freq: 40 })));
  g.add(instances(leaf(), (kind === 'figuier' ? palmateFoliage : foliage)({ rough, coat: 0.3 * (1 - rough) }), branches * leaves, (d, i) => {
    const line = lines[i % branches], at = 0.35 + 0.65 * Math.floor(i / branches) / (leaves - 1), a = i * 2.4; line.getPoint(at, d.position); d.quaternion.setFromUnitVectors(UP, line.getTangent(at).lerp(UP, 0.4).normalize()); d.rotateY(a); d.rotateZ(r.between(0, 0.7)); d.scale.setScalar(r.between(...size) * height / 0.5); return tinted(color, r, 0.045);
  }));
  g.add(instances(fruit, mat({ color: hue, rough: 0.4, coat: 0.5 }), crop, (d, i) => { lines[i % branches].getPoint(r.between(0.5, 0.85), d.position); d.position.y -= 0.022; d.scale.setScalar(r.between(0.75, 1)); }));
  return g;
}
