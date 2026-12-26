import * as THREE from 'three';
import { V, mat, stage, add, group, instances, animateInstances, random, motes, heroDrop, glow, blob, spline, smooth, mix, profile, lightShafts, NOISE, NOISE_MAP } from '../kit.js';
import { tile } from '../surfaces.js';
import { DRAIN_END, STRAINER, TANK_LOOK, tankBottom } from './fond-de-cuve.js';

const TAU = Math.PI * 2;
/** La cuve de l'étape précédente, agrandie pour que l'intérieur du tube ait un rayon de 1. */
const ZOOM = 1.08 / STRAINER.radius, LIFT = 15.64, fromTank = (point) => point.clone().multiplyScalar(ZOOM).add(V(0, LIFT, 0));
const EYE = fromTank(DRAIN_END.eye), TARGET = fromTank(DRAIN_END.target), DROP = fromTank(DRAIN_END.drop), DROP_SIZE = DRAIN_END.size * ZOOM;
/** Trajet complet, depuis la caméra de l'étape précédente : fente de la crépine, colonne montante, conduite horizontale, chute dans le filtre. Le tube a un rayon de 1. */
const JOURNEY = spline(EYE, [-2, 2.95, 3.6], DROP, [-0.764, 2.79, 0.764], [-0.25, 3.2, 0.25], [0, 4.6, 0], [0, 9, 0], [0, 15, 0], [0, 22, 0], [0, 25, 0], [0.8, 28, 0], [3, 29.2, 0], [7, 29.4, 0], [20, 29.3, 0], [50, 29.1, 0], [80, 28.9, 0], [92, 28.8, 0], [96, 28.4, 0], [98.4, 26.6, 0], [99, 24, 0], [99, 19, 0], [99, 12, 0], [99, 4, 0]);
const PIPE = spline([0, 6.3, 0], [0, 15, 0], [0, 22, 0], [0, 25, 0], [0.8, 28, 0], [3, 29.2, 0], [7, 29.4, 0], [20, 29.3, 0], [50, 29.1, 0], [80, 28.9, 0], [92, 28.8, 0], [96, 28.4, 0], [98.4, 26.6, 0], [99, 24, 0], [99, 19, 0]);
JOURNEY.arcLengthDivisions = PIPE.arcLengthDivisions = 1200;
/** Part du trajet déjà derrière la goutte quand l'étape commence : la distance entre elle et la caméra. */
const START = 0.0391;
/** Distance parcourue par la goutte selon l'avancement : aspiration lente, montée, saut, freinage dans le filtre. */
const travelled = profile([[0, START], [0.05, 0.0402], [0.1, 0.046], [0.15, 0.056], [0.2, 0.07], [0.36, 0.194], [0.46, 0.257], [0.53, 0.295], [0.78, 0.768], [0.84, 0.849], [0.9, 0.904], [1, 0.985]]);
/** Intensité du saut : départ franc, sortie nette. */
const warpAt = (u) => smooth(0.49, 0.56, u) * (1 - smooth(0.75, 0.79, u));
/** Passage de la lumière de la cuve à celle du tuyau, pendant que la caméra franchit la fente. */
const insideAt = (u) => smooth(0.13, 0.2, u);
const fallAt = (u) => smooth(0.79, 0.87, u);
/** Même amorti que la caméra du réalisateur, pour que la goutte reste devant l'objectif. */
const eased = (p) => smooth(0, 1, p) * 0.75 + p * 0.25;

/** Conduite en PVC extrudé : stries fines dans la longueur, manchons collés tous les quelques diamètres. */
function pipe(scene) {
  const bore = mat({ surface: 'plastique', color: '#8a9694', rough: 1.3, coat: 0.12, side: THREE.BackSide, glow: '#1d3a3c', glowPower: 0.2 });
  add(scene, tile(new THREE.TubeGeometry(PIPE, 900, 1, 72), 'plastique', PIPE.getLength() / 6, 1), bore);
  const joints = 13, forward = V(0, 0, 1), seams = instances(new THREE.TorusGeometry(1, 0.035, 10, 72), mat({ color: '#6f7b7a', rough: 0.45, coat: 0.4 }), joints * 2, (d, i) => {
    const u = (Math.floor(i / 2) + 0.35) / joints + (i % 2) * 0.007; PIPE.getPointAt(u, d.position); d.quaternion.setFromUnitVectors(forward, PIPE.getTangentAt(u));
  });
  scene.add(seams); return bore;
}

