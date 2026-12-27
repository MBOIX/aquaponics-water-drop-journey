import * as THREE from 'three';
import { V, mat, add, group, instances, random, blob } from '../kit.js';
import { plankBox, tile } from '../surfaces.js';
import { cladding } from '../cladding.js';
import { tankLiner } from '../tank.js';
import { fish } from '../fish.js';
import { tomato, cutting } from '../plants.js';
import { lettuce, leek, eggplant, squash, sapling } from '../vegetables.js';
import { TANKS, TANK, FILTERS, BIOFILTERS, BIOFILTER, BUCKETS, TROUGH, SAND, SUMP, PUMP, ENCLOSURE, ENCLOSURE_WALLS, LOOP, BRANCHES, VALVES, SOLENOID } from './serre-plan.js';

const CLAY = ['#a4532f', '#8c4426', '#b9643a'], flat = -Math.PI / 2;
const palette = () => ({
  water: mat({ color: '#2f7f7a', color2: '#1d5b5a', opacity: 0.82, rough: 0.05, coat: 1, bump: 0.5, freq: 5, wobble: 0.012, wobbleFreq: 5, env: 1.8, wobbleSpeed: 1.5 }),
  clearWater: mat({ color: '#4fa39b', color2: '#3a8580', opacity: 0.17, rough: 0.34, coat: 0.25, bump: 0.35, freq: 5, wobble: 0.008, wobbleFreq: 5, env: 0.8, wobbleSpeed: 1.5 }),
  black: mat({ color: '#17191b', rough: 0.45, coat: 0.3, side: THREE.DoubleSide }), pvc: mat({ color: '#7f868b', rough: 0.4, coat: 0.3 }), plank: mat({ surface: 'charpente', color: '#d8c4b0', rough: 1 }),
  sand: mat({ surface: 'sable', rough: 1 }), terracotta: mat({ color: '#ffffff', rough: 0.95, bump: 0.8, freq: 40 }), steel: mat({ color: '#b8bcc0', metal: 0.9, rough: 0.35 }),
  tote: mat({ surface: 'plastique', color: '#cbd1cc', rough: 0.9, coat: 0.2, side: THREE.DoubleSide }), pebble: blob(0.017, 0, 0.12, 1.5, 3),
});

/** Tuyau à coudes arrondis, passant par les angles donnés. */
export function pipeline(points, bend = 0.05) {
  const path = new THREE.CurvePath(), corners = points.map((p) => V(...p)); let from = corners[0];
  corners.slice(1).forEach((corner, i) => {
    const next = corners[i + 2]; if (!next) { path.add(new THREE.LineCurve3(from, corner)); return; }
    const cut = Math.min(bend, corner.distanceTo(from) * 0.45, corner.distanceTo(next) * 0.45), enter = corner.clone().lerp(from, cut / corner.distanceTo(from)), leave = corner.clone().lerp(next, cut / corner.distanceTo(next));
    path.add(new THREE.LineCurve3(from, enter)); path.add(new THREE.QuadraticBezierCurve3(enter, corner, leave)); from = leave;
  });
  return path;
}

/** Cuves isolées et leurs trois espèces. */
function fishTanks(g, { black, clearWater }) {
  const foam = mat({ surface: 'mousse', rough: 1 }), fishes = [], liner = tankLiner(TANK.radius, TANK.floor, TANK.height, [0.66]), plastic = { surface: 'polyethylene', rough: 1, coat: 0.3 }, wall = mat({ ...plastic, color: '#26292b', side: THREE.DoubleSide }), bottom = mat({ ...plastic, color: '#35575a' });
  TANKS.forEach(([x, z], n) => {
    add(g, tile(new THREE.CylinderGeometry(TANK.insulated, TANK.insulated, TANK.height - 0.03, 64, 1, true), 'mousse', Math.PI * 2 * TANK.insulated, TANK.height), foam, x, TANK.height / 2, z).castShadow = true;
    add(g, tile(new THREE.RingGeometry(TANK.radius, TANK.insulated, 64), 'mousse', TANK.insulated * 2, TANK.insulated * 2), foam, x, TANK.height - 0.015, z).rotation.x = flat;
    add(g, liner.wall, wall, x, 0, z); add(g, liner.floor, bottom, x, 0, z);
    add(g, new THREE.TorusGeometry(TANK.radius, 0.018, 12, 160), black, x, TANK.height, z).rotation.x = flat;
    add(g, new THREE.CircleGeometry(TANK.radius * 0.99, 64), clearWater, x, TANK.water, z).rotation.x = flat;
    ['carpe', 'carassin', 'tanche', 'carassin', 'carpe', 'tanche'].forEach((kind, i) => {
      const f = fish(kind, { carpe: 0.4, carassin: 0.25, tanche: 0.31 }[kind] * (i > 2 ? 0.82 : 1)); g.add(f);
      fishes.push({ f, x, z, a: i * 1.05 + n * 2.2, q: 0.24 + 0.15 * (i % 3), y: 0.73 - 0.035 * ((i * 2 + n) % 3), speed: 0.3 + 0.07 * ((i * 3 + n) % 4) });
    });
  });
  return fishes;
}

