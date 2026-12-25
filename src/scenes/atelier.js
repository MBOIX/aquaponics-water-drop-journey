import * as THREE from 'three';
import { V, TIME, ATOMS, mat, stage, add, group, instances, animateInstances, random, motes, glow, molecule, atomGeometry, bondGeometry, mix, smooth } from '../kit.js';
import { facing, hydrationShell } from '../reaction.js';
import { Workshop, PARTNERS } from '../workshop.js';

/** Agrandissement entre deux échelles voisines : molécule → atome → noyau → proton (les vrais rapports sont bien plus grands). */
const ZOOM = [5, 40, 4], BASE = 1.6;
/** Unités de scène par nanomètre : la liaison O–H de 0,096 nm mesure 0,584. */
const NM = 0.584 / 0.0957;
const OH = V(0.46, 0.36, 0), WATER_GAP = 0.28 * NM, TETRA = 0.384;

/** Taille d'un niveau quand la vue est à la profondeur donnée (0 : molécule, 3 : proton) ; il vaut 1 à son propre niveau. */
export function levelScale(level, depth) {
  const magnification = (d) => ZOOM.reduce((product, factor, i) => product * factor ** Math.max(0, Math.min(1, d - i)), 1);
  return magnification(depth) / magnification(level);
}

/** Nuage d'électrons : chaque point est une position possible, tirée selon la densité de probabilité, qui s'allume puis s'éteint. */
function electronCloud(shells, size, color) {
  const r = random(9), pos = [], rnd = [];
  shells.forEach(([count, reach]) => { for (let i = 0; i < count; i++) { const n = V(r.around(1), r.around(1), r.around(1)).normalize().multiplyScalar(-Math.log(Math.max(1e-6, r() * r() * r())) * reach); pos.push(n.x, n.y, n.z); rnd.push(r()); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: TIME, size: { value: size }, col: { value: new THREE.Color(color) }, op: { value: 1 } },
    vertexShader: 'attribute float rnd;uniform float uT,size;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(12.,size*900./-p.z);a=pow(.5+.5*sin(uT*(1.5+rnd*3.)+rnd*400.),3.)*smoothstep(.5,2.,-p.z);}',
    fragmentShader: 'uniform vec3 col;uniform float op;varying float a;void main(){gl_FragColor=vec4(col,a*op*pow(max(0.,1.-2.*length(gl_PointCoord-.5)),1.5));}',
  }));
  points.frustumCulled = false; return points;
}

/** La molécule suivie, dans des matières qui peuvent s'effacer pour laisser voir l'intérieur de l'atome. */
function narrator(parent) {
  const g = group(parent), skin = (e) => mat({ color: ATOMS[e][0], rough: 0.22, coat: 1, rim: 0.35, rimColor: ATOMS[e][0], glow: ATOMS[e][0], glowPower: 0.12, opacity: 1 }), oxygen = skin('O'), hydrogen = skin('H');
  add(g, atomGeometry, oxygen).scale.setScalar(ATOMS.O[1]);
  [1, -1].forEach((side) => { const at = V(side * OH.x, OH.y, 0); add(g, atomGeometry, hydrogen, ...at.toArray()).scale.setScalar(ATOMS.H[1]); const bond = add(g, bondGeometry, hydrogen, ...at.clone().multiplyScalar(0.5).toArray()); bond.scale.y = at.length(); bond.quaternion.setFromUnitVectors(V(0, 1, 0), at.normalize()); });
  const halo = glow('#58cfff', 3.6, 0.5); g.add(halo);
  return { g, fade(k) { g.visible = k > 0.01; [oxygen, hydrogen].forEach((m) => { m.opacity = k; m.depthWrite = k > 0.9; }); halo.material.opacity = 0.5 * k; } };
}

