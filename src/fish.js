import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp01, smooth, mix, profile, loft, spline, NOISE, NOISE_MAP, TIME } from './kit.js';

/*
 * Repère du corps : museau en z = +0,5, base de la caudale en z = −0,5 (longueur standard = 1), dos vers +y.
 * `s` parcourt le corps du museau (0) à la caudale (1) ; `eta` va du ventre (−1) au dos (+1).
 * Profils : [s, valeur]. Nageoires : `length` et `angle` (degrés, vers l'arrière) le long de la base.
 */
const SPECIES = {
  carpe: {
    top: [[0, -0.04], [0.004, -0.024], [0.015, -0.004], [0.05, 0.028], [0.1, 0.06], [0.18, 0.106], [0.26, 0.143], [0.36, 0.172], [0.44, 0.176], [0.6, 0.151], [0.75, 0.107], [0.88, 0.069], [0.96, 0.062], [1, 0.068]],
    bottom: [[0, -0.04], [0.004, -0.053], [0.015, -0.066], [0.05, -0.083], [0.12, -0.105], [0.22, -0.137], [0.35, -0.157], [0.5, -0.155], [0.65, -0.131], [0.78, -0.094], [0.88, -0.068], [0.96, -0.061], [1, -0.067]],
    width: [[0, 0.004], [0.004, 0.018], [0.015, 0.03], [0.05, 0.046], [0.12, 0.067], [0.2, 0.082], [0.3, 0.101], [0.42, 0.1], [0.6, 0.078], [0.78, 0.04], [0.9, 0.021], [1, 0.009]],
    gill: 0.262, scales: { along: 36, rows: 6, contrast: 1 }, eye: { s: 0.108, eta: 0.36, radius: 0.0185, iris: '#a8792c' },
    mouth: { s: 0.05, front: -0.043, corner: -0.066, lip: 0.0068, color: '#a07a45' }, barbels: [[0.018, 0.034], [0.05, 0.066]],
    back: '#4a3d1c', flank: '#b98633', belly: '#e6cf93', head: '#75602c', spot: 0,
    fins: {
      dorsal: { base: [0.45, 0.82], length: [[0, 0.1], [0.08, 0.135], [0.2, 0.108], [0.4, 0.078], [1, 0.062]], angle: [38, 62], rays: 21, color: '#5b4c2c', spine: true },
      anal: { base: [0.755, 0.835], length: [[0, 0.09], [0.18, 0.125], [0.6, 0.085], [1, 0.06]], angle: [38, 62], rays: 7, color: '#a4552c', spine: true },
      caudal: { outer: 0.27, middle: 0.145, spread: 36, rays: 19, color: '#7d5730', lower: '#b0572a' },
      pectoral: { s: 0.275, eta: -0.66, length: 0.17, rays: 15, color: '#a8683a' }, pelvic: { s: 0.47, eta: -0.88, length: 0.14, rays: 9, color: '#b0592e' },
    },
  },
  carassin: {
    top: [[0, -0.022], [0.004, -0.007], [0.015, 0.012], [0.05, 0.046], [0.1, 0.088], [0.18, 0.146], [0.28, 0.197], [0.38, 0.222], [0.48, 0.222], [0.62, 0.188], [0.76, 0.127], [0.87, 0.078], [0.95, 0.067], [1, 0.073]],
    bottom: [[0, -0.022], [0.004, -0.036], [0.015, -0.053], [0.05, -0.08], [0.12, -0.123], [0.22, -0.172], [0.35, -0.205], [0.5, -0.205], [0.64, -0.174], [0.77, -0.113], [0.87, -0.073], [0.95, -0.064], [1, -0.071]],
    width: [[0, 0.004], [0.004, 0.016], [0.015, 0.027], [0.05, 0.044], [0.12, 0.065], [0.2, 0.08], [0.32, 0.089], [0.44, 0.087], [0.6, 0.067], [0.78, 0.038], [0.9, 0.022], [1, 0.009]],
    gill: 0.272, scales: { along: 33, rows: 7, contrast: 0.7 }, eye: { s: 0.09, eta: 0.26, radius: 0.0235, iris: '#c08a2c' },
    mouth: { s: 0.036, front: -0.02, corner: -0.05, lip: 0.005, color: '#a87c36' }, barbels: [],
    back: '#57431a', flank: '#c8922a', belly: '#edd28c', head: '#8d6c2a', spot: 0.75,
    fins: {
      dorsal: { base: [0.44, 0.81], length: [[0, 0.085], [0.12, 0.122], [0.45, 0.142], [0.75, 0.13], [1, 0.085]], angle: [36, 58], rays: 19, color: '#6b4a22', spine: true },
      anal: { base: [0.735, 0.83], length: [[0, 0.085], [0.3, 0.118], [0.7, 0.105], [1, 0.07]], angle: [34, 60], rays: 8, color: '#a04c26', spine: true },
      caudal: { outer: 0.225, middle: 0.16, spread: 35, rays: 19, color: '#7f5426', lower: '#8f5426' },
      pectoral: { s: 0.285, eta: -0.6, length: 0.15, rays: 15, color: '#b0682f' }, pelvic: { s: 0.45, eta: -0.9, length: 0.15, rays: 9, color: '#a94e27' },
    },
  },
  tanche: {
    top: [[0, -0.03], [0.004, -0.015], [0.015, 0.002], [0.05, 0.027], [0.1, 0.053], [0.2, 0.092], [0.3, 0.119], [0.42, 0.133], [0.55, 0.125], [0.7, 0.101], [0.84, 0.08], [0.94, 0.075], [1, 0.079]],
    bottom: [[0, -0.03], [0.004, -0.042], [0.015, -0.054], [0.05, -0.07], [0.12, -0.092], [0.22, -0.116], [0.36, -0.134], [0.5, -0.134], [0.65, -0.112], [0.8, -0.081], [0.92, -0.071], [1, -0.076]],
    width: [[0, 0.004], [0.004, 0.018], [0.015, 0.03], [0.05, 0.045], [0.12, 0.063], [0.2, 0.076], [0.32, 0.084], [0.44, 0.083], [0.6, 0.068], [0.78, 0.045], [0.9, 0.028], [1, 0.012]],
    gill: 0.258, scales: { along: 105, rows: 27, contrast: 0.45 }, eye: { s: 0.098, eta: 0.3, radius: 0.0155, iris: '#c8421a' },
    mouth: { s: 0.036, front: -0.032, corner: -0.052, lip: 0.0066, color: '#6e6230' }, barbels: [[0.036, 0.026]],
    back: '#2a2a12', flank: '#7a6726', belly: '#c79a4c', head: '#51491f', spot: 0,
    fins: {
      dorsal: { base: [0.52, 0.66], length: [[0, 0.11], [0.2, 0.158], [0.5, 0.172], [0.8, 0.15], [1, 0.11]], angle: [22, 62], rays: 11, color: '#34301c' },
      anal: { base: [0.71, 0.815], length: [[0, 0.09], [0.25, 0.135], [0.6, 0.138], [1, 0.09]], angle: [22, 62], rays: 9, color: '#37301d' },
      caudal: { outer: 0.185, middle: 0.176, spread: 30, rays: 19, color: '#37321d', lower: '#37321d' },
      pectoral: { s: 0.272, eta: -0.64, length: 0.165, rays: 16, color: '#453a20' }, pelvic: { s: 0.5, eta: -0.88, length: 0.165, rays: 10, color: '#40341e' },
    },
  },
};