/** Drain central de chaque cuve : colonne à crépine posée au fond, té de surverse et évent qui dépasse de l'eau. */
function standPipes(g, { black }) {
  const pipe = mat({ color: '#c3cacc', rough: 0.35, coat: 0.5 });
  TANKS.forEach(([x, z]) => {
    add(g, new THREE.CylinderGeometry(0.036, 0.036, 0.6, 24), pipe, x, 0.72, z).castShadow = true; add(g, new THREE.CylinderGeometry(0.029, 0.029, 0.004, 20), black, x, 1.021, z);
    [0.53, 0.765, 1].forEach((y) => add(g, new THREE.CylinderGeometry(0.043, 0.043, 0.045, 24), pipe, x, y, z));
    g.add(instances(new THREE.BoxGeometry(0.014, 0.006, 0.006), black, 24, (d, i) => { const a = (i % 8) * Math.PI / 4; d.position.set(x + Math.cos(a) * 0.034, 0.44 + (i >> 3) * 0.022, z + Math.sin(a) * 0.034); d.rotation.y = Math.PI / 2 - a; }));
  });
}

/** Murets des cuves, habillés du même bardage que la serre, avec poteaux d'angle et couvertine. */
function tankCladding(g, { boards, wood: plank }) {
  const { height, thickness } = ENCLOSURE;
  ENCLOSURE_WALLS.forEach(([x, z, length, turned], i) => {
    const wall = cladding(length, height, thickness, boards, 80 + i), cap = add(g, plankBox([length + 0.04, 0.03, thickness + 0.05]), plank, x, height + 0.015 + turned * 0.001, z);
    wall.position.set(x, height / 2, z); g.add(wall); cap.castShadow = cap.receiveShadow = true; [wall, cap].forEach((m) => { m.rotation.y = turned * Math.PI / 2; });
  });
  [-0.66, 2.96].forEach((x) => [-4.13, -2.27].forEach((z) => { add(g, plankBox([0.11, height + 0.02, 0.11]), plank, x, height / 2, z).castShadow = true; }));
}

function radialFilters(g, { plank, water }) {
  const barrel = mat({ surface: 'plastique', color: '#2c69a3', rough: 0.9, coat: 0.25, side: THREE.DoubleSide }), sleeve = mat({ color: '#a5a6a2', side: THREE.DoubleSide });
  FILTERS.forEach(([x, z]) => {
    add(g, plankBox([0.76, 0.07, 0.8]), plank, x, 0.065, z).castShadow = true;
    add(g, new THREE.CylinderGeometry(0.285, 0.285, 0.7, 48, 1, true), barrel, x, 0.45, z).castShadow = true;
    [0.3, 0.58, 0.8].forEach((y) => { add(g, new THREE.TorusGeometry(0.288, 0.013, 8, 48), barrel, x, y, z).rotation.x = flat; });
    add(g, new THREE.CircleGeometry(0.28, 40), water, x, 0.725, z).rotation.x = flat; add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.26, 24, 1, true), sleeve, x, 0.7, z);
  });
}

