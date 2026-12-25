import * as THREE from 'three';
import { V, mat, stage, add, group, instances, animateInstances, random, tube, motes, heroDrop, blob, mix, smooth, stream, molecule, membrane, protein, reveal, loft, spline, glow, showZone } from '../kit.js';
import { reaction, waterPose, waterTracks, hydrationShell, facing } from '../reaction.js';

const wander = (i, r) => V(Math.sin(i * 12.9) * r, Math.sin(i * 78.2) * r, Math.cos(i * 37.7) * r);

const TETRAHEDRON = [[-1, 0, 0], [0.333, 0.943, 0], [0.333, -0.471, 0.816], [0.333, -0.471, -0.816]];

/** NH₄⁺ et sa couronne d'eau : la narratrice s'y accroche, cède sa place, revient, puis reçoit le proton et en rend un autre à OH⁻. */
function ammoniumExchange(parent) {
  const seat = [-1.8, 0, 0], nitrogen = [[0, [0, 0, 0]]], [self, near, far] = waterTracks([[0.05, [-4.6, 1.3, 1], 120], [0.2, seat, 180], [0.36, seat, 180], [0.44, [-2.9, -1.5, 0.9], 215], [0.52, [-2.9, -1.5, 0.9], 215], [0.6, seat, 180]]);
  const visitor = waterTracks([[0.38, [-4.6, 2.6, -0.8], 130], [0.46, seat, 180], [0.51, seat, 180], [0.59, [-4.4, 2.6, -1.4], 130]]);
  const hydroxide = [-2.88, 1.38, 0], gone = [-5.4, 3.4, -0.6], shift = ([x, y, z], from, to) => [x + to[0] - from[0], y + to[1] - from[1], z + to[2] - from[2]];
  const [, , given] = waterPose(seat, 180), taken = [-2.51, 0.91, 0], tail = [-3.45, 1.2, 0];
  const oxygenPath = [[0.6, shift(hydroxide, hydroxide, gone)], [0.72, hydroxide], [0.84, hydroxide], [0.98, gone]];
  const rig = reaction(parent, {
    atoms: {
      N: ['N', nitrogen], ...Object.fromEntries(TETRAHEDRON.slice(1).map((d, i) => [`H${i}`, ['H', [[0, d.map((x) => x * 0.67)]]]])),
      proton: ['H', [[0.65, [-0.67, 0, 0]], [0.69, [-1.2, 0, 0]]]],
      self: ['O', self], near: ['H', near], far: ['H', [...far, [0.77, given], [0.81, taken], [0.84, taken], [0.98, shift(taken, hydroxide, gone)]]],
      visitor: ['O', visitor[0]], v1: ['H', visitor[1]], v2: ['H', visitor[2]],
      hydroxide: ['O', oxygenPath], tail: ['H', oxygenPath.map(([at, o]) => [at, shift(tail, hydroxide, o)])],
    },
    bonds: [['N', 'H0'], ['N', 'H1'], ['N', 'H2'], ['N', 'proton', 0, 0.67], ['self', 'proton', 0.67], ['self', 'near'], ['self', 'far', 0, 0.79], ['hydroxide', 'far', 0.79], ['hydroxide', 'tail'], ['visitor', 'v1'], ['visitor', 'v2']],
  });
  const shell = hydrationShell(rig.group, [...TETRAHEDRON.slice(1), [0.15, 0.35, 0.92]].map((d) => [V(...d).multiplyScalar(1.85), V(0, 0, 0)]), 'O');
  const charge = glow('#ffa63d', 3.6, 0.6), self_ = glow('#58cfff', 2.6, 0.7), warm = new THREE.Color('#ffa63d'), toxic = new THREE.Color('#ff4545');
  rig.nodes.N.add(charge); rig.nodes.self.add(self_); charge.scale.setScalar(8.5); self_.scale.setScalar(6.5);
  const hydronium = group(rig.group), crown = group(rig.group, 0.62, 1.75, 0);
  return { ...rig, hydronium, crown, update(p, t) { rig.update(p); shell.update(t); charge.material.color.copy(warm).lerp(toxic, smooth(0.66, 0.74, p)); hydronium.position.copy(rig.nodes.self.position); hydronium.visible = p > 0.67 && p < 0.79; rig.group.rotation.set(Math.sin(t * 0.4) * 0.12, Math.sin(t * 0.31) * 0.3, -0.2); } };
}

const NITRATE = [[0, 0.7, 0], [0.62, -0.36, 0], [-0.62, -0.36, 0]];
/** Places de la couronne du nitrate : [oxygène visé, direction]. La première est réservée à la narratrice. */
const NITRATE_SEATS = [[2, [-0.8, -0.2, 0.55]], [0, [-0.65, 0.7, 0.25]], [0, [0.75, 0.6, -0.3]], [1, [0.95, 0.15, 0.3]], [1, [0.25, -0.95, 0.1]], [2, [-0.35, -0.85, -0.45]]].map(([k, d]) => { const oxygen = V(...NITRATE[k]); return [oxygen.clone().addScaledVector(V(...d).normalize(), 1.6), oxygen]; });