// ---------- Silhouette ----------

/** Bord libre de l'opercule : convexe vers l'arrière, il s'avance sous la gorge. */
const gillEdge = (gill, eta) => gill - 0.055 * (eta + 0.08) ** 2 - 0.05 * smooth(-0.6, -1, eta);

/** Surface du corps : point pour (s, angle), l'angle partant du dos. */
function anatomy(spec) {
  const [top, bottom, width] = [spec.top, spec.bottom, spec.width].map(profile);
  const point = (s, angle) => {
    const eta = Math.cos(angle), t = top(s), b = bottom(s), behind = s - gillEdge(spec.gill, eta);
    const flap = 0.006 * smooth(-0.11, -0.012, behind) * (1 - smooth(-0.004, 0.005, behind)) * smooth(0.75, 0.35, eta);
    const x = (width(s) * (1 - 0.13 * eta) + flap) * Math.abs(Math.sin(angle)) ** 0.88 * Math.sign(Math.sin(angle));
    return V(x, (t + b) / 2 + eta * (t - b) / 2, 0.5 - s);
  };
  const normal = (s, angle) => point(s, angle + 0.02).sub(point(s, angle - 0.02)).cross(point(s + 0.004, angle).sub(point(s - 0.004, angle))).normalize();
  return { top, bottom, width, point, normal };
}