/** Demi-IBC dans sa cage : corps, montants et lisses. */
function tote(g, { tote: plastic, steel }, { x, z, width, depth, bottom, height }) {
  add(g, new THREE.BoxGeometry(width, 0.02, depth), plastic, x, bottom + 0.01, z);
  [[width, 0.02, 0, depth / 2], [width, 0.02, 0, -depth / 2], [0.02, depth, width / 2, 0], [0.02, depth, -width / 2, 0]].forEach(([w, d, dx, dz]) => { add(g, new THREE.BoxGeometry(w, height, d), plastic, x + dx, bottom + height / 2, z + dz).castShadow = true; });
  const bars = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) bars.push([x - width / 2 + 0.03 + i * (width - 0.06) / 5, bottom + height / 2, z + s * (depth / 2 + 0.016), height, 0]);
  for (const y of [0.12, 0.55, 0.97]) for (const s of [-1, 1]) bars.push([x, bottom + y * height, z + s * (depth / 2 + 0.018), width, 1]);
  g.add(instances(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), steel, bars.length, (d, i) => { const [bx, y, bz, length, lying] = bars[i]; d.position.set(bx, y, bz); d.rotation.z = lying * Math.PI / 2; d.scale.set(1, length, 1); }));
}

/** Cultures de chaque bac de billes : [plante, décalage en x, décalage en z]. */
const BEDS = [
  (r) => [...Array.from({ length: 8 }, (_, i) => [leek(r.between(0.38, 0.5), i + 1), -0.45 + i * 0.13, -0.27]), ...Array.from({ length: 4 }, (_, i) => [lettuce(r.between(0.13, 0.16), i + 5, ['batavia', 'rouge'][i % 2]), -0.4 + i * 0.27, 0.05 + (i % 2) * 0.13])],
  (r) => [...[-0.36, 0, 0.36].map((x, i) => [eggplant(r.between(0.52, 0.66), i + 2), x, -0.16]), ...Array.from({ length: 4 }, (_, i) => [lettuce(r.between(0.12, 0.15), i + 30, ['romaine', 'batavia'][i % 2]), -0.41 + i * 0.27, 0.24])],
  () => [[squash(0.27, 1), -0.26, -0.08], [squash(0.24, 4, '#d9a43a'), 0.28, 0.06], [lettuce(0.14, 51, 'rouge'), 0.02, 0.29], [lettuce(0.13, 52), 0.03, -0.3]],
];
function biofilters(g, materials, r) {
  BIOFILTERS.forEach(([x, z], k) => {
    const { width, depth } = BIOFILTER; tote(g, materials, { x, z, width, depth, bottom: 0.2, height: 0.5 });
    [-0.4, 0.4].forEach((dx) => { add(g, plankBox([0.18, 0.18, depth]), materials.plank, x + dx, 0.11, z).castShadow = true; });
    add(g, new THREE.BoxGeometry(width - 0.03, 0.02, depth - 0.03), mat({ color: '#7c3f26', rough: 1 }), x, 0.665, z);
    const clay = instances(materials.pebble, materials.terracotta, 1500, (d) => { d.position.set(x + r.around(width / 2 - 0.03), 0.68 + r() * 0.025, z + r.around(depth / 2 - 0.03)); d.scale.setScalar(r.between(0.6, 1.2)); return CLAY[Math.floor(r() * 3)]; }); clay.receiveShadow = true; g.add(clay);
    BEDS[k](r).forEach(([plant, dx, dz]) => { plant.position.set(x + dx, 0.685, z + dz); plant.traverse((o) => { o.castShadow = true; }); g.add(plant); });
  });
}

