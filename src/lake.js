import * as THREE from 'three';
import { NOISE, NOISE_MAP, TIME, WATER_SOURCE } from './kit.js';

/** Définition du reflet, en part de l'image : les vaguelettes le brouillent de toute façon. */
const SHARPNESS = 0.4;
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);

/**
 * Place `to` comme le reflet de `from` dans le plan d'eau `level`, et n'y garde que ce qui dépasse de l'eau.
 * L'image obtenue est retournée de gauche à droite : un point de la surface vu en (u, v) s'y lit en (1 - u, v).
 */
export function mirrorCamera(from, to, level = 0) {
  to.matrixWorld.makeScale(1, -1, 1).setPosition(0, 2 * level, 0).multiply(from.matrixWorld).multiply(FLIP);
  to.matrixWorldInverse.copy(to.matrixWorld).invert(); to.projectionMatrix.copy(from.projectionMatrix);
  const p = to.projectionMatrix.elements; p[8] *= -1; // le décalage de cadre, lui aussi, s'inverse
  const { normal, constant } = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level).applyMatrix4(to.matrixWorldInverse), clip = new THREE.Vector4(normal.x, normal.y, normal.z, constant);
  const corner = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  clip.multiplyScalar(2 / clip.dot(corner)); [p[2], p[6], p[10], p[14]] = [clip.x, clip.y, clip.z + 1, clip.w];
  to.projectionMatrixInverse.copy(to.projectionMatrix).invert(); return to;
}

/** Profondeur du fond sous la surface, lue par le dessin de l'eau. */
function soundings(bed, width, depth, x0, z0) {
  const [nx, nz] = [320, 200], data = new Uint16Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) data[j * nx + i] = THREE.DataUtils.toHalfFloat(-bed(x0 + ((i + 0.5) / nx - 0.5) * width, z0 + ((j + 0.5) / nz - 0.5) * depth));
  return Object.assign(new THREE.DataTexture(data, nx, nz, THREE.RedFormat, THREE.HalfFloatType), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

const VERTEX = 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const FRAGMENT = /* glsl */`${NOISE}uniform float uT,fogDensity;uniform sampler2D mirror,depths;uniform vec2 size,extent,centre;uniform vec3 deep,sun,sunColor,fogColor,sip;uniform mat4 projectionMatrix;varying vec3 w;
/** Pente des vaguelettes : houle courte poussée par une brise irrégulière, qui s'efface avec la distance. */
vec2 swell(vec2 p,float freq,vec2 go,float k){vec3 q=vec3(p*freq+go*uT,uT*.12*freq);float e=.22,h=vn(q);return k*(vec2(vn(q+vec3(e,0.,0.)),vn(q+vec3(0.,e,0.)))-h)/e;}
void main(){vec3 to=cameraPosition-w;float far=length(to);vec3 V=to/far;vec2 p=w.xz;
float breeze=smoothstep(.35,.7,vn(vec3(p*.09+uT*.02,3.)));
vec2 slope=swell(p,.75,vec2(.10,.16),.045)+swell(p*mat2(.8,.6,-.6,.8),2.3,vec2(-.22,.3),.05*mix(.35,1.,breeze))*exp(-far*.035)+swell(p*mat2(.6,-.8,.8,.6),6.7,vec2(.5,.4),.06*breeze)*exp(-far*.10);
vec2 from=p-sip.xz;float r=length(from);slope+=from/max(r,.05)*.13*cos(r*11.-uT*5.2)*exp(-r*.85)*smoothstep(.04,.3,r);
vec3 N=normalize(vec3(-slope.x,1.,-slope.y));float f=clamp(dot(N,V),.03,1.),shine=.02+.98*pow(1.-f,5.);
vec3 tilt=(viewMatrix*vec4(-slope.x,0.,-slope.y,0.)).xyz;vec2 u=gl_FragCoord.xy/size,bend=vec2(-tilt.x*f*2.,tilt.z)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);u.x=1.-u.x;
vec3 sky=vec3(0.);for(int i=-1;i<=1;i++)sky+=min(texture2D(mirror,clamp(u+bend*(1.+.35*float(i))+vec2(0.,.0035*float(i)),.003,.997)).rgb,vec3(6.));sky/=3.;
float low=max(0.,texture2D(depths,(p-centre)/extent+.5).r),clear=exp(-low*2.1/sqrt(1.-(1.-f*f)/1.77));
vec3 body=deep*(.7+.6*vn(vec3(p*.15,1.)));float glint=pow(max(0.,dot(reflect(-V,N),sun)),420.);
vec3 c=sky*shine*.94+body*(1.-shine)*(1.-clear)+sunColor*glint*1.6;float rim=smoothstep(.05,.0,low)*smoothstep(-.0,.02,low);
float cover=1.-(1.-shine)*clear;c+=vec3(.5,.46,.4)*rim*.25;
float mist=1.-exp(-fogDensity*fogDensity*far*far);gl_FragColor=vec4(mix(c,fogColor*cover,mist),cover);}`;

/**
 * Lac calme au niveau 0 : reflet exact de la scène, fond visible près des bords, traînée du soleil.
 * `bed(x, z)` : hauteur du fond ; `sip` : point de la surface d'où partent des ondes ;
 * `unseen` : objets trop bas pour compter dans le reflet, qu'il est inutile d'y dessiner.
 */
export function lake({ width, depth, x = 0, z = 0, bed, scene, sun, sunColor = '#ffe0b0', deep = '#16302c', sip, unseen = [] }) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), eye = Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false });
  const value = (v) => ({ value: v }), material = new THREE.ShaderMaterial({
    transparent: true, premultipliedAlpha: true, fog: false, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { uN: NOISE_MAP, uT: TIME, size: WATER_SOURCE.size, mirror: value(target.texture), depths: value(soundings(bed, width, depth, x, z)), extent: value(new THREE.Vector2(width, depth)), centre: value(new THREE.Vector2(x, z)), deep: value(new THREE.Color(deep)), sun: value(sun.clone().normalize()), sunColor: value(new THREE.Color(sunColor)), fogColor: value(scene.fog.color), fogDensity: value(scene.fog.density), sip: value(sip) },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), material); mesh.position.set(x, 0, z); mesh.renderOrder = -1;
  mesh.onBeforeRender = (renderer, _, camera) => {
    const { autoClear, shadowMap } = renderer, previous = renderer.getRenderTarget(), shadows = shadowMap.autoUpdate, { x: w, y: h } = WATER_SOURCE.size.value;
    target.setSize(Math.max(4, Math.round(w * SHARPNESS)), Math.max(4, Math.round(h * SHARPNESS))); mirrorCamera(camera, eye);
    [mesh, ...unseen].forEach((o) => { o.visible = false; }); shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(previous);
    [mesh, ...unseen].forEach((o) => { o.visible = true; }); shadowMap.autoUpdate = shadows; renderer.autoClear = autoClear;
  };
  return mesh;
}