const seat = (direction, distance, toward = V(0, 0, 0)) => [toward.clone().addScaledVector(direction.clone().normalize(), distance), toward];
/** Places en éventail autour d'un oxygène d'oxyanion : deux liaisons hydrogène, inclinées de part et d'autre de la liaison N–O. */
const fan = (x, y) => [-1, 1].map((side) => seat(V(x, y, 0).applyAxisAngle(V(0, 0, 1), side * 0.95), WATER_GAP, V(x, y, 0)));
/** Autour d'un gaz apolaire, aucune molécule ne pointe vers le centre : elles se tiennent entre elles. */
const cage = () => Array.from({ length: 13 }, (_, i) => { const y = 1 - (2 * i + 1) / 13, q = Math.sqrt(1 - y * y), at = V(Math.cos(i * 2.4) * q, y, Math.sin(i * 2.4) * q).multiplyScalar(0.36 * NM); return [at, at.clone().add(V(-at.z, 0.4, at.x))]; });

/**
 * Voisinage de la molécule selon le partenaire. seats : places d'eau autour de lui, la première est celle de la narratrice ;
 * pole : ce que l'eau lui présente (« H », « O », ou rien s'il n'y a pas de liaison) ; bonds : liaison hydrogène visible ou non.
 */
export const NEIGHBOURHOODS = {
  nh3: { molecule: 'NH3', pole: 'H', bonds: true, seats: [seat(V(0, 1, 0), 0.3 * NM)] },
  nh4: { molecule: 'NH4', pole: 'O', bonds: true, seats: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map((n) => seat(V(...n), 0.29 * NM - TETRA * Math.sqrt(3), V(...n).multiplyScalar(TETRA))) },
  no2: { molecule: 'NO2', pole: 'H', bonds: true, seats: [...fan(0.573, 0.365), ...fan(-0.573, 0.365)] },
  no3: { molecule: 'NO3', pole: 'H', bonds: true, seats: [...fan(0, 0.7), ...fan(0.62, -0.36), ...fan(-0.62, -0.36)] },
  n2: { molecule: 'N2', pole: 'H', bonds: false, seats: cage() },
  o2: { molecule: 'O2', pole: 'H', bonds: false, seats: cage() },
};

const link = new THREE.SphereGeometry(0.045, 10, 8), linkMaterial = () => new THREE.MeshBasicMaterial({ color: '#bdf2ff', toneMapped: false, transparent: true });
/** Liaison hydrogène : un pointillé entre l'hydrogène donneur et l'atome accepteur. */
const dashes = (parent, from, to) => { const m = instances(link, linkMaterial(), 5, (d, i) => d.position.lerpVectors(from, to, 0.24 + i * 0.13)); parent.add(m); return m; };

/** Place le partenaire et ses autres voisines dans le repère de la narratrice, qui reste à l'origine. */
function neighbourhood(parent, { molecule: name, pole, bonds, seats }) {
  const g = group(parent), [[at, toward]] = seats, turn = facing(toward.clone().sub(at), pole).invert(), centre = at.clone().negate().applyQuaternion(turn);
  g.quaternion.copy(turn); g.position.copy(centre); const guest = molecule(name, 1, '#ffb347'); g.add(guest);
  const others = seats.slice(1).filter(([p]) => bonds || p.clone().applyQuaternion(turn).z < 0.5), shell = hydrationShell(g, others, pole, 9), reach = (p, q) => (pole === 'H' ? p.clone().add(q.clone().sub(p).setLength(0.584)) : p.clone());
  const links = bonds ? seats.map(([p, q]) => dashes(g, reach(p, q), q)) : [];
  const tag = group(parent); tag.position.copy(centre).add(V(0, 0.45, 0)); const bridge = group(parent); bridge.position.copy(at.clone().lerp(toward, 0.55).applyQuaternion(turn).add(centre));
  return { centre, tag, bridge, update(t, gain) {
    g.visible = gain > 0.01; tag.visible = gain > 0.8; bridge.visible = bonds && gain > 0.8; if (!g.visible) return;
    guest.scale.setScalar(gain); g.position.copy(centre).multiplyScalar(1 + (1 - gain) * 1.4);
    if (!bonds) { guest.rotation.set(t * 1.1, t * 0.8, t * 0.6); guest.position.set(Math.sin(t * 1.3) * 0.16, Math.cos(t * 1.7) * 0.16, Math.sin(t * 0.9) * 0.16); }
    shell.update(t, gain); links.forEach((m, i) => { const holder = i ? shell.items[i - 1].m : g; m.visible = gain > 0.85 && (i === 0 || holder.scale.x > 0.9); m.material.opacity = 0.65 + 0.35 * Math.sin(t * 3 + i); });
  } };
}

