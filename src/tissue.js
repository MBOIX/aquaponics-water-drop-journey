import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mix, random } from './kit.js';

/** Frontières d'une cellule avec ses voisines : [direction, distance au centre]. Une grande cellule repousse une petite. */
export function borders([x, y, size], cells) {
  return cells.flatMap(([a, b, other]) => { const d = Math.hypot(a - x, b - y); return d < 1e-6 || d > 3 * (size + other) ? [] : [[Math.atan2(b - y, a - x), (d * d + size * size - other * other) / (2 * d)]]; });
}

/** Distance du centre au contour dans une direction. `crisp` règle les angles : vifs s'il est grand, arrondis s'il est petit. */
export const outline = (edges, angle, inset, crisp) => edges.reduce((sum, [a, d]) => { const c = Math.cos(angle - a); return c > 0.05 ? sum + (c / Math.max(0.02, d - inset)) ** crisp : sum; }, 0) ** (-1 / crisp);

/**
 * Cellules végétales tranchées, vues de dessus : parois communes, tranche claire, intérieur creux.
 * Chaque cellule : { at: [x, y, taille], wall, rim, inside, floor, crisp }, en couleurs et en unités du décor.
 */
export function cellTissue(cells, ghosts = [], seed = 1) {
  const r = random(seed), everyone = [...cells.map((c) => c.at), ...ghosts], position = [], color = [], uv = [], index = [];
  cells.forEach(({ at, wall, rim, inside, floor, bottom = 0, crisp = 16 }) => {
    const edges = borders(at, everyone), turns = at[2] > 0.3 ? 40 : 24, top = 1 + r.around(0.07), start = position.length / 3, tints = [inside, rim, rim, inside, inside, floor].map((c) => new THREE.Color(c)), shade = r.between(0.86, 1.1);
    const rows = [[0.012, bottom - 0.4, crisp * 2], [0.012, top - 0.035, crisp * 2], [wall * 0.55, top, crisp * 1.4], [wall, top - 0.05, crisp], [wall * 1.05, mix(bottom, top, 0.5), crisp], [wall * 1.25, bottom, crisp]];
    rows.forEach(([inset, z, sharp], k) => { for (let i = 0; i <= turns; i++) { const a = (i / turns) * 2 * Math.PI, q = outline(edges, a, inset, sharp), sag = k > 3 ? 0.02 * Math.sin(a * 3 + start) * at[2] : 0; position.push(at[0] + Math.cos(a) * (q + sag), at[1] + Math.sin(a) * (q + sag), z); uv.push((i / turns) * Math.max(1, Math.round(at[2] * 7)), z * 0.8 + k * 0.13); color.push(...tints[k].clone().multiplyScalar(shade).toArray()); } });
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < turns; i++) { const n = start + k * (turns + 1) + i, m = n + turns + 1; index.push(n, n + 1, m, m, n + 1, m + 1); }
    const last = start + (rows.length - 1) * (turns + 1), heart = position.length / 3; position.push(at[0], at[1], bottom - 0.03); uv.push(0.5, 0.5); color.push(...tints[5].clone().multiplyScalar(shade * 0.8).toArray());
    for (let i = 0; i < turns; i++) index.push(last + i, last + i + 1, heart);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** Ponctuation aréolée : un dôme percé en son centre, par où l'eau passe d'un vaisseau à l'autre. Axe : +z, vers l'intérieur. */
export function borderedPit() {
  const profile = [[0.36, -0.03], [0.34, 0.02], [0.27, 0.075], [0.18, 0.1], [0.115, 0.09], [0.09, 0.05], [0.085, -0.03]];
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2).scale(1, 0.78, 1);
}

/** Places des ponctuations d'un vaisseau, au milieu des intervalles laissés par une double hélice de pas `pitch`. */
export const pitPlaces = (height, pitch, step) => [0.25, 0.75].flatMap((shift) => Array.from({ length: Math.floor(height / pitch * 2 * Math.PI / step) }, (_, i) => [i * step, (i * step / (2 * Math.PI) + shift) * pitch - height / 2])).filter(([, y]) => Math.abs(y) < height / 2 - 1);

/** Microfibrilles de cellulose tendues sur une paroi courbe : faisceaux torsadés, croisés en couches. */
export function fibrilWall({ radius, from, sweep, height, count, thickness = 0.2, seed = 1 }) {
  const r = random(seed), ropes = [];
  for (let i = 0; i < count; i++) {
    const layer = i % 3, lean = [0.62, -0.5, 0.1][layer] + r.around(0.12), middle = from + r() * sweep, depth = radius + layer * thickness * 1.25 + r.around(0.05), phase = r() * 6, size = thickness * r.between(0.75, 1.15), length = height * r.between(0.85, 1.1), start = r.around(height * 0.15);
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const s = k / 8 - 0.5, a = middle + s * length * lean / radius + 0.012 * Math.sin(k * 1.7 + phase); return V(Math.sin(a) * depth, start + s * length, Math.cos(a) * depth); }));
    const rope = new THREE.TubeGeometry(line, 110, size, 14), { position: p, normal: n, uv } = rope.attributes;
    for (let k = 0; k < p.count; k++) { const bulge = size * 0.2 * Math.abs(Math.cos(uv.getY(k) * Math.PI * 5 + uv.getX(k) * length * 1.5 + phase)); p.setXYZ(k, p.getX(k) + n.getX(k) * bulge, p.getY(k) + n.getY(k) * bulge, p.getZ(k) + n.getZ(k) * bulge); uv.setXY(k, uv.getX(k) * length * 0.5, uv.getY(k)); }
    rope.computeVertexNormals(); ropes.push(rope);
  }
  return mergeGeometries(ropes);
}