/** Peau : l'attribut `skin` porte (s, eta, colonne d'écaille, rang d'écaille), le rang 0 étant la ligne latérale. */
function bodyGeometry(spec, body, segments = 220, radial = 72) {
  const pos = [], uv = [], skin = [], idx = [], half = radial / 2, row = 0.5 * (body.top(0.44) - body.bottom(0.44)) * 1.12 / spec.scales.rows, depth = body.top(0.44) - body.bottom(0.44);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, s = u * (0.35 + 0.65 * u), ring = Array.from({ length: half + 1 }, (_, j) => body.point(s, j / half * Math.PI));
    const arc = ring.map(() => 0); for (let j = 1; j <= half; j++) arc[j] = arc[j - 1] + ring[j].distanceTo(ring[j - 1]);
    const shrink = Math.max(0.42, ((body.top(s) - body.bottom(s)) / depth) ** 0.75), middle = arc[half / 2];
    for (let j = 0; j <= radial; j++) {
      const k = j <= half ? j : radial - j, p = ring[k];
      pos.push(j <= half ? p.x : -p.x, p.y, p.z); uv.push(s, j / radial); skin.push(s, Math.cos(k / half * Math.PI), s * spec.scales.along / (1 - spec.gill), (middle - arc[k]) / (row * shrink));
      if (i < segments && j < radial) { const n = i * (radial + 1) + j, m = n + radial + 1; idx.push(n, n + 1, m, m, n + 1, m + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); [['position', pos, 3], ['uv', uv, 2], ['skin', skin, 4]].forEach(([n, a, size]) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, size)));
  g.setIndex(idx); g.computeVertexNormals(); outward(g); weldSeam(g, segments, radial); return g;
}

/** Oriente les faces vers l'extérieur, d'après une normale prise sur le flanc. */
function outward(g) {
  const p = g.attributes.position, n = g.attributes.normal, i = Array.from({ length: p.count }, (_, k) => k).reduce((a, b) => (p.getX(b) > p.getX(a) ? b : a), 0);
  if (n.getX(i) > 0) return;
  const idx = g.index.array; for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  g.computeVertexNormals();
}
function weldSeam(g, segments, radial) {
  const n = g.attributes.normal, a = V(0, 0, 0), b = V(0, 0, 0);
  for (let i = 0; i <= segments; i++) { const first = i * (radial + 1), last = first + radial; a.fromBufferAttribute(n, first).add(b.fromBufferAttribute(n, last)).normalize(); [first, last].forEach((k) => n.setXYZ(k, a.x, a.y, a.z)); }
}

// ---------- Nageoires ----------

/**
 * Voile d'une nageoire : pour chaque rayon u, `ray(u)` donne { root, dir, bend, length }.
 * L'attribut `fin` porte (u, avancée sur le rayon, nombre de rayons, souplesse).
 */
