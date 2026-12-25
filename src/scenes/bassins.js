import * as THREE from 'three';
import { waterSurface, WATER_LAYER, V, mat, stage, add, group, instances, random, tube, motes, heroDrop, lightShafts, blob, mix, smooth, stream, animateInstances } from '../kit.js';
import { fish } from '../fish.js';

const underwater = (o) => stage({ top: '#2fa19a', mid: '#0c4a50', bottom: '#041d24', fog: 0.055, noise: 0.5, key: '#e9fff2', keyPower: 3.4, keyPos: [2, 10, 3], rimLight: '#4fd6d0', rimPower: 1.4, ambient: 0.55, ...o });

/** Surface de l'eau, dessinée avant les gouttes pour ne jamais les masquer. */
function surface(radius, y, look) {
  const s = new THREE.Mesh(new THREE.CircleGeometry(radius, 96).rotateX(-Math.PI / 2), waterSurface(look));
  s.position.y = y; s.layers.set(WATER_LAYER); s.renderOrder = -1; return s;
}

/** Rotation lente des fèces sur le fond : [angle, avancée vers le drain de 0 à 1] ; elles serrent leur spirale en approchant. */
export function wasteDrift(t, [angle, start]) { const life = (start + t * 0.011) % 1; return { life, turn: angle + t * 0.07 + life * 2.4 }; }

/** Places de la carpe, du carassin et de la tanche, de profil, le temps de la présentation. */
const PARADE = [[0.1, 1.0], [0.35, -0.12], [0.75, -1.15]];