/** NO₂⁻ + H₂O → NO₃⁻ + 2 H⁺ + 2 e⁻, puis le nitrate part entouré d'eau. */
function nitriteOxidation(parent) {
  const exit = [2.3, 0, 3.6], follow = (offset, last = []) => [[0.12, [-6 + offset[0], 2 + offset[1], 2.5]], [0.28, offset], [0.62, offset], [0.76, offset.map((x, i) => x + exit[i])], ...last];
  const [stolen, h1, h2] = waterTracks([[0.2, [-1.6, 5, 1.5], 120], [0.36, [0, 1.6, 0], 90]]);
  const rig = reaction(parent, {
    atoms: {
      N: ['N', follow([0, 0, 0])], a: ['O', follow(NITRATE[1])], b: ['O', follow(NITRATE[2])],
      stolen: ['O', [...stolen, [0.42, [0, 1.6, 0]], [0.5, NITRATE[0]], [0.62, NITRATE[0]], [0.76, NITRATE[0].map((x, i) => x + exit[i])]]],
      h1: ['H', [...h1, [0.44, h1[1][1]], [0.6, [-3.6, 2.8, 1]], [0.8, [-9, 5, 2]]]], h2: ['H', [...h2, [0.47, h2[1][1]], [0.63, [3.4, 2.6, 1]], [0.8, [9, 5, 2]]]],
    },
    bonds: [['N', 'a'], ['N', 'b'], ['N', 'stolen', 0.47], ['stolen', 'h1', 0, 0.46], ['stolen', 'h2', 0, 0.49]],
  });
  const crown = group(rig.group, ...exit), shell = hydrationShell(crown, NITRATE_SEATS.slice(1), 'H'), halo = glow('#ff4545', 1, 0.6), red = new THREE.Color('#ff4545'), green = new THREE.Color('#6dff7a'); halo.scale.setScalar(9); rig.nodes.N.add(halo);
  const mark = glow('#58cfff', 1, 0.7); mark.scale.setScalar(6.5); rig.nodes.stolen.add(mark);
  const electrons = [-0.14, 0.14].map((x) => { const e = glow('#9fe8ff', 0.9, 1); e.userData.x = x; rig.group.add(e); return e; });
  const narratorSeat = { position: NITRATE_SEATS[0][0].clone().add(crown.position), pose: facing(NITRATE_SEATS[0][1].clone().sub(NITRATE_SEATS[0][0]), 'H') };
  return { ...rig, crown, narratorSeat, update(p, t) {
    rig.update(p); shell.update(t, smooth(0.74, 0.86, p)); halo.material.color.copy(red).lerp(green, smooth(0.46, 0.56, p)); mark.material.opacity = 0.7 * (1 - smooth(0.6, 0.72, p));
    electrons.forEach((e, i) => { const u = smooth(0.48 + i * 0.05, 0.6 + i * 0.05, p); e.position.set(e.userData.x, 0.3 - u * 2.6, 0.3 - u * 1.2); e.visible = u > 0 && u < 1; });
  } };
}

/** Lamelle secondaire : demi-disque mince, à base droite soudée au filament. */
function lamellaGeometry() {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = y < 0 ? 1 / Math.max(0.05, Math.hypot(x, z)) : 1; p.setXYZ(i, Math.sign(x) * Math.abs(x * k) ** 0.4 * 0.075, y < 0 ? y * 0.25 : y * 2, z * k * 1.5); }
  g.computeVertexNormals(); return g;
}

