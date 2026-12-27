import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { castShadows, V, mat, stage, add, group, blob, instances, random, motes, heroDrop, mix, smooth, noise3, NOISE, NOISE_MAP, TIME } from '../kit.js';
import { araucaria, driftwood, fern, greenery, horsetail, palm } from '../cretaceous-plants.js';
import { lake } from '../lake.js';
import { treeGeometry } from '../plants.js';
import { sauropod, sauropodGeometry } from '../sauropod.js';
import { surface, surfaceSize } from '../surfaces.js';

const SUN = V(6.6, 2.1, -13);

/** Hauteur du sol : anse où l'animal vient boire, berge, prairie, puis collines. L'eau est au niveau 0. */
const cove = (x, z) => 1.5 * Math.exp(-(((x - 5) / 3.6) ** 2 + ((z + 2.8) / 2.6) ** 2));
export const shore = (x, z) => -1.4 - cove(x, z) + smooth(1.5, 9, -z + Math.sin(x * 0.22) * 2.2) * 2.2 + (noise3(x * 0.2, 1, z * 0.2) - 0.5) * 0.7 + smooth(26, 75, -z) * 11 * noise3(x * 0.045, 3, z * 0.045);

/** Ciel du matin : or pâle à l'horizon, plus chaud du côté du soleil, puis bleu ; voiles étirés et petits nuages éclairés de côté. */
function morningSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uN: NOISE_MAP, uT: TIME, sun: { value: SUN.clone().normalize() } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.)).xyww;}',
    fragmentShader: `${NOISE}uniform vec3 sun;uniform float uT;varying vec3 d;
float puffs(vec2 p){return smoothstep(.47,.72,fbm(vec3(p*.9,uT*.008))*.78+fbm(vec3(p*3.3+7.,uT*.012))*.3);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(0.,dot(v,sun)),side=pow(s,3.);
vec3 q=mix(mix(vec3(.80,.72,.62),vec3(1.05,.76,.46),side),mix(vec3(.36,.56,.80),vec3(.58,.66,.74),side),smoothstep(0.,.21,y));q=mix(q,vec3(.055,.20,.52),smoothstep(.12,.8,y));
vec2 p=v.xz/(y+.1);float veil=smoothstep(.42,.75,fbm(vec3(p.x*.35+p.y*.2,p.y*1.5,4.)))*.45*smoothstep(.06,.3,y);q=mix(q,vec3(1.05,.95,.86),veil);
float m=puffs(p),lit=clamp(1.-puffs(p+normalize(sun.xz)*.22)*.8,0.,1.);q=mix(q,mix(vec3(.50,.52,.62),vec3(1.35,1.14,.92),lit),m*.9*smoothstep(.02,.14,y));
q+=vec3(1.,.82,.55)*(pow(s,1400.)*9.+pow(s,60.)*.55+pow(s,9.)*.22);gl_FragColor=vec4(q,1.);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); dome.frustumCulled = false; dome.renderOrder = -10; return dome;
}

/** Sol de la berge : sable et gravier au bord de l'eau, tapis de mousses et de fougères plus haut, bande sombre là où l'eau monte. */
function bank() {
  const ground = new THREE.PlaneGeometry(190, 130, 220, 160).rotateX(-Math.PI / 2).translate(0, 0, -12), p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, shore(p.getX(i), p.getZ(i))); ground.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }), layers = ['sable', 'gravier', 'prairie'].flatMap((name, i) => { const { map, normalMap, roughnessMap } = surface(name); return [[`tone${i}`, map], [`bump${i}`, normalMap], [`rough${i}`, roughnessMap]]; });
  m.onBeforeCompile = (sh) => {
    layers.forEach(([name, value]) => { sh.uniforms[name] = { value }; }); sh.uniforms.uN = NOISE_MAP;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at;varying vec3 up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat=position;up=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}varying vec3 at;varying vec3 up;uniform sampler2D ${layers.map(([name]) => name).join(',')};vec3 leaning;float wetness,mineral;
const vec3 SIZES=vec3(${['sable', 'gravier', 'prairie'].map((name) => surfaceSize(name)[0].toFixed(2)).join(',')});
/** Deux échelles mêlées par un bruit lent, pour que le carreau ne se répète pas à vue d'œil. */
vec3 twice(sampler2D m,vec2 p,float k){return mix(texture2D(m,p).rgb,texture2D(m,p.yx*.37+.3).rgb,k);}`)
      .replace('#include <map_fragment>', `float patchy=fbm(vec3(at.xz*.35,2.)),fine=fbm(vec3(at.xz*1.7,5.)),k=smoothstep(.35,.65,vn(vec3(at.xz*.5,8.)));
float green=smoothstep(.22,.62,at.y+(patchy-.5)*.9+(fine-.5)*.35),pebbly=(1.-green)*smoothstep(.5,.62,fine+.25*exp(-abs(at.y-.12)*7.));wetness=1.-smoothstep(.03,.26,at.y+(fine-.5)*.12);
vec3 sandy=twice(tone0,at.xz/SIZES.x,k)*vec3(.66,.60,.50),stony=twice(tone1,at.xz/SIZES.y,k)*vec3(.86,.78,.66),grassy=twice(tone2,at.xz/SIZES.z,k)*mix(vec3(.75,.80,.72),vec3(1.05,.86,.62),smoothstep(.42,.68,patchy));
diffuseColor.rgb=mix(mix(sandy,stony,pebbly),grassy,green)*mix(1.,.42,wetness);
leaning=mix(mix(twice(bump0,at.xz/SIZES.x,k),twice(bump1,at.xz/SIZES.y,k),pebbly),twice(bump2,at.xz/SIZES.z,k),green)*2.-1.;mineral=mix(mix(texture2D(rough0,at.xz/SIZES.x).r,texture2D(rough1,at.xz/SIZES.y).r,pebbly),texture2D(rough2,at.xz/SIZES.z).r,green);diffuseColor.rgb*=.45+.55*mineral;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.3,wetness);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(up*leaning.z+vec3(leaning.x,0.,leaning.y)*mix(1.,.35,wetness)),0.)).xyz);');
  };
  const mesh = new THREE.Mesh(ground, m); mesh.receiveShadow = true; return mesh;
}

/** Relief lointain, de plus en plus pâle : crêtes successives et volcan assoupi. */
function horizon(scene) {
  const ridge = (z, base, height, frequency, seed, near, far, cone) => {
    const width = -z * 2.6, n = 260, position = [], color = [], index = [], low = new THREE.Color(far), high = new THREE.Color(near);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * width, rough = noise3(x * frequency + 50, seed, 1) * 0.6 + noise3(x * frequency * 2.7 + 50, seed, 4) * 0.27 + noise3(x * frequency * 8 + 90, seed, 7) * 0.13;
      const peak = cone ? cone.height * Math.max(0, 1 - Math.abs(x - cone.x) / cone.wide) ** 1.55 * (1 + (rough - 0.5) * 0.1) : 0, y = Math.max(base + height * rough, base + Math.min(peak, cone ? cone.height * 0.8 + (rough - 0.5) * 2.5 : 0));
      [0, 1].forEach((k) => { position.push(x, k ? y : -4, z); low.clone().lerp(high, k * smooth(base, base + height * 0.9, y)).toArray(color, color.length); });
      if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index);
    add(scene, g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  };
  ridge(-230, 4, 14, 0.012, 3, '#93a7bb', '#e6d9c4', { x: -38, height: 46, wide: 85 }); ridge(-170, 2, 17, 0.018, 9, '#8f9fa0', '#dccfb6'); ridge(-120, 1, 13, 0.03, 15, '#7f9080', '#cdc3a4');
}

/** Azhdarchidé planant : long cou, grande tête, ailes de près de dix mètres d'envergure. `flap` articule les ailes. */
function azhdarchid() {
  const g = group(null), dark = mat({ color: '#4b4038', rough: 0.9, side: THREE.DoubleSide }), body = new THREE.CapsuleGeometry(0.2, 0.7, 4, 10).rotateZ(Math.PI / 2), neck = new THREE.CylinderGeometry(0.07, 0.12, 1.9, 8).rotateZ(-Math.PI / 2 + 0.12).translate(1.35, 0.1, 0), head = new THREE.ConeGeometry(0.13, 1.7, 8).rotateZ(-Math.PI / 2 - 0.1).translate(2.95, 0.12, 0), crest = new THREE.ConeGeometry(0.12, 0.6, 6).scale(1, 1, 0.3).rotateZ(1.1).translate(2.15, 0.33, 0), legs = new THREE.CylinderGeometry(0.03, 0.05, 1.1, 6).rotateZ(Math.PI / 2).translate(-0.95, -0.05, 0);
  add(g, mergeGeometries([body, neck, head, crest, legs]), dark);
  const outline = [[0.45, 0.1], [0.75, 1.6], [0.35, 2.7], [-0.45, 4.7], [-0.5, 4.6], [-0.35, 2.7], [-0.6, 1.3], [-0.95, 0.1]], shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const wing = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), wings = [1, -1].map((k) => add(g, wing.clone().scale(1, 1, k), dark));
  g.flap = (a) => wings.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * a; }); return g;
}

/** Végétation (`low` : trop bas pour se voir dans le reflet du lac) : prêles au bord, fougères, palmiers, puis conifères et feuillus sur les hauteurs. */
function flora(scene, r) {
  const wild = greenery(), stand = (geometries, spots, { material = wild, low = false } = {}) => geometries.forEach((geometry, k) => {
    const mine = spots.filter((_, i) => i % geometries.length === k), grove = instances(geometry, material, mine.length, (d, i) => { const { x, z, s, tint = '#ffffff', sink = 0.05, wide = 1 } = mine[i]; d.position.set(x, shore(x, z) - sink, z); d.rotation.set(0, i * 2.4 + k, 0); d.scale.set(s * wide, s, s * wide); return tint; });
    grove.castShadow = grove.receiveShadow = true; scene.add(grove); grove.userData.low = low;
  });
  const drinking = (x, z) => x > -13 && x < 7 && z > -12.5, scatter = (count, place, keep) => { const spots = []; for (let i = 0; i < count * 30 && spots.length < count; i++) { const s = place(); if (keep(s.x, s.z, shore(s.x, s.z))) spots.push(s); } return spots; };
  const hue = (...tints) => tints[Math.floor(r() * tints.length)];
  stand([horsetail(1), horsetail(2), horsetail(3)], scatter(120, () => ({ x: r.around(34), z: r.between(-13, -1), s: r.between(0.7, 1.25), tint: hue('#ffffff', '#d8e8b0', '#e8dca0') }), (x, z, y) => y > -0.3 && y < 0.14 && !drinking(x, z) && noise3(x * 0.3 + 60, 2, z * 0.3 + 60) > 0.42));
  stand([fern(1), fern(2), fern(3)], scatter(420, () => ({ x: r.around(48), z: r.between(-46, -5), s: r.between(0.55, 1.35), tint: hue('#ffffff', '#e3efb4', '#cfe0a0', '#f0dfa0') }), (x, z, y) => y > 0.32 && !drinking(x, z) && !(Math.hypot(x - 9, z + 24) < 6) && noise3(x * 0.17 + 30, 5, z * 0.17 + 30) > 0.36), { low: true });
  const palms = [[-13.5, -15, 1], [-16.5, -13.5, 0.82], [-19, -17, 1.12], [-22, -14, 0.9], [-26, -18, 1.1], [-11, -22, 1.05], [-31, -20, 1], [15.5, -13.5, 1.02], [18, -17, 1.15], [21.5, -14.5, 0.9], [26, -19, 1.1], [31, -17, 1]].map(([x, z, s]) => ({ x, z, s }));
  stand([palm(1, 7), palm(2, 7.8), palm(3, 6.2)], palms);
  const far = (count, near, away, s) => scatter(count, () => ({ x: r.around(88), z: r.between(-away, -near), s: s(), tint: hue('#ffffff', '#dfeccb', '#c8dcc0', '#f2e6bd') }), (x, z) => !(Math.hypot(x - 9, z + 24) < 9 || Math.hypot(x + 25, z + 27) < 9) && noise3(x * 0.06 + 20, 9, z * 0.06 + 20) > 0.4);
  stand([araucaria(1, 17, 0.5), araucaria(2, 14, 0.32), araucaria(3, 19, 0.6)], far(66, 36, 74, () => r.between(0.65, 1.15)));
  const shrubs = far(340, 31, 78, () => r.between(2.4, 6.5)).map((s) => ({ ...s, sink: s.s * 0.3, wide: r.between(1, 1.9), tint: hue('#5f7f3c', '#6d8a45', '#7f8f48', '#557343') }));
  stand([1, 2, 3].map((seed) => treeGeometry(seed, 110, 0.1)), shrubs, { material: mat({ color: '#ffffff', vertexColors: true, rough: 0.85, side: THREE.DoubleSide }) });
}

/** Galets de la berge et bois échoué. */
function strand(scene, r) {
  const spots = []; while (spots.length < 520) { const x = r.around(26), z = r.between(-13, 0), y = shore(x, z), clump = noise3(x * 0.6 + 12, 3, z * 0.6 + 12); if (y > -0.45 && y < 0.35 && clump > 0.45) spots.push([x, y, z, 0.03 + 0.17 * r() ** 3]); }
  [1, 2].forEach((seed) => { const mine = spots.filter((_, i) => i % 2 === seed - 1), stones = instances(blob(1, 2, 0.22, 1.2, seed), mat({ color: '#ffffff', freq: 3, bump: 0.5, rough: 0.6 }), mine.length, (d, i) => { const [x, y, z, s] = mine[i]; d.position.set(x, y + s * 0.15, z); d.rotation.set(r() * 6, r() * 6, 0); d.scale.set(s * 1.3, s * 0.8, s); return ['#8a8074', '#6d675f', '#a0927d', '#5c5650'][i % 4]; }); stones.castShadow = stones.receiveShadow = true; scene.add(stones); stones.userData.low = true; });
  const bleached = mat({ color: '#a8997f', color2: '#6e604c', freq: 2.5, bump: 0.25, rough: 0.9 });
  [[8.6, -8.6, 0.5, 0.9], [-17, -8.2, -0.35, 1.1]].forEach(([x, z, turn, s], i) => { const log = add(scene, driftwood(i + 1), bleached, x, shore(x, z) - 0.03, z); log.rotation.set(0, turn, 0.02); log.scale.setScalar(s); });
}

/** Crétacé, au petit matin : un titanosaure vient boire, deux autres surveillent. */
export function cretace() {
  const scene = stage({ top: '#4c8fd6', mid: '#e8dbc8', bottom: '#5a5a48', fog: 0.0078, key: '#ffcb8e', keyPower: 4.9, exposure: 0.88, keyPos: [11, 5.6, -2.5], rimLight: '#ffcf98', rimPower: 0.8, ambient: 0.5, shadow: 34, still: true, reach: 1.2 }), r = random(131);
  scene.remove(scene.children[0]); // le ciel dégradé commun laisse place à celui du matin
  scene.add(morningSky(), bank()); horizon(scene); flora(scene, r); strand(scene, r);
  const settle = (pose, x, z, size, turn, seed) => {
    const base = shore(x, z), [c, s] = [Math.cos(turn), Math.sin(turn)], ground = (a, b) => (shore(x + (a * c + b * s) * size, z + (b * c - a * s) * size) - base) / size;
    const g = sauropod(sauropodGeometry(pose, ground, -base / size, pose === 'alert' ? 1.7 : 1), seed, pose === 'alert' ? 1 : 0); g.position.set(x, base, z); g.scale.setScalar(size); g.rotation.y = turn; castShadows(g); scene.add(g); g.updateMatrixWorld(true); return g;
  };
  const drinker = settle('drinking', -4.4, -8.2, 0.95, -0.42, 1), herd = [drinker, settle('alert', 9, -24, 0.95, -2.75, 2), settle('alert', -25, -27, 0.95, -0.3, 3)];
  const muzzle = drinker.localToWorld(drinker.muzzle.clone());
  scene.add(lake({ width: 190, depth: 100, z: 22, bed: shore, scene, sun: SUN, sip: muzzle, unseen: scene.children.filter((o) => o.userData.low) }));
  const flock = [[0, 0, 0], [-7, -2.5, 6], [-11, 1.5, -5], [-19, -1, 3]].map((offset, i) => ({ bird: azhdarchid(), offset, i })); flock.forEach(({ bird }) => scene.add(bird));
  scene.add(motes({ count: 260, box: [40, 9, 26], size: 0.035, color: '#fff0cc', speed: [0.2, 0.05, 0], opacity: 0.45 })); const drop = heroDrop(0.24); scene.add(drop);
  return { scene, shots: { dinosaure: { path: [[9, 2.8, 14, 0.5, 3.7, -8], [6.4, 1.9, 8.5, 0.6, 2.9, -7], [4.6, 1.15, 2.6, 3.3, 1.25, -5]], fov: 40, aperture: 0.25, bloom: 0.45, far: 420 } }, labels: { dinosaure: [['Titanosaure', 'inspiré d’Alamosaurus, teintes imaginées', V(-3.4, 5, -8)]] }, update({ t, p }) {
    herd.forEach((g) => g.tick(t));
    flock.forEach(({ bird, offset: [x, y, z], i }) => { const beat = t * 1.5 + i * 1.7; bird.position.set(-34 + x + p * 26, 31 + y + Math.sin(t * 0.2 + i) * 0.8, -92 + z); bird.rotation.set(0.1 * Math.sin(t * 0.3 + i), 0.15, 0.04); bird.flap(0.12 + 0.3 * Math.sin(beat) * smooth(0.1, 0.8, Math.sin(t * 0.23 + i * 1.3))); });
    drop.position.set(mix(7, muzzle.x + 1.15, p), 0.42 + Math.sin(t) * 0.05, mix(3, muzzle.z + 0.7, p)); drop.tick(t);
  } };
}
