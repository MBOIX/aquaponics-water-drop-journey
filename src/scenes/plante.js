import * as THREE from 'three';
import { grain, noise3, V, mat, stage, add, group, instances, animateInstances, random, tube, motes, heroDrop, blob, mix, smooth, stream, molecule, membrane, protein, spline, loft, glow, lightShafts, showZone } from '../kit.js';
import { reaction, waterTracks } from '../reaction.js';
import { tile } from '../surfaces.js';
import { colonies, filaments, grow, hairRoots, rootShape, rootSkin, soilGrains } from '../root.js';
import { borderedPit, cellTissue, fibrilWall, pitPlaces } from '../tissue.js';


/** Remplit un disque de cellules jointives, autour des vaisseaux déjà placés : [x, y, rayon]. */
function packCells(obstacles, radius, r) {
  const cells = [];
  for (let k = 0; k < 9000; k++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * radius, x = Math.cos(a) * q, y = Math.sin(a) * q;
    const room = Math.min(radius + 0.1 - q, ...[...obstacles, ...cells].map(([cx, cy, s]) => Math.hypot(x - cx, y - cy) - s));
    if (room > 0.075) cells.push([x, y, Math.min(0.19, room)]);
  }
  return cells;
}

/**
 * Épiderme foliaire : cellules de pavage aux contours lobés, jointives, autour de l'ouverture du stomate.
 * Relief et teinte sont lus dans un diagramme de Voronoï dont les coordonnées sont ondulées.
 */
function epidermisGeometry(r) {
  const g = new THREE.PlaneGeometry(28, 19, 420, 285), p = g.attributes.position, colors = [], seeds = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) seeds.push([-14.5 + i * 2.6 + (j % 2) * 1.3 + r.around(0.6), -9.6 + j * 2.7 + r.around(0.6), r.between(0.8, 1.12)]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), wx = x + (noise3(x * 0.95, y * 0.95, 3) - 0.5) * 1.5, wy = y + (noise3(x * 0.95 + 40, y * 0.95, 9) - 0.5) * 1.5;
    let first = 1e9, second = 1e9, tint = 1;
    seeds.forEach(([sx, sy, shade]) => { const d = Math.hypot(wx - sx, wy - sy); if (d < first) { second = first; first = d; tint = shade; } else if (d < second) second = d; });
    const rim = (Math.hypot(x / 2.15, y / 3.05) - 1) * 2.4, edge = Math.min(second - first, Math.max(0, rim) * 1.4), dome = Math.sqrt(1 - (1 - Math.min(1, edge / 1.3)) ** 2);
    p.setZ(i, rim < 0 ? -1 : -0.35 + dome * 0.42); const k = tint * (0.3 + 0.7 * smooth(0, 0.22, edge)); colors.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals(); return g;
}

/** Nombre de cellules de l'endoderme, l'anneau qui porte la bande de Caspary. */
const ENDODERMIS = 24;
/** Racine et son manchon de sol : épiderme en relief, poils collés aux grains, films d'eau, microbes et filaments de champignons. */
function rhizosphere(scene, r) {
  const shape = rootShape([-1.2, 13, -1], [0.2, 6, 0], [0, 0, 0], [0.4, -4.5, 0.2], [0.2, -7, 0.4]), grains = soilGrains(shape, 760, r), up = V(0, 1, 0);
  add(scene, rootSkin(shape), mat({ color: '#ffffff', vertexColors: true, freq: 5, bump: 0.16, grain: 1, rough: 0.42, coat: 0.6, rim: 0.4, rimColor: '#fff0c4', glow: '#8a6a30', glowPower: 0.4 }));
  const sprouts = hairRoots(shape).map(({ at, normal, ripe }) => ({ thickness: r.between(0.017, 0.027), flare: 3.2, ...grow({ from: at, direction: normal.clone().add(V(0, r.around(0.45), 0)), length: r.between(1.8, 5.2) * ripe + 0.12, wander: 0.075, grains, r }) }));
  add(scene, filaments(sprouts, 24), mat({ color: '#f6f3e4', opacity: 0.5, depthWrite: true, rough: 0.12, coat: 1, rim: 0.8, rimPow: 1.6, rimColor: '#fff9e6', glow: '#7c7250', glowPower: 0.25, env: 1.8 }));
  const mineral = () => mat({ color: '#ffffff', color2: '#e9cfa4', freq: 2.6, bump: 0.75, pores: 4, mixSharp: 1.6, rough: 0.5, coat: 0.5, rim: 0.3, rimPow: 1.9, rimColor: '#ffd9a0', glow: '#5a3a1c', glowPower: 0.4, env: 1.6 });
  [3, 8, 14].forEach((seed, k) => { const mine = grains.filter((_, i) => i % 3 === k); scene.add(instances(grain(seed), mineral(), mine.length, (d, i) => { d.position.copy(mine[i].p); d.scale.setScalar(mine[i].s * 1.08); d.rotation.set(r() * 6, r() * 6, r() * 6); return ['#dcb886', '#c79a68', '#efe2c8', '#b98a6a', '#d5cfc2', '#8d6a4c'][Math.floor(r() * 6)]; })); });
  const crumb = blob(1, 3, 0.5, 2.2, 7); scene.add(instances(crumb, mat({ color: '#ffffff', color2: '#7d5a3a', freq: 4, bump: 1.2, grain: 1, rough: 0.95 }), 150, (d) => { const { p, s } = grains[Math.floor(r() * grains.length)], n = V(r.around(1), r.around(1), r.around(1)).normalize(); d.position.copy(p).addScaledVector(n, s); d.scale.setScalar(r.between(0.08, 0.26)); d.rotation.set(r() * 6, r() * 6, 0); return ['#4a3020', '#5e4028', '#38251a'][Math.floor(r() * 3)]; }));
  // Là où un poil touche un grain, la capillarité retient un film d'eau.
  const films = sprouts.flatMap(({ contacts }) => contacts.filter((_, i) => i % 4 === 1)); scene.add(instances(new THREE.SphereGeometry(0.15, 18, 12).scale(1, 0.42, 1), mat({ color: '#d8f6ff', opacity: 0.3, rough: 0.03, coat: 1, rim: 0.7, rimPow: 2.2, rimColor: '#c9f4ff', env: 2.2 }), films.length, (d, i) => { d.position.copy(films[i].at); d.quaternion.setFromUnitVectors(up, films[i].normal); d.scale.setScalar(r.between(0.7, 1.7)); }));
  const threads = Array.from({ length: 34 }, () => { const { p, s } = grains[Math.floor(r() * grains.length)], n = V(r.around(1), r.around(1), r()).normalize(); return { thickness: r.between(0.011, 0.02), ...grow({ from: p.clone().addScaledVector(n, s + 0.03), direction: V(-p.x, r.around(3), -p.z * 0.5), length: r.between(4, 9), step: 0.2, wander: 0.16, thickness: 0.02, grains, r }) }; });
  add(scene, filaments(threads, 60, 5), mat({ color: '#fff3dc', rough: 0.4, rim: 0.6, rimColor: '#fff8e8', glow: '#6a5838', glowPower: 0.3 }));
  const microbes = colonies({ shape, hairs: sprouts, grains, count: 3600, r });
  [[new THREE.CapsuleGeometry(0.026, 0.085, 4, 9), '#74c46a', '#dcffc8'], [new THREE.SphereGeometry(0.036, 10, 8), '#e8a94c', '#ffe6b4'], [new THREE.CapsuleGeometry(0.017, 0.15, 3, 8), '#d9788c', '#ffd2da']].forEach(([body, color, rimColor], kind) => {
    const mine = microbes.filter((m) => m.kind === kind); scene.add(instances(body, mat({ color, rough: 0.35, coat: 0.6, rim: 0.6, rimColor }), mine.length, (d, i) => { const { at, along, normal } = mine[i]; d.position.copy(at); d.quaternion.setFromUnitVectors(up, along); d.rotateOnWorldAxis(normal, r.around(0.5)); d.scale.setScalar(r.between(0.8, 1.3)); }));
  });
  scene.add(motes({ count: 900, box: [18, 16, 14], size: 0.03, color: '#ffe9b0', opacity: 0.55 }));
}

