import * as THREE from 'three';
import { V, mat, stage, add, group, instances, animateInstances, cullStill, random, motes, heroDrop, smooth } from '../kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plankBox, tile } from '../surfaces.js';
import { lightField } from '../lightfield.js';
import { forest } from '../plants.js';
import { DOOR } from './serre-plan.js';
import { equipment } from './serre-equipement.js';
import light from './serre.lumiere';

const twinWallTexture = () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d');
  x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 256, 4); x.fillStyle = '#fff'; for (let i = 0; i < 32; i++) x.fillRect(i * 8, 0, 1.6, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};

function shell(scene) {
  const wood = mat({ surface: 'charpente', rough: 1 });
  const frame = group(scene), glazing = group(scene), beams = [];
  const beam = (a, b, w = 0.07, h = 0.05) => beams.push([V(...a), V(...b), w, h]);
  for (let x = -3; x <= 3; x += 1) for (const z of [-2, 2]) if (z < 0 || x !== 2) beam([x, 0, z], [x, 2, z], 0.05, 0.1);
  for (const x of [DOOR.from, DOOR.to]) beam([x, 0, 2], [x, 2, 2], 0.05, 0.1);
  for (const x of [-3, 3]) for (const z of [-1, 0, 1]) beam([x, 0, z], [x, 2.8 - Math.abs(z) * 0.4, z], 0.05, 0.1);
  for (let x = -3; x <= 3; x += 1) { beam([x, 2, -2], [x, 2.8, 0]); beam([x, 2, 2], [x, 2.8, 0]); }
  for (const z of [-2, 2]) { beam([-3, 2, z], [3, 2, z]); beam([-3, 0.8, z], [z < 0 ? 3 : DOOR.from, 0.8, z]); beam([-3, 0.03, z], [3, 0.03, z], 0.1, 0.06); }
  for (const x of [-3, 3]) { beam([x, 2, -2], [x, 2, 2]); beam([x, 0.8, -2], [x, 0.8, 2]); }
  beam([-3, 2.8, 0], [3, 2.8, 0], 0.09, 0.06); for (const z of [-1, 1]) beam([-3, 2.4, z], [3, 2.4, z]);
  const placed = new THREE.Object3D(), piece = ([a, b, w, h], i) => { placed.position.copy(a).lerp(b, 0.5); placed.lookAt(b.x + 1e-4, b.y, b.z); placed.updateMatrix(); return plankBox([w, h, a.distanceTo(b)], { shift: [i * 0.377, i * 0.231] }).applyMatrix4(placed.matrix); };
  const timber = (list) => { const m = add(frame, mergeGeometries(list.map(piece)), wood); m.castShadow = m.receiveShadow = true; return m; };
  const overhead = ([a, b]) => Math.max(a.y, b.y) > 2.01, roof = timber(beams.filter(overhead)); timber(beams.filter((b) => !overhead(b)));
  const alpha = twinWallTexture();
  const poly = new THREE.MeshPhysicalMaterial({ color: '#dff3f6', transparent: true, opacity: 0.3, alphaMap: alpha, roughness: 0.12, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 });
  const pane = (w, h, x, y, z, rx, ry) => { const p = add(glazing, new THREE.PlaneGeometry(w, h), poly, x, y, z); p.rotation.set(rx, ry, 0); };
  for (let i = -2.5; i <= 2.5; i++) for (const s of [-1, 1]) { pane(0.96, 2.15, i, 2.42, s, s * -(Math.PI / 2 - 0.3805), 0); if (s < 0 || i < 1) pane(0.96, 1.18, i, 1.4, s * 2, 0, 0); }
  for (const x of [-3, 3]) for (const z of [-1.5, -0.5, 0.5, 1.5]) pane(0.96, 1.18, x, 1.4, z, 0, Math.PI / 2);
  const boards = mat({ surface: 'bardage', rough: 1 }), cladding = (w, h, d) => plankBox([w, h, d], { name: 'bardage', along: 0, shift: [w * 0.31, 0] });
  const wall = (w, x, z, ry) => { const b = add(frame, cladding(w, 0.78, 0.03), boards, x, 0.4, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; };
  wall(6, 0, -2.03, 0); wall(4, -3.03, 0, Math.PI / 2); wall(4, 3.03, 0, Math.PI / 2); const south = group(frame), front = (w, x) => { add(south, cladding(w, 0.78, 0.03), boards, x, 0.4, 2.03).castShadow = true; };
  front(DOOR.from + 3, (DOOR.from - 3) / 2); front(3 - DOOR.to, (3 + DOOR.to) / 2); doubleDoor(south, wood, boards);
  return { roof, glazing, south, timber: { wood, boards } };
}

/** Double porte de la façade sud : cadre, soubassement bardé et traverse, battant droit entrouvert. */
function doubleDoor(parent, wood, boards) {
  const width = (DOOR.to - DOOR.from) / 2;
  [[DOOR.from, 1, 0], [DOOR.to, -1, 0.5]].forEach(([hinge, side, angle]) => {
    const leaf = group(parent, hinge, 0, 2.04); leaf.rotation.y = side * -angle;
    const bar = (w, h, x, y) => { add(leaf, plankBox([w, h, 0.045], { shift: [x + side, y] }), wood, side * x, y, 0).castShadow = true; };
    bar(0.06, 1.92, 0.035, 0.98); bar(0.06, 1.92, width - 0.035, 0.98); [0.05, 0.8, 1.91].forEach((y) => bar(width, 0.06, width / 2, y));
    add(leaf, plankBox([width - 0.12, 0.72, 0.02], { name: 'bardage', along: 0, shift: [side * 0.3, 0] }), boards, side * width / 2, 0.42, 0).castShadow = true;
  });
}

function terrain(scene) {
  const ground = new THREE.PlaneGeometry(120, 120, 120, 120); ground.rotateX(-Math.PI / 2);
  const p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, -0.03 + smooth(9, 50, d) * (4 + 3 * Math.sin(p.getX(i) * 0.11) * Math.cos(p.getZ(i) * 0.09))); }
  ground.computeVertexNormals();
  add(scene, tile(ground, 'prairie', 120, 120), mat({ surface: 'prairie', color2: '#c9cf8a', freq: 0.5, rough: 1 })).receiveShadow = true;
  const r = random(8), blade = new THREE.PlaneGeometry(0.018, 0.16, 1, 3); blade.translate(0, 0.08, 0);
  const grass = instances(blade, mat({ color: '#ffffff', rough: 0.9, side: THREE.DoubleSide, wind: 2.2 }), 40000, (d) => {
    let x, z; do { const a = r() * 6.283, q = 2.6 + Math.pow(r(), 0.7) * 13; x = Math.cos(a) * q * 1.2; z = Math.sin(a) * q; } while (Math.abs(x) < 3.2 && Math.abs(z) < 2.2 || (x > -0.8 && x < 3.1 && z < -2 && z > -4.3));
    d.position.set(x, -0.03, z); d.rotation.set(r.around(0.3), r() * 3.1, r.around(0.3)); d.scale.set(1, r.between(0.5, 1.5), 1); return r() > 0.5 ? '#7fa24a' : '#5f8a3a';
  });
  grass.receiveShadow = true; scene.add(grass);
  const floor = add(scene, tile(new THREE.BoxGeometry(6, 0.05, 4), 'gravier', 6, 4), mat({ surface: 'gravier', rough: 1 }), 0, 0, 0); floor.receiveShadow = true;
  const gravel = instances(new THREE.DodecahedronGeometry(0.02, 0), mat({ color: '#ffffff', rough: 0.95 }), 5200, (d) => { d.position.set(r.around(2.95), 0.03, r.around(1.95)); d.rotation.set(r() * 3, r() * 3, 0); d.scale.set(1, 0.6, 1.3).multiplyScalar(r.between(0.5, 1.2)); return ['#a49d90', '#857f75', '#bdb6a8'][Math.floor(r() * 3)]; });
  gravel.receiveShadow = true; scene.add(gravel);
}

