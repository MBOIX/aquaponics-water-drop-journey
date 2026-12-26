/** Volumes organiques d'un seul tenant : des cônes arrondis fondus les uns dans les autres, puis maillés sans couture. */
import * as THREE from 'three';

/** Cône arrondi entre deux boules ; `flat` resserre la section en largeur (z). */
export const limb = (a, ra, b, rb, flat = 1) => ({ a, b, ra, rb, flat, ab: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], length2: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + ((b[2] - a[2]) / flat) ** 2 || 1 });

function distanceTo({ a, ab, ra, rb, flat, length2 }, x, y, z) {
  const px = x - a[0], py = y - a[1], pz = (z - a[2]) / flat, bz = ab[2] / flat, along = (px * ab[0] + py * ab[1] + pz * bz) / length2, u = along < 0 ? 0 : along > 1 ? 1 : along;
  const dx = px - ab[0] * u, dy = py - ab[1] * u, dz = pz - bz * u;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - ra - (rb - ra) * u) * (flat < 1 ? flat : 1);
}

const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/**
 * Distance au volume. parts : [{ limbs, soft, floor }] ; `soft` est l'étendue du fondu avec ce qui précède,
 * `floor` coupe la partie à plat (la plante d'un pied). carve : creux (bouche, narines).
 */
function field({ parts, carve = [] }, x, y, z) {
  let d = Infinity;
  for (const { limbs, soft = 0, floor } of parts) {
    let part = Infinity; for (const one of limbs) part = Math.min(part, distanceTo(one, x, y, z));
    if (floor !== undefined) part = Math.max(part, floor - y);
    d = soft && d < Infinity ? blend(d, part, soft) : Math.min(d, part);
  }
  for (const one of carve) d = Math.max(d, -distanceTo(one, x, y, z));
  return d;
}

const BLOCK = 4, COARSE = 16;

/** Ne garde que ce qui peut former la surface à moins de `radius` du centre, où la distance au volume vaut `d`. */
function nearby({ parts, carve }, [x, y, z], radius, d) {
  const close = parts.flatMap((part) => {
    const distances = part.limbs.map((one) => distanceTo(one, x, y, z)), nearest = Math.min(...distances);
    return nearest > Math.max(d, 0) + 2 * radius + (part.soft ?? 0) + SOFTEST ? [] : [{ ...part, limbs: part.limbs.filter((_, i) => distances[i] <= nearest + 2 * radius) }];
  });
  return { parts: close, carve };
}
/** Plus grand fondu employé : une partie peut encore en attirer une autre à cette distance. */
const SOFTEST = 0.75;

/** Maille la surface du volume par « surface nets » : un sommet par case traversée, donc des formes lisses et fermées. */
export function mesh(volume, min, max, cell) {
  const size = min.map((m, i) => Math.ceil((max[i] - m) / cell / COARSE) * COARSE + 1), [nx, ny, nz] = size, at = (i, j, k) => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz).fill(NaN), blocks = [];
  const each = (i, j, k, span, visit) => { for (let c = k; c <= k + span; c++) for (let b = j; b <= j + span; b++) for (let a = i; a <= i + span; a++) { const n = at(a, b, c); if (Number.isNaN(values[n])) values[n] = visit(a, b, c); } };
  /** Descend vers la surface ; les blocs entièrement dedans ou dehors sont remplis d'un coup, après les autres. */
  const plain = [], descend = (i, j, k, span, near) => {
    const center = [i, j, k].map((n, axis) => min[axis] + (n + span / 2) * cell), d = field(near, ...center), radius = span * cell * 0.87;
    if (Math.abs(d) > radius * 1.1) { plain.push([i, j, k, span, Math.sign(d)]); return; }
    const local = nearby(near, center, radius, d); if (span === BLOCK) { blocks.push([i, j, k, local]); return; }
    const half = span / 2; for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) descend(i + a * half, j + b * half, k + c * half, half, local);
  };
  for (let k = 0; k < nz - 1; k += COARSE) for (let j = 0; j < ny - 1; j += COARSE) for (let i = 0; i < nx - 1; i += COARSE) descend(i, j, k, COARSE, volume);
  for (const [i, j, k, local] of blocks) each(i, j, k, BLOCK, (a, b, c) => field(local, min[0] + a * cell, min[1] + b * cell, min[2] + c * cell));
  for (const [i, j, k, span, side] of plain) each(i, j, k, span, () => side);

  const vertex = new Int32Array(values.length).fill(-1), positions = [], index = [], corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cells = blocks.flatMap(([i, j, k]) => { const list = []; for (let c = 0; c < BLOCK; c++) for (let b = 0; b < BLOCK; b++) for (let a = 0; a < BLOCK; a++) list.push([i + a, j + b, k + c]); return list; });
  for (const [i, j, k] of cells) {
    const base = at(i, j, k), v = corners.map((o) => values[base + o]); if (v.every((x) => x > 0) || v.every((x) => x <= 0)) continue;
    let [x, y, z, n] = [0, 0, 0, 0];
    for (const [p, q] of edges) { if ((v[p] > 0) === (v[q] > 0)) continue; const u = v[p] / (v[p] - v[q]); x += (p & 1) + u * ((q & 1) - (p & 1)); y += ((p >> 1) & 1) + u * (((q >> 1) & 1) - ((p >> 1) & 1)); z += (p >> 2) + u * ((q >> 2) - (p >> 2)); n++; }
    vertex[base] = positions.length / 3; positions.push(min[0] + (i + x / n) * cell, min[1] + (j + y / n) * cell, min[2] + (k + z / n) * cell);
  }
  const steps = [1, nx, nx * ny];
  for (const [i, j, k] of cells) {
    const base = at(i, j, k), inside = values[base] <= 0;
    [[1, 2], [2, 0], [0, 1]].forEach(([u, w], axis) => {
      if ((values[base + steps[axis]] <= 0) === inside || [i, j, k][u] === 0 || [i, j, k][w] === 0) return;
      const quad = [base, base - steps[u], base - steps[u] - steps[w], base - steps[w]].map((n) => vertex[n]); if (quad.includes(-1)) return;
      const [a, b, c, d] = inside ? quad : [...quad].reverse(); index.push(a, b, c, a, c, d);
    });
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(index); geometry.computeVertexNormals(); return geometry;
}