function finGeometry(ray, rays, color, flex, colorEnd = color) {
  const nu = rays * 3, nv = 14, pos = [], uv = [], fin = [], col = [], idx = [], [c0, c1] = [new THREE.Color(color), new THREE.Color(colorEnd)], c = new THREE.Color();
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, { root, dir, bend, length } = ray(u); c.copy(c0).lerp(c1, smooth(0.35, 0.75, u));
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, p = root.clone().addScaledVector(dir, v * length).addScaledVector(bend, v * v * length);
      pos.push(p.x, p.y, p.z); uv.push(u, v); fin.push(u, v, rays, flex); col.push(c.r, c.g, c.b);
      if (i < nu && j < nv) { const n = i * (nv + 1) + j; idx.push(n, n + 1, n + nv + 1, n + nv + 1, n + 1, n + nv + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); [['position', pos, 3], ['uv', uv, 2], ['fin', fin, 4], ['color', col, 3]].forEach(([n, a, size]) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, size)));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Nageoire impaire (dorsale ou anale) : base posée sur le profil, rayons couchés vers l'arrière. */
function medianFin(body, { base, length, angle, rays, color }, side) {
  const reach = profile(length), edge = side > 0 ? body.top : body.bottom;
  return finGeometry((u) => {
    const s = mix(base[0], base[1], u), a = mix(angle[0], angle[1], u) * Math.PI / 180;
    return { root: V(0, edge(s) - side * 0.008, 0.5 - s), dir: V(0, side * Math.cos(a), -Math.sin(a)), bend: V(0, -side * 0.12, -0.12), length: reach(u) + 0.008 };
  }, rays, color, 0.35);
}

/** Caudale : fourchue, peu échancrée ou carrée selon l'écart entre rayons externes et médians. */
function caudalFin(body, { outer, middle, spread, rays, color, lower }) {
  return finGeometry((u) => {
    const w = 1 - 2 * u, a = w * spread * Math.PI / 180, y = mix(body.bottom(0.985), body.top(0.985), 1 - u) * 0.92;
    const length = mix(middle, outer, Math.abs(w) ** 1.35) * (1 - 0.42 * smooth(0.93, 1, Math.abs(w)));
    return { root: V(0, y, -0.478), dir: V(0, Math.sin(a), -Math.cos(a)), bend: V(0, -Math.sin(a) * 0.12, 0), length };
  }, rays, color, 1, lower);
}

/** Nageoire paire : éventail arrondi, écarté du corps et incliné vers le bas. */
function pairedFin(body, { s, eta, length, rays, color }, side, splay, drop) {
  const angle = side * Math.acos(eta), root = body.point(s, angle), n = body.normal(s, angle); if (n.x * side < 0) n.negate();
  const back = V(side * splay, -drop, -1).normalize(), fan = V(side * 0.35, -0.9, 0.25).addScaledVector(back, -V(side * 0.35, -0.9, 0.25).dot(back)).normalize();
  return finGeometry((u) => {
    const w = mix(-0.32, 0.62, u);
    return { root: root.clone().addScaledVector(n, -0.004).addScaledVector(fan, (u - 0.5) * 0.034), dir: back.clone().multiplyScalar(Math.cos(w)).addScaledVector(fan, Math.sin(w)), bend: V(side * 0.05, -0.02, -0.08), length: length * (0.62 + 0.38 * Math.sin(Math.PI * (0.2 + u * 0.68))) };
  }, rays, color, 0.7);
}

// ---------- Tête ----------

const painted = (geometry, color) => { const c = new THREE.Color(color), n = geometry.attributes.position.count; geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); return geometry; };
const cord = (points, radius) => loft(spline(...points), radius, radius, 26, 9, V(0.31, 0.9, 0.3));

