import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './surfaces.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TIME = { value: 0 };
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
/** Interpolation cubique monotone : passe par les cotes sans dépassement. */
export function profile(keys) {
  const slope = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]));
  const tangent = keys.map((_, i) => (i === 0 ? slope[0] : i === keys.length - 1 ? slope[i - 1] : slope[i - 1] * slope[i] <= 0 ? 0 : 2 * slope[i - 1] * slope[i] / (slope[i - 1] + slope[i])));
  return (x) => {
    const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex(([k]) => k >= x) - 1)), [x0, y0] = keys[i], [x1, y1] = keys[i + 1], h = x1 - x0, t = clamp01((x - x0) / h);
    return y0 * (1 + 2 * t) * (1 - t) ** 2 + tangent[i] * h * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + tangent[i + 1] * h * t * t * (t - 1);
  };
}

/** Générateur pseudo-aléatoire reproductible : chaque décor est identique à chaque ouverture. */
export function random(seed) {
  let s = seed * 7919 + 1;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.between = (a, b) => a + (b - a) * next();
  next.around = (r) => (next() * 2 - 1) * r;
  return next;
}

const NOISE_SIZE = 128, NOISE_PERIOD = 16;

/** Bruit de gradient périodique précalculé en texture 3D : une lecture coûte bien moins que huit hachages par pixel. */
function bakeNoise() {
  const r = random(2024), gradients = Float32Array.from({ length: NOISE_PERIOD ** 3 * 3 }, () => r.around(1));
  const data = new Uint16Array(NOISE_SIZE ** 3), fade = (f) => f * f * f * (f * (f * 6 - 15) + 10), wrap = NOISE_PERIOD - 1;
  const axis = Array.from({ length: NOISE_SIZE }, (_, i) => { const p = ((i + 0.5) / NOISE_SIZE) * NOISE_PERIOD, cell = Math.floor(p); return [cell, p - cell, fade(p - cell)]; });
  const corner = (i, j, k, x, y, z) => { const n = (((k & wrap) * NOISE_PERIOD + (j & wrap)) * NOISE_PERIOD + (i & wrap)) * 3; return gradients[n] * x + gradients[n + 1] * y + gradients[n + 2] * z; };
  let at = 0;
  for (const [k, z, w] of axis) for (const [j, y, v] of axis) for (const [i, x, u] of axis) {
    const near = mix(mix(corner(i, j, k, x, y, z), corner(i + 1, j, k, x - 1, y, z), u), mix(corner(i, j + 1, k, x, y - 1, z), corner(i + 1, j + 1, k, x - 1, y - 1, z), u), v);
    const far = mix(mix(corner(i, j, k + 1, x, y, z - 1), corner(i + 1, j, k + 1, x - 1, y, z - 1), u), mix(corner(i, j + 1, k + 1, x, y - 1, z - 1), corner(i + 1, j + 1, k + 1, x - 1, y - 1, z - 1), u), v);
    data[at++] = THREE.DataUtils.toHalfFloat(clamp01(0.5 + 0.72 * mix(near, far, w)));
  }
  const texture = new THREE.Data3DTexture(data, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);
  Object.assign(texture, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 2, needsUpdate: true });
  return texture;
}
export const NOISE_MAP = { value: bakeNoise() };

/** Fonctions GLSL de bruit ; tout matériau qui les inclut doit déclarer l'uniforme `uN: NOISE_MAP`. */
export const NOISE = /* glsl */`
uniform highp sampler3D uN;
float vn(vec3 p){return texture(uN,p*.0625).r;}
const mat3 RT=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p){float a=vn(p)*.55;p=RT*p*2.03;a+=vn(p)*.28;p=RT*p*2.02;return a+vn(p)*.17;}
float caus(vec2 p,float t){float c=0.;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<3;i++){p=r*p*1.35+vec2(t*.21,-t*.17);
c+=1.-abs(2.*vn(vec3(p,t*.35+float(i)*4.))-1.);}return pow(c/3.,6.)*2.4;}`;

const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
export function noise3(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const f = (v) => v * v * (3 - 2 * v);
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const row = (b, c) => mix(hash(i, b, c), hash(i + 1, b, c), u);
  return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), w);
}

/**
 * Matériau procédural universel : variation de couleur, relief, liseré de Fresnel (aspect
 * microscopie), ondulation, nervures, pores, peau plissée et caustiques, sans aucune texture externe.
 * `surface` y ajoute une matière peinte (voir surfaces.js).
 */