/** Dans l'eau pure : quatre voisines en tétraèdre, deux reçoivent mes hydrogènes, deux m'offrent un des leurs. */
function waterNeighbours(parent) {
  const g = group(parent), given = [1, -1].map((side) => V(side * OH.x, OH.y, 0).setLength(WATER_GAP)), received = [1, -1].map((side) => V(0, -0.58, side * 0.82).setLength(WATER_GAP)), items = [];
  given.forEach((at, i) => { const m = molecule('H2O'); m.quaternion.copy(facing(at.clone().negate(), 'O')); m.rotateY(0.8 + i); items.push([m, at, dashes(g, at.clone().setLength(0.584), at)]); });
  received.forEach((at) => { const m = molecule('H2O'); m.quaternion.copy(facing(at.clone().negate(), 'H')); items.push([m, at, dashes(g, at.clone().multiplyScalar(1 - 0.584 / WATER_GAP), V(0, 0, 0))]); });
  items.forEach(([m]) => g.add(m)); const tag = group(parent), bridge = group(parent); tag.position.copy(given[0]).add(V(0, 0.4, 0)); bridge.position.copy(given[1]).multiplyScalar(0.6);
  return { centre: V(0, 0, 0), tag, bridge, update(t, gain) {
    g.visible = gain > 0.01; tag.visible = bridge.visible = gain > 0.8;
    items.forEach(([m, at, bond], i) => { const strain = Math.sin(t * 1.4 + i * 1.9), broken = strain > 0.86; m.position.copy(at).multiplyScalar(1 + (1 - gain) * 1.4 + 0.05 * strain); m.scale.setScalar(gain); bond.visible = gain > 0.85 && !broken; bond.material.opacity = 0.9 - 0.4 * Math.max(0, strain); });
  } };
}