/** Œil : dôme cornéen, pupille, liseré doré et iris assombri vers le haut. */
function eyeGeometry(body, { s, eta, radius, iris }, side) {
  const angle = side * Math.acos(eta), n = body.normal(s, angle); if (n.x * side < 0) n.negate();
  const rings = new THREE.RingGeometry(0.0001, 1, 48, 24);
  const p = rings.attributes.position, colors = [], tint = new THREE.Color(iris), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); p.setZ(i, 0.5 * Math.sqrt(Math.max(0, 1 - r * r * 0.98)));
    const fibre = 0.85 + 0.15 * Math.sin(Math.atan2(y, x) * 23 + r * 9);
    if (r < 0.46) c.set('#020202'); else c.copy(tint).multiplyScalar((r < 0.53 ? 1.5 : fibre * mix(1.1, 0.35, smooth(0.6, 1, r))) * mix(1, 0.4, smooth(0.1, 0.9, y)));
    colors.push(c.r, c.g, c.b);
  }
  rings.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); rings.computeVertexNormals();
  const place = new THREE.Matrix4().compose(body.point(s, angle).addScaledVector(n, -radius * 0.2), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), V(radius, radius, radius));
  return { globe: rings.applyMatrix4(place), lid: new THREE.TorusGeometry(1.02, 0.1, 10, 44).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.07)).applyMatrix4(place) };
}

/** Lèvres protractiles, fente buccale, narines et barbillons. */
function fleshGeometry(spec, body) {
  const { s, front, corner, lip, color } = spec.mouth, x = body.width(s) * 0.9, dark = '#1a0f0a', parts = [];
  const arc = (lift, out) => [[-x, corner, 0.5 - s], [-x * 0.74, mix(corner, front, 0.55) + lift * 0.8, 0.5 - s * 0.36 + out * 0.6], [0, front + lift, 0.5 + 0.0015 + out], [x * 0.74, mix(corner, front, 0.55) + lift * 0.8, 0.5 - s * 0.36 + out * 0.6], [x, corner, 0.5 - s]];
  const plump = (scale) => (t) => lip * scale * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.7);
  parts.push(painted(cord(arc(lip * 0.85, 0.002), plump(1)), color), painted(cord(arc(-lip * 0.85, -0.0035), plump(0.95)), color), painted(cord(arc(0, 0.0005), plump(0.5)), dark));
  [-1, 1].forEach((side) => {
    [[0.06, 0.54, 0.0034], [0.067, 0.52, 0.0026]].forEach(([at, eta, r]) => { const a = side * Math.acos(eta), n = body.normal(at, a); if (n.x * side < 0) n.negate(); parts.push(painted(new THREE.SphereGeometry(r, 12, 8).applyMatrix4(new THREE.Matrix4().compose(body.point(at, a), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), V(1.2, 0.8, 0.35))), dark)); });
    spec.barbels.forEach(([at, length], i) => {
      const root = V(side * body.width(at) * 0.94, mix(front, corner, clamp01(at / s)) + (i || spec.barbels.length === 1 ? -0.002 : lip * 1.5), 0.5 - at);
      const tip = (f, dx, dy, dz) => root.clone().add(V(side * dx, dy, dz).multiplyScalar(length * f));
      parts.push(painted(cord([root.clone(), tip(0.4, 0.75, -0.25, 0.35), tip(0.75, 0.7, -0.75, 0.2), tip(1, 0.6, -1, -0.15)], (t) => mix(0.0036, 0.0011, t)), new THREE.Color(color).multiplyScalar(0.8)));
    });
  });
  return parts;
}

/** Premier rayon osseux, épais et denticulé vers l'arrière, des dorsales et anales de carpe et de carassin. */
function spineGeometry(body, { base, length, angle }, side) {
  const a = angle[0] * Math.PI / 180, s = base[0] + 0.012, root = V(0, (side > 0 ? body.top : body.bottom)(s) - side * 0.006, 0.5 - s), reach = profile(length)(0.07) * 0.93, dir = V(0, side * Math.cos(a), -Math.sin(a));
  const at = (v) => root.clone().addScaledVector(dir, v * reach).add(V(0, -side * 0.12 * v * v * reach, -0.12 * v * v * reach));
  const teeth = Array.from({ length: 14 }, (_, i) => new THREE.ConeGeometry(0.0014, 0.0055, 5).rotateX(-side * 1.1 - Math.PI / 2).translate(...at(0.35 + i * 0.044).add(V(0, 0, -0.0032)).toArray()));
  return [cord([at(0), at(0.35), at(0.7), at(1)], (t) => mix(0.0042, 0.0012, t)), ...teeth];
}

