import * as THREE from 'three';
import { V, mix, random, smooth } from './kit.js';

/** Épiderme : files de cellules allongées. Une cellule sur trois environ ne porte pas de poil. */
const FILES = 24, CELL = 0.74, EDGE = 0.12, RELIEF = 0.07, UP = V(0, 1, 0);
const stagger = (file) => { const x = Math.sin(file * 12.9898) * 43758.5453; return x - Math.floor(x); };
/** Les files ondulent un peu autour de la racine. */
const wave = (along) => 0.05 * Math.sin(along * 0.9) + 0.03 * Math.sin(along * 2.3 + 1);
const across = (a, out) => out.set(Math.cos(a), 0, Math.sin(a));

/** Racine à peu près verticale : axe, longueur et rayon, plus fin vers la pointe. */
export function rootShape(...points) {
  const axis = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), length = axis.getLength();
  return { axis, length, radius: (t) => 1.05 * Math.min(1, (1.001 - t) * 7) ** 0.5 };
}

/** Rang d'une cellule le long de sa file ; leur longueur varie. */
const rank = (file, along) => along / CELL + stagger(file) + 0.17 * Math.sin(along * 2.1 + file * 2.4);
/** Bombement (0 dans un sillon, 1 au sommet) et numéro de la cellule en un point de la surface. */
export function epidermis(angle, along) {
  const place = ((((angle + wave(along)) / (2 * Math.PI)) % 1) + 1) % 1 * FILES, file = Math.floor(place), u = place - file - 0.5, row = rank(file, along) + u * 0.22, cell = Math.floor(row), v = row - cell - 0.5;
  const wide = (0.5 - Math.abs(u)) * 2 * Math.PI * 1.05 / FILES, long = (0.5 - Math.abs(v)) * CELL, k = 1 - Math.min(1, Math.hypot(Math.max(0, 1 - wide / EDGE), Math.max(0, 1 - long / EDGE)));
  return { file, cell, bulge: Math.sqrt(1 - (1 - k) ** 2) };
}

