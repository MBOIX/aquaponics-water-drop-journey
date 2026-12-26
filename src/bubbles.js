import * as THREE from 'three';
import { NOISE, NOISE_MAP, TIME, random } from './kit.js';

/** Rayon des bulles au tuyau et en surface, dans l'unité du décor (12,4 pour un mètre) : environ 0,5 puis 2,6 mm. */
const FINE = 0.0065, GROWTH = 5, screenSize = new THREE.Vector2();

/** Grossissement d'une bulle et part des bulles encore distinctes, selon la hauteur (0 au tuyau, 1 en surface). La détente ne compte presque pas sur 50 cm d'eau : les bulles fusionnent, donc leur nombre baisse. */
const COALESCENCE = `float swelling(float h){return 1.+${(GROWTH - 1).toFixed(2)}*pow(h,.9);}
float survivors(float h){return max(.07,pow(swelling(h),-1.8));}`;

/**
 * Panache d'un anneau de tuyau microporeux : chaque pore émet un chapelet de bulles fines, qui grossissent, accélèrent et zigzaguent.
 * `radius` et `hose` : rayons de l'anneau et du tuyau ; `rise` : hauteur jusqu'à la surface ; `duration` : durée de la montée, en secondes.
 */
export function bubblePlume({ count, radius, hose, rise, duration, pores = 340, seed = 1 }) {
  const r = random(seed), start = [], own = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.floor(r() * pores) + r.around(0.12)) / pores * 2 * Math.PI, around = r.around(1.25), q = radius + Math.sin(around) * hose;
    start.push(Math.cos(a) * q, Math.cos(around) * hose, Math.sin(a) * q); own.push(r(), r(), r.between(0.6, 1.35), r() * 6.283);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(start, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uN: NOISE_MAP, uT: TIME, rise: { value: rise }, rate: { value: 1 / duration }, screen: { value: 900 }, tint: { value: new THREE.Color('#e4fff6') }, depths: { value: new THREE.Color('#1d6a5e') } },
    vertexShader: `${NOISE}${COALESCENCE}
attribute vec4 own;uniform float screen,uT,rise,rate;varying float seen,big,spin,fine;
void main(){float life=fract(own.x+uT*rate*mix(.88,1.12,own.w/6.283)),h=mix(life,life*life,.55);
big=swelling(h)*own.z;spin=own.w+uT*3.;
seen=step(own.y,survivors(h))*smoothstep(0.,.015,life)*smoothstep(1.,.985,life);
vec3 p=position;p.y+=h*(rise-position.y);p.xz*=1.-.2*smoothstep(0.,.8,h)+(fract(own.y*37.)-.6)*.55*smoothstep(0.,.7,h);
vec2 sway=vec2(vn(vec3(position.xz*1.1,h*2.2-uT*.55)),vn(vec3(position.zx*1.1+7.,h*2.2-uT*.55)))-.5;p.xz+=sway*1.5*h;
p.xz+=vec2(cos(spin*2.6),sin(spin*2.6))*.028*smoothstep(2.,4.,big);
vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
float across=${FINE}*big*projectionMatrix[1][1]/-q.z*screen;gl_PointSize=max(across,1.6);fine=smoothstep(9.,2.5,across);seen*=min(1.,across/1.6)*smoothstep(.25,.8,-q.z);if(seen<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
    // Bulle d'air vue sous l'eau : centre transparent, couronne argentée par réflexion totale, reflet du ciel en haut.
    fragmentShader: `uniform vec3 tint,depths;varying float seen,big,spin,fine;
void main(){vec2 c=gl_PointCoord*2.-1.;float flat_=smoothstep(2.4,5.,big)*.26;c.y*=1.+flat_;c.x+=c.y*sin(spin)*flat_*.5;float d=dot(c,c);if(d>1.)discard;
float z=sqrt(1.-d),rim=pow(1.-z,1.5),up=-c.y;float spark=smoothstep(.24,.05,length(c-vec2(-.3,-.42)))+.5*smoothstep(.16,.04,length(c-vec2(.34,.44)));
vec3 q=mix(depths,tint,clamp(.35+.55*up+.4*rim,0.,1.));q=mix(q+spark*1.3,tint,fine);
gl_FragColor=vec4(q,seen*mix(clamp(.16+.95*rim+spark,0.,1.),.8,fine)*smoothstep(1.,.86,d));}`,
  });
  const plume = new THREE.Points(g, material); plume.frustumCulled = false; // les bulles quittent leur point de départ
  plume.onBeforeRender = (renderer) => { material.uniforms.screen.value = renderer.getDrawingBufferSize(screenSize).y; };
  return plume;
}