// ---------- Matières ----------

const SWIM = /* glsl */`uniform float uT;uniform vec4 uSwim;
float sway(float z){float s=.5-z;return uSwim.x*(.02+.16*s-.16*s*s+max(0.,s-.15)*max(0.,s-.15)*.95)*sin(uT*uSwim.y-s*5.6+uSwim.z);}`;

/** Corps d'une nage ondulante commune à toutes les pièces : amplitude croissante du museau à la queue. */
function swimming(material, { vertex = '', fragment = '', color = '', normal = '', emissive = '', uniforms = {}, key }) {
  const m = material; m.defines = { ...m.defines, F_SWIM: 1 }; m.userData.uniforms = uniforms;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uT: TIME, uN: NOISE_MAP }, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${SWIM}\nvarying vec3 vAt,vWorldAt;${vertex.split('//')[0]}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal.z-=(sway(position.z+.004)-sway(position.z-.004))/.008*objectNormal.x;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt=position;transformed.x+=sway(position.z);${vertex.split('//')[1] ?? ''}\nvWorldAt=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT;uniform mat3 normalMatrix;varying vec3 vAt,vWorldAt;${NOISE}${fragment}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.75,1.,.95)*caus(vWorldAt.xz*.55+vWorldAt.y*.12,uT)*.3*smoothstep(-.35,.6,normalize(vNormal).y);`);
  };
  m.customProgramCacheKey = () => `poisson-${key}`; return m;
}

/** Peau écailleuse : écailles cycloïdes imbriquées, l'antérieure recouvrant la suivante. */
function skinMaterial(spec, swim, character) {
  const tint = (c) => ({ value: new THREE.Color(c).offsetHSL(character.hue, character.vivid, character.light) });
  return swimming(new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.22 }), {
    key: 'peau', uniforms: { uSwim: swim, cBack: tint(spec.back), cFlank: tint(spec.flank), cBelly: tint(spec.belly), cHead: tint(spec.head), uGill: { value: spec.gill }, uScale: { value: spec.scales.contrast }, uSpot: { value: spec.spot } },
    vertex: 'attribute vec4 skin;varying vec4 vSkin;uniform float uGill;//vSkin=skin;{float g=(skin.x-uGill+.035)/.03;transformed.x+=sign(position.x)*.0035*(.5+.5*sin(uT*2.4+uSwim.z))*exp(-g*g)*smoothstep(.7,.2,abs(skin.y));}',
    fragment: /* glsl */`varying vec4 vSkin;uniform vec3 cBack,cFlank,cBelly,cHead;uniform float uGill,uScale,uSpot;
// x : distance au bord libre ; y : écart au milieu du rang ; zw : identité de l'écaille.
vec4 scaleAt(vec2 q){float j=floor(q.y);vec4 best=vec4(1.,0.,1e5,0.);
for(int k=0;k<2;k++){float r=j+float(k),dy=q.y-r,o=.5*mod(r,2.),h=.8*sqrt(max(0.,1.-dy*dy)),c=ceil(q.x-o-h)+o;
if(c<best.z&&q.x>=c-h){float rim=q.x>c?1.-length(vec2((q.x-c)/.8,dy)):1.-abs(dy);best=vec4(rim,dy,c,r);}}return best;}
float scaleHeight(vec2 q){float r=scaleAt(q).x;return smoothstep(0.,.13,r)*(1.-.6*r);}
float edgeOf(float eta){return uGill-.055*(eta+.08)*(eta+.08)-.05*smoothstep(-.6,-1.,eta);}`,
    color: /* glsl */`float along=vSkin.x,eta=vSkin.y,behind=along-edgeOf(eta);vec2 sq=vSkin.zw;vec4 sc=scaleAt(sq);
