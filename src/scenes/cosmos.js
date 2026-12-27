import * as THREE from 'three';
import { V, stage, add, group, instances, random, motes, mix, smooth, molecule, glow, NOISE, NOISE_MAP, TIME } from '../kit.js';
import { star } from '../star.js';
import { terre } from './terre.js';
import { cloud } from './nuages.js';

/** Cosmos : étoile massive, naissance de la molécule, Terre d'aujourd'hui. */
export function cosmos() {
  const scene = stage({ top: '#160d2e', mid: '#0b0a1c', bottom: '#05040d', fog: 0.0001, noise: 1, noiseScale: 2.2, key: '#fff0d8', keyPower: 4, keyPos: [-9, 3, 7], rimLight: '#7a8cff', rimPower: 0.8, ambient: 0.12, shadow: 0, reach: 0, exposure: 0.8 }), r = random(151);
  const stars = [], tint = []; for (let i = 0; i < 6000; i++) { const v = V(r.around(1), r.around(1), r.around(1)).normalize().multiplyScalar(r.between(70, 130)), k = r(); stars.push(v.x, v.y, v.z); tint.push(0.75 + 0.25 * k, 0.8, 1 - 0.25 * k); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })));
  const birth = group(scene), forge = star(3); birth.add(forge);
  const nebula = motes({ count: 5200, box: [34, 20, 26], size: 0.06, color: '#ff8f6a', speed: [0.1, 0.02, 0], swirl: 1.4, opacity: 0.5 }), nebula2 = motes({ count: 3600, box: [38, 24, 28], size: 0.07, color: '#5f7aff', speed: [-0.08, 0.03, 0], swirl: 1.6, opacity: 0.28, seed: 9 }); birth.add(nebula, nebula2); const clouds = cloud(birth, 60, [18, 9, 12], 12, 5, '#6a3a6e', 0.12); clouds.children.forEach((s) => { s.material.blending = THREE.AdditiveBlending; s.position.z = -5 - Math.abs(s.position.z); }); // derrière l'étoile, pour ne pas voiler sa surface
  const nuclei = instances(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff8a6a', toneMapped: false }), 260, () => {}); birth.add(nuclei); const seeds = Array.from({ length: 260 }, () => [V(r.around(1), r.around(1), r.around(1)).normalize(), r()]);

  const world = group(scene), { globe, pictures } = terre([-9, 3, 7], 3.4); world.add(globe); let overtime = 0;
  const union = group(world, 3.0, 0.6, 6.4), oxygen = molecule('O', 1.1), protons = [molecule('H', 1.1), molecule('H', 1.1)], whole = molecule('H2O', 1.1); union.add(oxygen, ...protons, whole);
  return {
    scene, pictures,
    shots: { etoile: { path: [[-9, 2, 17, 0.6, 0, 0], [-3, 1, 15, 0.3, 0, 0], [6, -1, 13, 0, 0, 0]], fov: 44, aperture: 0.08, bloom: 0.4, far: 300 }, atomes: { path: [[-1, 1.4, 15.5, 1.2, 0.3, 2], [1.4, 1, 14.2, 1.8, 0.4, 4], [4.4, 1.2, 13, 2.4, 0.5, 5]], fov: 42, aperture: 0.12, bloom: 0.5, far: 300 } },
    labels: { etoile: [['Étoile massive', 'forge l’oxygène', V(1.6, 2.4, 1)]], atomes: [['Mes atomes', 'changent de partenaires', union]] },
    update({ t, p, s, dt, id }) {
      birth.visible = id === 'etoile'; forge.turn(t); world.visible = id === 'atomes'; overtime = p < 1 ? 0 : overtime + dt; globe.turn(s + overtime);
      const d = cosmos.dummy ??= new THREE.Object3D(); seeds.forEach(([n, q], i) => { const u = (q + t * 0.06) % 1; d.position.copy(n).multiplyScalar(3 + u * 13); d.scale.setScalar(smooth(0, 0.1, u) * (1 - u) + 0.001); d.updateMatrix(); nuclei.setMatrixAt(i, d.matrix); }); nuclei.instanceMatrix.needsUpdate = true;
      const joined = smooth(0.3, 0.5, p) * (1 - smooth(0.66, 0.74, p)) + smooth(0.86, 0.95, p), loose = 1 - joined; protons.forEach((m, i) => m.position.set((i ? -1 : 1) * mix(0.5, 1.9, loose), 0.4 + loose * Math.sin(t + i * 2) * 0.5, loose * 0.5)); const fused = joined > 0.93; whole.visible = fused; oxygen.visible = !fused; protons.forEach((m) => { m.visible = !fused; }); whole.rotation.y = Math.sin(t * 0.6) * 0.5;
    },
  };
}