/** Filtre radial vu de l'intérieur : cylindre de tranquillisation, fût, déversoir et lit de boues. */
function drum(scene) {
  const g = group(scene, 99, 0, 0), blue = mat({ color: '#2a5a80', color2: '#1f4766', freq: 0.2, rough: 0.4, coat: 0.5, side: THREE.BackSide, caustic: 0.6 });
  add(g, new THREE.CylinderGeometry(11.5, 11.5, 36, 96, 1, true), blue, 0, 9, 0);
  add(g, new THREE.CylinderGeometry(3.65, 3.65, 14, 72, 1, true), mat({ color: '#8fb0bb', rough: 0.4, coat: 0.2, side: THREE.DoubleSide, opacity: 0.26, rim: 0.25, rimColor: '#dffcff' }), 0, 14, 0);
  const lip = add(g, new THREE.TorusGeometry(3.65, 0.12, 12, 96), mat({ color: '#dfe9e9', rough: 0.4 }), 0, 7, 0); lip.rotation.x = Math.PI / 2;
  add(g, blob(1, 5, 0.12, 2.4, 6), mat({ color: '#94703f', color2: '#5a3f20', freq: 3, bump: 1.2, rough: 1 }), 0, -9, 0).scale.set(11, 3, 11);
  const shafts = lightShafts(10, 26, 9, '#c9f3ff', 0.22); shafts.position.y = 11; g.add(shafts);
  g.add(motes({ count: 700, box: [20, 30, 20], size: 0.07, color: '#dffcff', speed: [0, -0.4, 0], opacity: 0.6 }));
  return g;
}

