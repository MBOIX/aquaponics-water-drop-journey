import { HEADER } from '../src/lightfield.js';

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export const gridSize = ({ min, max, cell }) => min.map((v, i) => Math.round((max[i] - v) / cell) + 1);
export const gridPoint = ({ min, cell }, [nx, ny], i) => [min[0] + (i % nx) * cell, min[1] + (Math.floor(i / nx) % ny) * cell, min[2] + Math.floor(i / (nx * ny)) * cell];

/** Un point enfermé dans un solide ne voit rien : il reprend la moyenne de ses voisins valables, de proche en proche. */
export function fillBuried(probes, [nx, ny, nz], limit = 0.3) {
  const valid = probes.map((p) => p.buried <= limit), at = (x, y, z) => x + nx * (y + ny * z);
  for (let pass = 0; pass < 6; pass++) {
    const found = [];
    probes.forEach((_, i) => {
      if (valid[i]) return;
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny)), near = [];
      for (let c = z - 1; c <= z + 1; c++) for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz && valid[at(a, b, c)]) near.push(probes[at(a, b, c)]);
      if (near.length) found.push([i, near]);
    });
    if (!found.length) break;
    found.map(([i, near]) => [i, ['mean', 'aim'].map((k) => [0, 1, 2].map((c) => near.reduce((sum, p) => sum + p[k][c], 0) / near.length))]).forEach(([i, [mean, aim]]) => { probes[i] = { mean, aim, buried: 0 }; valid[i] = true; });
  }
  return probes;
}

/** Fichier de lumière : en-tête, puis teintes (racine carrée, sur 8 bits) et directions. */
export function encode({ min, cell }, size, probes, reference) {
  const peak = Math.max(...probes.map((p) => Math.max(...p.mean))), count = probes.length * 4, bytes = new Uint8Array(HEADER * 4 + count * 2), level = (v) => Math.round(255 * Math.max(0, Math.min(1, v)));
  new Float32Array(bytes.buffer, 0, HEADER).set([...min, cell, ...size, peak, luminance(reference.mean)]);
  probes.forEach(({ mean, aim }, i) => { bytes.set([...mean.map((v) => level(Math.sqrt(v / peak))), 255], HEADER * 4 + i * 4); bytes.set([...aim.map((v) => level(v * 0.5 + 0.5)), 255], HEADER * 4 + count + i * 4); });
  return bytes;
}