/** Cuve : tronc de cône PE noir, drain SLO, injection tangentielle, trois espèces. */
export function cuve() {
  const scene = underwater({ rimLight: '#8fc4c8', rimPower: 0.7, ambient: 0.7 }), r = random(31);
  add(scene, new THREE.CylinderGeometry(6.4, 5.9, 9, 96, 1, true), mat({ color: '#1d3a3c', color2: '#0d2224', freq: 0.8, bump: 0.35, rough: 0.7, side: THREE.BackSide, caustic: 1.1 }), 0, 0, 0);
  const floor = add(scene, new THREE.CircleGeometry(5.95, 96), mat({ color: '#234345', color2: '#16302f', freq: 1.4, bump: 0.5, rough: 0.8, caustic: 1.6 }), 0, -4.4, 0); floor.rotation.x = -Math.PI / 2;
  scene.add(surface(6.4, 3.6)); const shafts = lightShafts(12, 9, 4.6, '#c9fff1', 0.2); scene.add(shafts);
  scene.add(motes({ count: 900, box: [12, 8, 12], size: 0.03, color: '#d8fff2', speed: [0.1, -0.03, 0.06], opacity: 0.5 }));

  const pvc = mat({ color: '#8d9696', rough: 0.35, coat: 0.4, caustic: 0.5 }), dark = mat({ color: '#0b1112', rough: 0.9 });
  const slo = group(scene);
  add(slo, new THREE.CylinderGeometry(0.3, 0.3, 8.6, 40, 1, true), pvc, 0, 0.35, 0);
  slo.add(instances(new THREE.BoxGeometry(0.42, 0.055, 0.08), dark, 40, (d, i) => { const a = (i % 8) / 8 * 6.283; d.position.set(Math.cos(a) * 0.285, -3.95 + Math.floor(i / 8) * 0.19, Math.sin(a) * 0.285); d.rotation.y = Math.PI / 2 - a; d.scale.set(0.42, 0.7, 0.35); }));
  const tee = add(slo, new THREE.CylinderGeometry(0.29, 0.29, 6.4, 32), pvc, 3.2, 3.0, 0); tee.rotation.z = Math.PI / 2;
  add(slo, new THREE.SphereGeometry(0.42, 24, 16), pvc, 0, 3.0, 0);
  add(scene, tube([[4.6, 5, 3.4], [4.6, 2, 3.4], [4.6, 1.2, 3.4], [4.1, 1.0, 3.9]], 0.22, 40, 20), pvc);

  const school = ['carpe', 'carassin', 'tanche', 'carpe', 'carassin', 'tanche', 'carassin'].map((k, i) => {
    const f = fish(k, [3, 1.9, 2.4, 2.5, 1.6, 2.1, 1.7][i]); scene.add(f); return { f, a: i * 0.95, q: 2.2 + (i % 3) * 0.95, y: [-0.8, 0.6, -2.9, 1.3, -0.2, -2.3, 1.9][i], v: 0.13 + 0.02 * (i % 3) };
  });
  const waste = instances(blob(0.07, 2, 0.4, 2, 2), mat({ color: '#6d5230', color2: '#3f2e18', freq: 9, rough: 1, bump: 0.8 }), 170, () => {}); scene.add(waste);
  const wasteSeeds = Array.from({ length: 170 }, () => [r() * 6.283, r(), r()]);
  const pellets = instances(new THREE.SphereGeometry(0.08, 14, 10), mat({ color: '#8a5a2a', rough: 0.9, bump: 0.8, freq: 12 }), 60, () => {}); scene.add(pellets);
  const pelletSeeds = Array.from({ length: 60 }, () => [r.around(1.6), r(), r.around(1.6)]);
  const drop = heroDrop(0.15); scene.add(drop); const goal = V(0, 0, 0);
  const swirlPath = (u) => { const a = 0.8 + u * 4.4, q = mix(4.6, 2.4, u); return V(Math.cos(a) * q, mix(1.6, 0.2, u), Math.sin(a) * q); };

  return {
    scene,
    shots: {
      plongeon: { path: [[-1, 5.4, 5.6, 0.5, 2, 0], [-2.4, 1.6, 5.2, 0.6, 0.6, 0], [-4, 0.2, 3.9, 0.6, 0.2, 0.2]], fov: 52, aperture: 0.35 },
      poissons: { path: [[-2.0, 1.2, 5.1, -0.5, 0.95, 1.9], [-1.0, 0.1, 5.0, 0.1, -0.1, 1.9], [0.0, -0.9, 5.2, 0.5, -1.0, 1.9], [1.3, 0.0, 6.0, 0.5, -0.1, 1.9]], fov: 44, aperture: 0.3 },
      aliment: { path: [[-2.6, -0.4, 4.9, 0.4, 1.6, 1.4], [-1.2, 0.6, 5.2, 0.5, 1.0, 1.5], [1.6, 0.9, 5.0, 0.4, 0.6, 1.4]], fov: 42, aperture: 0.5 },
      drain: { path: [[-3.2, -1.2, 4.2, 0, -2.4, 0], [-2.2, -3.0, 3.0, 0, -3.2, 0], [-0.9, -3.5, 1.9, 0, -3.5, 0]], fov: 44, aperture: 0.45 },
    },
    labels: {
      plongeon: [['Injection tangentielle', 'eau seule, met la cuve en rotation', V(4.2, 1.0, 3.8)]],
      poissons: [['Carpe commune', 'Cyprinus carpio', school[0].f], ['Carassin commun', 'Carassius carassius', school[1].f], ['Tanche', 'Tinca tinca', school[2].f]],
      aliment: [['Granulés', '≈ 32 % de protéines', V(0.5, 2.4, 1.4)]],
      drain: [['Crépine', 'aspire l’eau du fond', V(0.3, -3.6, 0.1)], ['Colonne SLO', 'solides remontés sans pompe', V(0.3, -1.4, 0)]],
    },
    update({ t, p, w, id }) {
      const parade = w('poissons');
      school.forEach(({ f, a, q, y, v }, i) => {
        const th = a + t * v, bob = Math.sin(t * 0.4 + a) * 0.18, wide = i < 3 ? 1 : mix(1, 0.5, parade);
        f.position.set(Math.cos(th) * q * wide, y + bob, Math.sin(th) * q * wide - (i < 3 ? 0 : 2.2 * parade)); f.rotation.set(0, -th, Math.sin(t * 0.5 + a) * 0.05);
        if (i < 3) { f.position.lerp(goal.set(PARADE[i][0] - p * 0.35, PARADE[i][1] + bob * 0.35, 1.9), parade); f.rotation.y = mix(-(th % 6.2832), -1.45 + 0.12 * Math.sin(t * 0.3 + i), parade); }
      });
      animateInstances(waste, (d, i) => { const s = wasteSeeds[i][2], { life, turn } = wasteDrift(t, wasteSeeds[i]), rad = mix(5, 0.3, Math.pow(life, 0.7)); d.position.set(Math.cos(turn) * rad, -4.3 + s * 0.08 + 0.35 * smooth(0.96, 1, life), Math.sin(turn) * rad); d.rotation.set(i, turn, i * 2); d.scale.setScalar((0.35 + s * 0.6) * smooth(0, 0.08, life) * smooth(1, 0.985, life) + 0.001); });
      const feed = w('aliment'); pellets.visible = feed > 0.02;
      animateInstances(pellets, (d, i) => { const [x, q, z] = pelletSeeds[i], life = (q + t * 0.06) % 1; d.position.set(x + 0.4 + Math.sin(t + i) * 0.08, 3.5 - life * 6, z + 1.5); d.scale.setScalar(feed * smooth(1, 0.8, life) + 0.001); });
      if (id === 'plongeon') goal.copy(p < 0.25 ? V(4.1, mix(5, 1, p / 0.25), 3.6) : swirlPath((p - 0.25) / 0.75)); else if (id === 'drain') goal.set(mix(-2.4, -0.3, smooth(0, 0.95, p)), mix(-2.2, -3.55, smooth(0, 0.7, p)), mix(1.6, 0.34, smooth(0, 0.95, p))); else goal.copy(V(-1.2 + p, 0.3 + Math.sin(t * 0.7) * 0.2, 2.9));
      drop.position.lerp(goal, 0.08); drop.tick(t);
    },
  };
}

