import * as THREE from 'three';
import { castShadows, V, mat, stage, add, group, instances, random, motes, heroDrop, waterMaterial, WATER_LAYER, blob, mix, smooth, stream, molecule, noise3, loft, spline, glow, leafGeometry, NOISE, NOISE_MAP, TIME } from '../kit.js';
import { treeGeometry } from '../plants.js';

let puffTexture;
function cloudTexture() {
  if (puffTexture) return puffTexture;
  const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1], d = Math.hypot(u, v);
    const f = noise3(u * 2.4 + 5, v * 2.4, 1) * 0.5 + noise3(u * 5.2, v * 5.2 + 3, 2) * 0.3 + noise3(u * 11, v * 11, 3) * 0.2;
    const a = Math.max(0, Math.min(1, (1 - d) * 1.5 - (1 - f) * 0.62)), k = (j * n + i) * 4, shade = 190 + 65 * Math.min(1, f + (-v) * 0.35 + 0.25);
    img.data.set([shade, shade, Math.min(255, shade + 6), a * 255], k);
  }
  x.putImageData(img, 0, 0); puffTexture = new THREE.CanvasTexture(c); return puffTexture;
}
function cloud(parent, count, spread, size, seed, tint = '#ffffff', opacity = 0.55) {
  const g = group(parent), r = random(seed);
  for (let i = 0; i < count; i++) {
    const y = r.around(1), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false, opacity, rotation: r() * 6, color: new THREE.Color(tint).multiplyScalar(1.3 + 1.3 * (y * 0.5 + 0.5)) }));
    s.position.set(r.around(1) * spread[0], y * spread[1], r.around(1) * spread[2]); s.scale.setScalar(size * r.between(0.6, 1.4)); s.userData.home = s.position.clone(); g.add(s);
  }
  return g;
}

/** Campagne : arbres isolés et haies, détaillés près de la serre, plus simples au loin. */
function countryside(scene, relief, r) {
  const trees = group(scene);
  const spots = Array.from({ length: 1500 }, () => {
    const a = r() * 6.28, q = 9 + r() * 150, hedge = r() < 0.6, x = hedge ? Math.round(Math.cos(a) * q / 13) * 13 + r.around(0.6) : Math.cos(a) * q, z = Math.sin(a) * q;
    return { x, z, tall: hedge ? r.between(1.5, 3) : r.between(2.4, 4.4), wide: r.between(0.9, 1.3), tint: ['#6a9a42', '#7dab4c', '#93b356', '#5c8c40'][Math.floor(r() * 4)] };
  }).filter(({ x, z }) => !(z > 4 && z < 48 && Math.abs(x - 2 - z * 0.45) < 10)); // dégage le trajet de la caméra
  const foliage = mat({ color: '#ffffff', vertexColors: true, rough: 0.85, side: THREE.DoubleSide }), near = ({ x, z }) => Math.hypot(x, z) < 36;
  [[spots.filter(near), 600, 0.05], [spots.filter((s) => !near(s)), 90, 0.12]].forEach(([stand, sprigs, leafSize]) => [1, 2, 3].forEach((seed, k) => {
    const mine = stand.filter((_, i) => i % 3 === k);
    const grove = instances(treeGeometry(seed, sprigs, leafSize), foliage, mine.length, (d, i) => { const { x, z, tall, wide, tint } = mine[i]; d.position.set(x, relief(x, z) - 0.05, z); d.scale.set(tall * wide, tall, tall * wide); d.rotation.y = i * 2.4; return tint; });
    grove.castShadow = grove.receiveShadow = true; trees.add(grove);
  }));
  return trees;
}