/** Noyau d'oxygène 16 : huit protons et huit neutrons serrés, qui frémissent. */
function nucleus(parent) {
  const g = group(parent), skins = ['#ff6f52', '#8fa3b8'].map((color) => mat({ color, rough: 0.35, coat: 0.6, rim: 0.5, rimColor: color, glow: color, glowPower: 0.25, opacity: 1 }));
  const places = Array.from({ length: 16 }, (_, i) => { const outer = i < 12, n = outer ? 12 : 4, k = outer ? i : i - 12, y = 1 - (2 * k + 1) / n, q = Math.sqrt(1 - y * y), a = k * 2.4; return V(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(outer ? 1.32 : 0.55); }).sort((a, b) => b.z - a.z);
  const balls = places.map((at, i) => add(g, atomGeometry, skins[i % 2], ...at.toArray())); balls.forEach((b) => b.scale.setScalar(0.62));
  return { g, front: places[0], nearNeutron: balls[1], update(t, k) { g.visible = k > 0.01; balls.forEach((b, i) => b.position.copy(places[i]).multiplyScalar(1 + 0.03 * Math.sin(t * 7 + i * 2))); skins.forEach((m) => { m.opacity = k; m.depthWrite = k > 0.9; }); } };
}

/** Proton : deux quarks up et un quark down, tenus par des gluons, dans un bouillonnement de paires éphémères. */
function proton(parent) {
  const g = group(parent), shellMaterial = mat({ color: '#ff8a6a', opacity: 0.1, rough: 0.2, rim: 0.7, rimColor: '#ffb59a', wobble: 0.05, side: THREE.DoubleSide }), colours = ['#ff4d4d', '#49e06a', '#5a8bff'].map((c) => new THREE.Color(c));
  add(g, new THREE.SphereGeometry(2.5, 64, 48), shellMaterial); const sea = electronCloud([[1500, 0.5]], 0.09, '#ffc2a0'); g.add(sea);
  const quarks = [0.5, 0.5, 0.5].map((s) => { const q = add(g, atomGeometry, mat({ color: '#ffffff', rough: 0.3, coat: 0.8, glow: '#ffffff', glowPower: 0.5, opacity: 1 })); q.scale.setScalar(s); return q; });
  const beads = instances(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }), 78, () => {}); g.add(beads);
  const centre = V(0, 0, 0), side = V(0, 0, 0);
  return { g, quarks, update(t, k) {
    g.visible = k > 0.01; if (!g.visible) return; shellMaterial.opacity = 0.1 * k; sea.material.uniforms.op.value = k * 0.7;
    quarks.forEach((q, i) => { const a = i * 2.094 + t * 0.5; q.position.set(Math.cos(a) * (1.2 + 0.2 * Math.sin(t * 2.3 + i)), Math.sin(a) * (1.2 + 0.2 * Math.cos(t * 1.9 + i * 2)), 0.5 * Math.sin(t * 1.3 + i * 2)); const phase = t * 0.6 + i, from = Math.floor(phase); q.material.color.lerpColors(colours[from % 3], colours[(from + 1) % 3], smooth(0.75, 1, phase - from)); q.material.emissive.copy(q.material.color); q.material.opacity = k; });
    animateInstances(beads, (d, i) => { const q = quarks[i % 3].position, u = Math.floor(i / 3) / 25; side.set(-q.y, q.x, 0).normalize(); const coil = u * 22 - t * 6; d.position.lerpVectors(centre, q, u).addScaledVector(side, Math.cos(coil) * 0.13); d.position.z += Math.sin(coil) * 0.13; d.scale.setScalar(k + 0.001); });
  } };
}

/** Recul de la caméra : une cage d'eau occupe plus de place qu'une couronne. */
const partnerSpan = (id) => (NEIGHBOURHOODS[id]?.bonds === false ? 14 : 12);