float seen=1.-smoothstep(.3,.95,length(fwidth(sq))),scaled=smoothstep(.0,.006,behind);
float chance=fract(sin(dot(sc.zw,vec2(12.98,78.23)))*4375.85),blotch=fbm(vAt*vec3(9.,9.,7.)+3.);
vec3 hue=mix(cFlank,cBack,smoothstep(.15,.92,eta+(blotch-.5)*.45));hue=mix(hue,cBelly,smoothstep(-.3,-.88,eta+(blotch-.5)*.25));
float exposed=sq.x-sc.z;float marks=mix(.42,1.12,smoothstep(.0,.2,sc.x))*mix(1.,.6,smoothstep(.15,-.45,exposed)*smoothstep(-.9,.1,eta));
marks*=.86+.28*chance;if(abs(sc.w)<.5)marks*=1.-.6*smoothstep(.17,.07,abs(sc.y))*smoothstep(.55,.2,abs(exposed-.05));
vec3 scales=hue*mix(1.,marks,uScale*seen);
vec3 face=mix(mix(cHead,cBack,smoothstep(.35,.95,eta)),mix(cBelly,cHead,.25),smoothstep(-.35,-.85,eta));
float cheek=smoothstep(.105,.02,length(vec2((behind+.05)*1.1,(eta+.05)*.1)));face=mix(face,cFlank*1.12,cheek*.55);
face*=.8+.4*fbm(vec3(along*70.,eta*9.,sign(vAt.x)*3.));
float pre=along-(uGill-.082-.05*smoothstep(-.1,-.8,eta)-.012*eta*eta),groove=smoothstep(.0045,.0005,abs(behind))*smoothstep(.62,.45,eta),fold=smoothstep(.013,.0,abs(pre))*smoothstep(.4,.2,eta)*smoothstep(-.85,-.6,eta);
face*=1.-.32*fold;vec3 body3=mix(face,scales,scaled);body3*=1.-.75*groove;
body3*=1.-uSpot*.8*smoothstep(1.,.45,length(vec2((along-.925)/.035,eta/.5)));diffuseColor.rgb*=body3;`,
    normal: /* glsl */`{vec3 T=normalMatrix*vec3(0.,0.,-1.),B=normalMatrix*vec3(0.,1.,0.);T=normalize(T-dot(T,normal)*normal);B=normalize(B-dot(B,normal)*normal);
float e=.05,h0=scaleHeight(sq),ga=(scaleHeight(sq+vec2(e,0.))-h0)/e,gb=(scaleHeight(sq+vec2(0.,e))-h0)/e;
vec2 tilt=clamp(vec2(ga,gb),-4.,4.)*.11*seen*scaled*(.45+.55*uScale)+(vec2(chance,fract(chance*7.3))-.5)*.2*seen*scaled*uScale;
float r0=fbm(vAt*46.),head=1.-scaled;tilt+=head*vec2(fbm(vAt*46.+vec3(0.,0.,-.12))-r0,fbm(vAt*46.+vec3(0.,.12,0.))-r0)*.9;
tilt.x-=.9*groove*sign(behind)*-1.+.5*fold*sign(pre)*-1.;normal=normalize(normal-T*tilt.x-B*tilt.y);}`,
  });
}

/** Voile de nageoire : rayons mous segmentés, ramifiés deux fois, reliés par une membrane translucide. */
function finMaterial(swim) {
  return swimming(new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, roughness: 0.55, clearcoat: 0.08, depthWrite: true }), {
    key: 'nageoire', uniforms: { uSwim: swim },
    vertex: 'attribute vec4 fin;varying vec4 vFin;//vFin=fin;transformed.x+=sin(uT*3.1+fin.x*3.4-fin.y*1.6+uSwim.z+position.z*7.)*.022*fin.w*fin.y*fin.y;',
    fragment: /* glsl */`varying vec4 vFin;