/** Tunnel d'hyperespace : nappes bleutées étirées le long de la conduite. */
function hyperspace(scene) {
  const line = spline([8, 29.4, 0], [20, 29.3, 0], [50, 29.1, 0], [80, 28.9, 0], [92, 28.8, 0]);
  const uniforms = { uN: NOISE_MAP, warp: { value: 0 }, run: { value: 0 } };
  const veil = add(scene, new THREE.TubeGeometry(line, 160, 0.94, 48), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 at;varying vec2 u;void main(){at=position;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${NOISE}uniform float warp,run;varying vec3 at;varying vec2 u;void main(){float a=u.y*6.2832+at.x*.035;vec2 ring=vec2(cos(a),sin(a));
float wide=fbm(vec3(ring*2.6,at.x*.05-run*.06)),fine=fbm(vec3(ring*13.,at.x*.09-run*.16));
float glowing=pow(wide*1.25,4.)*.8+pow(fine*1.35,7.)*1.5;float ends=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x);
gl_FragColor=vec4(mix(vec3(.05,.22,.75),vec3(.75,.92,1.),smoothstep(.3,1.6,glowing))*glowing,warp*ends);}`,
  }));
  const r = random(12), count = 420, streak = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), seeds = [];
  for (let i = 0; i < count; i++) seeds.push(r() * TAU, r.between(0.36, 0.92), r(), r.between(0.4, 1.4));
  const geometry = new THREE.InstancedBufferGeometry(); geometry.index = streak.index; geometry.setAttribute('position', streak.attributes.position); geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4)); geometry.instanceCount = count;
  const stars = add(scene, geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 seed;uniform float warp,run;varying float along,tone;void main(){along=position.x+1.;tone=seed.w;
float head=mod(seed.z*70.-run*seed.w,70.)-4.,stretch=mix(.05,15.,warp*warp)*seed.w;vec2 ring=vec2(cos(seed.x),sin(seed.x));
vec3 p=vec3(head+position.x*-stretch,ring*seed.y+vec2(-ring.y,ring.x)*position.y*.0065);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'uniform float warp;varying float along,tone;void main(){gl_FragColor=vec4(mix(vec3(.3,.55,1.),vec3(.95,.98,1.),tone*.7)*1.7,warp*pow(along,1.8));}',
  }));
  stars.frustumCulled = false;
  const flash = glow('#dff2ff', 1, 0); flash.material.depthTest = false; scene.add(flash);
  return { uniforms, veil, stars, flash };
}

/** Dans le tuyau : la goutte passe une fente de la crépine, remonte la colonne, file jusqu'au filtre radial et y tombe. */
export function conduite() {
  const scene = stage({ ...TANK_LOOK, fog: TANK_LOOK.fog / ZOOM, shadow: 36, reach: 0.8 * ZOOM }), r = random(77), { key } = scene.userData, sky = scene.children.find((o) => o.isHemisphereLight);
  const { tank, lining, update: live } = tankBottom({ zoom: ZOOM, lift: LIFT, column: 2.1 }), dark = lining.color.clone(); scene.add(tank);
  const filter = drum(scene), signs = [[-1.12, 4.3, 0.2], [0.5, 17, 0.8], [102.4, 9, 1]].map((at) => group(scene, ...at));
  const bore = pipe(scene), clean = bore.color.clone(), deep = new THREE.Color('#0a1a3c');
  const jump = hyperspace(scene);
  const flocs = instances(blob(0.05, 2, 0.45, 2, 8), mat({ color: '#a07a44', color2: '#5a3f20', freq: 8, rough: 1 }), 260, () => {}); scene.add(flocs);
  const seeds = Array.from({ length: 260 }, () => [r(), r() * TAU, 0.48 + 0.4 * r(), r.between(0.5, 1.7)]);
  const drop = heroDrop(DROP_SIZE); scene.add(drop);
  const lamp = new THREE.PointLight('#cfefff', 5, 9, 1.4); scene.add(lamp);
  const at = V(0, 0, 0), ahead = V(0, 0, 0), eye = V(0, 0, 0), aim = V(0, 0, 0);

  /** Caméra : dans le dos de la goutte, légèrement au-dessus d'elle ; l'horizon reste orienté vers le filtre. */
  const follow = (u) => {
    const d = travelled(u), fall = fallAt(u), warp = warpAt(u), back = mix(mix(START, 0.0155, smooth(0.02, 0.16, u)), 0.03, fall) - warp * 0.0065;
    JOURNEY.getPointAt(Math.max(0, d - back), eye); JOURNEY.getTangentAt(Math.max(0, d - back), ahead); JOURNEY.getPointAt(Math.min(1, d + 0.006 + warp * 0.05), aim);
    const lift = 0.42 * (1 - fall) * smooth(0.18, 0.26, u) * (1 - warp * 0.45);
    eye.x -= ahead.y * lift + fall * 0.7; eye.y += ahead.x * lift; aim.x += fall * 0.4; eye.x -= smooth(0.88, 1, u) * 1.9; eye.y += smooth(0.88, 1, u) * 0.8;
    aim.lerpVectors(TARGET, aim, smooth(0.15, 0.215, u)); // on ne lève les yeux qu'une fois la fente franchie
    return [eye, aim, mix(mix(DRAIN_END.fov, 74, smooth(0.12, 0.24, u)), 56, fall) + warp * 34];
  };
  /** Au départ, la lumière, la brume et la mise au point sont celles de la cuve. */
  const shots = { conduite: { path: follow, near: 0.04, continues: 'drain' } };
  const relight = (inside) => {
    key.intensity = mix(TANK_LOOK.keyPower, 1.9, inside); sky.intensity = mix(TANK_LOOK.ambient, 0.32, inside) * 2; scene.fog.density = mix(TANK_LOOK.fog / ZOOM, 0.03, inside);
    Object.assign(scene.userData, { exposure: mix(0.85, 0.62, inside), reach: mix(0.8 * ZOOM, 0.5, inside) }); Object.assign(shots.conduite, { aperture: mix(DRAIN_END.aperture, 0.12, inside), bloom: mix(DRAIN_END.bloom, 0.5, inside) });
    lining.color.lerpColors(dark, clean, inside);
  };
  return {
    scene,
    shots,
    labels: { conduite: [['Crépine', 'fentes de 5 mm', signs[0]], ['Colonne montante', 'PVC, Ø 50 mm', signs[1]], ['Cylindre de tranquillisation', 'casse la vitesse', signs[2]]] },
    update({ t, p, dt }) {
      const u = eased(p), d = travelled(u), warp = warpAt(u), fall = fallAt(u), inside = insideAt(u);
      relight(inside); tank.visible = key.shadow.autoUpdate = u < 0.27; if (tank.visible) live(t);
      JOURNEY.getPointAt(d, at); drop.position.copy(at); if (fall) drop.position.z += Math.sin(t * 1.3) * 0.12 * fall;
      // Elle s'aplatit pour franchir la fente, puis reprend sa forme.
      const squeeze = Math.exp(-(((d - 0.0429) / 0.0018) ** 2)); drop.scale.setScalar(mix(mix(DROP_SIZE, 0.2, smooth(0.02, 0.09, u)), 0.42, fall)); drop.scale.y *= 1 - 0.6 * squeeze; drop.scale.x *= 1 + warp * 0.9; drop.tick(t); lamp.position.copy(at).y += 0.3; lamp.intensity = mix(1.5, 6, fall) * (1 - warp * 0.7) * inside; lamp.distance = mix(9, 16, fall);
      filter.visible = u > 0.7; signs[2].visible = u > 0.88; signs[0].visible = u < 0.13; signs[1].visible = u > 0.2 && u < 0.4;
      animateInstances(flocs, (o, i) => {
        const [start, turn, radius, size] = seeds[i], l = 0.07 + ((start + t * 0.02 * (1.15 - radius * 0.5)) % 1) * 0.91, spread = l > 0.9 ? mix(radius, radius * 3.4, smooth(0.9, 0.96, l)) : radius;
        JOURNEY.getPointAt(l, o.position); JOURNEY.getTangentAt(l, ahead); const side = Math.cos(turn + t * 0.3) * spread; o.position.x -= ahead.y * side; o.position.y += ahead.x * side; o.position.z += Math.sin(turn + t * 0.3) * spread;
        o.rotation.set(t + i, i, t * 0.7); o.scale.setScalar(size * (1 - warp) + 0.001);
      });
      bore.color.copy(clean).lerp(deep, warp);
      const { uniforms, veil, stars, flash } = jump; uniforms.warp.value = warp; uniforms.run.value += dt * mix(5, 75, warp); veil.visible = stars.visible = warp > 0.01; stars.position.set(at.x - 2, at.y, 0);
      const burst = Math.exp(-(((u - 0.545) / 0.018) ** 2)) + 1.3 * Math.exp(-(((u - 0.775) / 0.016) ** 2)); flash.material.opacity = Math.min(1, burst); flash.scale.setScalar(2 + burst * 20); flash.position.set(at.x + 14, at.y, 0); flash.visible = burst > 0.01;
    },
  };
}