export function serre() {
  const scene = stage({ top: '#3f86c9', mid: '#cfe3ea', bottom: '#7f9a6a', fog: 0.012, noise: 0.28, noiseScale: 2.4, key: '#ffe3b4', keyPower: 4.4, keyPos: [-9, 9, 12], sun: [-9, 7, 12], rimLight: '#a8d4ff', rimPower: 1, ambient: 0.5, shadow: 9, still: true, reach: 0.3, clouds: 0.52, exposure: 0.84 });
  Object.assign(scene.userData, { field: light.length && lightField(light), probe: V(0, 1.75, 0.75) });
  terrain(scene); scene.add(forest(46, 13, 34));
  const { roof, glazing, south, timber } = shell(scene), { fishes, flows } = equipment(scene, timber);
  cullStill(scene);
  scene.add(motes({ count: 260, box: [7, 3, 5], size: 0.012, color: '#fff3cf', speed: [0.03, 0.02, 0], opacity: 0.8 }));
  const drop = heroDrop(0.075); scene.add(drop);
  const loop = flows[0].curve, dot = new THREE.SphereGeometry(0.03, 10, 8);
  const streams = flows.map(({ curve, color, length }) => { const n = Math.max(3, Math.round(length / 0.13)), m = instances(dot, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthTest: false }), n, () => {}); m.renderOrder = 5; scene.add(m); return { curve, n, m, length }; });
  const vapour = motes({ count: 900, box: [6, 7, 4], size: 0.05, color: '#e9f8ff', speed: [0.1, 0.55, 0], swirl: 0.25, opacity: 0.5 }); vapour.position.y = 4; scene.add(vapour);
  const marker = V(0, 0, 0);

  return {
    scene,
    shots: {
      ouverture: { path: [[-9, 1.2, 14, 0, 1.2, 0], [-7.5, 4.2, 10.5, 0, 1.2, -0.4], [-4.5, 4.4, 7.4, 0, 1.0, -0.8]], fov: 34, aperture: 0.12, bloom: 0.25 },
      circuit: { path: [[-3.6, 6, 5, 0.3, 0.3, -0.9], [0.2, 8, 3.6, 0.4, 0.2, -1], [4.4, 5.8, 3.6, 0.5, 0.3, -1]], fov: 44, aperture: 0.08, bloom: 0.35 },
      seaux: { path: [[-2.5, 1.2, 1.15, -1.1, 0.95, -0.05], [-1.2, 1.12, 0.98, -0.5, 0.98, -0.05], [0.6, 1.25, 1.35, -0.4, 0.95, -0.1]], fov: 46, aperture: 0.4, bloom: 0.3 },
      retour: { path: [[3.3, 2.1, -4.9, 2.0, 0.75, -3.2], [1.6, 2.2, -5.0, 0.9, 0.75, -3.1], [-1.6, 3.4, -5.8, 0.4, 0.7, -2.4]], fov: 40, aperture: 0.25, bloom: 0.35 },
      epilogue: { path: [[-1.4, 1.4, 5.2, 0, 1.2, 0], [-4.5, 3.4, 9.5, 0, 1.3, 0], [-9, 7.5, 17, 0, 2.2, 0]], fov: 36, aperture: 0.1, bloom: 0.4 },
    },
    labels: {
      circuit: [['1 · Cuves', '2 × 1 000 L', V(1.15, 0.85, -2.5)], ['2 · Drain central', 'stand pipe SLO, par gravité', V(0.27, 1.02, -3.2)], ['3 · Filtres radiaux', '2 × 200 L', V(1.93, 0.85, -1.39)], ['4 · Biofiltres', '3 bacs de billes d’argile', V(-0.8, 0.85, -1.3)], ['5 · Seaux hollandais', '× 12', V(-0.3, 1.6, 0)], ['6 · Sable iAVs', '3 m², branche des boues', V(0.6, 0.6, 1.29)], ['7 · Puisard', '500 L, lentilles d’eau', V(-2.0, 0.3, 1.1)], ['8 · Pompe', '2 000 L/h, retour aux cuves', V(-2.13, 0.3, 1.55)]],
      seaux: [['Seaux hollandais', 'drainage par siphon bas', V(-0.95, 0.36, 0.1)], ['Transpiration', 'moteur de la montée d’eau', V(-0.1, 1.6, 0)]],
      retour: [['Retour de pompe', 'injection tangentielle', V(1.91, 0.95, -2.6)]],
    },
    update({ t, w, id, p }) {
      const map = w('circuit', 'retour'); glazing.visible = w('ouverture') > 0.5; if (roof.visible !== map < 0.5) { south.visible = roof.visible = map < 0.5; scene.userData.key.shadow.needsUpdate = true; }
      streams.forEach(({ curve, n, m, length }) => { m.visible = map > 0.05; animateInstances(m, (d, i) => { curve.getPointAt((i / n + t * 0.22 / length) % 1, d.position); d.scale.setScalar(map * (id === 'circuit' ? 1.1 : 0.7) * (0.7 + 0.4 * Math.sin(t * 3 - i * 0.6))); }); });
      fishes.forEach(({ f, x, z, a, q, y, speed }) => { const th = a + t * speed; f.position.set(x + Math.cos(th) * q, y, z + Math.sin(th) * q); f.rotation.y = -th; });
      vapour.visible = id === 'epilogue';
      if (id === 'circuit') loop.getPointAt(Math.min(0.999, p), marker); else if (id === 'retour') loop.getPointAt(0.84 + p * 0.155, marker); else if (id === 'ouverture') marker.set(-1.2, 1.6 + Math.sin(t) * 0.05, 2.8); else if (id === 'epilogue') marker.set(-0.5, 1.7 + Math.sin(t) * 0.05, 3); else marker.set(-0.9 + p * 0.5, 1.12, 0.42);
      drop.position.lerp(marker, id === 'circuit' ? 1 : 0.12); drop.scale.setScalar(id === 'circuit' || id === 'retour' ? 0.12 : 0.075); drop.tick(t);
    },
  };
}
