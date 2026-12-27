/**
 * Titanosaure de la toute fin du Crétacé, d'après l'allure générale d'Alamosaurus : pattes en colonnes, mains sans griffes,
 * trois griffes aux pieds, petite tête, queue en fouet tenue au-dessus du sol. Les teintes sont imaginées.
 * Repère : x vers la tête, y vers le haut, z vers la gauche de l'animal ; le garrot est à environ 5 m.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mat, mix, smooth, noise3, random, spline, loft } from './kit.js';
import { limb, mesh } from './implicit.js';

const FLAT = 0.9, NECK_BASE = 3.4;
/** Ligne du corps, de la queue au cou : [x, y, rayon]. */
const TRUNK = [[-8.6, 2.75, 0.13], [-7, 2.9, 0.26], [-5.2, 3.15, 0.5], [-3.6, 3.45, 0.86], [-2, 3.68, 1.24], [-0.2, 3.62, 1.5], [1.5, 3.8, 1.42], [2.8, 4.12, 1.06]];
/** Cou relevé pour surveiller, ou tendu vers l'eau ; le dernier point est l'attache de la tête. */
const NECKS = {
  alert: () => [[3.9, 4.85, 0.74], [5.1, 6.1, 0.55], [6.1, 7.6, 0.44], [6.9, 9.1, 0.34], [7.6, 10.2, 0.25]],
  drinking: (water) => [[4.0, 4.4, 0.74], [5.5, 4.2, 0.56], [7.0, mix(3.5, water, 0.1), 0.45], [8.3, mix(2.5, water, 0.35), 0.35], [9.2, water + 0.74, 0.25]],
};
const HEAD_PITCH = { alert: -0.22, drinking: -0.42 };
const HEAD_SIZE = 1.3; // un peu plus grande que nature, pour rester lisible de loin
/** Pattes : hanche ou épaule, genou ou coude, cheville ou poignet, pied, avec leurs rayons ; `z` est l'écartement. */
const LEGS = {
  hind: { hip: [-1.75, 3.35, 1.0], knee: [0.42, 0.5, 0.56], ankle: [-0.12, 0.17, 0.39], foot: [0.1, 0.05, 0.47], z: 0.98 },
  fore: { hip: [2.15, 3.55, 0.86], knee: [-0.3, 0.53, 0.47], ankle: [0.02, 0.2, 0.33], foot: [0.06, 0.05, 0.38], z: 0.96 },
};
/** Allure : décalage de chaque pied vers l'avant. */
const STANCE = [['hind', 1, -0.35], ['hind', -1, 0.45], ['fore', 1, 0.3], ['fore', -1, -0.35]];

/** Suite de cônes arrondis le long d'une courbe lissée passant par des points [x, y, rayon]. */
function chain(points, count) {
  const curve = spline(...points), samples = curve.getPoints(count);
  return samples.slice(1).map((p, i) => limb([samples[i].x, samples[i].y, 0], samples[i].z, [p.x, p.y, 0], p.z, FLAT));
}

/** Une patte posée sur le sol, dont la hauteur sous le pied vaut `ground`. */
function leg(kind, side, stride, ground) {
  const { hip, knee, ankle, foot, z } = LEGS[kind], tall = hip[1] - ground;
  const joint = ([dx, height, radius], width) => [[hip[0] + dx + stride * (1 - height), ground + tall * height, side * width], radius];
  const [k, a, f] = [joint(knee, z), joint(ankle, z * 1.04), joint(foot, z * 1.04)], top = [hip[0], hip[1], side * z * 0.62];
  const limbs = [limb(top, hip[2], ...k), limb(...k, ...a), limb(...a, ...f)];
  if (kind === 'hind') limbs.push(limb(f[0], 0.4, [f[0][0] + 0.26, ground + 0.1, f[0][2]], 0.36));
  return { limbs, soft: 0.75, floor: ground - 0.03, claws: kind === 'hind' ? [-1, 0, 1].map((n) => [f[0][0] + 0.56 - Math.abs(n) * 0.09, ground + 0.13, f[0][2] + n * 0.23]) : [] };
}

/** Tête dans son repère : attache à l'origine, museau vers +x. */
const HEAD = {
  parts: [
    { limbs: [limb([0.06, 0.02, 0], 0.24, [0.3, 0.05, 0], 0.27, 0.95)], soft: 0.22 },
    { limbs: [limb([0.3, 0, 0], 0.22, [0.86, -0.08, 0], 0.17, 1.15)], soft: 0.2 },
    { limbs: [limb([0.12, -0.16, 0], 0.16, [0.82, -0.2, 0], 0.12, 1.2)], soft: 0.06 },
    { limbs: [limb([0.4, 0.17, 0], 0.13, [0.56, 0.1, 0], 0.12)], soft: 0.16 },
    { limbs: [limb([0.26, 0.16, 0.19], 0.09, [0.4, 0.13, 0.17], 0.06), limb([0.26, 0.16, -0.19], 0.09, [0.4, 0.13, -0.17], 0.06)], soft: 0.08 },
  ],
  carve: [limb([0.44, -0.175, 0], 0.017, [1.2, -0.14, 0], 0.017, 20), ...[1, -1].map((s) => limb([0.56, 0.2, s * 0.1], 0.022, [0.62, 0.17, s * 0.11], 0.02))],
};
/** Haut du cou dans le repère de la tête : il se fond dans la nuque et finit caché dans le corps. */
function nape(neck, place) {
  const [[ax, ay, ar], [bx, by, br]] = neck.slice(-2), back = V(mix(bx, ax, 0.42), mix(by, ay, 0.42), 0).applyMatrix4(place.clone().invert());
  return { limbs: [limb(back.toArray(), (mix(br, ar, 0.42) * 0.86) / HEAD_SIZE, [0, 0, 0], (br * 1.02) / HEAD_SIZE, FLAT)] };
}
const EYE = [0.345, 0.1, 0.24];

