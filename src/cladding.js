import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, group, mat, random } from './kit.js';
import { plankBox, surfaceSize } from './surfaces.js';

/** Lames de 125 mm posées à l'horizontale avec un creux de 5 mm, vissées sur un appui tous les 50 cm ; longueur maximale livrée. */
export const ROW = 0.13, SUPPORT = 0.5, LONGEST = 5.05;
/** Jour laissé entre deux lames bout à bout, longueur sous laquelle une lame d'un seul tenant suffit, et retrait des vis. */
const JOINT = 0.004, SHORTEST_JOINED = 2, INSET = 0.022;
/** Nombre de lames peintes dans la matière, l'une au-dessus de l'autre. */
const PAINTED = 8;

const rowCount = (height) => Math.max(1, Math.round(height / ROW));

/** Position des appuis, depuis le bord gauche de la paroi. */
export function supports(length) {
  const inner = Array.from({ length: Math.floor(length / SUPPORT) }, (_, i) => (i + 1) * SUPPORT).filter((x) => length - x > SUPPORT / 3);
  return [0, ...inner, length];
}

/** Pose en quinconce : le joint tombe toujours sur un appui, au premier tiers d'un rang puis au second tiers du suivant. Chaque lame : { row, from, to }. */
export function layBoards(length, height) {
  const bearings = supports(length), nearest = (x) => bearings.reduce((best, s) => (Math.abs(s - x) < Math.abs(best - x) ? s : best));
  return Array.from({ length: rowCount(height) }, (_, row) => {
    if (length < SHORTEST_JOINED) return [{ row, from: 0, to: length }];
    const joint = nearest(length * (row % 2 ? 2 : 1) / 3); return [{ row, from: 0, to: joint }, { row, from: joint, to: length }];
  }).flat();
}

/** Une lame, taillée dans une planche différente de ses voisines et de teinte un peu différente, autour de la moyenne. */
function board({ row, from, to }, length, height, thickness, r) {
  const pitch = height / rowCount(height), start = from + (from ? JOINT / 2 : 0), end = to - (to < length ? JOINT / 2 : 0);
  const g = plankBox([end - start, pitch, thickness], { name: 'bardage', along: 0, shift: [r(), 0] }), { uv } = g.attributes, plank = Math.floor(r() * PAINTED) / PAINTED, fit = surfaceSize('bardage')[1] / PAINTED / pitch;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * fit + plank);
  const tone = r.between(0.76, 1.24), warm = r.around(0.05); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, () => [tone * (1 + warm), tone, tone * (1 - warm)]).flat(), 3));
  return g.translate((start + end - length) / 2, (row + 0.5) * pitch - height / 2, 0);
}

/** Deux vis par appui, et de part et d'autre de chaque joint, sur les deux faces. */
function screws(boards, length, height, thickness) {
  const pitch = height / rowCount(height), bearings = supports(length), head = new THREE.CircleGeometry(0.0042, 8), back = head.clone().rotateY(Math.PI);
  return boards.flatMap(({ row, from, to }) => bearings.filter((s) => s >= from && s <= to).map((s) => Math.min(to - INSET, Math.max(from + INSET, s))).flatMap((s) => [0.24, 0.76].flatMap((v) => [[head, 1], [back, -1]].map(([g, side]) => g.clone().translate(s - length / 2, (row + v) * pitch - height / 2, side * (thickness / 2 + 0.0006))))));
}

/** Paroi bardée, centrée sur l'origine. Un fond sombre, en retrait, évite de voir le jour à travers les joints. */
export function cladding(length, height, thickness, boards, seed = 1) {
  const wall = group(null), laid = layBoards(length, height), r = random(seed);
  add(wall, mergeGeometries(laid.map((b) => board(b, length, height, thickness, r))), boards);
  if (laid.length > rowCount(height)) add(wall, new THREE.BoxGeometry(length - 0.01, height - 0.01, thickness - 0.012), mat({ color: '#1c130c', rough: 1 }));
  add(wall, mergeGeometries(screws(laid, length, height, thickness)), mat({ color: '#6d6a64', metal: 0.7, rough: 0.5 }));
  wall.children.forEach((m) => { m.castShadow = m.receiveShadow = true; });
  return wall;
}
