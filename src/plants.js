import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth, mix, V, mat, random, leafGeometry, instances, group, add, spline, blob } from './kit.js';
import { foliage, tomatoLeaf } from './vegetables.js';

const greens = (o) => mat({ color: '#3f8f35', color2: '#7cc04a', freq: 5, rough: 0.5, coat: 0.25, side: THREE.DoubleSide, veins: 1, rim: 0.12, rimColor: '#c8ff9a', ...o });

/**
 * Variétés de tomates : fruit (diamètre relatif, allongement, côtes), nombre par grappe, nombre de grappes
 * et teintes du plus mûr au plus vert.
 */
export const TOMATOES = [
  { name: 'cerise rouge', size: 0.62, long: 0.96, ribs: 0, fruits: [9, 14], trusses: [5, 7], ripening: ['#b8160c', '#d23417', '#e58a2c', '#9dbb46', '#6f9c36'] },
  { name: 'noire de Crimée', size: 1.45, long: 0.8, ribs: 0.07, fruits: [2, 4], trusses: [3, 5], ripening: ['#3b1417', '#5a2320', '#7c4a2a', '#73813a', '#5c8a34'] },
  { name: 'orange', size: 0.92, long: 0.94, ribs: 0, fruits: [5, 8], trusses: [4, 6], ripening: ['#e0660f', '#ee8a1e', '#e9b03a', '#a9bb48', '#749f3a'] },
  { name: 'poire jaune', size: 0.66, long: 1.42, ribs: 0, fruits: [7, 11], trusses: [4, 6], ripening: ['#f0b91e', '#f2cf45', '#d3cf4e', '#a3bd4c', '#769f3c'] },
  { name: 'cœur de bœuf', size: 1.6, long: 0.92, ribs: 0.1, fruits: [2, 3], trusses: [3, 4], ripening: ['#c93a35', '#d9573f', '#dd9247', '#a4b34d', '#6f9839'] },
  { name: 'verte zébrée', size: 0.95, long: 0.92, ribs: 0.03, fruits: [4, 7], trusses: [4, 5], ripening: ['#a8ad2f', '#98ab35', '#86a53a', '#74993a', '#648f36'] },
  { name: 'olivette', size: 0.88, long: 1.35, ribs: 0, fruits: [5, 9], trusses: [4, 6], ripening: ['#bd1d12', '#d5401d', '#e2812f', '#98b444', '#6c9a38'] },
];

let leafShapes;
/** Trois feuilles modèles, partagées par tous les plants. */
const tomatoLeaves = () => (leafShapes ??= [1, 2, 3].map(tomatoLeaf));

/** Plant de tomate palissé : tige, feuilles composées et grappes. La graine fixe la variété, le port et le feuillage. */
export function tomato(height = 1.2, seed = 1, variety = TOMATOES[seed % TOMATOES.length]) {
  const g = new THREE.Group(), r = random(seed * 17 + 3), sway = r.between(0.04, 0.09);
  const line = spline([0, 0, 0], [r.around(sway), height * 0.3, r.around(sway)], [r.around(sway), height * 0.62, r.around(sway)], [r.around(0.03), height, r.around(0.03)]);
  add(g, new THREE.TubeGeometry(line, 30, r.between(0.009, 0.013), 7), mat({ color: '#5f9a48', rough: 0.7 }));
  const count = Math.round(height * r.between(9, 11.5)), reach = r.between(0.26, 0.34), turn = r() * 6;
  const leaves = Array.from({ length: count }, (_, k) => { const age = 1 - (k + r() * 0.6) / count; return { base: line.getPoint(0.99 - 0.88 * age), a: turn + k * 2.4 + r.around(0.4), lift: mix(0.75, -0.25, Math.min(1, age * 1.6)) + r.around(0.15), size: reach * mix(0.38, 1.1, Math.min(1, age * 2.6)) * r.between(0.85, 1.12), color: new THREE.Color('#2f6f2b').lerp(new THREE.Color('#6aa83c'), Math.max(0, 1 - age * 3)).offsetHSL(r.around(0.012), 0, r.around(0.03)) }; });
  tomatoLeaves().forEach((geometry, k, all) => { const mine = leaves.filter((_, i) => i % all.length === k); g.add(instances(geometry, foliage({ rough: 0.62, coat: 0.08, wind: 0.6 }), mine.length, (d, i) => { const { base, a, lift, size, color } = mine[i]; d.position.copy(base); d.rotation.set(0, -a, lift); d.scale.setScalar(size); return color; })); });
  g.add(trusses(line, height, r, variety)); return g;
}

/** Fruit à épaules et, selon la variété, à côtes. */
function tomatoGeometry({ long, ribs }) {
  const g = new THREE.SphereGeometry(0.026, 28, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i) / 0.026, p.getZ(i)], k = 1 + ribs * Math.cos(Math.atan2(z, x) * 7) * (1 - y * y * 0.6), neck = long > 1.2 ? 1 - 0.24 * Math.max(0, y) : 1; p.setXYZ(i, x * k * neck, (y - 0.13 * Math.max(0, y) ** 6) * 0.026 * long, z * k * neck); }
  g.computeVertexNormals(); return g;
}