/** Racine : poils absorbants, transporteurs, coupe jusqu'au xylème. */
export function racine() {
  const scene = stage({ top: '#7a8f4a', mid: '#2b2f1a', bottom: '#0e0f08', fog: 0.03, noise: 0.75, key: '#fff0c8', keyPower: 3.5, rimLight: '#d2ff8f', rimPower: 1.4, ambient: 0.4, exposure: 0.5 }), r = random(91);
  rhizosphere(scene, r);
  const inward = (u, i) => V(Math.sin(i * 2.4) * mix(6.5, 1.3, u), Math.cos(i * 1.3) * 3.4, 1 + Math.abs(Math.cos(i * 2.4)) * mix(4.5, 0.9, u));
  const nitrate = stream(scene, 'NO3', 26, inward, { speed: 0.06, scale: 0.24, halo: '#6dff7a' }), ammonium = stream(scene, 'NH4', 10, inward, { speed: 0.07, scale: 0.24, halo: '#ffa63d', seed: 9 });

  const gate = group(scene, 0, 0, 60); gate.add(membrane({ width: 26, depth: 10, holes: [[-6, 0, 1.2], [-1.6, 0, 1.0], [2.6, 0, 1.0], [6.6, 0, 0.9]], color: '#b8cf6a', tail: '#f3f2cf' }));
  [['#8f7be0', -6, 2, 1.25, 3.3], ['#4fae5f', -1.6, 3, 1.05, 2.9], ['#e09a3c', 2.6, 3, 1.05, 2.8], ['#4fb7dc', 6.6, 4, 0.95, 2.7]].forEach(([color, x, units, radius, height], k) => { const q = protein({ color, units, radius, height, seed: 20 + k }); q.position.x = x; gate.add(q); });
  gate.add(motes({ count: 500, box: [26, 14, 12], size: 0.035, color: '#f5ffc8', opacity: 0.45 }));
  const line = (x, from, to, s = 1.4) => (u, i) => V(x + Math.sin(i * 3 + u * 3) * Math.abs(u - 0.5) * s * 2, mix(from, to, u), Math.cos(i * 4) * Math.abs(u - 0.5) * s * 2);
  const traffic = [stream(gate, 'H', 8, line(-6, -5, 5), { speed: 0.12, scale: 0.75, halo: '#ffffff' }), stream(gate, 'NO3', 6, line(-1.8, 5.5, -5), { speed: 0.1, scale: 0.42, halo: '#6dff7a' }), stream(gate, 'H', 8, line(-1.3, 5.5, -5), { speed: 0.1, scale: 0.6, halo: '#ffffff', seed: 8 }), stream(gate, 'NH4', 5, line(2.6, 5.5, -5), { speed: 0.09, scale: 0.42, halo: '#ffa63d' }), stream(gate, 'H2O', 12, line(6.6, 5.5, -5, 1), { speed: 0.16, scale: 0.4, halo: '#58cfff' })];

  const cut = group(scene, 0, 0, 130), wallMat = (c, o = {}) => mat({ color: c, color2: new THREE.Color(c).multiplyScalar(0.72), freq: 3, bump: 0.5, rough: 0.4, coat: 0.4, rim: 0.5, rimColor: '#fbffe0', ...o });
  const vessels = [[0, 0, 0.62], [1.15, 0, 0.42], [-0.6, 1, 0.42], [-0.6, -1, 0.42], [1.8, 0, 0.25], [-0.95, 1.6, 0.25], [-0.95, -1.6, 0.25]], packed = packCells(vessels, 2.12, r), sieve = ([x, y]) => Math.cos(3 * (Math.atan2(y, x) - 1.05)) > 0.25 && Math.hypot(x, y) > 1.05;
  const ring = (n, radius, size, wander) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + radius, q = radius + r.around(wander); return [Math.cos(a + r.around(wander / radius)) * q, Math.sin(a + r.around(wander / radius)) * q, size * r.between(1 - wander, 1 + wander)]; });
  const cortex = [...ring(31, 5.4, 0.58, 0.16), ...ring(24, 4.2, 0.56, 0.12)], endodermis = ring(ENDODERMIS, 3.1, 0.4, 0), living = { rim: '#f3f0cf', inside: '#b9cc76', floor: '#a3c25c' };
  const tissue = [
    ...ring(46, 6.5, 0.44, 0.05).map((at) => ({ ...living, at, wall: 0.075, rim: '#fbf3d2', inside: '#e0d594', floor: '#cdbf74' })), ...cortex.map((at) => ({ ...living, at, wall: 0.06, crisp: 9 })),
    ...endodermis.map((at) => ({ at, wall: 0.075, rim: '#ffe2a0', inside: '#e0ac50', floor: '#d69a44' })), ...ring(21, 2.45, 0.32, 0.05).map((at) => ({ ...living, at, wall: 0.04 })),
    ...vessels.map((at) => ({ at, wall: 0.12, rim: '#ffd0b4', inside: '#d8765c', floor: '#2a0f0a', bottom: -1.6, crisp: 12 })), ...packed.map((at) => (sieve(at) ? { at, wall: 0.028, rim: '#dcecf2', inside: '#86b4c8', floor: '#4d7f98' } : { ...living, at, wall: 0.03 })),
  ];
  const outside = Array.from({ length: 46 }, (_, i) => { const a = (i / 46) * 6.283 + 6.5; return [Math.cos(a) * 7.4, Math.sin(a) * 7.4, 0.44]; });
  add(cut, cellTissue(tissue, outside, 5), mat({ surface: 'cellulose', color: '#ffffff', vertexColors: true, rough: 0.85, coat: 0.35, side: THREE.DoubleSide, rim: 0.22, rimColor: '#fbffe0' }));
  add(cut, new THREE.CircleGeometry(6.9, 80), mat({ color: '#20240f', rough: 0.9 }), 0, 0, -0.45);
  const lamp = new THREE.PointLight('#fff6dc', 160, 26); lamp.position.set(-2, 3, 141); scene.add(lamp); // éclaire le fond des cellules, sans atteindre les autres zones
  // Le cadre subérifié est pris dans les parois radiales, entre deux cellules voisines de l'endoderme.
  const band = instances(new THREE.BoxGeometry(0.5, 0.13, 0.86), mat({ color: '#d2542c', rough: 0.4, glow: '#a03010', glowPower: 0.8 }), ENDODERMIS, (d, i) => { const a = ((i + 0.5) / ENDODERMIS) * 6.283 + 3.1; d.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0.64); d.rotation.z = a; }); cut.add(band);
  const nuclei = [...cortex, ...endodermis]; cut.add(instances(blob(0.2, 3, 0.04, 6, 2), wallMat('#c98fd0', { rim: 0.3, rimColor: '#f4d6ff' }), nuclei.length, (d, i) => { const [x, y, size] = nuclei[i], a = i * 2.4; d.position.set(x + Math.cos(a) * size * 0.4, y + Math.sin(a) * size * 0.4, 0.14); d.scale.setScalar(size * 1.05); }));
  const starch = cortex.flatMap(([x, y, size]) => Array.from({ length: 9 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * size * 0.68; return [x + Math.cos(a) * q, y + Math.sin(a) * q, r.between(0.6, 1.2)]; }));
  cut.add(instances(new THREE.SphereGeometry(0.06, 14, 10).scale(1.25, 1, 0.8), mat({ color: '#fffdf0', rough: 0.25, coat: 0.6 }), starch.length, (d, i) => { const [x, y, s] = starch[i]; d.position.set(x, y, 0.04); d.rotation.z = i; d.scale.setScalar(s); }));
  const pores = packed.filter(sieve).flatMap(([x, y, size]) => Array.from({ length: 7 }, (_, i) => [x + (i ? Math.cos(i * 1.047) * size * 0.4 : 0), y + (i ? Math.sin(i * 1.047) * size * 0.4 : 0), size]));
  cut.add(instances(new THREE.CircleGeometry(0.13, 10), mat({ color: '#0f2530', rough: 0.9 }), pores.length, (d, i) => { const [x, y, size] = pores[i]; d.position.set(x, y, 0.012); d.scale.setScalar(size); }));
  cut.add(motes({ count: 400, box: [20, 16, 8], size: 0.03, color: '#fdffd6', opacity: 0.45 }));
  const paths = [0.35, 2.4, 4.5].map((a, k) => spline(...[8, 6.1, 4.8, 3.55, 3.1, 2.2, 1.1, 0.1].map((q, i) => V(Math.cos(a + Math.sin(i * 2 + k) * 0.07) * q, Math.sin(a + Math.sin(i * 2 + k) * 0.07) * q, i > 3 ? 0.6 : 1.15))));
  const journey = stream(cut, 'H2O', 24, (u, i) => paths[i % 3].getPoint(u), { speed: 0.06, scale: 0.24, halo: '#58cfff' });
  const drop = heroDrop(0.32); scene.add(drop);
  return {
    scene,
    shots: {
      rhizosphere: { path: [[-6.5, 4, 11, 0, 0.6, 0], [-2, 1.4, 9.6, 0.2, 0, 0], [3.4, -0.4, 7.4, 0.6, -0.2, 0.4]], fov: 44, aperture: 0.5 },
      transporteurs: { path: [[-10, 4.8, 71, -4, 0.2, 60], [-1, 3.6, 73, 0, 0.2, 60], [7, 3.2, 72, 2.4, 0.2, 60]], fov: 44, aperture: 0.4 },
      caspary: { path: [[-7, 3, 144, 0, 0, 130], [-1.5, 2, 143, 0, 0, 130], [3.4, 1.4, 139, 1, 0.4, 130]], fov: 44, aperture: 0.3 },
    },
    labels: {
      rhizosphere: [['Poil absorbant', 'cellule épidermique étirée', V(2.6, 0.6, 1.8)], ['Mucilage et microbes', 'exsudats racinaires', V(-1.6, -1.2, 1.6)]],
      transporteurs: [['H⁺-ATPase', 'énergise la membrane', V(-6, 1.8, 60.8)], ['NRT', 'NO₃⁻ + 2 H⁺', V(-1.6, 1.6, 60.8)], ['AMT', 'NH₄⁺', V(2.6, 1.6, 60.8)], ['Aquaporine', 'H₂O', V(6.6, 1.5, 60.8)]],
      caspary: [['Bande de Caspary', 'verrou de l’apoplasme', V(2.2, 2.2, 130.5)], ['Xylème', 'vaisseaux', V(0, 0.2, 131)], ['Phloème', 'sève élaborée', V(0.9, 1.45, 131)], ['Cortex', '', V(-3.6, 2.2, 131)]],
    },
    update({ t, p, id }) {
      showZone([[gate, 'transporteurs'], [cut, 'caspary']], id);
      nitrate.update(t); ammonium.update(t); traffic.forEach((s) => s.update(t)); journey.update(t); band.material.emissiveIntensity = 0.6 + 0.5 * Math.sin(t * 2);
      const g = id === 'rhizosphere' ? V(mix(-3, 1.8, p), 1.2, 3.2) : id === 'transporteurs' ? V(mix(4.5, 6.7, smooth(0, 0.6, p)), mix(4.4, 2.6, p), 62.4) : paths[0].getPoint(Math.min(1, p * 1.1)).add(V(0, 0, 130.4)); drop.position.lerp(g, Math.abs(drop.position.z - g.z) > 25 ? 1 : 0.06); drop.scale.setScalar(id === 'caspary' ? 0.24 : 0.32); drop.tick(t);
    },
  };
}