export function mat(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color ?? '#ffffff', roughness: o.rough ?? 0.6, metalness: o.metal ?? 0,
    transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? (o.opacity === undefined || o.opacity > 0.8),
    clearcoat: o.coat ?? 0, clearcoatRoughness: 0.25, emissive: o.glow ?? '#000000', emissiveIntensity: o.glowPower ?? 1,
    iridescence: o.irid ?? 0, vertexColors: o.vertexColors ?? false, envMapIntensity: o.env ?? 1, blending: o.blending ?? THREE.NormalBlending,
    ...(o.surface && surface(o.surface)),
  });
  const flags = ['bump', 'rim', 'wobble', 'veins', 'caustic', 'color2', 'grain', 'wind', 'pores', 'hide']
    .filter((k) => o[k] !== undefined);
  const uniforms = {
    uT: TIME, uN: NOISE_MAP,
    uCol2: { value: new THREE.Color(o.color2 ?? '#ffffff') },
    uRimCol: { value: new THREE.Color(o.rimColor ?? '#ffffff') },
    uA: { value: new THREE.Vector4(o.freq ?? 2, o.bump ?? 0, o.rim ?? 0, o.rimPow ?? 2.5) },
    uB: { value: new THREE.Vector4(o.wobble ?? 0, o.wobbleFreq ?? 1, o.wobbleSpeed ?? 0.6, o.caustic ?? 0) },
    uC: { value: new THREE.Vector4(o.causticSlant ?? 0.12, o.causticScale ?? 0.55, o.causticBase ?? 0, o.wind ?? 0) },
    uMixK: { value: o.mixSharp ?? 1 }, uPores: { value: o.pores ?? 0 }, uHide: { value: o.hide ?? 0 },
  };
  m.userData.uniforms = uniforms;
  m.defines = { ...m.defines };
  flags.forEach((k) => { m.defines[`F_${k.toUpperCase()}`] = 1; });
  const declarations = `uniform float uT,uMixK,uPores,uHide;uniform vec3 uCol2,uRimCol;uniform vec4 uA,uB,uC;varying vec3 vPo;varying vec3 vWp;varying vec2 vUvo;${NOISE}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${declarations}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 seed=vec3(0.);
#ifdef USE_INSTANCING
seed=instanceMatrix[3].xyz;
#endif
vPo=position+seed*1.7;vUvo=uv;
#ifdef F_WOBBLE
transformed+=normal*uB.x*(vn(vPo*uB.y+uT*uB.z)*2.-1.);
#endif
#ifdef F_WIND
float wh=max(0.,position.y);transformed.xz+=vec2(sin(uT*1.3+seed.x*2.+seed.z),cos(uT*1.1+seed.z*2.))*uC.w*wh*wh;
#endif
vec4 wp4=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp4=instanceMatrix*wp4;
#endif
vWp=(modelMatrix*wp4).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;\n${declarations}
float pit(vec3 p){return smoothstep(.64,.76,vn(p*uPores))+.7*smoothstep(.66,.76,vn(p*uPores*2.3+5.));}
float crease(vec3 p){return 1.-smoothstep(0.,.09,abs(vn(p*uHide)-.5))*smoothstep(0.,.08,abs(vn(p.zxy*uHide*1.9+3.)-.5));}
float relief(vec3 p){float h=fbm(p*uA.x);
#ifdef F_HIDE
h-=crease(p)*.05;
#endif
#ifdef F_PORES
h-=pit(p)*.13;
#endif
#ifdef F_GRAIN
h=mix(h,vn(p*uA.x*9.),.1);
#endif
return h;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef F_COLOR2
float blend=smoothstep(.5-.45/uMixK,.5+.45/uMixK,fbm(vPo*uA.x*.55+11.));
#ifdef USE_MAP
diffuseColor.rgb*=mix(vec3(1.),uCol2,blend);
#else
diffuseColor.rgb=mix(diffuseColor.rgb,uCol2,blend);
#endif
#endif
#ifdef F_PORES
diffuseColor.rgb*=1.-.62*min(1.,pit(vPo));
#endif
#ifdef F_HIDE
diffuseColor.rgb*=1.-.22*crease(vPo);
#endif
#ifdef F_VEINS
float vy=vUvo.y*2.-1.;float vv=smoothstep(.05,.0,abs(vy))+.6*smoothstep(.12,.0,abs(fract(vUvo.x*8.-abs(vy)*2.2)-.5)*.5);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.03,vv*.55);
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef F_BUMP
{float e=.35/(uA.x*4.);float h0=relief(vPo);vec3 gr=vec3(relief(vPo+vec3(e,0,0)),relief(vPo+vec3(0,e,0)),relief(vPo+vec3(0,0,e)))-h0;
gr=normalMatrix*(gr/(e*uA.x));normal=normalize(normal-uA.y*(gr-dot(gr,normal)*normal));}
#endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef F_RIM
{float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),uA.w);totalEmissiveRadiance+=uRimCol*fr*uA.z;
diffuseColor.a=clamp(diffuseColor.a+fr*.6*step(diffuseColor.a,.99),0.,1.);}
#endif
#ifdef F_CAUSTIC
totalEmissiveRadiance+=diffuseColor.rgb*vec3(.75,1.,.95)*caus(vWp.xz*uC.y+(vWp.y-uC.z)*uC.x,uT)*uB.w;
#endif`);
  };
  m.customProgramCacheKey = () => flags.join('|');
  return m;
}