/** Branchie : lamelles, capillaires à contre-courant, puis canal Rhésus et équilibre NH₃/NH₄⁺. */
export function branchie() {
  const scene = stage({ top: '#8c2f3a', mid: '#43141f', bottom: '#12070d', fog: 0.035, noise: 0.9, key: '#ffe4d2', keyPower: 3.2, exposure: 0.72, rimLight: '#ff7a72', rimPower: 2.6, ambient: 0.5 }), r = random(51);
  const tissue = group(scene), molecular = group(scene, 0, 0, 60);
  const flesh = mat({ color: '#c43a45', color2: '#7f1c2c', freq: 1.6, bump: 0.7, rough: 0.35, coat: 0.7, rim: 0.7, rimColor: '#ff9d8a' });
  [-5.2, 0, 5.2].forEach((y, k) => add(tissue, loft(spline([-16, y, -1.5], [-5, y + 0.3, 0], [5, y - 0.2, 0], [16, y + 0.4, -1.5]), () => 1.1, () => 0.42, 90, 20), flesh));
  const plate = lamellaGeometry();
  const lamella = mat({ color: '#e2606a', color2: '#b02c40', freq: 2.6, bump: 0.5, rough: 0.3, opacity: 0.5, coat: 0.6, rim: 0.9, rimColor: '#ffb6a6', side: THREE.DoubleSide, wobble: 0.02 });
  tissue.add(instances(plate, lamella, 3 * 2 * 62, (d, i) => { const row = i % 3, up = (i % 6) < 3 ? 1 : -1, x = -15 + Math.floor(i / 6) * 0.49; d.position.set(x + (up > 0 ? 0 : 0.24), [-5.2, 0, 5.2][row] + up * 0.2, 0.2 - Math.abs(x) * 0.09); d.rotation.set(up > 0 ? 0 : Math.PI, 0, 0); d.scale.set(1, r.between(0.96, 1.05), 1); }));
  const cell = new THREE.SphereGeometry(0.125, 16, 12); cell.scale(1.3, 0.36, 1);
  const cells = instances(cell, mat({ color: '#e5242f', color2: '#8d0f1d', freq: 6, rough: 0.35, coat: 0.6, rim: 0.4, rimColor: '#ff8d80' }), 1800, () => {}); tissue.add(cells);
  const cellSeeds = Array.from({ length: 1800 }, (_, i) => ({ slot: Math.floor(r() * 62), start: r(), row: i % 3, side: r() > 0.5 ? 1 : -1, reach: r.between(0.35, 1) }));
  tissue.add(motes({ count: 700, box: [30, 14, 8], size: 0.035, color: '#ffe1d6', speed: [-0.9, 0, 0], opacity: 0.6 }));
  const lane = (i) => -7 + Math.floor((i * 5) % 28) * 0.49 + 0.245;
  const ammonia = stream(tissue, 'NH3', 26, (u, i) => V(lane(i) + Math.sin(u * 9 + i) * 0.05, 1.2 + Math.sin(i) * 0.5, mix(0.3, 6, u)), { speed: 0.09, scale: 0.17, halo: '#ff4e4e' });
  const oxygen = stream(tissue, 'O2', 22, (u, i) => V(lane(i + 3), 1.4 + Math.cos(i * 2) * 0.5, mix(6, 0.3, u)), { speed: 0.08, scale: 0.2, halo: '#ffd1c4' });

  molecular.add(membrane({ width: 24, depth: 11, holes: [[0, 0, 1.25], [-5.2, -1.4, 1.1]], color: '#e88a78', tail: '#f7d3bd' }));
  const rhesus = protein({ color: '#4f9fd8', units: 3, radius: 1.15, height: 3, seed: 4 }), exchanger = protein({ color: '#d9a63d', units: 2, radius: 0.95, height: 2.9, seed: 9 });
  exchanger.position.set(-5.2, 0, -1.4); molecular.add(rhesus, exchanger, motes({ count: 500, box: [24, 14, 14], size: 0.035, color: '#ffd8c8', opacity: 0.5 }));
  const through = stream(molecular, 'NH3', 8, (u, i) => V(Math.sin(i * 3 + u * 4) * (Math.abs(u - 0.5) * 1.6), mix(-5, 3.2, u), Math.cos(i * 5) * Math.abs(u - 0.5) * 2), { speed: 0.11, scale: 0.42, halo: '#ff4e4e' });
  const protons = stream(molecular, 'H', 9, (u, i) => V(mix(-5.2, -1 + Math.sin(i) * 2, smooth(0.45, 1, u)), mix(-4, 3.6, u), -1.4 + Math.sin(i * 4) * smooth(0.4, 1, u) * 2), { speed: 0.13, scale: 0.7, halo: '#ffffff' });
  const trapped = stream(molecular, 'NH4', 12, (u, i) => V(Math.sin(i * 2.2) * (1 + u * 8), 3.2 + u * 2.6, Math.cos(i * 1.7) * (1 + u * 4)), { speed: 0.05, scale: 0.42, halo: '#ffa63d' });
  const equilibrium = group(scene, 0, 0, 110), crowd = Array.from({ length: 42 }, (_, i) => { const p = wander(i, 1).multiply(V(8.4, 4, 3.2)).add(V(0, 0, -4)), free = i % 21 === 4, g = group(equilibrium), a = molecule('NH4', 0.5, '#ffa63d'), b = molecule('NH3', 0.55, '#ff4545'); g.add(a, b); g.position.copy(p); return { g, a, b, p, free, i }; });
  equilibrium.add(motes({ count: 500, box: [24, 14, 14], size: 0.03, color: '#ffe0c0', opacity: 0.5 }));
  const exchange = ammoniumExchange(group(equilibrium, 0.2, 0.1, 4.6)); exchange.group.scale.setScalar(0.72);
  const drop = heroDrop(0.34); scene.add(drop);
  return {
    scene,
    shots: {
      lamelles: { path: [[-9, 4.4, 13, -1, 0.6, 0], [-3, 2.6, 9.5, 0, 0.8, 0], [2, 1.8, 6.4, 1, 1.0, 0]], fov: 42, aperture: 0.55 },
      contrecourant: { path: [[3.6, 2.4, 5.2, 1.2, 1.1, 0], [1.6, 1.7, 4.2, 0.6, 1.1, 0], [-1.6, 1.8, 4.6, -0.4, 1.1, 0]], fov: 40, aperture: 0.7 },
      rhesus: { path: [[-5, 5.4, 71, -1, 0.4, 60], [-1, 3.2, 70.4, -1, 0.4, 60], [4.5, 2.6, 69.6, -0.8, 0.8, 60]], fov: 42, aperture: 0.5 },
      tan: { path: [[-4.4, 1.8, 122.4, 0.4, 0.2, 114.4], [-1.4, 0.9, 121, 0.3, 0.2, 114.5], [1.6, 0.2, 120.6, 0.2, 0.4, 114.5]], fov: 42, aperture: 0.35 },
    },
    labels: {
      lamelles: [['Lamelles secondaires', 'surface d’échange', V(0.5, 1.9, 1.2)], ['Filament', 'axe porteur', V(-3, 0, 1)]],
      contrecourant: [['NH₃ sort', 'diffusion', V(1.4, 1.4, 2.6)], ['Hématies', 'sens opposé à l’eau', V(-0.7, 0.7, 1.1)]],
      rhesus: [['Glycoprotéine Rhésus', 'canal à NH₃', V(0.4, 1.9, 60.6)], ['Sortie de H⁺', 'acidifie la couche limite', V(-5.2, 1.7, 59)]],
      tan: [['NH₄⁺', 'très majoritaire', crowd[12].g], ['NH₃', 'rare, mais toxique', crowd[4].g], ['Couronne d’eau', 'l’oxygène tourné vers l’ion', exchange.crown], ['H₃O⁺', 'l’eau a reçu le proton', exchange.hydronium]],
    },
    update({ t, p, id }) {
      showZone([[tissue, 'lamelles', 'contrecourant'], [molecular, 'rhesus'], [equilibrium, 'tan']], id);
      animateInstances(cells, (d, i) => { const { slot, start, row, side, reach } = cellSeeds[i], a = (start + t * 0.13) % 1 * Math.PI, x = -15 + slot * 0.49; d.position.set(x + (side > 0 ? 0 : 0.24), [-5.2, 0, 5.2][row] + side * (0.4 + Math.sin(a) * 1.5 * reach), 0.2 - Math.abs(x) * 0.09 - Math.cos(a) * 1.22 * reach); d.rotation.set(a, 0, Math.PI / 2); });
      ammonia.update(t); oxygen.update(t); through.update(t); protons.update(t); trapped.update(t);
      const ph = id === 'tan' ? smooth(0.35, 0.8, p) : 0; if (id === 'tan') exchange.update(p, t);
      crowd.forEach(({ g, a, b, p: o, free, i }) => { g.position.set(o.x + Math.sin(t * 0.4 + i) * 0.3, o.y + Math.cos(t * 0.35 + i * 2) * 0.3, o.z); g.rotation.set(t * 0.2 + i, t * 0.3, i); const on = free ? 1 : smooth(0, 0.3, ph * 0.55 - ((i * 0.618) % 1) * 0.9 + 0.1); reveal(b, on, 0.55); reveal(a, 1 - on, 0.5); });
      const far = id === 'rhesus' ? [-2.6 + p * 2, 3 + Math.sin(t) * 0.1, 64] : id === 'tan' ? [-2 + p * 3, -1.6, 114.5] : [mix(6, -1.4, p), 2.1, 2.7]; drop.position.lerp(V(...far), drop.position.z < 20 === far[2] < 20 ? 0.06 : 1); drop.tick(t);
      drop.visible = id !== 'tan' || p < 0.1; drop.heart.visible = id !== 'tan'; drop.unveil(id === 'tan' ? smooth(0.04, 0.1, p) : 0); if (id === 'tan') exchange.nodes.self.getWorldPosition(drop.position);
    },
  };
}