/** Surface de la racine, chaque cellule en relief. Les anneaux sont orientés par le monde : aucune torsion possible. */
export function rootSkin({ axis, length, radius }) {
  const rings = 420, turns = FILES * 10, position = [], color = [], uv = [], index = [], c = V(0, 0, 0), n = V(0, 0, 0), groove = new THREE.Color('#b28d48'), crest = new THREE.Color('#fff2d2'), tint = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings; axis.getPointAt(t, c);
    for (let j = 0; j <= turns; j++) {
      const a = (j / turns) * 2 * Math.PI, { file, cell, bulge } = epidermis(a, t * length), own = stagger(file * 7 + cell * 3), q = radius(t) * (1 + 0.012 * Math.sin(a * 3 + t * 9)) - RELIEF * (1 - bulge) + 0.03 * own;
      across(a, n); position.push(c.x + n.x * q, c.y, c.z + n.z * q); uv.push((j / turns) * 4, t * length * 0.6);
      tint.copy(groove).lerp(crest, smooth(0.05, 0.9, bulge)).multiplyScalar(0.84 + 0.16 * own); color.push(tint.r, tint.g, tint.b);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < turns; j++) { const k = i * (turns + 1) + j, m = k + turns + 1; index.push(k, k + 1, m, m, k + 1, m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** Points d'émergence des poils : vers le bas de chaque cellule porteuse. `ripe` vaut 0 près de la pointe, où ils naissent, et 1 plus haut. */
export function hairRoots({ axis, length, radius }) {
  const roots = [];
  for (let file = 0; file < FILES; file++) for (let cell = 1; cell < length / CELL; cell++) {
    let along = cell * CELL; for (let i = 0; i < 12; i++) along += (cell + 0.74 - rank(file, along)) * CELL * 0.8;
    const t = along / length, ripe = smooth(0.9, 0.7, t); if (t > 0.98 || ripe < 0.03 || stagger(file * 5 + cell * 11) > 0.68) continue;
    const normal = across(((file + 0.5) / FILES) * 2 * Math.PI - wave(along), V(0, 0, 0)); roots.push({ at: axis.getPointAt(t).addScaledVector(normal, radius(t) - 0.03), normal, ripe });
  }
  return roots;
}

/**
 * Filament qui pousse pas à pas, dévie au hasard et glisse le long des grains au lieu de les traverser.
 * Renvoie ses points et ceux où il touche un grain.
 */
export function grow({ from, direction, length, step = 0.16, wander = 0.2, thickness = 0.05, grains, r }) {
  const points = [from.clone()], contacts = [], heading = direction.clone().normalize(), near = grains.filter(({ p, s }) => p.distanceTo(from) < length + s), away = V(0, 0, 0), drift = V(r.around(1), r.around(1), r.around(1));
  for (let gone = 0, at = from.clone(); gone < length; gone += step) {
    drift.add(V(r.around(0.7), r.around(0.7), r.around(0.7))).multiplyScalar(0.8); heading.addScaledVector(drift, wander).normalize(); at = at.clone().addScaledVector(heading, step);
    near.forEach(({ p, s }) => { const gap = away.subVectors(at, p).length() - s - thickness; if (gap >= 0) return; away.normalize(); at.addScaledVector(away, -gap); heading.addScaledVector(away, -heading.dot(away)).normalize(); contacts.push({ at: at.clone(), normal: away.clone() }); });
    points.push(at);
  }
  return { points, contacts, curve: new THREE.CatmullRomCurve3(points) };
}

/** Tubes effilés réunis en une géométrie : base évasée, bout arrondi. Chaque brin : { curve, thickness, flare }. */
export function filaments(strands, rings = 26, sides = 9) {
  const position = [], normal = [], uv = [], index = [], c = V(0, 0, 0), tangent = V(0, 0, 0), before = V(0, 0, 0), side = V(0, 0, 0), top = V(0, 0, 0), turn = new THREE.Quaternion(), n = V(0, 0, 0);
  strands.forEach(({ curve, thickness, flare = 0 }) => {
    const start = position.length / 3, length = curve.points.length > 1 ? curve.getLength() : 0, cap = thickness * 1.6 / length;
    for (let i = 0; i <= rings; i++) {
      const t = i < rings - 5 ? i / (rings - 5) * (1 - cap) : 1 - cap + cap * Math.sin((i - rings + 5) / 5 * Math.PI / 2); curve.getPoint(t, c); curve.getTangent(Math.min(t, 0.999), tangent);
      if (i === 0) { side.crossVectors(tangent, Math.abs(tangent.y) > 0.9 ? V(1, 0, 0) : UP).normalize(); } else side.applyQuaternion(turn.setFromUnitVectors(before, tangent)).normalize();
      before.copy(tangent); top.crossVectors(tangent, side);
      const tip = Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 1 + cap) / cap) ** 2)), q = thickness * (1 + flare * Math.exp(-t * length / (thickness * 3))) * tip;
      for (let j = 0; j <= sides; j++) { const a = (j / sides) * 2 * Math.PI; n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(top, Math.sin(a)); position.push(c.x + n.x * q, c.y + n.y * q, c.z + n.z * q); n.multiplyScalar(tip + 0.05).addScaledVector(tangent, 1 - tip).normalize(); normal.push(n.x, n.y, n.z); uv.push(t * length, j / sides); }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const k = start + i * (sides + 1) + j, m = k + sides + 1; index.push(k, k + 1, m, m, k + 1, m + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}

/** Grains serrés les uns contre les autres autour de la racine, en laissant libre le passage de la caméra : { p, s }. */
export function soilGrains({ axis }, count, r) {
  const grains = [], spine = Array.from({ length: 60 }, (_, i) => axis.getPointAt(i / 59));
  for (let tries = 0; grains.length < count && tries < count * 60; tries++) {
    const p = V(r.around(13), r.around(9), r.between(-10, 4)), s = mix(0.2, p.z > -1 ? 1 : 1.7, r() ** 2);
    if (p.z > 1.2 && Math.abs(p.x) < 4.5 + p.z || spine.some((c) => c.distanceTo(p) < 1.5 + s)) continue;
    if (grains.every((g) => g.p.distanceTo(p) > (g.s + s) * 0.93)) grains.push({ p, s });
  }
  return grains;
}

/** Colonies de microbes fixées sur les poils, la racine et les grains : { at, along, normal, kind }. */
export function colonies({ shape, hairs, grains, count, r }) {
  const found = [], n = V(0, 0, 0);
  while (found.length < count) {
    const host = r(), kind = Math.floor(r() * 3), size = Math.floor(r.between(5, 26));
    if (host < 0.5) { const { curve, thickness } = hairs[Math.floor(r() * hairs.length)], middle = r.between(0.08, 0.95); for (let i = 0; i < size; i++) { const t = Math.max(0.02, Math.min(0.98, middle + r.around(0.09))), along = curve.getTangent(t), normal = n.set(r.around(1), r.around(1), r.around(1)).cross(along).normalize().clone(); found.push({ at: curve.getPoint(t).addScaledVector(normal, thickness + 0.012), along, normal, kind }); } } else if (host < 0.8) {
      const a = r() * 2 * Math.PI, t = r.between(0.15, 0.95); for (let i = 0; i < size * 2; i++) { const b = a + r.around(0.28), s = Math.min(0.97, t + r.around(0.018)), normal = across(b, V(0, 0, 0)); found.push({ at: shape.axis.getPointAt(s).addScaledVector(normal, shape.radius(s) - RELIEF * (1 - epidermis(b, s * shape.length).bulge) + 0.02), along: V(-normal.z * r.around(1), 1, normal.x * r.around(1)).normalize(), normal, kind }); }
    } else { const { p, s } = grains[Math.floor(r() * grains.length)], pole = V(r.around(1), r.around(1), r() * 0.8 + 0.1).normalize(); for (let i = 0; i < size; i++) { const normal = pole.clone().add(V(r.around(0.3), r.around(0.3), r.around(0.3)).multiplyScalar(1 / Math.max(0.5, s))).normalize(); found.push({ at: p.clone().addScaledVector(normal, s * 0.98), along: V(r.around(1), r.around(1), r.around(1)).cross(normal).normalize(), normal, kind }); } }
  }
  return found.slice(0, count);
}