// ---------- Géométries organiques ----------

export function displace(geometry, amplitude, frequency, seed = 0) {
  geometry.deleteAttribute('normal'); geometry.deleteAttribute('uv');
  const g = mergeVertices(geometry);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise3(v.x * frequency + seed, v.y * frequency + seed * 2, v.z * frequency) * 0.7
      + noise3(v.x * frequency * 2.3 + seed, v.y * frequency * 2.3, v.z * frequency * 2.3 + seed) * 0.3 - 0.5;
    v.addScaledVector(v.clone().normalize(), n * amplitude);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export const blob = (r = 1, detail = 4, amp = 0.2, freq = 1.4, seed = 1) => {
  const g = new THREE.IcosahedronGeometry(r, detail >= 4 ? detail * 3 : detail * 2);
  return displace(g, amp * r * 2, freq / r, seed);
};

/** Grain minéral : un galet dont les bosses sont rabotées par des plans aléatoires, aux arêtes émoussées. */
export function grain(seed = 1, planes = 11) {
  const g = blob(1, 5, 0.14, 1, seed), p = g.attributes.position, r = random(seed), v = V(0, 0, 0);
  const cuts = Array.from({ length: planes }, () => [V(r.around(1), r.around(1), r.around(1)).normalize(), r.between(0.68, 0.9)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cuts.forEach(([n, limit]) => { const over = v.dot(n) - limit; if (over > 0) v.addScaledVector(n, -over * 0.9); }); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

/** Surface lissée le long d'une courbe, avec section elliptique variable. uv.x suit la longueur. */
export function loft(curve, rx, ry, segments = 40, radial = 16, up = V(0, 1, 0)) {
  const pos = [], uv = [], idx = [];
  const side = new THREE.Vector3(), top = new THREE.Vector3(), c = new THREE.Vector3(), tan = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPoint(t, c); curve.getTangent(t, tan);
    side.crossVectors(tan, up);
    if (side.lengthSq() < 1e-4) side.crossVectors(tan, V(0, 0, 1));
    side.normalize(); top.crossVectors(side, tan).normalize();
    const [a, b] = [rx(t), ry(t)];
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      const [s, u] = [Math.sin(th) * a, Math.cos(th) * b];
      pos.push(c.x + side.x * s + top.x * u, c.y + side.y * s + top.y * u, c.z + side.z * s + top.z * u);
      uv.push(t, j / radial);
      if (i < segments && j < radial) { const k = i * (radial + 1) + j, n = k + radial + 1; idx.push(k, k + 1, n, n, k + 1, n + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const spline = (...pts) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))));
export const tube = (pts, r = 0.1, seg = 60, rad = 10) => new THREE.TubeGeometry(spline(...pts), seg, r, rad);

export function leafGeometry(length = 1, width = 0.4, bend = 0.3, lobes = 0) {
  const g = new THREE.PlaneGeometry(1, 2, 14, 8);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i), s = p.getY(i);
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8) * (1 + lobes * Math.sin(t * 34));
    p.setXYZ(i, t * length, bend * length * (t - t * t * 1.6) + Math.abs(s) * w * 0.28 + Math.sin(t * 9 + s) * 0.02 * length, s * w);
  }
  g.computeVertexNormals();
  return g;
}

export function instances(geometry, material, count, place) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const d = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    const tint = place(d, i);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    if (tint) mesh.setColorAt(i, col.set(tint));
  }
  mesh.frustumCulled = false;
  return mesh;
}
/** Les groupes d'instances immobiles hors du cadre ne sont plus dessinés ; `margin` couvre leur balancement au vent. */
export function cullStill(scene, margin = 0.1) {
  scene.traverse((o) => { if (!o.isInstancedMesh) return; o.computeBoundingSphere(); o.boundingSphere.radius += margin; o.frustumCulled = true; });
}

/** Repositionne un nuage d'instances image par image. */
export function animateInstances(mesh, place) {
  const d = animateInstances.dummy ??= new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    place(d, i); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); parent.add(m); return m;
};
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };

// ---------- Poussières, plancton, bulles ----------