/** Atelier : la molécule suivie, de l'édifice entier jusqu'aux quarks, puis au contact de ses partenaires. */
export function atelier() {
  const scene = stage({ top: '#2b4f7a', mid: '#122a4a', bottom: '#0a1428', fog: 0.0001, noise: 0.7, key: '#fff3e0', keyPower: 3.2, keyPos: [5, 8, 9], rimLight: '#8fc4ff', rimPower: 1.8, ambient: 0.75, shadow: 0, reach: 0 });
  scene.add(motes({ count: 400, box: [34, 20, 20], size: 0.04, color: '#bfe2ff', opacity: 0.35 }));
  const workshop = new Workshop(), matter = group(scene), me = narrator(matter), atom = group(scene), cloud = electronCloud([[1100, 0.09], [6400, 0.5]], 0.05, '#8fd4ff'), spark = glow('#ffb59a', 0.5, 1), core = nucleus(scene), inside = proton(scene); atom.add(cloud, spark);
  const near = { eau: waterNeighbours(matter), ...Object.fromEntries(Object.entries(NEIGHBOURHOODS).map(([id, plan]) => [id, neighbourhood(matter, plan)])) }, gains = Object.fromEntries(PARTNERS.map((id) => [id, 0]));
  const signs = Object.fromEntries(['minus', 'plus', 'cloud', 'core', 'proton', 'neutron'].map((id) => [id, group(scene)])); signs.neutron.position.copy(core.nearNeutron.position);
  let depth = 0, breadth = 0; const aim = V(0, 0, 0), wanted = V(0, 0, 0), eye = V(0, 0, 9);
  return {
    scene, workshop,
    shots: { atelier: { path: (u, t) => { const a = Math.sin(t * 0.17) * 0.45, far = mix(6.4, partnerSpan(workshop.partner), breadth) + 2.6 * Math.min(1, depth); eye.set(Math.sin(a) * far, 1.1 + Math.sin(t * 0.13) * 0.5, Math.cos(a) * far).add(aim); return [eye, aim, 40]; }, aperture: 0.05, bloom: 0.45 } },
    labels: { atelier: [
      ['Oxygène', 'légèrement négatif (δ−)', signs.minus], ['Hydrogène', 'légèrement positif (δ+)', signs.plus], ['Nuage d’électrons', '8 électrons, sans orbite tracée', signs.cloud], ['Noyau', 'tout petit, presque toute la masse', signs.core],
      ['Proton', 'charge +1', signs.proton], ['Neutron', 'charge nulle', signs.neutron], ['Quark up', 'charge +2/3', inside.quarks[0]], ['Quark down', 'charge −1/3', inside.quarks[2]],
      ['Une voisine', 'H₂O', near.eau.tag], ['Ammoniac', 'NH₃', near.nh3.tag], ['Ammonium', 'NH₄⁺', near.nh4.tag], ['Nitrite', 'NO₂⁻', near.no2.tag], ['Nitrate', 'NO₃⁻', near.no3.tag], ['Diazote', 'N₂', near.n2.tag], ['Dioxygène', 'O₂', near.o2.tag],
      ...['eau', 'nh3', 'nh4', 'no2', 'no3'].map((id) => ['Liaison hydrogène', id === 'nh4' ? 'son H vers mon oxygène' : id === 'eau' ? 'mon H vers son oxygène' : id === 'nh3' ? 'mon H vers son azote' : 'mon H vers son oxygène', near[id].bridge]),
    ] },
    update({ t, p, dt }) {
      workshop.follow(p); const ease = Math.min(1, dt * 2.2), gap = workshop.depth - depth; depth += Math.sign(gap) * Math.min(Math.abs(gap), dt * 0.75);
      PARTNERS.forEach((id) => { gains[id] += ((workshop.partner === id && depth < 0.3 ? 1 : 0) - gains[id]) * ease; }); Object.entries(near).forEach(([id, n]) => n.update(t, smooth(0, 0.96, gains[id])));
      const partner = near[workshop.partner]; breadth += ((partner ? 1 : 0) - breadth) * ease; if (partner) wanted.copy(partner.centre).multiplyScalar(BASE * 0.85); else wanted.set(0, 0, 0); aim.lerp(wanted, ease);
      matter.scale.setScalar(BASE * levelScale(0, depth)); me.fade(1 - smooth(0.4, 0.8, depth));
      atom.scale.setScalar(levelScale(1, depth)); cloud.material.uniforms.op.value = smooth(0.25, 0.7, depth) * (1 - smooth(1.4, 1.8, depth)); atom.visible = depth > 0.25 && depth < 1.8; spark.visible = depth < 1.6;
      const travel = smooth(2, 3, depth), size = levelScale(2, depth), inner = smooth(2.45, 2.85, depth); core.g.scale.setScalar(size); core.g.position.copy(core.front).multiplyScalar(-size * travel); core.g.rotation.y = 0.25 * Math.sin(t * 0.3) * (1 - travel); core.update(t, smooth(0.9, 1.2, depth) * (1 - inner)); inside.g.scale.setScalar(levelScale(3, depth)); inside.update(t, inner);
      const alone = depth < 0.05 && breadth < 0.15, settled = (level) => Math.abs(depth - level) < 0.12; signs.minus.visible = signs.plus.visible = alone; signs.minus.position.set(-0.2, -0.45, 0.4); signs.plus.position.set(OH.x * BASE + 0.2, OH.y * BASE + 0.1, 0.2);
      signs.cloud.visible = signs.core.visible = settled(1); signs.cloud.position.set(1.5, 1.3, 0.4); signs.proton.visible = signs.neutron.visible = settled(2); signs.proton.position.copy(core.front); inside.quarks.forEach((q) => { q.visible = inner > 0.01; });
    },
  };
}