/** Douze seaux hollandais sur un rang, chacun avec son plant de tomate et sa ficelle. */
function dutchBuckets(g, { plank, black, pebble, terracotta }, r) {
  const bucket = mat({ surface: 'plastique', color: '#96948c', rough: 1, coat: 0.1, side: THREE.DoubleSide }), { x, z, width, depth, height } = TROUGH;
  add(g, plankBox([width, height - 0.03, depth]), plank, x, height / 2, z).castShadow = true;
  [-1, 1].forEach((s) => { add(g, plankBox([width, 0.06, 0.03]), plank, x, height + 0.005, z + s * depth / 2).castShadow = true; });
  BUCKETS.forEach(([bx, bz], i) => {
    add(g, new THREE.CylinderGeometry(0.122, 0.1, 0.28, 40, 1, true), bucket, bx, 0.34, bz).castShadow = true;
    add(g, new THREE.TorusGeometry(0.123, 0.006, 8, 40), bucket, bx, 0.48, bz).rotation.x = flat; add(g, new THREE.CircleGeometry(0.118, 32), black, bx, 0.445, bz).rotation.x = flat;
    const plant = tomato(r.between(1.2, 1.75), i + 3); plant.position.set(bx, 0.46, bz); plant.rotation.y = r() * 6.283; plant.traverse((o) => { o.castShadow = true; }); g.add(plant);
    add(g, new THREE.CylinderGeometry(0.003, 0.003, 1.95, 4), bucket, bx, 1.44, bz);
  });
  const topping = instances(pebble, terracotta, 1700, (d, i) => { const [bx, bz] = BUCKETS[i % 12], a = r() * 6.283, q = Math.sqrt(r()) * 0.106; d.position.set(bx + Math.cos(a) * q, 0.452 + r() * 0.014, bz + Math.sin(a) * q); d.rotation.set(r() * 6, r() * 6, 0); d.scale.setScalar(r.between(0.55, 1)); return CLAY[Math.floor(r() * 3)]; });
  topping.receiveShadow = true; g.add(topping);
}

/** Pépinière du lit de sable : quatre essences en alternance. */
const nursery = [(h, seed) => sapling('figuier', h, seed), (h, seed) => sapling('olivier', h, seed), (h, seed) => sapling('citronnier', h, seed), cutting];
/** Lit de sable iAVs : deux billons plantés entre trois sillons d'irrigation. */
function sandBed(g, { plank, sand }, r) {
  const { x, z, width, depth, height } = SAND, relief = new THREE.PlaneGeometry(width - 0.08, depth - 0.08, 120, 48); relief.rotateX(flat);
  const p = relief.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, -0.035 * Math.cos(p.getZ(i) / depth * Math.PI * 4)); relief.computeVertexNormals();
  [[width, 0.04, 0, depth / 2], [width, 0.04, 0, -depth / 2], [0.04, depth, width / 2, 0], [0.04, depth, -width / 2, 0]].forEach(([w, d, dx, dz]) => { add(g, plankBox([w, height, d]), plank, x + dx, height / 2, z + dz).castShadow = true; });
  add(g, tile(relief, 'sable', width, depth), sand, x, height - 0.07, z).receiveShadow = true;
  for (let i = 0; i < 22; i++) { const row = i % 2 ? 1 : -1, column = Math.floor(i / 2), c = (column + (i % 2)) % 2 ? lettuce(r.between(0.1, 0.13), i, ['batavia', 'rouge', 'romaine'][i % 3]) : nursery[(column * 3 + (i % 2)) % 4](r.between(0.42, 0.62), i); c.position.set(x - width / 2 + 0.2 + Math.floor(i / 2) * 0.26, height - 0.05, z + row * depth / 4); c.rotation.y = r() * 6; c.traverse((o) => { o.castShadow = true; }); g.add(c); }
}

/** Puisard carré : eau, lentilles et pompe de retour. */
function sump(g, materials, r) {
  const { x, z, width, depth, height, water } = SUMP; tote(g, materials, { x, z, width, depth, bottom: 0.02, height });
  add(g, new THREE.PlaneGeometry(width - 0.03, depth - 0.03), materials.water, x, water, z).rotation.x = flat;
  g.add(instances(new THREE.CircleGeometry(0.013, 10), mat({ color: '#7fc344', color2: '#4f9a30', freq: 9, side: THREE.DoubleSide }), 900, (d) => { const drift = Math.sqrt(r()); d.position.set(x + width * (0.48 - drift * 0.62), water + 0.014, z + r.around(depth * 0.47)); d.rotation.x = flat + r.around(0.1); d.scale.set(1, 1.3, 1); }));
  add(g, new THREE.CylinderGeometry(0.075, 0.085, 0.2, 32), mat({ color: '#234f8c', rough: 0.4, coat: 0.6 }), PUMP[0], 0.2, PUMP[2]).castShadow = true;
}

