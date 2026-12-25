import * as THREE from 'three';
import { grain, V, mat, stage, add, group, instances, animateInstances, random, tube, motes, heroDrop, blob, mix, smooth, stream } from '../kit.js';

/** Lit de sable iAVs à l'échelle du pore : marée, microfaune, minéralisation, phosphore et potassium. */
export function sable() {
  const scene = stage({ top: '#b98a4c', mid: '#3c2a18', bottom: '#120c07', fog: 0.04, noise: 0.7, key: '#ffe2ae', keyPower: 3.8, rimLight: '#ffb45e', rimPower: 1.8, ambient: 0.5, exposure: 0.62 }), r = random(81);
  const spots = [];
  for (let tries = 0; spots.length < 330 && tries < 9000; tries++) {
    const s = r.between(0.7, 1.75), p = V(r.around(11), r.around(7), r.between(-9, 2.2));
    if (Math.hypot(p.x, p.y * 1.1, p.z - 1) < 2.5 + s * 0.5 || (p.z > -0.5 && Math.hypot(p.x, p.y * 1.15) < 3.3 + s * 0.6)) continue;
    if (spots.every((q) => q.p.distanceTo(p) > (q.s + s) * 0.72)) spots.push({ p, s });
  }
  [3, 8, 14].forEach((seed, k) => {
    const mine = spots.filter((_, i) => i % 3 === k);
    scene.add(instances(grain(seed), mat({ color: '#ffffff', color2: '#fff1d8', freq: 1.1, bump: 0.16, mixSharp: 0.5, rough: 0.3, coat: 0.9, rim: 0.5, rimPow: 1.7, rimColor: '#e8a860', glow: '#6b3d16', glowPower: 0.16, env: 1.5 }), mine.length, (d, i) => { d.position.copy(mine[i].p); d.scale.setScalar(mine[i].s); d.rotation.set(r() * 6, r() * 6, r() * 6); return ['#e6c896', '#d9b27a', '#f3e6cc', '#d8a98a', '#dcd6cc', '#c98f5a'][Math.floor(r() * 6)]; }));
  });
  const water = add(scene, new THREE.BoxGeometry(70, 14, 40), mat({ color: '#2f9fb0', opacity: 0.3, rough: 0.04, coat: 1, rim: 0.12, side: THREE.DoubleSide, wobble: 0.05 }), 0, -7, -3);
  const meniscus = add(scene, new THREE.PlaneGeometry(70, 40, 120, 70).rotateX(-Math.PI / 2), mat({ color: '#8fe6ea', opacity: 0.34, rough: 0.03, coat: 1, bump: 1, freq: 1.5, wobble: 0.12, wobbleFreq: 1, side: THREE.DoubleSide, env: 2 }), 0, 0, -3);
  scene.add(motes({ count: 700, box: [20, 13, 10], size: 0.035, color: '#ffe8c2', speed: [0.05, -0.15, 0], opacity: 0.55 }));
  const life = group(scene);
  const surfaceSpot = () => { const { p, s } = spots[Math.floor(r() * spots.length)], n = V(r.around(1), r.around(1), r() * 0.9 + 0.1).normalize(); return [p.clone().addScaledVector(n, s * 1.0), n]; };
  const up = V(0, 1, 0);
  const microbe = (geo, color, rim, n) => life.add(instances(geo, mat({ color, color2: new THREE.Color(color).multiplyScalar(0.5), freq: 5, rough: 0.35, coat: 0.6, rim: 0.8, rimColor: rim }), n, (d) => { const [q, normal] = surfaceSpot(); d.position.copy(q); d.quaternion.setFromUnitVectors(up, normal); d.rotateZ(1.4 + r.around(0.4)); d.scale.setScalar(r.between(0.7, 1.3)); }));
  microbe(new THREE.CapsuleGeometry(0.055, 0.2, 6, 12), '#58b56b', '#c4ffb8', 1700); microbe(new THREE.CapsuleGeometry(0.035, 0.13, 6, 10), '#d9674f', '#ffc4a8', 1500);
  const hypha = mat({ color: '#f0e4cc', rough: 0.4, rim: 0.9, rimColor: '#fff8e2', opacity: 0.92 });
  for (let i = 0; i < 26; i++) { let p = V(r.around(8), r.around(5), r.between(-3, 2)); const pts = [p.clone()], dir = V(r.around(1), r.around(1), r.around(0.4)).normalize(); for (let k = 0; k < 8; k++) { dir.add(V(r.around(0.6), r.around(0.6), r.around(0.3))).normalize(); p = p.clone().addScaledVector(dir, 1.1); p.z = Math.min(2.6, p.z); pts.push(p); } add(life, tube(pts, r.between(0.012, 0.028), 90, 8), hypha); }
  const ciliate = group(life); add(ciliate, blob(1, 5, 0.06, 1, 4), mat({ color: '#a8d8e8', opacity: 0.38, rough: 0.1, coat: 1, rim: 1.2, rimColor: '#d6f6ff', wobble: 0.05 })).scale.set(0.95, 0.48, 0.48);
  ciliate.add(instances(new THREE.CylinderGeometry(0.004, 0.009, 0.2, 4).translate(0, 0.1, 0), hypha, 420, (d) => { const n = V(r.around(1), r.around(1), r.around(1)).normalize(); d.position.set(n.x * 0.94, n.y * 0.47, n.z * 0.47); d.quaternion.setFromUnitVectors(up, V(n.x * 0.5, n.y * 2, n.z * 2).normalize()); }));
  ciliate.add(instances(new THREE.SphereGeometry(0.11, 14, 10), mat({ color: '#6fae6a', rough: 0.4, rim: 0.5 }), 12, (d) => { d.position.set(r.around(0.55), r.around(0.2), r.around(0.2)); d.scale.setScalar(r.between(0.5, 1.2)); }));

  const flocGroup = group(scene, 0, -0.2, 1.2);
  const floc = add(flocGroup, blob(1.35, 6, 0.42, 1.6, 9), mat({ color: '#8a6234', color2: '#3d2814', freq: 2, bump: 1.8, grain: 1, rough: 0.9, rim: 0.3, rimColor: '#ffce8a' }));
  flocGroup.add(instances(new THREE.CapsuleGeometry(0.07, 0.26, 6, 12), mat({ color: '#64c47a', color2: '#2c7a48', freq: 5, rough: 0.35, coat: 0.6, rim: 0.9, rimColor: '#c4ffb8' }), 170, (d) => { const n = V(r.around(1), r.around(1), r.around(1)).normalize(); d.position.copy(n).multiplyScalar(1.42); d.quaternion.setFromUnitVectors(up, n); d.rotateZ(1.3); }));
  const enzyme = instances(blob(0.075, 2, 0.35, 2, 5), mat({ color: '#ff7fb0', rough: 0.4, rim: 0.8, rimColor: '#ffc4dc', glow: '#8a1f4c', glowPower: 0.4 }), 60, () => {}); flocGroup.add(enzyme);
  const outward = (reach) => (u, i) => V(Math.sin(i * 2.4) * (1.2 + u * reach), Math.cos(i * 1.7) * (1.0 + u * reach * 0.6), 0.6 + u * 2.2 + Math.sin(i * 5) * 0.4);
  const released = [['NH4', 14, '#ffa63d'], ['PO4', 12, '#ffcf5a'], ['Ca', 8, '#5affa0']].map(([n, c, h], k) => stream(flocGroup, n, c, outward(4), { speed: 0.055, scale: 0.26, halo: h, seed: 3 + k }));
  const phosphate = stream(scene, 'PO4', 46, (u, i) => V(Math.sin(i * 2.4) * (0.5 + (i % 9) * 0.42), mix(-2.8, 3, u), 2 + Math.cos(i * 1.7) * 1.0), { speed: 0.05, scale: 0.34, halo: '#ffcf5a' });
  const potassium = stream(scene, 'K', 9, (u, i) => V(mix(-8, 8, u), Math.sin(i * 2 + u * 5) * 1.5, 2.2 + Math.cos(i) * 0.6), { speed: 0.09, scale: 0.55, halo: '#c08bff' });
  const drop = heroDrop(0.3); scene.add(drop);
  return {
    scene,
    shots: {
      maree: { path: [[-6, 4.6, 12, 0, 0, 0], [-2, 2, 11, 0, 0, 0], [2, 1.3, 10.6, 0, -0.2, 0]], fov: 44, aperture: 0.35 },
      jungle: { path: [[3.2, 1.8, 6.6, 0.6, 0.3, 1], [0.8, 1.0, 6.0, 0, 0.2, 1], [-2.6, 0.4, 5.6, 0, 0, 1]], fov: 42, aperture: 0.7 },
      mineralisation: { path: [[-4.4, 1.6, 7.6, 0, -0.1, 1.2], [-1.4, 0.8, 7.0, 0, -0.1, 1.2], [2.6, 0.8, 6.4, 0, 0, 1.2]], fov: 42, aperture: 0.5 },
      elements: { path: [[4.4, 1.6, 8.6, 0, 0, 1.4], [0, 0.6, 9.2, 0, 0, 1.4], [-3, 0, 8.4, 0, 0, 1.4]], fov: 42, aperture: 0.4 },
    },
    labels: {
      maree: [['Front d’eau', '≈ 150 L par cycle', V(2.6, 0.1, 2)], ['Pore', 'air aspiré au drainage', V(-0.6, 1.4, 1)]],
      jungle: [['Protozoaire cilié', 'broute les bactéries', ciliate], ['Hyphes', 'champignons saprophytes', V(2.2, 1.2, 1.4)]],
      mineralisation: [['Floc de boue', 'matière organique', V(-0.7, 0.8, 2)], ['Exoenzymes', 'protéases, phosphatases', V(1.4, 0.9, 2.4)]],
      elements: [['Phosphate', '× 3,2 en 3 semaines', V(-1.6, 1.3, 2.4)], ['Potassium', 'soluble, vite limitant', potassium.items[2].m]],
    },
    update({ t, p, id, w }) {
      const level = id === 'maree' ? mix(-5, 4.2, smooth(0.05, 0.45, p)) - smooth(0.6, 0.95, p) * 8 : 5.5;
      water.scale.y = 1; water.position.y += (level - 7 - water.position.y) * 0.05; meniscus.position.y = water.position.y + 7;
      ciliate.position.set(Math.sin(t * 0.35) * 1.3, 0.3 + Math.sin(t * 0.5) * 0.4, 2.1); ciliate.rotation.set(t * 0.8, 0, Math.cos(t * 0.35) * 0.4); ciliate.visible = w('jungle') > 0.1;
      const m = w('mineralisation'); flocGroup.visible = m > 0.02; flocGroup.scale.setScalar(Math.max(0.01, smooth(0, 1, m))); flocGroup.rotation.y = t * 0.06; floc.scale.setScalar(id === 'mineralisation' ? 1 - 0.18 * p : 0.82);
      animateInstances(enzyme, (d, i) => { const a = i * 2.4 + t * 0.25, b = i * 1.7, q = 1.55 + 0.18 * Math.sin(t * 2 + i); d.position.set(Math.cos(a) * Math.sin(b) * q, Math.cos(b) * q, Math.sin(a) * Math.sin(b) * q); d.rotation.set(t + i, t, 0); });
      released.forEach((s) => s.update(t)); phosphate.items.forEach((_, i) => { phosphate.items[i].hidden = i / 46 > 0.31 + 0.69 * p; });
      const e = w('elements'); phosphate.update(t, e); phosphate.items.forEach(({ m: o, hidden }) => { if (hidden) o.visible = false; }); potassium.update(t, e);
      const g = id === 'maree' ? V(1.0, Math.max(-3, Math.min(2.5, meniscus.position.y - 0.4)), 3) : V(-1.6 + p, 1.4 + Math.sin(t) * 0.12, 3.2); drop.position.lerp(g, 0.05); drop.tick(t);
    },
  };
}