const rod = (length, radius) => new THREE.CapsuleGeometry(radius, length, 10, 20);
const spiral = (turns, length, radius, thickness) => loft(new THREE.CatmullRomCurve3(Array.from({ length: turns * 14 }, (_, i) => { const u = i / (turns * 14 - 1); return V((u - 0.5) * length, Math.cos(u * turns * 6.283) * radius, Math.sin(u * turns * 6.283) * radius); })), ...[0, 1].map(() => (t) => thickness * Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - Math.min(t, 1 - t) * turns * 7) ** 2))), turns * 40, 14, V(1, 0, 0));

/** Biofiltre : billes d'argile puis relief du biofilm. */
export function biofiltre() {
  const scene = stage({ top: '#3f8f86', mid: '#123c40', bottom: '#0a1716', fog: 0.035, noise: 0.7, key: '#fff0d2', keyPower: 3.6, rimLight: '#66e6d8', rimPower: 1.2, ambient: 0.55 }), r = random(61);
  const clay = mat({ color: '#ffffff', color2: '#a8593a', freq: 1.5, mixSharp: 0.55, bump: 0.55, pores: 9, rough: 0.9, caustic: 0.3, rim: 0.1, rimColor: '#ffb890' });
  const beads = [blob(1, 5, 0.09, 1.8, 2), blob(1, 5, 0.12, 1.3, 7)];
  beads.forEach((geo, k) => scene.add(instances(geo, clay, 150, (d) => { let x, y, z; do { x = r.around(11); y = r.around(6); z = r.between(-9, 2.6); } while (Math.hypot(x, y, z - 2) < 2.0 || (z > 0.5 && Math.hypot(x, y) < 2.7)); d.position.set(x, y, z); d.rotation.set(r() * 6, r() * 6, 0); d.scale.setScalar(r.between(0.75, 1.25)); return ['#c06a42', '#a9573a', '#cf8658'][(k + Math.floor(r() * 3)) % 3]; })));
  for (let i = 0; i < 16; i++) { const x = r.around(8), z = r.between(-3, 2); add(scene, tube([[x, 7, z], [x + r.around(1), 3, z + r.around(1)], [x + r.around(2), -1, z + r.around(1)], [x + r.around(3), -5, z]], 0.045, 60, 8), mat({ color: '#efe6cc', rough: 0.6, rim: 0.4, rimColor: '#fff6da' })); }
  scene.add(motes({ count: 900, box: [20, 12, 12], size: 0.035, color: '#d9fff4', speed: [0.5, -0.06, 0], opacity: 0.55 }));

  const film = group(scene, 0, 0, 80), land = new THREE.PlaneGeometry(46, 34, 200, 150); land.rotateX(-Math.PI / 2);
  const height = (x, z) => Math.max(0, Math.sin(x * 0.42 + 1) * Math.cos(z * 0.5) * 1.5 + Math.sin(x * 1.1 + z * 0.7) * 0.5) + Math.sin(x * 2.1) * Math.cos(z * 1.7) * 0.12;
  const lp = land.attributes.position; for (let i = 0; i < lp.count; i++) lp.setY(i, height(lp.getX(i), lp.getZ(i))); land.computeVertexNormals();
  add(film, land, mat({ color: '#c78a4a', color2: '#5f3a22', freq: 0.9, bump: 1.6, grain: 1, rough: 0.55, coat: 0.7, rim: 0.3, rimColor: '#ffd9a0' }));
  const cellsIn = (geo, color, rimColor, n, size, area) => { const m = instances(geo, mat({ color, color2: new THREE.Color(color).multiplyScalar(0.55), freq: 3, bump: 0.7, rough: 0.35, coat: 0.6, rim: 0.8, rimColor }), n, (d) => { const a = r() * 6.283, q = Math.sqrt(r()) * area[2], x = area[0] + Math.cos(a) * q, z = area[1] + Math.sin(a) * q; d.position.set(x, height(x, z) + r() * 0.75, z); d.rotation.set(r.around(0.5), r() * 6, r.around(0.6)); d.scale.setScalar(size * r.between(0.75, 1.2)); }); film.add(m); return m; };
  cellsIn(rod(0.5, 0.26), '#e3a23a', '#ffe08a', 520, 0.62, [-3, 2, 6]); cellsIn(spiral(3, 1.4, 0.2, 0.09), '#4fbf9a', '#a5ffe0', 330, 0.62, [4.4, 1, 5]); cellsIn(rod(0.9, 0.15), '#8d79d6', '#d3c4ff', 420, 0.6, [0, -4, 14]);
  const slime = land.clone(), sp = slime.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) + 0.75 + 0.3 * Math.sin(sp.getX(i) * 0.9) * Math.cos(sp.getZ(i) * 0.8)); slime.computeVertexNormals();
  add(film, slime, mat({ color: '#e6d9a2', opacity: 0.13, rough: 0.08, coat: 1, rim: 0.5, rimColor: '#fff0c0', wobble: 0.1, bump: 0.6, freq: 1.2, side: THREE.DoubleSide }));
  film.add(motes({ count: 900, box: [34, 9, 24], size: 0.04, color: '#ffeccc', speed: [0.6, 0, 0], opacity: 0.5 }));
  const oxygen = stream(film, 'O2', 30, (u, i) => V(-9 + (i * 3.7) % 18 + u * 3, mix(6.5, 0.7, Math.pow(u, 0.6)), -3 + (i * 2.3) % 9), { speed: 0.05, scale: 0.26, halo: '#ff7b62' });
  const ammonium = stream(film, 'NH4', 24, (u, i) => V(-10 + (i * 4.1) % 18 + u * 3, mix(6, 0.9, Math.pow(u, 0.7)), -2 + (i * 1.7) % 8), { speed: 0.045, scale: 0.3, halo: '#ffa63d' });
  const drop = heroDrop(0.3); scene.add(drop);
  return {
    scene,
    shots: {
      billes: { path: [[-6, 2.4, 10, 0, 0, 0], [-2, 1, 8, 0.4, 0, -1], [1.6, 0.4, 4.6, 0.6, -0.2, -3]], fov: 46, aperture: 0.55 },
      biofilm: { path: [[-11, 6.5, 94, 0, 0.6, 81], [-5, 3.6, 90, 0.4, 0.9, 81.5], [4.5, 2.9, 88.6, 0.8, 0.9, 81.4]], fov: 40, aperture: 0.6 },
    },
    labels: { billes: [['Argile expansée', 'porosité ouverte, surface colonisable', V(2.4, 1.7, 0)]], biofilm: [['Nitrosomonas', 'oxyde l’ammonium', V(-2.6, 2.4, 83)], ['Nitrospira', 'oxyde le nitrite', V(4.4, 2, 82.4)], ['Matrice EPS', 'gel de polymères', V(1, 2.6, 79)]] },
    update({ t, p, id }) { oxygen.update(t); ammonium.update(t); const g = id === 'billes' ? V(mix(-2, 0.7, p), Math.sin(t) * 0.15, mix(3.6, 0.4, p)) : V(mix(-3.5, 1.6, p), 3.1 + Math.sin(t) * 0.1, 85); drop.position.lerp(g, Math.abs(drop.position.z - g.z) > 30 ? 1 : 0.06); drop.tick(t); },
  };
}