/** Filtre radial vu en coupe. */
export function radial() {
  const scene = underwater({ top: '#3c8f9c', mid: '#123d49', bottom: '#071a20', fog: 0.02 }), r = random(17);
  const half = Math.PI * 1.32, start = -Math.PI * 0.16;
  const wall = mat({ color: '#2a5a80', color2: '#1f4766', freq: 0.6, rough: 0.35, coat: 0.6, side: THREE.DoubleSide });
  const body = add(scene, new THREE.CylinderGeometry(3, 3, 7.6, 96, 1, true, start + Math.PI * 0.5, half), wall);
  [-2, 0.6, 3.8].forEach((y) => { const t = add(scene, new THREE.TorusGeometry(3.04, 0.09, 12, 96, half), wall, 0, y, 0); t.rotation.set(Math.PI / 2, 0, -0.35 - Math.PI * 0.0); t.visible = y > 3; t.rotation.z = -Math.PI * 1.16 + Math.PI; });
  add(scene, new THREE.CylinderGeometry(3, 3, 0.12, 96), wall, 0, -3.8, 0);
  const pvc = mat({ color: '#9fb0b0', rough: 0.4, coat: 0.3, side: THREE.DoubleSide, opacity: 0.38, rim: 0.3 });
  add(scene, new THREE.CylinderGeometry(0.95, 0.95, 3.4, 64, 1, true), pvc, 0, 1.7, 0);
  add(scene, tube([[0, 5.6, 0], [0, 4, 0], [0, 1.4, 0]], 0.26, 20, 20), mat({ color: '#b9c0c2', rough: 0.4, coat: 0.4 }));
  const weir = add(scene, new THREE.TorusGeometry(2.72, 0.1, 10, 120), mat({ color: '#93a3a3', rough: 0.4 }), 0, 2.95, 0); weir.rotation.x = Math.PI / 2; scene.add(surface(2.95, 2.98, { deep: '#123d49', ripple: 0.05 }));
  add(scene, blob(1, 5, 0.12, 2.4, 6), mat({ color: '#6b4c28', color2: '#3b2815', freq: 3, bump: 1.6, grain: 1, rough: 1 }), 0, -3.7, 0).scale.set(2.85, 0.75, 2.85);
  add(scene, tube([[0, -3.4, 0], [1.6, -3.3, 1.2], [3.4, -3.3, 2.4], [6, -2.6, 3.4]], 0.22, 50, 18), mat({ color: '#7b5a3a', rough: 0.5, coat: 0.3 }));
  add(scene, tube([[2.7, 2.7, -0.8], [3.8, 2.6, -1], [7, 2.2, -1.4]], 0.25, 40, 18), mat({ color: '#a9b1b4', rough: 0.4, coat: 0.3 }));
  scene.add(motes({ count: 400, box: [6, 7, 6], size: 0.025, color: '#dffcff', speed: [0, 0.05, 0] }));
  const flocs = instances(blob(0.075, 2, 0.45, 2, 8), mat({ color: '#a07a44', color2: '#5a3f20', freq: 8, rough: 1, rim: 0.25, rimColor: '#ffd9a0' }), 520, () => {}); scene.add(flocs);
  const seeds = Array.from({ length: 520 }, () => [r() * 6.283, r(), r(), r()]);
  /** Descente dans le cylindre central, puis dérive radiale ralentie en 1/r ; les gros flocs tombent. */
  const flocPath = (life, size, a, o) => {
    if (life < 0.25) { const q = 0.7 * o; o = V(Math.cos(a) * q, mix(3.6, -0.1, life / 0.25), Math.sin(a) * q); return o; }
    const u = (life - 0.25) / 0.75, rad = mix(0.7, 2.75, Math.sqrt(u)), fall = size > 0.35 ? 9 * size : 0;
    return V(Math.cos(a) * Math.min(rad, size > 0.35 ? 0.9 + rad * 0.62 : 9), Math.max(-3.15 + size * 0.2, mix(-0.4, size > 0.35 ? -0.4 : 2.9, u) - u * fall), Math.sin(a) * rad * (size > 0.35 ? 0.85 : 1));
  };
  const drop = heroDrop(0.24); scene.add(drop); const goal = V(0, 4, 0);
  return {
    scene,
    shots: {
      entree: { path: [[-1.5, 8.2, 8.5, 0, 2, 0], [2, 5.6, 9.5, 0, 0.8, 0], [4.5, 3.2, 9.6, 0, 0, 0]], fov: 40, aperture: 0.15 },
      stokes: { path: [[4.5, 1.2, 7.6, 0.8, 0, 0], [3.4, 0, 5.6, 1.2, -0.9, 0.4], [2.6, -1.4, 5.0, 1.2, -1.8, 0.4]], fov: 40, aperture: 0.35 },
      bifurcation: { path: [[4.5, -1.6, 7.4, 1.2, -2.2, 0.6], [7, 0.6, 8.6, 1.8, -0.2, 0], [9, 2.4, 9.4, 2.2, 0, 0]], fov: 40, aperture: 0.15 },
    },
    labels: {
      entree: [['Cylindre de tranquillisation', 'amortit la rotation', V(0.9, 2.2, 0.4)], ['Déversoir périphérique', 'sortie de l’eau claire', V(2.0, 2.95, 1.8)]],
      stokes: [['Grosses particules', 'v de chute ∝ d²', V(1.4, -2.3, 0.8)], ['Fines', 'restent en suspension', V(2.0, 1.2, 0.7)]],
      bifurcation: [['Eau clarifiée', '→ biofiltres', V(5.4, 2.4, -1.2)], ['Boues', '→ lit de sable iAVs', V(4.8, -3, 2.9)]],
    },
    update({ t, p, id }) {
      animateInstances(flocs, (d, i) => { const [a, q, s, o] = seeds[i], life = (q + t * 0.045) % 1; d.position.copy(flocPath(life, s, a, o)); d.rotation.set(t * 0.3 + i, i, 0); d.scale.setScalar((0.35 + s * 1.3) * smooth(0, 0.05, life) * smooth(1, 0.95, life) + 0.001); });
      if (id === 'entree') goal.set(0.45, mix(4.6, 0, p), 0.45); else if (id === 'stokes') goal.set(mix(0.6, 2.2, p), mix(-0.4, 1.4, p), 1.2); else goal.set(mix(2.3, 6.2, smooth(0.3, 1, p)), mix(2.4, 2.75, p), mix(1, -1.0, smooth(0.1, 0.6, p)));
      drop.position.lerp(goal, 0.08); drop.tick(t);
    },
  };
}