const TINTS = Object.fromEntries(Object.entries({ flank: '#8f8474', back: '#565046', belly: '#c4b69c', mud: '#4a3f31', claw: '#2f2922' }).map(([k, c]) => [k, new THREE.Color(c)]));

/** Teinte de la peau : dos sombre à bandes irrégulières, ventre clair, pieds boueux. */
function paint(geometry, grounds) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], up = n.getY(i), patch = noise3(x * 1.1 + 40, y * 0.9 + 40, z * 1.1 + 40), band = smooth(0.45, 0.75, noise3(x * 1.5 + 9, y * 0.35 + 9, 3) + up * 0.15);
    c.copy(TINTS.flank).lerp(TINTS.back, Math.min(1, smooth(-0.1, 0.9, up) * 0.75 + band * 0.45 * smooth(-0.5, 0.3, up))).lerp(TINTS.belly, smooth(0.05, 0.85, -up) * 0.8).multiplyScalar(0.82 + patch * 0.36);
    c.lerp(TINTS.mud, smooth(0.95, 0.1, y - grounds(x, z)) * (x < NECK_BASE ? 0.75 : 0)); c.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); return geometry;
}

const tinted = (geometry, tint) => { geometry.deleteAttribute('uv'); geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => tint.toArray()).flat(), 3)); return geometry; };

/** Petites plaques osseuses en deux rangs de chaque côté du dos. */
function osteoderms() {
  const line = spline(...TRUNK), r = random(66), plates = [];
  for (let i = 0; i < 44; i++) {
    const p = line.getPoint(r.between(0.3, 0.93)), a = (i % 2 ? 1 : -1) * (i % 4 < 2 ? 0.34 : 0.72) + r.around(0.07), size = r.between(0.09, 0.17), plate = new THREE.IcosahedronGeometry(size, 3);
    plate.scale(1.35, 0.5, 0.85); plate.rotateX(a); plate.translate(p.x, p.y + Math.cos(a) * p.z * 0.985, Math.sin(a) * p.z * 0.985 * FLAT); plates.push(plate);
  }
  return plates;
}

/** Balancements lents, en cibles de morphose : la queue de côté, puis le cou et la tête. */
function sway(geometry) {
  const p = geometry.attributes.position, tail = new Float32Array(p.count * 3), neck = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), back = Math.max(0, -2.6 - x), front = Math.max(0, x - NECK_BASE); tail[i * 3 + 2] = back * back * 0.016; tail[i * 3 + 1] = back * back * 0.003; neck[i * 3 + 2] = front * front * 0.012; }
  geometry.morphAttributes.position = [tail, neck].map((a) => new THREE.BufferAttribute(a, 3)); geometry.morphTargetsRelative = true; return geometry;
}