float strand(float r,float width){return 1.-smoothstep(width,width+.22,abs(fract(r)-.5)*2.);}
float branches(float r,float v){float a=strand(r,.3),b=strand(r*2.+.5,.34),c=strand(r*4.+.5,.4);return mix(mix(a,b,smoothstep(.36,.48,v)),c,smoothstep(.7,.82,v));}`,
    color: /* glsl */`float r=vFin.x*vFin.z,v=vFin.y;float ragged=1.-.05*vn(vec3(r*1.7,3.,1.))-.016*(1.-strand(r,.35));if(v>ragged)discard;
float bone=branches(r,v),fine=1.-smoothstep(.25,.8,fwidth(r)*2.);bone=mix(.5,bone,fine);
diffuseColor.rgb*=mix(1.25,.62,bone)*(.9+.16*sin(v*150.)*bone*fine)*mix(.75,1.1,v);diffuseColor.a=mix(mix(.82,.5,smoothstep(.1,.9,v)),.97,bone*mix(1.,.65,v));diffuseColor.a=mix(1.,diffuseColor.a,smoothstep(.0,.14,v));`,
    normal: /* glsl */`{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 across=dx*dFdy(r)-dy*dFdx(r);float len=length(across);if(len>1e-9){across/=len;across-=dot(across,normal)*normal;normal=normalize(normal+across*(fract(r)-.5)*bone*fine*1.1);}}`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(1.-bone)*.1;',
  });
}

// ---------- Assemblage ----------

const cache = new Map();
/** Géométries d'une espèce, construites une fois puis partagées entre individus. */
function geometriesOf(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const spec = SPECIES[kind], body = anatomy(spec), { dorsal, anal, caudal, pectoral, pelvic } = spec.fins, eyes = [-1, 1].map((side) => eyeGeometry(body, spec.eye, side));
  const spines = [[dorsal, 1], [anal, -1]].filter(([f]) => f.spine).flatMap(([f, side]) => spineGeometry(body, f, side).map((g) => painted(g, new THREE.Color(f.color).multiplyScalar(0.8))));
  const built = {
    skin: bodyGeometry(spec, body),
    fins: mergeGeometries([medianFin(body, dorsal, 1), medianFin(body, anal, -1), caudalFin(body, caudal), ...[-1, 1].flatMap((side) => [pairedFin(body, pectoral, side, 0.62, 0.3), pairedFin(body, pelvic, side, 0.28, 0.62)])]),
    eyes: mergeGeometries(eyes.map((e) => e.globe)),
    flesh: mergeGeometries([...fleshGeometry(spec, body), ...eyes.map((e) => painted(e.lid, new THREE.Color(spec.head).multiplyScalar(0.95))), ...spines]),
  };
  cache.set(kind, built); return built;
}

let individuals = 0;
/** Traits d'un individu, tirés de son numéro : nuance, éclat, clarté, embonpoint. Deux poissons d'une même espèce ne sont jamais identiques. */
export function characterOf(number) {
  const trait = (k) => ((number * k) % 1) * 2 - 1;
  return { hue: trait(0.618) * 0.022, vivid: trait(0.414) * 0.12, light: trait(0.732) * 0.045, girth: 1 + trait(0.236) * 0.09, depth: 1 + trait(0.545) * 0.06 };
}

/** Poisson de l'espèce demandée (`carpe`, `carassin`, `tanche`), de longueur standard `length`, tête vers +z. */
export function fish(kind, length = 2) {
  const spec = SPECIES[kind], parts = geometriesOf(kind), g = new THREE.Group(), number = individuals++, character = characterOf(number), swim = { value: new THREE.Vector4(0.42, 4.2, number * 2.4, 0) };
  const solid = (key, o) => swimming(new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o }), { key, uniforms: { uSwim: swim } });
  g.add(
    new THREE.Mesh(parts.skin, skinMaterial(spec, swim, character)),
    new THREE.Mesh(parts.flesh, solid('chair', { roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide })),
    new THREE.Mesh(parts.eyes, solid('oeil', { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 })),
    new THREE.Mesh(parts.fins, finMaterial(swim)),
  );
  g.traverse((o) => { o.castShadow = true; }); g.scale.set(length * character.girth, length * character.depth, length); return g;
}
export { SPECIES };