/** Nombre de tours de chaque hélice de lignine. */
const TURNS = 34;
/** Vaisseau du xylème : ascension puis cohésion des molécules. */
export function xyleme() {
  const scene = stage({ top: '#b8c95a', mid: '#4a5a22', bottom: '#141a0a', fog: 0.035, noise: 0.5, key: '#fffbd6', keyPower: 3.4, rimLight: '#d8ff7a', rimPower: 2.2, ambient: 0.6, shadow: 0, exposure: 0.6, reach: 0.3, keyPos: [2, 12, 4] }), r = random(101);
  const wall = mat({ surface: 'cellulose', color: '#dbe88e', color2: '#d9c99a', freq: 0.5, rough: 0.9, coat: 0.3, side: THREE.BackSide, rim: 0.2, rimColor: '#fbffb8', caustic: 0.25, glow: '#59661c', glowPower: 0.35 });
  add(scene, tile(new THREE.CylinderGeometry(3.4, 3.4, 90, 128, 1, true), 'cellulose', 7, 30), wall);
  const helix = (phase) => new THREE.CatmullRomCurve3(Array.from({ length: 700 }, (_, i) => { const u = i / 699, a = u * 6.283 * TURNS + phase; return V(Math.cos(a) * 3.25, (u - 0.5) * 90, Math.sin(a) * 3.25); }));
  const lignin = mat({ surface: 'lignine', color: '#f0cf8c', rough: 0.9, coat: 0.5, rim: 0.25, rimColor: '#fff3b8', glow: '#a87a34', glowPower: 0.42 });
  [0, 3.14].forEach((a) => add(scene, tile(new THREE.TubeGeometry(helix(a), 2600, 0.2, 14), 'lignine', 420, 1), lignin));
  const pits = pitPlaces(90, 90 / TURNS, 0.31), onWall = ([a, y], d, q) => { d.position.set(Math.cos(a) * q, y, Math.sin(a) * q); d.lookAt(0, y, 0); };
  scene.add(instances(borderedPit(), lignin, pits.length, (d, i) => onWall(pits[i], d, 3.38)), instances(new THREE.CircleGeometry(0.1, 20).scale(1, 0.78, 1), new THREE.MeshBasicMaterial({ color: '#141804' }), pits.length, (d, i) => onWall(pits[i], d, 3.36)));
  // Bourrelets laissés par les cloisons disparues, là où deux cellules se raccordent.
  [-27, -9, 9, 27].forEach((y) => { add(scene, tile(new THREE.TorusGeometry(3.36, 0.36, 20, 128), 'lignine', 1, 24), lignin, 0, y, 0).rotation.x = Math.PI / 2; });
  const up = motes({ count: 1500, box: [6, 60, 6], size: 0.04, color: '#e4fff4', speed: [0, 4, 0], swirl: 0.1, opacity: 0.6 }); scene.add(up);
  const ions = [['NO3', '#6dff7a', 14], ['K', '#c08bff', 7], ['Ca', '#5affa0', 6]].map(([n, h, c], k) => stream(scene, n, c, (u, i) => V(Math.sin(i * 2.4 + k) * 2.2, mix(-22, 22, u), Math.cos(i * 2.4 + k) * 2.2), { speed: 0.07, scale: 0.3, halo: h, seed: k + 2 }));
  const lattice = group(scene, 0, 0, 90), waters = [], spacing = 1.15;
  for (let y = -6; y <= 6; y++) for (let x = -3; x <= 3; x++) for (let z = -1; z <= 1; z++) { const m = molecule('H2O', 0.62); m.position.set(x * spacing + (y % 2) * 0.5 + r.around(0.16), y * 0.98 + r.around(0.12), z * spacing + r.around(0.16)); m.rotation.set(r.around(0.6), r() * 6, r.around(0.6)); lattice.add(m); waters.push({ m, o: m.position.clone(), s: r() * 6 }); }
  const links = [], degree = new Map(waters.map((a) => [a, 0])); // une molécule d'eau forme au plus quatre liaisons hydrogène
  waters.forEach((a, i) => waters.slice(i + 1).forEach((b) => { if (a.o.distanceTo(b.o) < 1.24 && degree.get(a) < 4 && degree.get(b) < 4) { links.push([a, b]); degree.set(a, degree.get(a) + 1); degree.set(b, degree.get(b) + 1); } }));
  const bond = instances(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), new THREE.MeshBasicMaterial({ color: '#8fe6ff', transparent: true, opacity: 0.75 }), links.length, () => {}); lattice.add(bond);
  lattice.add(motes({ count: 500, box: [16, 18, 10], size: 0.03, color: '#efffc8', speed: [0, 1.2, 0], opacity: 0.5 }));
  const fibre = mat({ surface: 'lignine', color: '#dfe0a4', color2: '#b9c98a', freq: 0.6, rough: 0.9, coat: 0.3, rim: 0.3, rimColor: '#fbffc8' });
  [-1, 1].forEach((s) => { const from = s > 0 ? 1.1 : -2.05; add(lattice, fibrilWall({ radius: 9, from, sweep: 0.95, height: 24, count: 84, seed: 3 + s }), fibre, s * -3.6, 0, 0); });
  const drop = heroDrop(0.36); scene.add(drop); const yAxis = V(0, 1, 0), dir = V(0, 0, 0);
  return {
    scene,
    shots: {
      ascension: { path: (u, t) => [V(Math.cos(u * 2.4) * 1.9, -26 + u * 34, Math.sin(u * 2.4) * 1.9), V(Math.cos(u * 2.4 + 2.6) * 0.4, -19 + u * 34, Math.sin(u * 2.4 + 2.6) * 0.4), 62], aperture: 0.35 },
      cohesion: { path: [[-4, -3, 100.5, 0, 0, 90], [1, 0.5, 99.4, 0, 0.4, 90], [4, 3, 98.6, 0, 1, 90]], fov: 42, aperture: 0.55 },
    },
    labels: { ascension: [['Épaississements de lignine', 'évitent l’implosion', V(2.9, -3, -1.4)]], cohesion: [['Liaison hydrogène', 'cohésion eau-eau', V(0.6, 0.5, 91.6)], ['Paroi', 'adhésion', V(3.6, 1.4, 91)]] },
    update({ t, p, id }) {
      ions.forEach((s) => s.update(t));
      waters.forEach(({ m, o, s }) => { m.position.set(o.x + Math.sin(t * 1.7 + s) * 0.07, ((o.y + t * 0.35 + 6.4) % 12.74) - 6.4 + Math.sin(t * 1.3 + s * 2) * 0.05, o.z + Math.cos(t * 1.5 + s) * 0.07); m.rotation.y += Math.sin(t + s) * 0.004; });
      animateInstances(bond, (d, i) => { const [a, b] = links[i]; dir.subVectors(b.m.position, a.m.position); const l = dir.length(); d.position.copy(a.m.position).addScaledVector(dir, 0.5); d.scale.set(1, l < 1.7 ? l * 0.6 : 0.001, 1); d.quaternion.setFromUnitVectors(yAxis, dir.normalize()); });
      if (id === 'ascension') { const u = smooth(0, 1, p) * 0.75 + p * 0.25; drop.position.set(Math.cos(u * 2.4 + 2.6) * 0.8, -21 + u * 34, Math.sin(u * 2.4 + 2.6) * 0.8); drop.scale.setScalar(0.3); } else { drop.position.set(-1.2, mix(-2, 2.4, p), 93); drop.scale.setScalar(0.45); } drop.tick(t);
    },
  };
}