export function motes({ count = 800, box = [20, 12, 20], size = 0.06, color = '#cfeee8', speed = [0.05, 0.02, 0], swirl = 0.3, opacity = 0.6, seed = 3, ring = 0, additive = true }) {
  const r = random(seed), pos = [], rnd = [];
  for (let i = 0; i < count; i++) { pos.push(r.around(0.5), r.around(0.5), r.around(0.5)); rnd.push(r()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: TIME, box: { value: V(...box) }, sp: { value: V(...speed) }, size: { value: size }, col: { value: new THREE.Color(color) }, sw: { value: swirl }, op: { value: opacity }, ring: { value: ring } },
    vertexShader: `attribute float rnd;uniform float uT,size,sw,ring;uniform vec3 box,sp;varying float a;
void main(){vec3 p=(fract(position+.5+sp*uT*(.5+rnd)/box)-.5);a=smoothstep(.5,.38,max(abs(p.x),max(abs(p.y),abs(p.z))))*(.35+.65*rnd);p*=box;
p+=sw*vec3(sin(uT*.6+rnd*40.),cos(uT*.5+rnd*70.),sin(uT*.4+rnd*90.));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
gl_PointSize=min(90.,size*(.4+rnd)*projectionMatrix[1][1]*900./-mv.z);a*=smoothstep(.2,1.5,-mv.z);}`,
    fragmentShader: `uniform vec3 col;uniform float op,ring;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float s=mix(pow(max(0.,1.-d),1.8),smoothstep(1.,.86,d)*(smoothstep(.55,.95,d)+.12)+smoothstep(.25,.0,length(gl_PointCoord-vec2(.35,.3))),ring);gl_FragColor=vec4(col,s*a*op);}`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

let glowTexture;
export function glow(color = '#8fe9ff', scale = 1, opacity = 0.8) {
  if (!glowTexture) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.45)'); gr.addColorStop(0.5, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); glowTexture = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(scale); return s;
}

/** Rai de lumière : cône ouvert à dégradé animé. */
export function lightShafts(count, height, spread, color = '#bff5ee', opacity = 0.12, seed = 9) {
  const g = new THREE.Group(), r = random(seed);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uN: NOISE_MAP, uT: TIME, col: { value: new THREE.Color(color) }, op: { value: opacity } },
    vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${NOISE}uniform float uT,op;uniform vec3 col;varying vec2 u;varying vec3 w;void main(){float e=smoothstep(0.,.45,u.x)*smoothstep(1.,.55,u.x);float n=vn(vec3(u.x*7.+w.x,w.z,uT*.25));gl_FragColor=vec4(col,e*pow(u.y,1.4)*smoothstep(1.,.9,u.y)*n*op);}`,
  });
  for (let i = 0; i < count; i++) {
    const p = add(g, new THREE.PlaneGeometry(r.between(0.5, 2.2) * spread * 0.2, height), m, r.around(spread), 0, r.around(spread));
    p.rotation.set(0.06, r() * 3.1, 0.16);
  }
  return g;
}

// ---------- Molécules ----------

export const ATOMS = { H: ['#f4f8ff', 0.24], O: ['#e8483b', 0.4], N: ['#3f6df2', 0.42], C: ['#3b4049', 0.42], P: ['#f29a2e', 0.5], K: ['#a96bf0', 0.6], S: ['#f0d23a', 0.48], Mn: ['#b066d8', 0.42], Ca: ['#4fd18b', 0.46], Fe: ['#e07a3a', 0.46], Cu: ['#d98850', 0.42] };
export const atomGeometry = new THREE.SphereGeometry(1, 28, 20);
export const bondGeometry = new THREE.CylinderGeometry(0.09, 0.09, 1, 10);
const atomMaterials = {};
export const atomMaterial = (e) => (atomMaterials[e] ??= mat({ color: ATOMS[e][0], rough: 0.22, coat: 1, rim: 0.35, rimColor: ATOMS[e][0], glow: ATOMS[e][0], glowPower: 0.12 }));
const T = 0.62; // direction tétraédrique approchée
const SHAPES = {
  H2O: [['O', 0, 0, 0], ['H', 0.46, 0.36, 0], ['H', -0.46, 0.36, 0]],
  NH3: [['N', 0, 0, 0], ['H', 0.55, -0.22, 0], ['H', -0.28, -0.22, 0.48], ['H', -0.28, -0.22, -0.48]],
  NH4: [['N', 0, 0, 0], ['H', T * 0.62, T * 0.62, T * 0.62], ['H', -T * 0.62, -T * 0.62, T * 0.62], ['H', -T * 0.62, T * 0.62, -T * 0.62], ['H', T * 0.62, -T * 0.62, -T * 0.62]],
  NH2OH: [['N', 0, 0, 0], ['O', 0.68, 0, 0], ['H', -0.28, 0.46, 0.2], ['H', -0.28, -0.46, 0.2], ['H', 0.95, 0.4, 0]],
  NO2: [['N', 0, 0, 0], ['O', 0.573, 0.365, 0], ['O', -0.573, 0.365, 0]],
  NO3: [['N', 0, 0, 0], ['O', 0, 0.7, 0], ['O', 0.62, -0.36, 0], ['O', -0.62, -0.36, 0]],
  N2: [['N', 0.335, 0, 0], ['N', -0.335, 0, 0]],
  O2: [['O', 0.32, 0, 0], ['O', -0.32, 0, 0]],
  CO2: [['C', 0, 0, 0], ['O', 0.7, 0, 0], ['O', -0.7, 0, 0]],
  PO4: [['P', 0, 0, 0], ['O', 0.44, 0.44, 0.44], ['O', -0.44, -0.44, 0.44], ['O', -0.44, 0.44, -0.44], ['O', 0.44, -0.44, -0.44]],
  H: [['H', 0, 0, 0]], K: [['K', 0, 0, 0]], Ca: [['Ca', 0, 0, 0]], O: [['O', 0, 0, 0]],
};
export function molecule(name, scale = 1, halo) {
  const g = new THREE.Group(), [first, ...rest] = SHAPES[name];
  SHAPES[name].forEach(([e, x, y, z]) => add(g, atomGeometry, atomMaterial(e), x, y, z).scale.setScalar(ATOMS[e][1]));
  if (!['O2', 'N2'].includes(name)) rest.forEach(([, x, y, z]) => {
    const b = add(g, bondGeometry, atomMaterial('H')), d = V(x - first[1], y - first[2], z - first[3]);
    b.position.copy(d).multiplyScalar(0.5); b.scale.y = d.length(); b.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  });
  if (halo) g.add(glow(halo, 3.4, 0.55));
  g.scale.setScalar(scale); return g;
}

/** Cohorte de molécules suivant des trajectoires calculées : path(u, i) → Vector3. */
export function stream(parent, name, count, path, { speed = 0.1, scale = 0.3, halo, seed = 5 } = {}) {
  const r = random(seed), items = [];
  for (let i = 0; i < count; i++) {
    const m = molecule(name, scale, halo); parent.add(m);
    items.push({ m, phase: (i + r() * 0.6) / count, spin: V(r.around(1), r.around(1), r.around(1)) });
  }
  return {
    items,
    update(t, gain = 1) {
      items.forEach(({ m, phase, spin }, i) => {
        const u = (phase + t * speed) % 1, p = path(u, i);
        m.position.copy(p); m.rotation.set(spin.x * t + i, spin.y * t, spin.z * t);
        const fade = smooth(0, 0.06, u) * smooth(1, 0.94, u) * gain;
        m.scale.setScalar(scale * fade + 1e-4); m.visible = fade > 0.02;
      });
    },
  };
}

/** Les surfaces d'eau sont dessinées après le reste, sur leur propre calque, pour réfracter l'image déjà rendue. */
export const WATER_LAYER = 1;
export const WATER_SOURCE = { image: { value: null }, depth: { value: null }, size: { value: new THREE.Vector2(1, 1) } };

/** Eau en goutte : réfraction de l'arrière-plan, légère dispersion, reflet de Fresnel et éclats. */
export function waterMaterial({ wobble = 0.09, rim = 0.4 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: { uN: NOISE_MAP, uT: TIME, ...WATER_SOURCE, wobble: { value: wobble }, rim: { value: rim } },
    vertexShader: `${NOISE}uniform float uT,wobble;varying vec3 n,v;varying vec2 spread;
void main(){mat4 m=modelViewMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
vec3 q=position*1.3+uT*.8;float w=vn(q)-.5;vec3 slope=vec3(vn(q+vec3(.2,0.,0.)),vn(q+vec3(0.,.2,0.)),vn(q+vec3(0.,0.,.2)))-.5-w;
vec4 p=m*vec4(position*(1.+w*2.*wobble),1.);n=mat3(m)*normalize(normal-slope*wobble*9.);v=-p.xyz;
spread=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.5*length(m[0].xyz)/max(.05,-p.z);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform sampler2D image,depth;uniform vec2 size;uniform float rim;varying vec3 n,v;varying vec2 spread;
void main(){vec2 u=gl_FragCoord.xy/size;if(texture2D(depth,u).x<gl_FragCoord.z-1e-6)discard;
vec3 N=normalize(n),V=normalize(v);float f=clamp(dot(N,V),0.,1.),e=1.-f;vec2 bend=-N.xy*spread*1.9*pow(e,1.3);
vec3 through=vec3(texture2D(image,u+bend*.95).r,texture2D(image,u+bend).g,texture2D(image,u+bend*1.05).b)*vec3(.84,.97,1.03)+vec3(.0,.012,.018);
vec3 mirror=texture2D(image,clamp(u+N.xy*.3,.01,.99)).rgb*.7+vec3(.16,.3,.36)*(.5+.5*N.y);
vec3 q=mix(through,mirror,.03+.75*pow(e,3.5))+vec3(.2,.68,.85)*rim*pow(e,3.);
q+=vec3(1.,.97,.9)*(smoothstep(.985,.993,dot(N,normalize(vec3(-.42,.52,.74))))*1.6+pow(max(0.,dot(N,normalize(vec3(-.42,.52,.74)))),30.)*.25);
q+=vec3(.45,.85,1.)*pow(max(0.,dot(N,normalize(vec3(.5,-.62,.45)))),9.)*.22;
gl_FragColor=vec4(q,smoothstep(0.,max(.02,fwidth(f)*1.5),f));}`,
  });
}

/**
 * Surface d'eau plane. Vue du dessus, elle laisse voir le fond, déformé par les rides, et ne reflète le ciel qu'en
 * incidence rasante ; vue du dessous, elle est claire au-dessus de l'observateur et miroitante au-delà de 49° (réflexion totale).
 */
export function waterSurface({ sky = '#a9d3d8', deep = '#0c4a50', ripple = 0.13, freq = 0.9 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uN: NOISE_MAP, uT: TIME, ...WATER_SOURCE, sky: { value: new THREE.Color(sky) }, deep: { value: new THREE.Color(deep) }, ripple: { value: ripple }, freq: { value: freq } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${NOISE}uniform float uT,ripple,freq;uniform sampler2D image,depth;uniform vec2 size;uniform vec3 sky,deep;varying vec3 w;
float swell(vec2 p){return vn(vec3(p*freq,uT*.45))+.35*vn(vec3(p*freq*2.7+5.,uT*.8));}
void main(){vec2 u=gl_FragCoord.xy/size;if(texture2D(depth,u).x<gl_FragCoord.z-1e-6)discard;
float h=swell(w.xz),e=.08/freq;vec2 slope=vec2(swell(w.xz+vec2(e,0.)),swell(w.xz+vec2(0.,e)))-h;slope*=ripple/(e*freq);
vec3 N=normalize(vec3(-slope.x,1.,-slope.y)),V=normalize(cameraPosition-w);float below=step(V.y,0.);N*=1.-2.*below;float f=clamp(dot(N,V),.02,1.);
vec2 bend=(viewMatrix*vec4(slope.x,0.,slope.y,0.)).xy*.075;vec3 through=texture2D(image,clamp(u+bend,.002,.998)).rgb;
vec3 above=mix(through*vec3(.9,1.,1.),sky,.02+.98*pow(1.-f,5.));above+=sky*1.6*pow(max(0.,dot(reflect(-V,N),normalize(vec3(.35,.86,.38)))),260.);
float exit=1.33*sqrt(1.-f*f),total=smoothstep(.9,1.02,exit);vec3 mirror=mix(deep,texture2D(image,clamp(u+bend*2.5,.002,.998)).rgb,.35)*(.75+.5*h);
vec3 under=mix(through*.75+sky*.4,mirror,total)+sky*.25*smoothstep(.12,.0,abs(exit-.96));gl_FragColor=vec4(mix(above,under,below),1.);}`,
  });
}