/** Grappes : les basses mûrissent d'abord, et dans chacune les fruits proches de la tige ; tout en haut, des fleurs. */
function trusses(line, height, r, { size, long, fruits: perTruss, trusses: perPlant, ripening, ribs }) {
  const g = group(), fruits = [], flowers = [], stems = [], stalk = mat({ color: '#6fa24c', rough: 0.7 }), count = Math.round(r.between(...perPlant)), turn = r() * 6;
  for (let k = 0; k < count; k++) {
    const rank = (k + r.between(0, 0.7)) / count, b = line.getPoint(0.17 + rank * 0.72), a = turn + k * 2.1 + r.around(0.7), out = V(Math.cos(a), 0, Math.sin(a)), across = V(-out.z, 0, out.x), n = Math.round(r.between(...perTruss)), reach = r.between(0.8, 1.25), drop = (0.07 + 0.013 * n * Math.sqrt(size)) * r.between(0.85, 1.2);
    const at = (o, y) => b.clone().addScaledVector(out, o * reach).add(V(0, y, 0)).toArray(), rachis = spline(b.toArray(), at(0.065, 0.012), at(0.105, -0.3 * drop), at(0.1, -drop));
    stems.push(new THREE.TubeGeometry(rachis, 16, 0.0035, 6));
    for (let j = 0; j < n; j++) {
      const u = 0.36 + 0.64 * (j + r() * 0.4) / n, node = rachis.getPoint(Math.min(1, u)), tip = node.clone().addScaledVector(across, (j % 2 ? 1 : -1) * r.between(0.017, 0.031) * (0.6 + 0.5 * size)).addScaledVector(out, r.around(0.018)).add(V(0, r.around(0.008) - 0.01, 0));
      stems.push(new THREE.TubeGeometry(spline(node.toArray(), node.clone().lerp(tip, 0.6).add(V(0, 0.006, 0)).toArray(), tip.toArray()), 5, 0.002, 5));
      const green = rank * 3.6 + (j / n) * 1.7 + r.around(0.55) - 0.7;
      if (rank > 0.78 && j > n * 0.25) flowers.push(tip); else fruits.push({ tip, tilt: r.around(0.25), size: size * r.between(0.8, 1.14) * (1 - 0.32 * j / n) * (green > 3 ? 0.72 : 1), color: shade(ripening, green, r) });
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(stems), stalk));
  g.add(instances(tomatoGeometry({ long, ribs }), mat({ color: '#ffffff', rough: 0.2, coat: 0.9 }), fruits.length, (d, i) => { const { tip, tilt, size: s, color } = fruits[i]; d.position.copy(tip); d.position.y -= 0.021 * s * long; d.rotation.set(tilt, i, tilt); d.scale.setScalar(s); return color; }));
  g.add(instances(leafGeometry(0.024, 0.0045, -0.35), stalk, fruits.length * 5, (d, i) => { const { tip, size: s } = fruits[Math.floor(i / 5)]; d.position.copy(tip); d.position.y += 0.003; d.rotation.y = i * 1.257; d.scale.setScalar(0.6 + 0.4 * s); }));
  if (flowers.length) g.add(instances(leafGeometry(0.017, 0.005, -0.3), mat({ color: '#f5d531', rough: 0.6, side: THREE.DoubleSide }), flowers.length * 5, (d, i) => { d.position.copy(flowers[Math.floor(i / 5)]); d.rotation.set(0.4, i * 1.257, 0); }));
  return g;
}

/** Teinte intermédiaire dans la gamme de mûrissement, avec un léger écart d'un fruit à l'autre. */
function shade(ripening, green, r) {
  const k = Math.max(0, Math.min(ripening.length - 1.001, green)), i = Math.floor(k);
  return new THREE.Color(ripening[i]).lerp(new THREE.Color(ripening[i + 1]), k - i).offsetHSL(r.around(0.008), 0, r.around(0.025));
}

/** Bouture ligneuse de pépinière. */
export function cutting(height = 0.45, seed = 1) {
  const g = new THREE.Group(), r = random(seed);
  add(g, new THREE.CylinderGeometry(0.006, 0.011, height, 7), mat({ color: '#6b4c33', rough: 0.9, bump: 0.6, freq: 40 }), 0, height / 2, 0);
  g.add(instances(leafGeometry(1, 0.3, 0.2), greens(), 12, (d, i) => {
    d.position.set(0, height * (0.35 + 0.65 * i / 11), 0); d.rotation.set(0, i * 2.4, 0.35); d.scale.setScalar(0.09 + r() * 0.05);
  }));
  return g;
}

/** Touffe de cinq feuilles, prise comme élément du houppier. */
function sprig() {
  const pos = [], idx = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257, tilt = 0.25 + 0.2 * (k % 2), at = (l, s) => [Math.cos(a) * l - Math.sin(a) * s, l * tilt, Math.sin(a) * l + Math.cos(a) * s], n = pos.length / 3;
    pos.push(...at(0.05, 0), ...at(0.55, 0.24), ...at(1, 0), ...at(0.55, -0.24)); idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0.5), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Feuillus d'arrière-plan : tronc, charpentières et houppier de touffes de feuilles autour d'un cœur sombre. */