/** Peau et yeux d'un sauropode. `pose` : alert ou drinking ; `ground(x, z)` : hauteur du sol sous lui ; `water` : niveau de l'eau ; `coarse` grossit les mailles d'un animal vu de loin. */
export function sauropodGeometry(pose, ground = () => 0, water = 0, coarse = 1) {
  const neck = NECKS[pose](water), body = [...TRUNK, ...neck], legs = STANCE.map(([kind, side, stride]) => leg(kind, side, stride, ground(LEGS[kind].hip[0] + stride, side * LEGS[kind].z)));
  const flesh = [1, -1].flatMap((s) => [limb([-1.9, 3.3, s * 0.5], 0.72, [-4.2, 3.2, s * 0.2], 0.42), limb([2.5, 4.3, s * 0.62], 0.42, [1.7, 3.2, s * 0.86], 0.5)]);
  const volume = { parts: [{ limbs: chain(body, 72) }, { limbs: flesh, soft: 0.5 }, ...legs] };
  const floor = Math.min(...legs.map((l) => l.floor)), highest = Math.max(...body.map(([, y, r]) => y + r));
  const skin = mesh(volume, [-8.9, Math.min(floor, water) - 0.2, -2.2], [neck.at(-1)[0] + 0.5, highest + 0.25, 2.2], 0.085 * coarse);

  const [hx, hy] = neck.at(-1), place = new THREE.Matrix4().makeRotationZ(HEAD_PITCH[pose]).scale(V(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE)).setPosition(hx, hy, 0), head = mesh({ ...HEAD, parts: [nape(neck, place), ...HEAD.parts] }, [-0.8, -0.8, -0.45], [1.2, 0.5, 0.45], 0.024 * coarse).applyMatrix4(place);
  const palate = tinted(new THREE.SphereGeometry(1, 20, 14).scale(0.27, 0.06, 0.13).translate(0.68, -0.16, 0).applyMatrix4(place), TINTS.claw); // ferme le fond de la bouche
  const whip = loft(spline([-8.3, 2.77, 0], [-10, 2.62, 0.1], [-12, 2.7, 0.35], [-14.2, 3.1, 0.8]), (t) => mix(0.14, 0.012, t ** 0.7), (t) => mix(0.155, 0.012, t ** 0.7), 60, 14); whip.deleteAttribute('uv');
  const claws = legs.flatMap((l) => l.claws).map(([x, y, z]) => { const g = new THREE.ConeGeometry(0.085, 0.3, 10); g.rotateZ(-Math.PI / 2 - 0.35); g.translate(x, y, z); return tinted(g, TINTS.claw); });
  const plates = osteoderms().map((g) => { g.deleteAttribute('uv'); return new THREE.BufferGeometry().copy(g).setIndex([...Array(g.attributes.position.count).keys()]); });
  const eyes = mergeGeometries([1, -1].map((s) => new THREE.SphereGeometry(0.076, 20, 14).translate(EYE[0], EYE[1], s * EYE[2]))).applyMatrix4(place);
  return { skin: sway(mergeGeometries([...[skin, head, whip, ...plates].map((g) => paint(g, ground)), palate, ...claws])), eyes: sway(eyes), muzzle: V(1.0, -0.14, 0).applyMatrix4(place) };
}

/** Écailles polygonales, plus petites sur le cou et la tête, séparées par des sillons et traversées de plis ; elles s'estompent avec la distance. */
const SCALES = /* glsl */`
vec3 pick3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
/** Écaille la plus proche : bord (0) à centre (1), tirage propre à l'écaille, et pente du bombé, déduite des deux centres voisins. */
float scute(vec3 p,out float id,out vec3 slope){vec3 i=floor(p),f=p-i,a=vec3(0.),b=vec3(0.);float near=9.,next=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),c=pick3(i+g),to=f-g-.5-.36*(c*2.-1.);float d=dot(to,to);if(d<near){next=near;b=a;near=d;a=to;id=c.x;}else if(d<next){next=d;b=to;}}
near=sqrt(near);next=sqrt(next);float edge=clamp((next-near)/.3,0.,1.);slope=(b/next-a/near)*6.*edge*(1.-edge)/.3;return edge*edge*(3.-2.*edge);}
float fold(vec3 p){vec3 q=p*vec3(2.4,.75,.9);return smoothstep(.0,.16,abs(vn(q+.4*vn(p*2.))-.5));}
float drape(vec3 p){return fold(p)*.03+vn(p*1.7)*.05;}`;

function hide() {
  const m = mat({ color: '#ffffff', vertexColors: true, rough: 0.78, rim: 0.1, rimColor: '#ffd9a0', rimPow: 3.5 }), weave = m.onBeforeCompile;
  m.onBeforeCompile = (sh, renderer) => {
    weave(sh, renderer);
    sh.fragmentShader = sh.fragmentShader.replace('float pit(vec3 p)', () => `${SCALES}\nfloat pit(vec3 p)`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float size=mix(13.,30.,smoothstep(3.6,9.,vPo.x)),fade=1.-smoothstep(.25,.75,fwidth(vPo.x+vPo.y+vPo.z)*size*.5),plate=1.,tone=.5;vec3 dome=vec3(0.);if(fade>.01)plate=scute(vPo*size,tone,dome);
diffuseColor.rgb*=mix(1.,mix(.5,1.,plate)*(.86+.28*tone),fade)*mix(.68,1.,fold(vPo));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.02,h=drape(vPo);vec3 g=(vec3(drape(vPo+vec3(e,0.,0.)),drape(vPo+vec3(0.,e,0.)),drape(vPo+vec3(0.,0.,e)))-h)/e+dome*.0975*fade;g=normalMatrix*g;normal=normalize(normal-.9*(g-dot(g,normal)*normal));}`);
  };
  m.customProgramCacheKey = () => 'sauropode'; return m;
}

/** Animal prêt à placer ; `tick` balance la queue et, s'il surveille les alentours, le cou. */
export function sauropod({ skin, eyes, muzzle }, seed = 0, calm = 1) {
  const g = new THREE.Group(), parts = [new THREE.Mesh(skin, hide()), new THREE.Mesh(eyes, new THREE.MeshPhysicalMaterial({ color: '#1a0f08', roughness: 0.12, clearcoat: 1 }))]; g.add(...parts); g.muzzle = muzzle;
  g.tick = (t) => parts.forEach((m) => { m.morphTargetInfluences[0] = Math.sin(t * 0.55 + seed * 2.1); m.morphTargetInfluences[1] = calm * Math.sin(t * 0.3 + seed); }); return g;
}