const FLASHES = [0.24, 0.34, 0.44, 0.54];

/** 2 H₂O → O₂ + 4 H⁺ + 4 e⁻ : quatre flashs, protons libérés au rythme 1, 0, 1, 2, puis les deux oxygènes s'unissent. */
function waterOxidation(parent) {
  const leave = (track, at, i) => [...track, [at, track.at(-1)[1]], [at + 0.12, [3.4 + i, -2.4 - i * 0.4, 1.5]], [at + 0.34, [11, -1.5 - i * 0.5, 1]]];
  const [o1, a1, b1] = waterTracks([[0.04, [-5.5, -1.4, 2], -40], [0.18, [-0.35, 0.8, 0], -100]]), [o2, a2, b2] = waterTracks([[0.08, [-4.6, -3, 2.4], -140], [0.21, [1.35, 0.8, 0], -80]]);
  const unite = (track, x) => [...track, [0.57, track.at(-1)[1]], [0.64, [0.5 + x, 0.4, 0.2]], [0.7, [0.5 + x, 0.4, 0.2]], [0.92, [7.5 + x, 0.9, 3]]];
  const rig = reaction(parent, {
    atoms: { o1: ['O', unite(o1, -0.36)], o2: ['O', unite(o2, 0.36)], a1: ['H', leave(a1, FLASHES[0], 0)], a2: ['H', leave(a2, FLASHES[2], 1)], b1: ['H', leave(b1, FLASHES[3], 0)], b2: ['H', leave(b2, FLASHES[3] + 0.02, 1.4)] },
    bonds: [['o1', 'a1', 0, FLASHES[0] + 0.02], ['o1', 'b1', 0, FLASHES[3] + 0.02], ['o2', 'a2', 0, FLASHES[2] + 0.02], ['o2', 'b2', 0, FLASHES[3] + 0.04], ['o1', 'o2', 0.62]],
  });
  ['o1', 'o2'].forEach((name) => { const halo = glow('#58cfff', 1, 0.6); halo.scale.setScalar(6.5); rig.nodes[name].add(halo); });
  const flash = glow('#fff6a0', 1, 0); flash.position.set(0.7, 2, 0.6); rig.group.add(flash);
  const signs = FLASHES.map(() => group(rig.group, 2.4, 0.2, 0.4));
  return { ...rig, signs, update(p) {
    rig.update(p); const burst = FLASHES.reduce((sum, at) => sum + (p > at ? Math.exp(-(p - at) * 45) : 0), 0);
    flash.material.opacity = Math.min(1, burst); flash.scale.setScalar(2 + burst * 7); signs.forEach((sign, i) => { sign.visible = p > FLASHES[i] && p < FLASHES[i] + 0.095; });
  } };
}