/** Ascension de la vapeur, condensation sur un noyau, pluie. */
export function ciel() {
  const scene = stage({ top: '#1f62b4', mid: '#a4cdea', bottom: '#7fa06c', fog: 0.0075, noise: 0.15, key: '#ffe9c4', keyPower: 4, keyPos: [-10, 9, 6], sun: [-10, 6, -8], rimLight: '#bcdcff', rimPower: 1.4, ambient: 0.55, shadow: 70, still: true, reach: 1.2, clouds: 0.5, exposure: 0.62 }), r = random(121);
  const land = new THREE.PlaneGeometry(420, 420, 180, 180); land.rotateX(-Math.PI / 2); const p0 = land.attributes.position, colors = [], c = new THREE.Color();
  const relief = (x, z) => (noise3(x * 0.018, 1, z * 0.018) - 0.5) * 26 * smooth(8, 60, Math.hypot(x, z));
  for (let i = 0; i < p0.count; i++) { const [x, z] = [p0.getX(i), p0.getZ(i)]; p0.setY(i, relief(x, z)); const f = Math.floor(noise3(Math.floor(x / 13), 4, Math.floor(z / 17)) * 5); c.set(['#5f8a3c', '#7ea348', '#98b058', '#4d7a34', '#b5a95e'][f]); colors.push(c.r, c.g, c.b); }
  land.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); land.computeVertexNormals();
  add(scene, land, mat({ vertexColors: true, freq: 0.5, bump: 0.8, grain: 1, rough: 1 })).receiveShadow = true;
  const trees = countryside(scene, relief, r);
  const house = group(scene, 0, 0.05, 0), glass = new THREE.MeshPhysicalMaterial({ color: '#9fc3cc', transparent: true, opacity: 0.3, roughness: 0.1, side: THREE.DoubleSide }), wood = mat({ color: '#a8743f', rough: 0.8 });
  add(house, new THREE.BoxGeometry(3, 1, 2), glass, 0, 0.5, 0); const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0, 0.42)]), { depth: 3, bevelEnabled: false }); gable.rotateY(Math.PI / 2); add(house, gable, glass, -1.5, 1, 0); for (let i = 0; i <= 6; i++) [-1, 1].forEach((s) => { const b = add(house, new THREE.BoxGeometry(0.045, 0.045, 1.1), wood, -1.5 + i * 0.5, 1.22, s * 0.5); b.rotation.x = s * 0.4; add(house, new THREE.BoxGeometry(0.045, 1, 0.045), wood, -1.5 + i * 0.5, 0.5, s); }); add(house, new THREE.BoxGeometry(3.04, 0.4, 2.04), wood, 0, 0.2, 0); add(house, new THREE.BoxGeometry(2.6, 0.3, 1.5), mat({ color: '#4f8f36', bump: 1, freq: 5 }), 0, 0.55, 0);
  castShadows(house);
  const low = motes({ count: 1300, box: [5, 30, 5], size: 0.16, color: '#f3fbff', speed: [0.4, 3, 0], swirl: 0.8, opacity: 0.35 }); low.position.y = 15; scene.add(low);
  const sky = group(scene), banks = [[-26, 27, -46], [24, 31, -58], [3, 36, -22], [48, 27, -24], [-54, 30, -16], [-10, 26, -92], [34, 38, 26], [66, 34, -70], [-70, 33, -70]].map(([x, y, z], k) => { const g = cloud(sky, 46, [13, 4.4, 9], 11, k + 3); g.position.set(x, y, z); return g; });

  const micro = group(scene, 0, 300, 0), veil = add(micro, new THREE.SphereGeometry(40, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uN: NOISE_MAP, uT: TIME }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${NOISE}uniform float uT;varying vec3 d;void main(){vec3 v=normalize(d);float f=fbm(v*2.6+uT*.03);gl_FragColor=vec4(mix(vec3(.12,.27,.42),vec3(.62,.76,.86),smoothstep(.25,.8,f)*(.55+.45*v.y)),1.);}` }));
  veil.renderOrder = -5; const kernel = add(micro, blob(0.62, 5, 0.42, 1.6, 6), mat({ color: '#d8c3a0', color2: '#6d5a44', freq: 3, bump: 1.4, grain: 1, rough: 0.8 })), droplet = add(micro, new THREE.IcosahedronGeometry(1, 30), waterMaterial({ wobble: 0.04, rim: 0.2 })); droplet.layers.set(WATER_LAYER);
  const gather = stream(micro, 'H2O', 70, (u, i) => V(Math.sin(i * 2.4) * Math.sin(i * 1.3 + 1), Math.cos(i * 1.3 + 1), Math.cos(i * 2.4) * Math.sin(i * 1.3 + 1)).multiplyScalar(mix(7.5, 1.0, u)), { speed: 0.07, scale: 0.2, halo: '#8fe6ff' });
  const mist = instances(new THREE.SphereGeometry(1, 40, 28), droplet.material, 60, (d) => { let v; do { v = V(r.around(13), r.around(8), r.between(-16, 2)); } while (v.length() < 4); d.position.copy(v); d.scale.setScalar(r.between(0.25, 0.9)); }); mist.layers.set(WATER_LAYER); micro.add(mist);

  const rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: TIME, op: { value: 0 } }, vertexShader: 'attribute float e;uniform float uT;varying float a;void main(){vec3 p=position;p.y=mod(p.y-uT*26.,34.)-e*1.1;p.x+=e*.12;a=1.-e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float op;varying float a;void main(){gl_FragColor=vec4(.8,.92,1.,a*op*.5);}' }));
  const rp = [], re = []; for (let i = 0; i < 5200; i++) { const [x, y, z] = [r.around(34), r() * 34, r.around(34)]; rp.push(x, y, z, x, y, z); re.push(0, 1); } rain.geometry.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rain.geometry.setAttribute('e', new THREE.Float32BufferAttribute(re, 1)); rain.frustumCulled = false; scene.add(rain);
  const drop = heroDrop(0.4); scene.add(drop);
  return {
    scene,
    shots: {
      ascendance: { path: (u) => [V(Math.sin(u * 1.6) * 9 + 3, 2.6 + u * u * 30, 13 + u * 14), V(0, 1.2 + u * u * 35, -u * 14), 50], aperture: 0.06, far: 420, bloom: 0.25 },
      condensation: { path: [[-5, 302.4, 8, 0, 300, 0], [-1, 301, 6.6, 0, 300, 0], [3, 300.4, 5.4, 0, 300, 0]], fov: 42, aperture: 0.55, bloom: 0.3 },
      pluie: { path: [[22, 27, 40, 2, 30, -14], [17, 14, 30, 1, 10, -4], [9, 3.4, 15, 0, 1.6, 0]], fov: 48, aperture: 0.06, far: 420, bloom: 0.2 },
    },
    labels: { ascendance: [], condensation: [['Noyau de condensation', 'poussière, sel, pollen', V(0.4, 300.4, 0.3)], ['Vapeur', 'se dépose, libère sa chaleur latente', V(-2.6, 301.6, 1)]], pluie: [['La serre', '', V(0, 1.4, 0)]] },
    update({ t, p, id }) {
      if (trees.visible === (id === 'condensation')) { trees.visible = !trees.visible; scene.userData.key.shadow.needsUpdate = true; }
      micro.visible = id === 'condensation'; sky.visible = id !== 'condensation'; gather.update(t);
      banks.forEach((b, k) => { b.position.x += Math.sin(t * 0.02 + k) * 0.002; });
      const size = mix(0.7, 1.75, smooth(0, 1, p)); droplet.scale.setScalar(size); kernel.scale.setScalar(mix(1, 0.72, p)); kernel.rotation.y = t * 0.2;
      rain.material.uniforms.op.value += ((id === 'pluie' ? 1 : 0) - rain.material.uniforms.op.value) * 0.03; low.visible = id === 'ascendance';
      if (id === 'ascendance') { const u = smooth(0, 1, p) * 0.75 + p * 0.25; drop.position.set(1.2 + Math.sin(t * 0.7) * 0.4, 2 + u * u * 29, 5 + u * 6); drop.scale.setScalar(0.4); } else if (id === 'condensation') { drop.position.set(mix(-3.4, -1.5, p), 300 + mix(1.6, 1.1, p), mix(3, 1.7, p)); drop.scale.setScalar(0.26); } else { drop.position.set(mix(10, 3, p), mix(25, 2.2, p ** 1.3), mix(16, 6.5, p)); drop.scale.setScalar(0.34); } drop.tick(t);
    },
  };
}

/** Crétacé : un sauropode vient boire au couchant. */
export function cretace() {
  const scene = stage({ top: '#5a4a78', mid: '#f0a05c', bottom: '#3a2a2a', fog: 0.013, noise: 0.55, noiseScale: 2.2, key: '#ffb870', keyPower: 4.2, exposure: 0.62, keyPos: [7, 4.2, -7], sun: [5, 1.9, -14], sunColor: '#ffd08a', rimLight: '#ff9a5a', rimPower: 2.2, ambient: 0.9, shadow: 22, still: true, reach: 1.2 }), r = random(131);
  const ground = new THREE.PlaneGeometry(160, 120, 160, 120); ground.rotateX(-Math.PI / 2); const p0 = ground.attributes.position;
  const shore = (x, z) => -1.4 + smooth(1.5, 9, -z + Math.sin(x * 0.22) * 2.2) * 2.2 + (noise3(x * 0.2, 1, z * 0.2) - 0.5) * 0.7 + smooth(26, 60, -z) * 9 * noise3(x * 0.05, 3, z * 0.05);
  for (let i = 0; i < p0.count; i++) p0.setY(i, shore(p0.getX(i), p0.getZ(i))); ground.computeVertexNormals(); add(scene, ground, mat({ color: '#6b5a34', color2: '#3f4a24', freq: 0.7, bump: 1, grain: 1, rough: 0.95 })).receiveShadow = true;
  const lake = add(scene, new THREE.PlaneGeometry(160, 90, 1, 1).rotateX(-Math.PI / 2), mat({ color: '#5a4650', opacity: 0.9, rough: 0.3, metal: 0.2, coat: 0.25, bump: 0.5, freq: 1.1, env: 1.5 }), 0, 0, 24); lake.position.y = 0;
  const hide = mat({ color: '#7d6a50', color2: '#655640', freq: 1.4, bump: 0.6, grain: 1, rough: 0.8, rim: 0.35, rimColor: '#ffb870' });
  const sauropod = (x, z, s, turn, drinking) => {
    const g = group(scene, x, shore(x, z) + 0.1, z); g.scale.setScalar(s); g.rotation.y = turn;
    const neck = drinking ? [[4.6, 3.6, 0], [6.4, 2.6, 0.1], [7.7, 0.9, 0.2], [8.4, -0.5, 0.3]] : [[4.4, 5.2, 0], [5.6, 7.2, 0.2], [6.5, 8.8, 0.4], [7.6, 9.1, 0.6]];
    const line = spline([-10, 1.5, 0.8], [-7, 1.9, 0.4], [-4, 3.0, 0], [-1.6, 3.7, 0], [0.8, 3.8, 0], [2.8, 3.9, 0], ...neck), keys = [0.04, 0.16, 0.42, 1.15, 1.62, 1.3, 0.72, 0.48, 0.36, 0.3], thick = (t) => { const q = t * 9, i = Math.min(8, Math.floor(q)); return mix(keys[i], keys[i + 1], smooth(0, 1, q - i)); };
    add(g, loft(line, (t) => thick(t) * 0.86, thick, 130, 28), hide); const [hx, hy, hz] = neck[3], head = add(g, blob(0.42, 4, 0.1, 1.2, 3), hide, hx + 0.25, hy - 0.05, hz); head.scale.set(1.5, 0.8, 0.8); head.rotation.z = drinking ? -0.9 : -0.1;
    [[-1.9, 0.85], [-1.7, -0.85], [2.2, 0.75], [2.5, -0.75]].forEach(([a, b], k) => add(g, loft(spline([a, 3.2, b * 0.85], [a + (k % 2 ? 0.25 : -0.1), 1.6, b], [a + (k % 2 ? 0.1 : -0.15), -0.25, b]), (t) => mix(0.72, 0.36, smooth(0, 0.7, t)), (t) => mix(0.8, 0.38, smooth(0, 0.7, t)), 24, 18, V(1, 0, 0)), hide)); g.traverse((o) => { o.castShadow = true; }); return g;
  };
  sauropod(-2.6, -2.7, 0.82, -0.62, true); sauropod(9, -13, 0.8, -2.6, false); sauropod(-19, -18, 0.7, 0.4, false);
  const frond = leafGeometry(1, 0.16, 0.35, 0.3), leaf = mat({ color: '#4f6b2c', color2: '#8a8a3a', freq: 4, rough: 0.7, side: THREE.DoubleSide, rim: 0.3, rimColor: '#ffc070', wind: 0.02 }), ferns = []; for (let i = 0; i < 170; i++) { const x = r.around(28), z = r.between(-24, -3) + Math.abs(x) * 0.12; if (Math.abs(x + 1) < 6 && z > -8) continue; ferns.push([x, z, r.between(0.6, 1.8), 0]); } for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1; ferns.push([s * r.between(9, 30), r.between(-28, -5), r.between(1.7, 2.8), r.between(4, 9)]); }
  scene.add(instances(frond, leaf, ferns.length * 14, (d, i) => { const [x, z, s, h] = ferns[Math.floor(i / 14)], k = i % 14; d.position.set(x, shore(x, z) + h, z); d.rotation.set(0, k * 2.4, 0.75 - (k / 14) * 0.7); d.scale.setScalar(s * (h ? 1.5 : 1)); }));
  const trunks = ferns.filter((f) => f[3]); scene.add(instances(new THREE.CylinderGeometry(0.16, 0.3, 1, 12), mat({ color: '#4a3826', color2: '#2d2218', freq: 3, bump: 1.4, rough: 0.95 }), trunks.length, (d, i) => { const [x, z, , h] = trunks[i]; d.position.set(x, shore(x, z) + h / 2, z); d.scale.y = h; }));
  scene.add(motes({ count: 500, box: [40, 9, 26], size: 0.05, color: '#ffd79a', speed: [0.2, 0.05, 0], opacity: 0.6 })); const drop = heroDrop(0.24); scene.add(drop);
  return { scene, shots: { dinosaure: { path: [[13, 2.4, 15, 0, 2.6, -4], [8, 1.5, 11, 0.6, 1.9, -2], [5.6, 0.9, 7, 2, 1.0, 0]], fov: 38, aperture: 0.25, bloom: 0.5, far: 260 } }, labels: { dinosaure: [['Sauropode', 'représentation libre', V(-1.4, 3.8, -2.6)]] }, update({ t, p }) { drop.position.set(mix(4.6, 3.1, p), 0.42 + Math.sin(t) * 0.06, mix(5.4, 2.4, p)); drop.tick(t); } };
}

/** Glace : grotte bleue, puis réseau hexagonal. */
export function glacier() {
  const scene = stage({ top: '#9fdcff', mid: '#1f6fa8', bottom: '#06223f', fog: 0.03, noise: 0.5, key: '#f2fbff', keyPower: 3.6, rimLight: '#5fc4ff', rimPower: 3, ambient: 0.5, exposure: 0.5, keyPos: [2, 10, 4] }), r = random(141);
  const ice = mat({ color: '#8fd2f5', color2: '#2f86c4', freq: 0.7, bump: 0.8, rough: 0.12, coat: 1, rim: 0.5, rimColor: '#dff6ff', env: 1.8, glow: '#0d4a80', glowPower: 0.5 });
  scene.add(instances(blob(1, 5, 0.5, 1.2, 8), ice, 80, (d) => { let v; do { v = V(r.around(16), r.around(9), r.between(-24, 5)); } while (Math.hypot(v.x, v.y) < 6.2); d.position.copy(v); d.scale.set(r.between(1.8, 4), r.between(1.8, 4), r.between(2, 5)); d.rotation.set(r() * 6, r() * 6, 0); }));
  scene.add(motes({ count: 700, box: [18, 12, 20], size: 0.05, color: '#ffffff', speed: [0.05, -0.12, 0], ring: 1, opacity: 0.7 }), lightShafts8());
  const crystal = group(scene, 0, 0, 0), a = 1.0, nodes = [];
  for (let layer = -2; layer <= 2; layer++) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (const b of [0, 1]) { const x = a * (1.732 * i + 0.866 * j) + b * 0.866 * a, y = a * 1.5 * j + b * 0.5 * a; if (Math.hypot(x, y) < 4.3) nodes.push(V(x, y, layer * 1.25 + (b ? 0.16 : -0.16))); }
  nodes.forEach((n) => { const m = molecule('H2O', 0.5); m.position.copy(n); m.rotation.set(r() * 6, r() * 6, r() * 6); m.userData.home = n; crystal.add(m); });
  const links = []; nodes.forEach((p, i) => nodes.slice(i + 1).forEach((q) => { if (p.distanceTo(q) < 1.32) links.push([p, q]); })); const up = V(0, 1, 0); crystal.add(instances(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshBasicMaterial({ color: '#c4efff', transparent: true, opacity: 0.55 }), links.length, (d, i) => { const [p, q] = links[i], v = q.clone().sub(p); d.position.copy(p).addScaledVector(v, 0.5); d.scale.y = v.length() * 0.7; d.quaternion.setFromUnitVectors(up, v.normalize()); }));
  function lightShafts8() { const s = group(); for (let i = 0; i < 4; i++) { const h = glow('#bfeaff', 14, 0.18); h.position.set(r.around(6), 6, -8 - i * 3); s.add(h); } return s; }
  const drop = heroDrop(0.34); scene.add(drop);
  return { scene, shots: { glace: { path: [[-1, 0.6, 17, 0, 0, 0], [-5, 2.4, 10.5, 0, 0, 0], [1.5, 0.6, 8.6, 0, 0, 0]], fov: 44, aperture: 0.4, bloom: 0.4 } }, labels: { glace: [['Glace Ih', 'réseau hexagonal, 4 liaisons par molécule', V(1.9, 1.9, 2.2)]] }, update({ t, p }) { crystal.rotation.set(0.15, t * 0.05, 0); drop.position.set(-2.4 + p, 1.6, 4.4); drop.tick(t); } };
}

/** Cosmos : étoile massive, naissance de la molécule, Terre. */
export function cosmos() {
  const scene = stage({ top: '#160d2e', mid: '#0b0a1c', bottom: '#05040d', fog: 0.0001, noise: 1, noiseScale: 2.2, key: '#fff0d8', keyPower: 4, keyPos: [-9, 3, 7], rimLight: '#7a8cff', rimPower: 0.8, ambient: 0.12, shadow: 0, reach: 0, exposure: 0.8 }), r = random(151);
  const stars = [], tint = []; for (let i = 0; i < 6000; i++) { const v = V(r.around(1), r.around(1), r.around(1)).normalize().multiplyScalar(r.between(70, 130)), k = r(); stars.push(v.x, v.y, v.z); tint.push(0.75 + 0.25 * k, 0.8, 1 - 0.25 * k); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })));
  const birth = group(scene); add(birth, new THREE.SphereGeometry(3, 96, 64), new THREE.ShaderMaterial({ uniforms: { uN: NOISE_MAP, uT: TIME }, vertexShader: 'varying vec3 o,n,w;void main(){o=position;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);w=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: `${NOISE}uniform float uT;varying vec3 o,n,w;void main(){vec3 q=o*1.3;float f=fbm(q+fbm(q*1.7+uT*.08)*1.6+uT*.05);float g=fbm(q*4.+uT*.12);float e=dot(n,w);vec3 c=mix(vec3(.55,.08,.01),vec3(1.35,.62,.16),smoothstep(.3,.75,f+g*.3));gl_FragColor=vec4(c*(.45+.85*e)+vec3(1.4,.4,.1)*pow(1.-e,3.),1.);}` }));
  birth.add(glow('#ff7a2a', 15, 0.4)); const nebula = motes({ count: 5200, box: [34, 20, 26], size: 0.06, color: '#ff8f6a', speed: [0.1, 0.02, 0], swirl: 1.4, opacity: 0.5 }), nebula2 = motes({ count: 3600, box: [38, 24, 28], size: 0.07, color: '#5f7aff', speed: [-0.08, 0.03, 0], swirl: 1.6, opacity: 0.28, seed: 9 }); birth.add(nebula, nebula2); const clouds = cloud(birth, 60, [18, 9, 12], 12, 5, '#6a3a6e', 0.12); clouds.children.forEach((s) => { s.material.blending = THREE.AdditiveBlending; });
  const nuclei = instances(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff8a6a', toneMapped: false }), 260, () => {}); birth.add(nuclei); const seeds = Array.from({ length: 260 }, () => [V(r.around(1), r.around(1), r.around(1)).normalize(), r()]);

  const world = group(scene, 0, 0, 0); const globe = add(world, new THREE.SphereGeometry(3.4, 128, 96), new THREE.ShaderMaterial({ uniforms: { uN: NOISE_MAP, uT: TIME, l: { value: V(-9, 3, 7).normalize() } }, vertexShader: 'varying vec3 o,n,w;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `${NOISE}uniform float uT;uniform vec3 l;varying vec3 o,n,w;void main(){vec3 q=o*.62;float h=fbm(q+3.1)*.75+fbm(q*3.)*.25;float land=smoothstep(.515,.535,h);float lat=abs(normalize(o).y);vec3 ocean=mix(vec3(.01,.05,.16),vec3(.03,.2,.34),smoothstep(.36,.52,h));vec3 g=mix(vec3(.1,.2,.06),vec3(.42,.34,.18),smoothstep(.2,.6,fbm(q*5.)+.25-lat*.6));vec3 c=mix(ocean,g,land);c=mix(c,vec3(.85,.92,.97),smoothstep(.8,.9,lat+fbm(q*4.)*.14-.05));
vec3 cq=o*vec3(.9,1.5,.9)+vec3(uT*.012,0.,0.);float cl=smoothstep(.5,.74,fbm(cq+fbm(cq*2.)*1.1));float d=max(0.,dot(n,l));c=mix(c,vec3(.95),cl*.9);vec3 hv=normalize(l+w);c=c*(d*1.7+.012)+vec3(1.,.9,.7)*pow(max(0.,dot(n,hv)),70.)*(1.-land)*(1.-cl)*1.1*step(.01,d);float f=pow(1.-max(0.,dot(n,w)),3.2);c+=vec3(.25,.55,1.)*f*(d*1.5+.06);gl_FragColor=vec4(c,1.);}` }));
  add(world, new THREE.SphereGeometry(3.62, 96, 64), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { l: { value: V(-9, 3, 7).normalize() } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'uniform vec3 l;varying vec3 n,w;void main(){float f=pow(max(0.,-dot(n,w))*2.6,2.4);gl_FragColor=vec4(vec3(.25,.55,1.)*f*max(0.,dot(n,l)+.25)*.9,1.);}' }));
  const union = group(world, 3.0, 0.6, 6.4), oxygen = molecule('O', 1.1, '#ff6a4a'), protons = [molecule('H', 1.1, '#ffffff'), molecule('H', 1.1, '#ffffff')], whole = molecule('H2O', 1.1, '#58cfff'); union.add(oxygen, ...protons, whole);
  return {
    scene,
    shots: { etoile: { path: [[-9, 2, 17, 0.6, 0, 0], [-3, 1, 15, 0.3, 0, 0], [6, -1, 13, 0, 0, 0]], fov: 44, aperture: 0.08, bloom: 0.75, far: 300 }, atomes: { path: [[-1, 1.4, 15.5, 1.2, 0.3, 2], [1.4, 1, 14.2, 1.8, 0.4, 4], [4.4, 1.2, 13, 2.4, 0.5, 5]], fov: 42, aperture: 0.12, bloom: 0.5, far: 300 } },
    labels: { etoile: [['Étoile massive', 'forge l’oxygène', V(1.6, 2.4, 1)]], atomes: [['Mes atomes', 'changent de partenaires', union]] },
    update({ t, p, id }) {
      birth.visible = id === 'etoile'; world.visible = id === 'atomes'; globe.rotation.y = t * 0.03;
      const d = cosmos.dummy ??= new THREE.Object3D(); seeds.forEach(([n, q], i) => { const u = (q + t * 0.06) % 1; d.position.copy(n).multiplyScalar(3 + u * 13); d.scale.setScalar(smooth(0, 0.1, u) * (1 - u) + 0.001); d.updateMatrix(); nuclei.setMatrixAt(i, d.matrix); }); nuclei.instanceMatrix.needsUpdate = true;
      const joined = smooth(0.3, 0.5, p) * (1 - smooth(0.66, 0.74, p)) + smooth(0.86, 0.95, p), loose = 1 - joined; protons.forEach((m, i) => m.position.set((i ? -1 : 1) * mix(0.5, 1.9, loose), 0.4 + loose * Math.sin(t + i * 2) * 0.5, loose * 0.5)); const fused = joined > 0.93; whole.visible = fused; oxygen.visible = !fused; protons.forEach((m) => { m.visible = !fused; }); whole.rotation.y = Math.sin(t * 0.6) * 0.5;
    },
  };
}