/** Nitrification : cellule entière, puis machinerie enzymatique AMO, HAO, NXR. */
export function nitrification() {
  const scene = stage({ top: '#5a4a8f', mid: '#1d1c44', bottom: '#080a1c', fog: 0.022, noise: 0.95, key: '#fff0dc', keyPower: 3.2, rimLight: '#7fa8ff', rimPower: 2.8, ambient: 0.55 }), r = random(71);
  const cell = group(scene), chain = group(scene, 0, 0, 60), second = group(scene, 0, 0, 120), balance = group(scene, 0, 0, 180);
  const envelope = (color, rim, o) => mat({ color, opacity: 0.2, rough: 0.12, coat: 1, rim: 1.2, rimPow: 2, rimColor: rim, bump: 0.5, freq: 2, wobble: 0.05, side: THREE.DoubleSide, ...o });
  const hull = new THREE.CapsuleGeometry(2.6, 4.4, 20, 60); hull.rotateZ(Math.PI / 2);
  add(cell, hull, envelope('#eda83c', '#ffd37a')); const inner = add(cell, hull.clone(), envelope('#ffcf80', '#ffbe57', { opacity: 0.12 })); inner.scale.setScalar(0.92);
  for (let k = 0; k < 6; k++) { const sheet = add(cell, new THREE.SphereGeometry(2.12 - k * 0.13, 72, 48, 2.2, 4.6), mat({ color: '#f0a94a', color2: '#b5612a', opacity: 0.8, freq: 3, bump: 0.7, rough: 0.4, rim: 0.5, rimColor: '#ffe0a0', side: THREE.DoubleSide, wobble: 0.04 })); sheet.scale.x = 0.95; sheet.position.x = -1.75; }
  add(cell, tube(Array.from({ length: 60 }, (_, i) => [1.6 + Math.sin(i * 1.9) * 1.1, Math.sin(i * 2.7) * 0.95, Math.cos(i * 1.3) * 1.0]), 0.045, 600, 6), mat({ color: '#7fa8ff', rough: 0.4, rim: 0.8, rimColor: '#c4d6ff', glow: '#2c4cae', glowPower: 0.5 }));
  cell.add(instances(blob(0.075, 2, 0.2, 2, 4), mat({ color: '#d6c1ff', rough: 0.5, rim: 0.4 }), 380, (d) => { const a = r() * 6.283, q = Math.sqrt(r()) * 2.0; d.position.set(r.between(-0.2, 4.3), Math.cos(a) * q, Math.sin(a) * q); }));
  const intake = stream(cell, 'NH4', 16, (u, i) => V(mix(-11, -3.4, u), Math.sin(i * 2.2) * mix(5, 1.6, u), Math.cos(i * 1.7) * mix(4, 1.6, u) + 1), { speed: 0.07, scale: 0.34, halo: '#ffa63d' });
  const output = stream(cell, 'NO2', 16, (u, i) => V(mix(3, 11, u), Math.sin(i * 2.6) * mix(1.6, 5, u), Math.cos(i * 1.9) * mix(1.6, 4, u) + 1), { speed: 0.07, scale: 0.34, halo: '#ff4545' });

  chain.add(membrane({ width: 28, depth: 11, holes: [[-4.4, 0, 1.45], [0.6, 0, 0.75], [4.8, 0, 1.25]], color: '#e5a24c' }));
  const amo = protein({ color: '#e07b3c', units: 3, radius: 1.4, height: 3.4, seed: 3 }); amo.position.set(-4.4, 0.3, 0);
  const cyt = protein({ color: '#c9476a', units: 1, radius: 0.75, height: 2.2, pore: false, seed: 6 }); cyt.position.set(0.6, 0.2, 0);
  const oxidase = protein({ color: '#6a8fe0', units: 2, radius: 1.25, height: 3.1, seed: 8 }); oxidase.position.set(4.8, 0, 0);
  const hao = protein({ color: '#d0486b', units: 3, radius: 1.5, height: 2.3, seed: 12 }); hao.position.set(-0.6, 3.6, 0.2);
  chain.add(amo, cyt, oxidase, hao, motes({ count: 600, box: [28, 14, 14], size: 0.035, color: '#ffe5c4', opacity: 0.45 }));
  const nh3 = stream(chain, 'NH3', 7, (u, i) => V(mix(-10, -4.5, u), mix(6, 1.9, u) + Math.sin(i * 3) * 0.6 * (1 - u), mix(3, 0.3, u)), { speed: 0.1, scale: 0.44, halo: '#ff5a4a' });
  const o2 = stream(chain, 'O2', 5, (u, i) => V(mix(-6.5, -4.3, u), mix(7.5, 2, u), mix(-2 + i * 0.4, 0, u)), { speed: 0.1, scale: 0.46, halo: '#ff8a70' });
  const hydroxylamine = stream(chain, 'NH2OH', 5, (u) => V(mix(-4.2, -1.1, u), 1.9 + Math.sin(u * 3.14) * 1.5 + u * 1.2, 0.5 + Math.sin(u * 3.14)), { speed: 0.1, scale: 0.46, halo: '#ffe06a' });
  const nitrite = stream(chain, 'NO2', 6, (u, i) => V(mix(0, 8, u), mix(4, 7, u) + Math.sin(i * 3) * 0.5, mix(0.4, 3, u)), { speed: 0.09, scale: 0.46, halo: '#ff4545' });
  const spark = new THREE.SphereGeometry(0.09, 10, 8), sparkMat = new THREE.MeshBasicMaterial({ color: '#9fe8ff', toneMapped: false });
  const electrons = instances(spark, sparkMat, 28, () => {}); chain.add(electrons);
  const electron = group(chain); // repère de l'étiquette
  const wire = [spline([-0.4, 3, 0], [0.4, 1.6, 0.6], [0.7, 1.35, 0.9], [2.6, 1.45, 1.1], [4.7, 1.5, 0.6]), spline([-0.4, 3, 0], [0.3, 1.5, 0.6], [-1.6, 1.4, 1.1], [-4.3, 1.6, 0.6])];

  const coil = add(second, spiral(5, 11, 1.25, 0.62), mat({ color: '#38a88a', color2: '#1f6e62', freq: 1.3, bump: 0.7, rough: 0.35, coat: 0.7, rim: 0.9, rimColor: '#9affdf' }), -1, 2.6, -8);
  second.add(membrane({ width: 26, depth: 10, holes: [[0, 0, 1.6]], color: '#57c2a4', tail: '#dff5e4' }));
  const nxr = protein({ color: '#2fae9d', units: 4, radius: 1.6, height: 3.4, seed: 15, pore: true }); nxr.position.y = 0.5; second.add(nxr, motes({ count: 600, box: [26, 14, 18], size: 0.035, color: '#c9ffe9', opacity: 0.45 }));
  const no2in = stream(second, 'NO2', 8, (u, i) => V(mix(-9, -0.6, u), mix(4.6, 2.5, u) + Math.sin(i * 2) * 0.8 * (1 - u), mix(3, 0.4, u)), { speed: 0.09, scale: 0.48, halo: '#ff4545' });
  const waterIn = stream(second, 'H2O', 8, (u, i) => V(mix(-3, 0, u) + Math.sin(i) * (1 - u), mix(7, 2.6, u), mix(4, 0.2, u)), { speed: 0.09, scale: 0.46, halo: '#58cfff' });
  const no3out = stream(second, 'NO3', 8, (u, i) => V(mix(0.6, 9, u), mix(2.6, 5, u) + Math.sin(i * 2) * u, mix(0.4, 3, u)), { speed: 0.09, scale: 0.48, halo: '#6dff7a' });

  const oxidation = nitriteOxidation(group(second, 0, 3.1, 1.5)); oxidation.group.scale.setScalar(0.72);
  const steps = [['NH4', '#ffa63d'], ['NH2OH', '#ffe06a'], ['NO2', '#ff4545'], ['NO3', '#6dff7a']].map(([n, h], i) => { const m = molecule(n, 1.05, h); m.position.set(-6.6 + i * 4.4, 0.6, 0); balance.add(m); return m; });
  [0, 1, 2].forEach((i) => { const c = add(balance, new THREE.ConeGeometry(0.2, 0.55, 20), mat({ color: '#d9e6ff', rough: 0.3, glow: '#7fa8ff', glowPower: 0.6 }), -4.0 + i * 4.4, 0.6, 0); c.rotation.z = -Math.PI / 2; add(balance, new THREE.CylinderGeometry(0.045, 0.045, 1.0, 10), c.material, -4.7 + i * 4.4, 0.6, 0).rotation.z = Math.PI / 2; });
  const comammox = add(balance, spiral(3, 7.5, 0.75, 0.42), mat({ color: '#b06fe0', color2: '#5d3a9a', freq: 1.6, bump: 0.7, rough: 0.35, coat: 0.6, rim: 1, rimColor: '#e6c0ff' }), 0, -2.9, -0.5);
  const spentOxygen = stream(balance, 'O2', 12, (u, i) => V(-5 + (i * 2.9) % 10, mix(5.4, 0.9, u), Math.sin(i * 3) * 1.4), { speed: 0.07, scale: 0.4, halo: '#ff8a70' });
  const acid = stream(balance, 'H', 14, (u, i) => V(-5 + (i * 3.3) % 10, mix(0.2, -4.6, u), 1 + Math.sin(i * 3) * 1.2), { speed: 0.08, scale: 0.75, halo: '#ffffff' });
  balance.add(motes({ count: 600, box: [28, 14, 12], size: 0.035, color: '#d6d4ff', opacity: 0.5 }));
  const drop = heroDrop(0.42); scene.add(drop);
  const homes = { cellule: [0, 60, [-4.6, 2.2, 4]], amo: [60, 0, [-7, 3.6, 63]], hao: [60, 0, [2.3, 3.5, 63]], nxr: [120, 0, [-2.6, 4.6, 124]], bilan: [180, 0, [-5.6, 3.2, 182]], comammox: [180, 0, [4.6, -1.4, 182]] };
  return {
    scene,
    shots: {
      cellule: { path: [[-9, 3.6, 13, -0.6, 0, 0], [-3, 2.4, 12, 0, 0, 0], [5.5, 2, 10, 0.4, 0, 0]], fov: 42, aperture: 0.4 },
      amo: { path: [[-12, 5.6, 71, -4, 1.2, 60], [-8, 4, 69.6, -3.9, 1.4, 60], [-5.5, 3.4, 68.6, -3, 1.7, 60]], fov: 42, aperture: 0.5 },
      hao: { path: [[-1.5, 4.8, 69.5, -0.4, 2.8, 60], [1.6, 4.6, 70.4, 0.8, 2.2, 60], [5.4, 4.2, 71, 1.8, 1.6, 60]], fov: 42, aperture: 0.45 },
      nxr: { path: [[-7, 6.4, 133, -0.4, 1.4, 119], [-2, 4.4, 131, 0, 1.8, 120], [4.5, 4, 130, 0.2, 1.8, 120]], fov: 42, aperture: 0.4 },
      bilan: { path: [[-7, 1.4, 194, -1.6, 0.6, 180], [0, 1.2, 196, 0, 0.4, 180], [1.5, 1, 196.4, 0, 0.3, 180]], fov: 42, aperture: 0.2 },
      comammox: { path: [[5, -1.2, 198, 0.8, -1.0, 180], [1, -1.3, 197.4, 0.6, -1.1, 180], [-3.5, -1, 196.4, 0.6, -1.2, 180]], fov: 42, aperture: 0.35 },
    },
    labels: {
      cellule: [['Membranes internes', 'empilées : siège de l’AMO', V(-0.8, 1.9, 1)], ['Nucléoïde', 'ADN', V(2.4, -0.7, 1.2)], ['NH₄⁺ entre', '', V(-6.5, -1.6, 2)], ['NO₂⁻ sort', '', V(6.5, 1.6, 2)]],
      amo: [['AMO', 'ammoniac mono-oxygénase (Cu)', V(-4.4, 2.1, 60.8)], ['NH₂OH', 'hydroxylamine', V(-2.3, 3.8, 61.2)]],
      hao: [['HAO', 'hydroxylamine oxydoréductase (hème)', V(0.6, 3.4, 61.4)], ['Électrons', 'vers l’AMO et l’oxydase', electron], ['Oxydase terminale', 'réduit O₂ en eau', V(4.8, 1.6, 60.6)]],
      nxr: [['NXR', 'nitrite oxydoréductase', V(0.4, 2.3, 121)], ['Nitrospira', 'cellule spiralée (hors échelle)', V(3.4, 3.4, 112.4)], ['Oxygène de l’eau', 'il finit dans le nitrate', oxidation.nodes.stolen]],
      bilan: [['NH₄⁺', 'N : −3', V(-6.6, 1.6, 180)], ['NH₂OH', 'N : −1', V(-2.2, 1.6, 180)], ['NO₂⁻', 'N : +3', V(2.2, 1.6, 180)], ['NO₃⁻', 'N : +5', V(6.6, 1.6, 180)]],
      comammox: [['Comammox', 'Nitrospira inopinata', V(1.8, -2.4, 180)]],
    },
    update({ t, p, id }) {
      showZone([[cell, 'cellule'], [chain, 'amo', 'hao'], [second, 'nxr'], [balance, 'bilan', 'comammox']], id);
      cell.rotation.x = Math.sin(t * 0.15) * 0.15; intake.update(t); output.update(t);
      [nh3, o2, hydroxylamine, nitrite, spentOxygen, acid].forEach((s) => s.update(t)); [no2in, waterIn, no3out].forEach((s) => s.update(t, 0.5)); if (id === 'nxr') oxidation.update(p, t);
      animateInstances(electrons, (d, i) => { wire[i % 2].getPoint((i / 28 + t * 0.22) % 1, d.position); d.scale.setScalar(1.1 + 0.4 * Math.sin(t * 9 + i)); }); wire[0].getPoint(0.72, electron.position);
      steps.forEach((m, i) => { m.rotation.set(t * 0.2, t * 0.35 + i, 0); m.scale.setScalar(1.05 * (1 + 0.12 * Math.max(0, Math.sin(t * 1.1 - i * 0.9)))); });
      comammox.rotation.x = t * 0.5; coil.rotation.x = t * 0.25;
      const [z, , home] = homes[id], g = V(...home); joining = id === 'nxr' ? smooth(0.74, 0.88, p) : 0; g.y += Math.sin(t * 0.8) * 0.15; if (id === 'nxr') g.x += p * 3.4;
      if (joining) g.lerp(oxidation.group.localToWorld(oxidation.narratorSeat.position.clone()), joining);
      drop.position.lerp(g, Math.abs(drop.position.z - z) > 30 ? 1 : 0.06); drop.tick(t); drop.unveil(joining, 0.72, oxidation.narratorSeat.pose);
    },
  };
}