/** Feuille : coupe du limbe, chloroplaste, photosystème II, stomate. */
export function feuille() {
  const scene = stage({ top: '#cdea7a', mid: '#2f6424', bottom: '#0a1c0d', fog: 0.02, noise: 0.45, key: '#fffbd0', keyPower: 4, rimLight: '#b7ff7a', rimPower: 1.8, ambient: 0.5, exposure: 0.42, keyPos: [4, 12, 6] }), r = random(111);
  const cellWall = (o = {}) => mat({ color: '#a8dc6a', opacity: 0.24, rough: 0.12, coat: 1, rim: 0.8, rimPow: 2.2, rimColor: '#e2ff9a', bump: 0.3, freq: 1, side: THREE.DoubleSide, ...o });
  const plastid = mat({ color: '#3f9a2c', color2: '#1f6a1c', freq: 5, bump: 0.8, rough: 0.4, coat: 0.5, rim: 0.35, rimColor: '#c4ff7a' });
  const blade = group(scene), chloro = [];
  const epidermis = new THREE.BoxGeometry(1.7, 0.6, 1.7, 8, 4, 8);
  blade.add(instances(epidermis, cellWall({ color: '#dff2b0', opacity: 0.3, wobble: 0.04 }), 14 * 5, (d, i) => { d.position.set(-11.5 + (i % 14) * 1.75, 4.4, -6 + Math.floor(i / 14) * 1.75); d.scale.y = r.between(0.9, 1.15); }));
  add(blade, new THREE.BoxGeometry(25, 0.12, 9), mat({ color: '#f1f7cf', opacity: 0.35, rough: 0.05, coat: 1 }), 0, 4.8, -2.4);
  const palisade = new THREE.CapsuleGeometry(0.62, 2.6, 12, 28);
  blade.add(instances(palisade, cellWall(), 17 * 5, (d, i) => { const x = -11.5 + (i % 17) * 1.42 + r.around(0.08), z = -5.6 + Math.floor(i / 17) * 1.42; d.position.set(x, 2.1, z); for (let k = 0; k < 16; k++) { const a = k * 2.4; chloro.push([x + Math.cos(a) * 0.46, 0.75 + (k / 16) * 2.7, z + Math.sin(a) * 0.46, a]); } }));
  const spongy = blob(0.95, 4, 0.3, 1.3, 7);
  blade.add(instances(spongy, cellWall({ color: '#9ad25e' }), 74, (d, i) => { let x, y, z; do { x = r.around(11.5); y = r.between(-3, -0.4); z = r.between(-6, 0.4); } while (Math.abs(x) < 1.5 && y < -1.2 && z > -2.4); d.position.set(x, y, z); d.rotation.set(r() * 6, r() * 6, 0); d.scale.setScalar(r.between(0.7, 1.15)); for (let k = 0; k < 7; k++) { const n = V(r.around(1), r.around(1), r.around(1)).normalize().multiplyScalar(0.68); chloro.push([x + n.x, y + n.y, z + n.z, r() * 6]); } }));
  const lens = new THREE.SphereGeometry(0.2, 16, 10); lens.scale(1, 0.55, 0.8);
  blade.add(instances(lens, plastid, chloro.length, (d, i) => { const [x, y, z, a] = chloro[i]; d.position.set(x, y, z); d.rotation.set(0.4, -a, 1.3); }));
  blade.add(instances(epidermis, cellWall({ color: '#dff2b0', opacity: 0.3 }), 14 * 5, (d, i) => { const x = -11.5 + (i % 14) * 1.75, z = -6 + Math.floor(i / 14) * 1.75; d.position.set(x, -4.1, z); if (Math.abs(x) < 1 && Math.abs(z + 0.7) < 1.2) d.scale.setScalar(0.001); }));
  blade.add(lightShafts(10, 13, 9, '#fff6b8', 0.17)); blade.add(motes({ count: 600, box: [24, 10, 10], size: 0.035, color: '#f7ffd0', opacity: 0.5 }));
  const vein = mat({ color: '#e6d99a', color2: '#b9a85a', freq: 2, bump: 0.5, rough: 0.4, rim: 0.4, side: THREE.DoubleSide }); [[0, 0], [0.55, 0.25], [-0.5, 0.3], [0.1, 0.6]].forEach(([a, b]) => { const v = add(blade, new THREE.CylinderGeometry(0.26, 0.26, 9, 20, 1, true), vein, 6.4 + a, -0.9 + b, -2); v.rotation.x = Math.PI / 2; });

  const plast = group(scene, 0, 0, 70), envelope = new THREE.SphereGeometry(1, 72, 48);
  add(plast, envelope, cellWall({ color: '#7fcf4a', opacity: 0.14, rough: 0.5, coat: 0 })).scale.set(8, 3.6, 5); add(plast, envelope, cellWall({ color: '#a5e06a', opacity: 0.1, rough: 0.5, coat: 0 })).scale.set(7.7, 3.35, 4.7);
  const disc = new THREE.CylinderGeometry(0.85, 0.85, 0.13, 36, 1); const stacks = []; for (let i = 0; i < 40; i++) { const a = i * 2.4, q = Math.sqrt(i / 40), x = Math.cos(a) * q * 6.2, z = Math.sin(a) * q * 3.5, n = 6 + Math.floor(r() * 7), y0 = r.around(1.1 * (1 - q)); for (let k = 0; k < n; k++) stacks.push([x, y0 + (k - n / 2) * 0.185, z]); }
  plast.add(instances(disc, mat({ color: '#4fb032', color2: '#23761f', freq: 3, bump: 0.5, rough: 0.35, coat: 0.6, rim: 0.5, rimColor: '#ccff80' }), stacks.length, (d, i) => { d.position.set(...stacks[i]); }));
  const lamella = mat({ color: '#6cc044', opacity: 0.75, rough: 0.4, side: THREE.DoubleSide, rim: 0.3, wobble: 0.04 }); for (let i = 0; i < 16; i++) { const l = add(plast, new THREE.PlaneGeometry(r.between(5, 9), 1.3, 20, 4), lamella, r.around(1.8), r.around(0.9), r.around(2.4)); l.rotation.set(-Math.PI / 2 + r.around(0.05), 0, r.around(0.5)); }
  plast.add(instances(new THREE.SphereGeometry(0.42, 20, 14), mat({ color: '#f6f1dc', rough: 0.4, coat: 0.6 }), 7, (d, i) => { const a = i * 0.9; d.position.set(Math.cos(a) * 5.2, r.around(0.9), Math.sin(a) * 3); d.scale.set(1.5, 0.8, 1); }));
  plast.add(motes({ count: 700, box: [16, 7, 10], size: 0.03, color: '#efffb0', opacity: 0.6 }));

  const photo = group(scene, 0, 0, 140); photo.add(membrane({ width: 28, depth: 11, holes: [[-4.4, 0, 1.7], [0.6, 0, 1.05], [4.2, 0, 1.35], [8.6, 0, 0.85]], color: '#7cc95a', tail: '#e9f7c0' }));
  const psii = protein({ color: '#2f9a4a', units: 4, radius: 1.75, height: 3.4, seed: 31 }), b6f = protein({ color: '#d99a3a', units: 2, radius: 1.05, height: 2.9, seed: 33 }), psi = protein({ color: '#2a7f8f', units: 3, radius: 1.4, height: 3.2, seed: 35 });
  psii.position.x = -4.4; b6f.position.x = 0.6; psi.position.x = 4.2; const rotor = protein({ color: '#8f6fd6', units: 6, radius: 0.9, height: 2.2, seed: 37 }); rotor.position.x = 8.6; const head = protein({ color: '#b58ff0', units: 6, radius: 1.3, height: 1.7, seed: 39 }); head.position.set(8.6, 3, 0); photo.add(psii, b6f, psi, rotor, head);
  const cluster = group(photo, -4.4, -2.3, 1.1); [['Mn', 0, 0, 0], ['Mn', 0.42, 0, 0], ['Mn', 0, 0.42, 0], ['Mn', 0.42, 0.42, 0.42], ['Ca', 0.42, 0.42, 0]].forEach(([e, x, y, z]) => { const m = molecule(e === 'Mn' ? 'K' : 'Ca', 0.3); m.position.set(x, y, z); cluster.add(m); }); cluster.add(glow('#d79bff', 3.2, 0.9));
  const oxidation = waterOxidation(group(photo, -5, -3.7, 2.4)); oxidation.group.scale.setScalar(0.78);
  const photons = instances(new THREE.CapsuleGeometry(0.035, 0.7, 4, 8), new THREE.MeshBasicMaterial({ color: '#fff6a0', toneMapped: false }), 26, () => {}); photo.add(photons);
  const split = [stream(photo, 'H2O', 8, (u, i) => V(mix(-10, -4.6, u), mix(-5.4, -2.5, u) + Math.sin(i * 2) * (1 - u), mix(3, 1.2, u)), { speed: 0.09, scale: 0.46, halo: '#58cfff' }), stream(photo, 'O2', 5, (u, i) => V(mix(-4, 1.5, u), mix(-2.6, -5.6, u), mix(1.4, 4, u) + Math.sin(i)), { speed: 0.09, scale: 0.5, halo: '#ff7b62' }), stream(photo, 'H', 14, (u, i) => V(mix(-4, 8.6, u), -2.7 - Math.sin(u * 3.14) * 1.4 + Math.sin(i * 3) * 0.3, 1.2 + Math.sin(i) * 0.5), { speed: 0.09, scale: 0.7, halo: '#ffffff' })];
  const sparks = instances(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#9fe8ff', toneMapped: false }), 26, () => {}); photo.add(sparks);
  const wire = spline([-4.2, -2, 1.1], [-4.4, 0.6, 1.4], [-2, 0.3, 1.4], [0.6, 0, 1.3], [2.4, -1.4, 1.2], [4.2, -0.6, 1.3], [4.4, 1.9, 1.2]); photo.add(motes({ count: 500, box: [28, 14, 12], size: 0.03, color: '#f1ffb0', opacity: 0.45 }));

  const pore = group(scene, 0, 0, 210);
  add(pore, epidermisGeometry(r), mat({ color: '#93cc5e', color2: '#6fae45', freq: 0.8, bump: 0.25, rough: 0.35, coat: 0.6, rim: 0.3, rimColor: '#e8ffb0', vertexColors: true }));
  add(pore, new THREE.PlaneGeometry(40, 30), mat({ color: '#4d8a2f', rough: 0.7 }), 0, 0, -1.4);
  const guardMat = mat({ color: '#9ad866', color2: '#5fa83c', freq: 1.4, bump: 0.5, rough: 0.28, coat: 0.8, rim: 0.7, rimColor: '#edffb8' }), guards = [-1, 1].map((s) => { const g = group(pore); add(g, loft(spline([0, 2.7, 0], [s * 1.0, 1.7, 0.1], [s * 1.35, 0, 0.15], [s * 1.0, -1.7, 0.1], [0, -2.7, 0]), (t) => 0.32 + 0.5 * Math.sin(Math.PI * t), (t) => 0.35 + 0.4 * Math.sin(Math.PI * t), 50, 24, V(0, 0, 1)), guardMat); g.add(instances(lens, plastid, 14, (d, i) => { const u = i / 13 * 3.0 + 0.07, q = 1.35 * Math.sin(u) * s; d.position.set(q + r.around(0.15), 2.3 * Math.cos(u), 0.75 * Math.sin(u) + 0.12); d.scale.setScalar(1.1); })); return g; });
  add(pore, new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: '#06140a' }), 0, 0, -0.45).scale.set(1.3, 2.4, 1);
  const vapour = stream(pore, 'H2O', 42, (u, i) => V(Math.sin(i * 2.4) * (0.25 + u * 4.2), Math.cos(i * 1.7) * (0.8 + u * 3), mix(-0.6, 8, u)), { speed: 0.07, scale: 0.24, halo: '#8fe6ff' }), carbon = stream(pore, 'CO2', 12, (u, i) => V(Math.sin(i * 2.9) * mix(5, 0.2, u), Math.cos(i * 1.9) * mix(4, 0.8, u), mix(8, -0.6, u)), { speed: 0.06, scale: 0.3, halo: '#d0d4da' }), salt = stream(pore, 'K', 14, (u, i) => { const s = i % 2 ? 1 : -1; return V(s * mix(4.4, 1.6, u), Math.sin(i * 1.9) * 1.7, 1.1); }, { speed: 0.09, scale: 0.3, halo: '#c08bff' });
  const mist = motes({ count: 600, box: [9, 9, 12], size: 0.1, color: '#e9faff', speed: [0.1, 0.2, 0.9], opacity: 0.28, swirl: 0.5 }); mist.position.z = 5; pore.add(mist);
  const drop = heroDrop(0.34); scene.add(drop);
  return {
    scene,
    shots: {
      limbe: { path: [[-10, 5.6, 14, -1, 0.6, -1], [-2, 2, 12.4, 0, 0.4, -1], [4.6, 0, 9.6, 2.4, 0.2, -1]], fov: 44, aperture: 0.4 },
      chloroplaste: { path: [[-11, 6, 85, 0, 0, 70], [-4.5, 3, 80, 0, 0, 70], [1.6, 1.2, 76.4, 0.8, 0, 70]], fov: 42, aperture: 0.5 },
      photosysteme: { path: [[-11, 1, 153, -4.2, -1.6, 140], [-6.4, -1.6, 152.5, -3, -1.6, 140], [1.8, 0.4, 155, 0.9, -1.1, 140]], fov: 42, aperture: 0.4 },
      stomate: { path: [[-7, -4, 222, 0, 0, 210], [-2, -2, 220, 0, 0, 210.4], [2.4, 1.6, 219, 0, 0, 210.6]], fov: 42, aperture: 0.45 },
      envol: { path: [[1.6, 1, 216.4, 0, 0, 210], [3.6, 2.6, 222, 0.4, 0.6, 213], [6, 5, 232, 1, 1.4, 216]], fov: 48, aperture: 0.35 },
    },
    labels: {
      limbe: [['Parenchyme palissadique', 'riche en chloroplastes', V(-3.4, 2.6, 0.6)], ['Parenchyme lacuneux', 'circulation des gaz', V(1.8, -1.9, 0.4)], ['Nervure', 'xylème et phloème', V(6.4, -0.9, 2.4)]],
      chloroplaste: [['Granum', 'pile de thylakoïdes', V(1.4, 1, 71.4)], ['Stroma', 'cycle de Calvin', V(-3.8, -1, 72)], ['Amidon', 'réserve', V(5.2, 0.4, 71)]],
      photosysteme: [['Photosystème II', 'P680', V(-4.4, 2, 141)], ['Mn₄CaO₅', 'scinde l’eau', V(-4, -2.4, 141.6)], ...oxidation.signs.map((sign, i) => [`Flash ${i + 1}`, ['1 proton libéré', 'aucun proton', '1 proton libéré', '2 protons, puis O₂'][i], sign]), ['Cytochrome b₆f', '', V(0.6, 1.6, 141)], ['Photosystème I', '', V(4.2, 1.8, 141)], ['ATP synthase', '', V(8.6, 3.9, 141)]],
      stomate: [['Cellule de garde', 'turgescente = ouverte', V(1.8, 0.6, 210.9)], ['Ostiole', '', V(0, -1.2, 210.2)], ['K⁺', 'attire l’eau par osmose', salt.items[4].m]],
      envol: [['Vapeur d’eau', '', V(1.4, 1.6, 215)]],
    },
    update({ t, p, id, w }) {
      showZone([[blade, 'limbe'], [plast, 'chloroplaste'], [photo, 'photosysteme'], [pore, 'stomate', 'envol']], id);
      split.forEach((s) => s.update(t, 0.5)); if (id === 'photosysteme') oxidation.update(p); vapour.update(t, 0.4 + 0.6 * w('stomate', 'envol')); carbon.update(t); salt.update(t, w('stomate'));
      animateInstances(photons, (d, i) => { const u = (i / 26 * 7 + t * 0.55) % 1, x = i % 3 ? -4.4 : 4.2; d.position.set(x + Math.sin(i * 2.4) * 1.2 + (1 - u) * 2.4, mix(8, 1.8, u), Math.cos(i * 2.4) * 1.0 + 0.4); d.rotation.z = -0.37; d.scale.setScalar(smooth(0, 0.1, u) * smooth(1, 0.92, u) + 0.001); });
      animateInstances(sparks, (d, i) => { wire.getPoint((i / 26 + t * 0.16) % 1, d.position); d.scale.setScalar(0.8 + 0.4 * Math.sin(t * 8 + i)); }); rotor.rotation.y = t * 1.6; cluster.rotation.y = t * 0.7;
      const open = id === 'stomate' ? smooth(0.08, 0.5, p) : 1; guards.forEach((g, i) => { g.position.x = (i ? 1 : -1) * mix(-0.62, 0.05, open); g.scale.x = mix(0.86, 1.05, open); });
      const g = { limbe: V(mix(5.6, 1.2, p), mix(-0.6, 0.4, p), 2.4), chloroplaste: V(mix(-4, 1.2, p), 1.7, 74), photosysteme: V(mix(-8.2, -7.4, p) + smooth(0.62, 1, p) * 7, -3.4 + Math.sin(t * 0.7) * 0.15, 143), stomate: V(0.1, 0, mix(209.4, 212, p)), envol: V(mix(0, 1.6, p), mix(0, 2, p), mix(212, 218, p)) }[id]; drop.position.lerp(g, Math.abs(drop.position.z - g.z) > 25 ? 1 : 0.06); drop.tick(t);
    },
  };
}