/** Puisard, un demi-IBC carré : tapis de lentilles, anneaux de fines bulles, pompe. */
export function puisard() {
  const scene = underwater({ top: '#7ed0a0', mid: '#13504a', bottom: '#052420', fog: 0.05 }), r = random(44);
  add(scene, new THREE.BoxGeometry(13, 8, 11.6), mat({ color: '#7d9188', color2: '#566a60', freq: 0.7, bump: 0.35, rough: 0.6, side: THREE.BackSide, caustic: 0.8 }));
  [-4.2, -1.4, 1.4, 4.2].forEach((x) => add(scene, new THREE.CylinderGeometry(0.16, 0.16, 8, 16), mat({ color: '#8a9c93', rough: 0.55 }), x, 0, -5.8));
  const floor = add(scene, new THREE.PlaneGeometry(13, 11.6), mat({ color: '#3a4a42', freq: 1.5, bump: 0.8, caustic: 1 }), 0, -3.4, 0); floor.rotation.x = -Math.PI / 2;
  scene.add(surface(9, 2.6, { deep: '#13504a' })); scene.add(lightShafts(9, 7, 4, '#e2ffd0', 0.16));
  const frond = new THREE.SphereGeometry(0.2, 18, 12); frond.scale(1.25, 0.26, 0.92);
  const fronds = []; for (let k = 0; k < 520; k++) { const x0 = r.around(6.3), z0 = r.around(5.6), n = 2 + Math.floor(r() * 3), o = r() * 6; for (let j = 0; j < n; j++) fronds.push([x0 + Math.cos(o + j * 1.9) * 0.2 * (j ? 1 : 0), z0 + Math.sin(o + j * 1.9) * 0.2 * (j ? 1 : 0), o + j * 1.9, 0.75 + r() * 0.45]); }
  scene.add(instances(frond, mat({ color: '#6fbf3a', color2: '#a6dc58', freq: 3, bump: 0.4, rough: 0.35, coat: 0.6, rim: 0.35, rimColor: '#d6ff9a', glow: '#2f6a12', glowPower: 0.35 }), fronds.length, (d, i) => { const [x, z, a, s] = fronds[i]; d.position.set(x, 2.66, z); d.rotation.y = -a; d.scale.setScalar(s); }));
  scene.add(instances(new THREE.CylinderGeometry(0.005, 0.009, 1, 6).translate(0, -0.5, 0), mat({ color: '#d9efb8', rough: 0.6, wobble: 0.02 }), fronds.length, (d, i) => { const [x, z] = fronds[i]; d.position.set(x, 2.62, z); d.scale.y = 0.4 + r() * 0.6; d.rotation.set(r.around(0.12), 0, r.around(0.12)); }));
  const rubber = mat({ color: '#2a2d2e', rough: 0.8, bump: 1, freq: 18 });
  [[-1.9, 0.4], [1.9, -0.6]].forEach(([x, z]) => {
    const ring = add(scene, new THREE.TorusGeometry(1.15, 0.13, 16, 64), rubber, x, -3.1, z); ring.rotation.x = Math.PI / 2;
    const b = motes({ count: 1500, box: [2.7, 5.9, 2.7], size: 0.05, color: '#eafff8', speed: [0, 1.4, 0], swirl: 0.12, opacity: 0.85, ring: 1, seed: 5 + x }); b.position.set(x, -0.2, z); scene.add(b);
  });
  add(scene, blob(0.7, 4, 0.05, 1, 3), mat({ color: '#234f8c', rough: 0.4, coat: 0.6 }), 0.2, -2.8, -3.4); add(scene, tube([[0.2, -2.4, -3.4], [0.2, 0, -3.6], [0.4, 5, -3.8]], 0.2, 40, 16), mat({ color: '#a9b1b4', rough: 0.4 }));
  const carp = fish('carpe', 3.4); scene.add(carp);
  const oxygen = stream(scene, 'O2', 26, (u, i) => V(Math.sin(i * 2.4) * (0.8 + u * 3.4), mix(-2.4, 1.6, u), Math.cos(i * 2.4) * (0.8 + u * 3) + 1), { speed: 0.05, scale: 0.26, halo: '#ff7b62' });
  const drop = heroDrop(0.22); scene.add(drop); const goal = V(0, 0, 0);
  return {
    scene,
    shots: {
      bulles: { path: [[-5, -1.6, 2.6, 0, -0.6, 0], [-3.2, -2.2, 4.4, 0, -0.8, 0], [1.4, -1.6, 5.2, 0, -0.2, 0]], fov: 50, aperture: 0.35 },
      lentilles: { path: [[-2.6, 0.2, 5.6, 0.6, 2.0, 1.2], [-1.4, 0.9, 5.4, 0.8, 2.0, 1.4], [0.6, 1.2, 5.6, 0.8, 1.9, 1.5]], fov: 40, aperture: 0.5 },
    },
    labels: { bulles: [['Anneaux diffuseurs', '2 × 30 L d’air/min', V(-1.9, -3, 0.9)], ['Pompe de retour', '2 000 L/h', V(0.2, -2.4, -3)]], lentilles: [['Lemna minor', 'thalle (fronde) flottant', V(0.9, 2.65, 2.2)], ['Racine unique', '', V(-0.3, 2.1, 2.2)]] },
    update({ t, p, w, id }) {
      const eat = w('lentilles'); carp.position.set(mix(5, 1.35, smooth(0.15, 0.8, p) * (id === 'lentilles' ? 1 : 0)), mix(-1, 1.75, eat), mix(-1, 1.6, eat)); carp.rotation.set(-0.45 * eat, -Math.PI / 2, 0, 'YXZ'); carp.visible = eat > 0.02;
      oxygen.update(t, w('bulles')); goal.set(id === 'bulles' ? mix(-1.4, 1.0, p) : -0.7, id === 'bulles' ? Math.sin(t * 0.8) * 0.3 - 0.8 : 1.9, 2.3); drop.position.lerp(goal, 0.06); drop.tick(t);
    },
  };
}