export function forest(count, inner, outer, seed = 4) {
  const g = group(), r = random(seed), spots = [], lobes = [];
  while (spots.length < count) {
    const a = r() * Math.PI * 2, d = r.between(inner, outer), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 5 && Math.abs(x) < z * 0.75) continue; // dégage la vue au sud
    spots.push({ x, z, h: r.between(4, 7.5), color: ['#5f8f3c', '#6f9c45', '#83a64c', '#55853f'][spots.length % 4] });
  }
  spots.forEach((tree) => { for (let k = 0; k < 9; k++) { const a = k * 2.4 + r(), q = k ? tree.h * r.between(0.1, 0.24) : 0; lobes.push({ tree, p: V(tree.x + Math.cos(a) * q, tree.h * (0.46 + 0.052 * k + r.around(0.03)), tree.z + Math.sin(a) * q), s: tree.h * r.between(0.13, 0.2) * (1.12 - k * 0.035) }); } });
  const bark = mat({ color: '#5a4634', color2: '#33271c', freq: 4, bump: 1, rough: 0.95 }), up = V(0, 1, 0), limb = new THREE.CylinderGeometry(0.35, 1, 1, 8).translate(0, 0.5, 0);
  g.add(instances(limb, bark, count, (d, i) => { const { x, z, h } = spots[i]; d.position.set(x, 0, z); d.scale.set(h * 0.03, h * 0.75, h * 0.03); }));
  g.add(instances(limb, bark, lobes.length, (d, i) => { const { tree, p } = lobes[i]; d.position.set(tree.x, tree.h * 0.3, tree.z); const v = p.clone().sub(d.position); d.quaternion.setFromUnitVectors(up, v.clone().normalize()); d.scale.set(tree.h * 0.012, v.length(), tree.h * 0.012); }));
  g.add(instances(blob(1, 2, 0.3, 2, 5), mat({ color: '#ffffff', rough: 1 }), lobes.length, (d, i) => { d.position.copy(lobes[i].p); d.scale.setScalar(lobes[i].s * 0.8); return new THREE.Color(lobes[i].tree.color).multiplyScalar(0.4); }));
  g.add(instances(sprig(), mat({ color: '#ffffff', rough: 0.75, side: THREE.DoubleSide, wind: 0.05 }), lobes.length * 130, (d, i) => {
    const { tree, p, s } = lobes[Math.floor(i / 130)], n = V(r.around(1), r.around(1), r.around(1)).normalize();
    d.quaternion.setFromUnitVectors(up, n); d.rotateY(r() * 6); d.position.copy(p).addScaledVector(n, s * r.between(0.75, 1.12)); d.scale.setScalar(tree.h * r.between(0.028, 0.05));
    return new THREE.Color(tree.color).multiplyScalar(r.between(0.6, 1.1) * (0.8 + 0.3 * n.y));
  }));
  return g;
}
/**
 * Arbre entier en une seule géométrie, haut d'une unité, pour les paysages vus de loin. Les teintes
 * assombrissent le bas et l'intérieur du houppier ; les normales rayonnent, pour un ombrage doux.
 */
export function treeGeometry(seed, sprigs, leafSize) {
  const r = random(seed), up = V(0, 1, 0), d = new THREE.Object3D(), heart = V(0, 0.5, 0), parts = [];
  const lobes = Array.from({ length: 8 }, (_, k) => { const a = k * 2.4 + r(), q = k ? r.between(0.12, 0.24) : 0; return { p: V(Math.cos(a) * q, 0.4 + 0.05 * k + r.around(0.04), Math.sin(a) * q), s: r.between(0.15, 0.22) }; });
  const place = (geometry, shade) => {
    d.updateMatrix(); const g = geometry.applyMatrix4(d.matrix), p = g.attributes.position, colors = [], normals = [], n = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).sub(heart).normalize(); normals.push(n.x, n.y + 0.25, n.z); const k = shade * (0.55 + 0.6 * smooth(0.2, 0.95, p.getY(i))); colors.push(k, k, k); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); parts.push(g);
  };
  d.scale.set(0.03, 0.45, 0.03); place(new THREE.CylinderGeometry(0.6, 1, 1, 6).translate(0, 0.5, 0), 0.5);
  lobes.forEach(({ p, s }) => { d.position.copy(p); d.scale.setScalar(s * 0.86); place(mergeVertices(new THREE.SphereGeometry(1, 8, 6)), 0.5); });
  for (let i = 0; i < sprigs; i++) {
    const { p, s } = lobes[i % lobes.length], n = V(r.around(1), r.around(1) + 0.25, r.around(1)).normalize();
    d.quaternion.setFromUnitVectors(up, n); d.rotateY(r() * 6); d.position.copy(p).addScaledVector(n, s * r.between(0.8, 1.12)); d.scale.setScalar(leafSize * r.between(0.75, 1.3)); place(sprig(), r.between(0.7, 1.25));
  }
  return mergeGeometries(parts);
}
export { greens };