/** La goutte narratrice : bille d'eau réfringente, molécule au cœur, halo. */
export function heroDrop(scale = 1) {
  const g = new THREE.Group(), heart = molecule('H2O', 0.5), bubble = add(g, new THREE.IcosahedronGeometry(1, 24), waterMaterial());
  bubble.layers.set(WATER_LAYER);
  g.add(heart, glow('#58cfff', 4.4, 0.3));
  g.scale.setScalar(scale);
  g.heart = heart;
  g.tick = (t) => { heart.rotation.set(t * 0.4, t * 0.7, 0); };
  /** À l'échelle des atomes, une goutte n'existe plus : la bille s'efface (k → 1) et la molécule prend sa taille et son orientation. */
  g.unveil = (k, size = 1, pose = null) => { bubble.visible = k < 0.98; bubble.scale.setScalar(1.001 - k); heart.scale.setScalar(mix(0.5, size / g.scale.x, k)); if (pose) heart.quaternion.slerp(pose, k); };
  return g;
}

// ---------- Membranes et protéines ----------

/** Bicouche lipidique dans le plan xz, percée autour des protéines (holes : [x, z, rayon]). */
export function membrane({ width = 16, depth = 8, holes = [], color = '#f2b66a', tail = '#f6e3b8', bend = 0.25, spacing = 0.42 }) {
  const g = new THREE.Group(), r = random(12), spots = [];
  for (let x = -width / 2; x < width / 2; x += spacing) for (let z = -depth / 2; z < depth / 2; z += spacing) {
    const p = [x + r.around(0.13), z + r.around(0.13)];
    if (!holes.some(([hx, hz, hr]) => Math.hypot(p[0] - hx, p[1] - hz) < hr)) spots.push(p);
  }
  const y = (x, z) => Math.sin(x * 0.5) * bend * 0.5 + Math.cos(z * 0.6) * bend * 0.4;
  const heads = instances(new THREE.SphereGeometry(0.2, 12, 9), mat({ color, rough: 0.35, coat: 0.6, rim: 0.35, rimColor: '#ffd9a0' }), spots.length * 2, (d, i) => {
    const [x, z] = spots[i >> 1]; d.position.set(x, y(x, z) + (i % 2 ? 0.86 : -0.86), z);
  });
  const tails = instances(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 5), mat({ color: tail, rough: 0.6 }), spots.length * 4, (d, i) => {
    const [x, z] = spots[i >> 2], up = i % 2 ? 1 : -1, s = i & 2 ? 0.07 : -0.07;
    d.position.set(x + s, y(x, z) + up * 0.42, z); d.rotation.set(r.around(0.12), 0, r.around(0.12));
  });
  g.add(heads, tails); return g;
}