/** Réseau complet : tuyaux, manchons aux coudes, vannes et piquages des seaux. */
function plumbing(g, { pvc, black }) {
  const brown = mat({ color: '#7b5a3a', rough: 0.5 }), elbows = [], lines = [{ points: LOOP, color: '#6fe6ff' }, ...BRANCHES];
  const flows = lines.map(({ points, color, radius = 0.024 }) => { const curve = pipeline(points); add(g, new THREE.TubeGeometry(curve, Math.ceil(curve.getLength() * 45), radius, 10), color === '#ffb35c' ? brown : pvc).castShadow = true; points.slice(1, -1).forEach((p) => elbows.push([p, radius])); return { curve, color, length: curve.getLength() }; });
  g.add(instances(new THREE.SphereGeometry(1.28, 14, 10), pvc, elbows.length, (d, i) => { const [p, radius] = elbows[i]; d.position.set(...p); d.scale.setScalar(radius); }));
  g.add(instances(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), pvc, 24, (d, i) => { const [x] = BUCKETS[i >> 1]; if (i % 2) { d.position.set(x, 0.275, 0.13); d.rotation.x = Math.PI / 2; d.scale.y = 0.14; } else { d.position.set(x, 0.51, -0.11); d.scale.set(0.5, 0.07, 0.5); } }));
  const red = mat({ color: '#c2342a', rough: 0.4, coat: 0.5 });
  VALVES.forEach(([x, y, z, axis]) => { const v = group(g, x, y, z); v.rotation.y = axis === 'x' ? 0 : Math.PI / 2; add(v, new THREE.CylinderGeometry(0.036, 0.036, 0.11, 20), black).rotation.z = Math.PI / 2; add(v, new THREE.CylinderGeometry(0.01, 0.01, 0.06, 10), black, 0, 0.05, 0); add(v, new THREE.BoxGeometry(0.11, 0.012, 0.022), red, 0.02, 0.082, 0); });
  add(g, new THREE.BoxGeometry(0.09, 0.09, 0.07), mat({ color: '#2b5fb0', rough: 0.4, coat: 0.5 }), SOLENOID[0], SOLENOID[1] + 0.07, SOLENOID[2]).castShadow = true;
  return flows;
}

/** Armoire électrique contre le mur ouest, pompe à air de secours au-dessus des filtres. */
function utilities(g, { black, steel }) {
  const cabinet = mat({ color: '#c9ced1', rough: 0.45, coat: 0.3 }), light = (color, z) => add(g, new THREE.SphereGeometry(0.012, 12, 8), mat({ color, glow: color, glowPower: 1.5 }), -2.725, 1.42, z);
  add(g, new THREE.BoxGeometry(0.2, 0.62, 0.48), cabinet, -2.84, 1.2, -0.05).castShadow = true; add(g, new THREE.BoxGeometry(0.008, 0.56, 0.42), mat({ color: '#dfe3e5', rough: 0.4 }), -2.738, 1.2, -0.05); add(g, new THREE.BoxGeometry(0.02, 0.08, 0.015), steel, -2.73, 1.2, 0.11);
  light('#5dff8a', -0.12); light('#ffc14d', -0.07);
  add(g, new THREE.BoxGeometry(0.36, 0.03, 0.22), steel, 1.94, 1.1, -1.86); add(g, new THREE.CapsuleGeometry(0.075, 0.16, 8, 24), mat({ color: '#3b4650', rough: 0.45, coat: 0.4 }), 1.94, 1.19, -1.86).rotation.z = Math.PI / 2;
  add(g, new THREE.TubeGeometry(pipeline([[1.82, 1.18, -1.8], [1.7, 1.18, -1.8], [1.7, 0.8, -1.6], [1.6, 0.76, -1.45]], 0.08), 40, 0.007, 8), black);
}

/** Installe tout l'équipement du plan ; renvoie les poissons à animer et les tuyaux à parcourir. */
export function equipment(scene, timber) {
  const g = group(scene), r = random(21), materials = palette(), fishes = fishTanks(g, materials);
  tankCladding(g, timber); standPipes(g, materials); radialFilters(g, materials); biofilters(g, materials, r); dutchBuckets(g, materials, r); sandBed(g, materials, r); sump(g, materials, r); utilities(g, materials);
  return { fishes, flows: plumbing(g, materials) };
}
