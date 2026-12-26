import * as THREE from 'three';
import { tile } from './surfaces.js';

/** Rayon de l'arrondi entre fond et paroi, et saillie des nervures moulées, en mètres : la signature d'une cuve en plastique. */
const FILLET = 0.09, RIB = { depth: 0.012, half: 0.03 }, LINER = 'polyethylene';

/** Profil intérieur, du bord du fond jusqu'en haut : arrondi, puis paroi légèrement évasée et nervurée. Points [rayon, hauteur]. */
export function tankProfile(radius, bottom, top, ribs = []) {
  const foot = radius * 0.95, corner = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI / 2; return [foot - FILLET + Math.sin(a) * FILLET, bottom + FILLET - Math.cos(a) * FILLET]; });
  const start = bottom + FILLET, count = Math.round((top - start) / 0.006), bulge = (y) => ribs.reduce((sum, at) => sum + RIB.depth * Math.max(0, 1 - ((y - at) / RIB.half) ** 2) ** 2, 0);
  return [...corner, ...Array.from({ length: count }, (_, i) => { const y = start + ((i + 1) / count) * (top - start); return [foot + (radius - foot) * (y - start) / (top - start) - bulge(y), y]; })];
}

/** Paroi et fond d'une cuve moulée, à l'échelle réelle. Assez de facettes pour que l'ombrage de contact n'en souligne aucune. */
export function tankLiner(radius, bottom, top, ribs) {
  const profile = tankProfile(radius, bottom, top, ribs), wall = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 224);
  // Un nombre entier de carreaux sur le tour : la texture se raccorde.
  const around = Math.round(2 * Math.PI * radius / 0.54) * 0.54;
  return { wall: tile(wall, LINER, around, top - bottom), floor: tile(new THREE.CircleGeometry(profile[0][0] + 0.002, 96).rotateX(-Math.PI / 2).translate(0, bottom, 0), LINER, radius * 2, radius * 2) };
}

/** Contour d'un rectangle aux coins arrondis, rentré de `inset` : points [x, z, distance parcourue]. */
function roundedOutline(width, depth, corner, inset) {
  const [w, d] = [width / 2 - corner, depth / 2 - corner], arc = 14, straight = 40, points = [];
  [[w, d, 0], [-w, d, 1], [-w, -d, 2], [w, -d, 3]].forEach(([x, z, quarter], k, all) => {
    for (let i = 0; i <= arc; i++) { const a = (quarter + i / arc) * Math.PI / 2; points.push([x + Math.cos(a) * (corner - inset), z + Math.sin(a) * (corner - inset)]); }
    const [nx, nz] = all[(k + 1) % 4], [fx, fz] = points.at(-1), a = (quarter + 1) * Math.PI / 2, [tx, tz] = [nx + Math.cos(a) * (corner - inset), nz + Math.sin(a) * (corner - inset)];
    for (let i = 1; i < straight; i++) points.push([fx + (tx - fx) * i / straight, fz + (tz - fz) * i / straight]);
  });
  let along = 0; return [...points, points[0]].map(([x, z], i, all) => { if (i) along += Math.hypot(x - all[i - 1][0], z - all[i - 1][1]); return [x, z, along]; });
}

/** Bac rectangulaire moulé (demi-IBC) : coins et pied arrondis, `ribs` nervures horizontales. Paroi et fond, à l'échelle réelle. */
export function boxLiner(width, depth, bottom, top, ribs = [], corner = 0.09) {
  // tankProfile donne le retrait de la paroi à chaque hauteur ; une cuve droite de rayon 1 sert de gabarit.
  const profile = tankProfile(1 / 0.95, bottom, top, ribs).map(([r, y]) => [Math.max(0, 1 - Math.min(1, r)), y]), rows = profile.map(([inset]) => roundedOutline(width, depth, corner, Math.min(inset, corner * 0.98))), columns = rows[0].length, around = rows.at(-1).at(-1)[2];
  const position = [], uv = [], index = [];
  rows.forEach((row, i) => row.forEach(([x, z, along]) => { position.push(x, profile[i][1], z); uv.push(along / row.at(-1)[2], (profile[i][1] - bottom) / (top - bottom)); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < columns - 1; j++) { const a = i * columns + j, b = a + columns; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const wall = new THREE.BufferGeometry(); wall.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); wall.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wall.setIndex(index); wall.computeVertexNormals();
  return { wall: tile(wall, LINER, Math.round(around / 0.54) * 0.54, top - bottom), floor: tile(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(0, bottom, 0), LINER, width, depth) };
}
