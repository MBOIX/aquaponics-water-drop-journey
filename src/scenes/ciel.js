import * as THREE from 'three';
import { castShadows, V, mat, stage, add, group, instances, random, motes, heroDrop, waterMaterial, WATER_LAYER, blob, mix, smooth, stream, noise3, NOISE, NOISE_MAP, TIME } from '../kit.js';
import { treeGeometry } from '../plants.js';
import { cloud } from './nuages.js';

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