/** Protéine en modèle compact : chaque sous-unité est couverte de résidus, autour d'un pore central éventuel. */
export function protein({ color = '#5bb8a6', units = 3, radius = 0.8, height = 2.6, pore = true, seed = 1 }) {
  const g = new THREE.Group(), r = random(seed), bead = 0.21, tall = height * 0.62;
  const wide = pore && units > 1 ? Math.min(0.8, 0.8 * Math.sin(Math.PI / units)) * radius : radius * 0.8;
  const count = Math.round(4 * Math.PI * wide * tall / (bead * bead * 2.2)), tints = [1, 0.86, 0.7, 1.18].map((k) => new THREE.Color(color).multiplyScalar(k));
  const residue = mat({ color: '#ffffff', rough: 0.42, coat: 0.35, rim: 0.22, rimColor: color }), core = mat({ color: new THREE.Color(color).multiplyScalar(0.5), rough: 0.7 });
  for (let i = 0; i < units; i++) {
    const a = (i / units) * Math.PI * 2, unit = group(g, pore && units > 1 ? Math.cos(a) * radius * 0.72 : 0, 0, pore && units > 1 ? Math.sin(a) * radius * 0.72 : 0);
    add(unit, new THREE.SphereGeometry(1, 24, 16), core).scale.set(wide * 0.9, tall * 0.92, wide * 0.9);
    unit.add(instances(new THREE.SphereGeometry(bead, 12, 8), residue, count, (d, k) => {
      const y = 1 - (2 * k + 1) / count, ring = Math.sqrt(1 - y * y), turn = k * 2.39996, v = V(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
      const swell = 0.86 + 0.3 * noise3(v.x * 1.9 + seed + i * 5, v.y * 2.6, v.z * 1.9 + seed);
      d.position.set(v.x * wide, v.y * tall, v.z * wide).multiplyScalar(swell); d.scale.setScalar(r.between(0.8, 1.2)); return tints[Math.floor(r() * 4)];
    }));
  }
  return g;
}

// ---------- Ambiance ----------

export function gradientSky(top, mid, bottom, { noise = 0, scale = 3, clouds = 0, sun, sunColor = '#fff2cc' } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uN: NOISE_MAP, uT: TIME, a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bottom) }, n: { value: noise }, cover: { value: clouds }, k: { value: scale }, sun: { value: sun ? V(...sun).normalize() : V(0, 0, 0) }, sc: { value: new THREE.Color(sunColor) } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `${NOISE}uniform vec3 a,b,c,sun,sc;uniform float n,k,cover,uT;varying vec3 d;
float puff(vec2 p){float base=fbm(vec3(p,uT*.01));return smoothstep(1.-cover,1.35-cover,base*.72+fbm(vec3(p*3.1+7.,uT*.015))*.34);}
void main(){vec3 v=normalize(d);float y=v.y;vec3 q=mix(b,y>0.?a:c,smoothstep(0.,.75,abs(y)));
if(n>0.){float f=fbm(v*k+uT*.02);float g=fbm(v*k*2.1-uT*.015+9.);q*=mix(1.,.45+f*1.25,n);q+=b*n*.55*smoothstep(.55,.85,g);}
if(cover>0.&&y>.015){vec2 p=v.xz/(y+.12)*1.5,to=normalize(sun.xz+1e-4)*.16;float m=puff(p),lit=clamp(1.-puff(p+to)*.75+.15,0.,1.);q=mix(q,mix(b*.95,vec3(2.5,2.4,2.25),lit),m*smoothstep(.015,.14,y));}
float s=max(0.,dot(v,sun));q+=sc*(pow(s,900.)*8.+pow(s,24.)*.35+pow(s,4.)*.12);gl_FragColor=vec4(q,1.);}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

/**
 * Plateau de tournage : fond, brouillard, éclairage trois points et carte d'environnement
 * calculée sur le dégradé du fond. `still` fige les ombres d'un décor fixe, `reach` est la portée de l'occlusion de contact.
 */
export function stage({ top = '#0d3a44', mid = '#0a2a33', bottom = '#04141a', fog = 0.03, noise = 0.8, key = '#fff1da', keyPower = 3, rimLight = '#5fd8ff', rimPower = 3, ambient = 0.5, keyPos = [5, 8, 6], sun, sunColor, noiseScale = 3, shadow = 10, still = false, reach = 0.8, clouds = 0, exposure = 0.85 }) {
  const scene = new THREE.Scene();
  scene.add(gradientSky(top, mid, bottom, { noise, clouds, sun, sunColor, scale: noiseScale }));
  scene.fog = new THREE.FogExp2(mid, fog);
  const k = new THREE.DirectionalLight(key, keyPower); k.position.set(...keyPos); scene.add(k, k.target);
  if (shadow) {
    k.castShadow = true; k.shadow.mapSize.setScalar(still ? 4096 : 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03 * Math.max(1, shadow / 22);
    k.position.setLength(Math.max(k.position.length(), shadow * 1.5));
    Object.assign(k.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.5, far: Math.max(80, shadow * 3.2) }); k.shadow.radius = 3;
    k.shadow.autoUpdate = !still; k.shadow.needsUpdate = true;
  }
  const back = new THREE.DirectionalLight(rimLight, rimPower); back.position.set(-6, 3, -7); scene.add(back);
  scene.add(new THREE.HemisphereLight(top, bottom, ambient * 2));
  scene.userData.envSpec = { top, mid, bottom, key, rimLight }; Object.assign(scene.userData, { exposure, reach, key: k, keyPos: V(...keyPos), still });
  return scene;
}

/** Remplace les reflets de studio par une photo à 360° du vrai décor, prise au point `probe` ; les objets transparents n'y figurent pas. */
export function captureReflections(renderer, scene) {
  const hidden = [], target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(0.05, 200, target), pmrem = new THREE.PMREMGenerator(renderer);
  scene.traverseVisible((o) => { if (o.material?.transparent) hidden.push(o); }); hidden.forEach((o) => { o.visible = false; });
  eye.position.copy(scene.userData.probe); eye.update(renderer, scene); hidden.forEach((o) => { o.visible = true; });
  scene.userData.studio.dispose(); scene.environment = pmrem.fromCubemap(target.texture).texture; pmrem.dispose(); target.dispose();
}

/** Carte d'environnement : dégradé du plateau et deux boîtes à lumière pour les reflets. */
export function bakeEnvironment(renderer, scene) {
  const { top, mid, bottom, key, rimLight } = scene.userData.envSpec, s = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b,c;varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(mix(b,y>0.?a:c,smoothstep(0.,.7,abs(y)))*1.3+.03,1.);}' }));
  s.add(sky);
  const box = (c, p, w, x, y, z) => { const b = add(s, new THREE.PlaneGeometry(w, w * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide }), x, y, z); b.lookAt(0, 0, 0); };
  box(key, 7, 7, 6, 9, 5); box(rimLight, 4, 6, -9, 3, -7); box('#ffffff', 1.5, 5, 0, 12, -3);
  const pmrem = new THREE.PMREMGenerator(renderer), rt = pmrem.fromScene(s, 0.03);
  pmrem.dispose(); scene.environment = rt.texture; scene.environmentIntensity = 0.55; scene.userData.studio = rt;
}

/** Les objets opaques projettent et reçoivent des ombres ; un corps qui ondule n'en reçoit pas, son ombre propre serait décalée. */
export function castShadows(scene) {
  scene.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.side === THREE.BackSide || !o.material.isMeshStandardMaterial) return;
    o.castShadow = true; o.receiveShadow = !o.material.defines?.F_SWIM;
  });
}

/** Fait apparaître ou disparaître un objet selon le poids lissé d'une sous-phase. */
export function reveal(object, weight, full = 1) {
  object.visible = weight > 0.01;
  if (object.visible) object.scale.setScalar(full * (0.001 + 0.999 * smooth(0, 1, weight)));
}

/** N'affiche que la zone du décor correspondant à la sous-phase (les zones sont éloignées les unes des autres). */
export function showZone(zones, id) {
  zones.forEach(([object, ...ids]) => { object.visible = ids.includes(id); });
}
