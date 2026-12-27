import * as THREE from 'three';
import { V, random } from './kit.js';

/** Dans la glace, l'hydrogène est à 0,96 Å de son oxygène, et l'oxygène voisin à 2,76 Å. */
export const COVALENT = 0.96 / 2.76;

/** Oxygènes de la glace Ih, axe hexagonal selon z : quatre par maille, chacun à une distance `bond` de ses quatre voisins. */
function sites(bond, reach) {
  const a = bond * Math.sqrt(8 / 3), c = bond * 8 / 3, z = 1 / 16, found = [], n = Math.ceil(reach / (a * 0.86)) + 1, layers = Math.ceil(reach / c) + 1;
  const cell = [[1 / 3, 2 / 3, z], [2 / 3, 1 / 3, -z], [2 / 3, 1 / 3, z + 0.5], [1 / 3, 2 / 3, 0.5 - z]];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -layers; k <= layers; k++) cell.forEach(([u, v, w]) => { const x = i + u, y = j + v; found.push(V(a * (x - y / 2), a * y * Math.sqrt(3) / 2, c * (k + w))); });
  return found;
}

/** Distance au centre dans un prisme à base hexagonale, forme naturelle d'un cristal de glace. */
const hexagonal = ({ x, y }) => Math.max(...[0, 1, 2].map((k) => Math.abs(x * Math.cos(k * Math.PI / 3) + y * Math.sin(k * Math.PI / 3))));

/**
 * Cristal de glace Ih taillé en prisme. Les hydrogènes suivent les règles de Bernal et Fowler : deux par oxygène, un seul par
 * liaison, et leur désordre est tiré au hasard. Pour cela, on parcourt toutes les liaisons par des boucles fermées : chaque
 * molécule est quittée autant de fois qu'elle est atteinte, donc donne deux hydrogènes et en reçoit deux.
 */
export function iceLattice({ bond = 1, radius = 4, depth = 3, seed = 7 } = {}) {
  const all = sites(bond, Math.hypot(radius, depth) + bond * 2), inside = all.filter((p) => hexagonal(p) <= radius && Math.abs(p.z) <= depth), rank = new Map(inside.map((p, i) => [p, i]));
  const OUTSIDE = inside.length, bonds = [], around = Array.from({ length: inside.length + 1 }, () => []);
  const join = (from, to, start, end) => { const link = { ends: [from, to], points: [start, end], used: false }; bonds.push(link); around[from].push(link); around[to].push(link); };
  inside.forEach((p, i) => all.forEach((q) => { if (q !== p && Math.abs(p.distanceTo(q) - bond) < bond * 0.05) { const j = rank.get(q) ?? OUTSIDE; if (j > i) join(i, j, p, q); } }));
  const r = random(seed), donations = [];
  bonds.forEach((first) => {
    let at = first.ends[0];
    for (let free = around[at].filter((b) => !b.used); free.length; free = around[at].filter((b) => !b.used)) {
      const link = free[Math.floor(r() * free.length)], way = link.ends[0] === at ? 0 : 1; link.used = true;
      donations.push({ donor: link.ends[way], acceptor: link.ends[1 - way], from: link.points[way], to: link.points[1 - way] }); at = link.ends[1 - way];
    }
  });
  const hydrogens = donations.filter(({ donor }) => donor !== OUTSIDE).map(({ donor, from, to }) => ({ donor, position: from.clone().lerp(to, COVALENT) }));
  const links = donations.filter(({ donor, acceptor }) => donor !== OUTSIDE && acceptor !== OUTSIDE);
  return { oxygens: inside, hydrogens, links };
}

const UP = V(0, 1, 0);
/** Couche un bâtonnet entre deux fractions du segment allant de `from` à `to`. */
function lay(d, from, to, start, end) {
  const v = to.clone().sub(from), length = v.length();
  d.position.copy(from).addScaledVector(v, (start + end) / 2); d.scale.y = length * (end - start); d.quaternion.setFromUnitVectors(UP, v.divideScalar(length));
}

/** Pièces du cristal à dessiner en instances : atomes, liaisons covalentes et tirets des liaisons hydrogène. */
export function latticeParts({ oxygens, hydrogens, links }) {
  const DASHES = 3, FIRST = COVALENT + 0.14, LAST = 0.79, pitch = (LAST - FIRST) / DASHES;
  return {
    oxygens: [oxygens.length, (d, i) => d.position.copy(oxygens[i])],
    hydrogens: [hydrogens.length, (d, i) => d.position.copy(hydrogens[i].position)],
    covalent: [hydrogens.length, (d, i) => lay(d, oxygens[hydrogens[i].donor], hydrogens[i].position, 0, 1)],
    dashes: [links.length * DASHES, (d, i) => { const { from, to } = links[Math.floor(i / DASHES)], start = FIRST + (i % DASHES) * pitch; lay(d, from, to, start, start + pitch * 0.62); }],
  };
}
