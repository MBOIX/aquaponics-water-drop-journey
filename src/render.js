import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { WATER_LAYER, WATER_SOURCE } from './kit.js';

const QUAD = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

const DEPTH = /* glsl */`uniform sampler2D c,d;uniform float near,far,focus,aperture;
float z(vec2 p){float q=texture2D(d,p).x;return near*far/(far-q*(far-near));}
float coc(float v){return clamp(aperture*abs(v-focus)/v*(v<focus?.75:1.),0.,1.);}
vec3 pick(vec2 p,out float ok){vec3 q=texture2D(c,p).rgb;ok=(q.r<1e4&&q.g<1e4&&q.b<1e4&&q.r>=0.&&q.g>=0.&&q.b>=0.)?1.:0.;return ok>.5?min(q,vec3(12.)):vec3(0.);}`;

/** Occlusion de contact, en demi-résolution, déduite de la seule profondeur, lue au centre des pixels : à leur frontière, l'arrondi dessinerait des rayures. Sortie : occlusion, distance. */
const OCCLUSION = /* glsl */`varying vec2 u;${DEPTH}uniform mat4 unproject;uniform float reach,zoom,asp;uniform vec2 px;
vec3 at(vec2 p){p=(floor(p/px*2.)+.5)*px*.5;vec4 q=unproject*vec4(vec3(p,texture2D(d,p).x)*2.-1.,1.);return q.xyz/q.w;}
void main(){vec3 o=at(u);float dist=-o.z;if(reach<=0.||dist>far*.9){gl_FragColor=vec4(1.,dist,0.,1.);return;}
vec3 l=o-at(u-vec2(px.x,0.)),r=at(u+vec2(px.x,0.))-o,b=o-at(u-vec2(0.,px.y)),t=at(u+vec2(0.,px.y))-o;
vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,radius=min(.14,reach*zoom*.5/dist),sum=0.;
for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=turn+f*24.;vec3 v=at(u+vec2(cos(a)/asp,sin(a))*f*radius)-o;float len=length(v);
sum+=max(0.,dot(v,n)/(len+1e-4)-.1-.002*dist)*max(0.,1.-len*len/(reach*reach));}
gl_FragColor=vec4(clamp(1.-sum/14.*2.6,0.,1.),dist,0.,1.);}`;

/** Rayon maximal du flou, en fraction de la hauteur d'image. */
const BLUR = 15 / 1080;
/** Grille de repérage : ses cases sont au moins aussi grandes que le disque de flou, qui ne touche donc que les cases voisines. */
export const blurGrid = (w, h) => [Math.max(1, Math.floor(w / (h * BLUR))), Math.floor(1 / BLUR)];

/** Flou le plus fort de chaque case de la grille. */
const SPREAD = /* glsl */`varying vec2 u;${DEPTH}uniform vec2 grid;
void main(){float widest=0.;for(int i=0;i<16;i++)for(int j=0;j<16;j++)widest=max(widest,coc(z(u+((vec2(i,j)+.5)/16.-.5)/grid)));gl_FragColor=vec4(widest,0.,0.,1.);}`;

/**
 * Flou de mise au point, en demi-résolution (disque de Vogel, 44 points). Alpha : débordement du premier plan.
 * Un point plus éloigné que le flou le plus fort du voisinage a un poids nul : la boucle s'arrête là, sans changer l'image.
 */
const DEFOCUS = /* glsl */`varying vec2 u;${DEPTH}uniform vec2 disc,grid;uniform sampler2D spread;
void main(){float cz=z(u),cc=coc(cz),ok;vec3 s=pick(u,ok);float w=ok/(1.+dot(s,vec3(.3,.6,.1))),front=0.,widest=0.;s*=w;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)widest=max(widest,texture2D(spread,u+vec2(i,j)/grid).r);
for(int i=1;i<44;i++){float r=sqrt(float(i)/44.);if(r-.12>widest)break;float a=float(i)*2.39996;vec2 p=u+vec2(cos(a),sin(a))*r*disc;float sz=z(p),own=coc(sz),sc=sz>cz?min(own,cc*1.6):own;
float m=smoothstep(r-.12,r+.12,sc);vec3 q=pick(p,ok);m*=ok/(1.+dot(q,vec3(.3,.6,.1)));s+=q*m;w+=m;if(sz<cz*.97)front+=smoothstep(r-.12,r+.12,own);}
gl_FragColor=vec4(s/max(w,1e-3),clamp(front/44.*2.4,0.,1.));}`;

/** Assemble l'image nette, le flou et l'occlusion (lissée en respectant les contours). */
const ASSEMBLE = /* glsl */`varying vec2 u;${DEPTH}uniform sampler2D soft,shade;uniform float exposure;uniform vec2 px;
void main(){float cz=z(u),cc=coc(cz),ok;vec3 sharp=pick(u,ok);vec4 b=texture2D(soft,u);float k=max(smoothstep(.03,.2,cc),b.a);if(ok<.5)k=1.;vec3 q=mix(sharp,b.rgb,k);
float sum=0.,w=1e-4;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 a=texture2D(shade,u+vec2(i,j)*px*1.4).rg;float m=max(0.,1.-abs(a.g-cz)/(.04*cz+.02))+1e-3;sum+=a.r*m;w+=m;}
float ao=mix(sum/w,1.,smoothstep(.9,3.,dot(q,vec3(.3,.6,.1))));gl_FragColor=vec4(q*mix(vec3(ao*ao*.4+ao*.6),vec3(ao),.4)*exposure,1.);}`;

const COPY = 'varying vec2 u;uniform sampler2D c;void main(){gl_FragColor=texture2D(c,u);}';

/**
 * Rendu de la scène, occlusion de contact, mise au point, puis surfaces d'eau (calque WATER_LAYER),
 * qui réfractent l'image déjà assemblée.
 */
class LensPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera; this.scene = null; this.needsSwap = true;
    const target = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.target = target({ samples: 4, depthBuffer: true }); this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.shade = target(); this.spread = target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.soft = target(); this.assembled = target();
    const value = (v) => ({ value: v });
    this.uniforms = {
      c: value(this.target.texture), d: value(this.target.depthTexture), soft: value(this.soft.texture), shade: value(this.shade.texture),
      near: value(0.1), far: value(100), focus: value(5), aperture: value(0.5), exposure: value(1), reach: value(0.8), zoom: value(1), asp: value(1.6),
      unproject: value(new THREE.Matrix4()), px: value(new THREE.Vector2()), disc: value(new THREE.Vector2()), grid: value(new THREE.Vector2()), spread: value(this.spread.texture),
    };
    const quad = (fragmentShader, uniforms = this.uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false }));
    this.steps = [[quad(OCCLUSION), this.shade], [quad(SPREAD), this.spread], [quad(DEFOCUS), this.soft], [quad(ASSEMBLE), this.assembled]];
    this.copy = quad(COPY, { c: value(this.assembled.texture) });
    WATER_SOURCE.image.value = this.assembled.texture; WATER_SOURCE.depth.value = this.target.depthTexture;
  }

  setSize(w, h) {
    [this.target, this.assembled].forEach((t) => t.setSize(w, h)); [this.shade, this.soft].forEach((t) => t.setSize(w >> 1, h >> 1));
    this.uniforms.px.value.set(2 / w, 2 / h); this.uniforms.disc.value.set(h / w, 1).multiplyScalar(BLUR); this.uniforms.grid.value.set(...blurGrid(w, h)); this.spread.setSize(...blurGrid(w, h)); this.uniforms.asp.value = w / h;
    WATER_SOURCE.size.value.set(w, h);
  }

  render(renderer, write) {
    const { camera, scene, uniforms } = this;
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, camera);
    uniforms.near.value = camera.near; uniforms.far.value = camera.far; uniforms.zoom.value = camera.projectionMatrix.elements[5]; uniforms.unproject.value.copy(camera.projectionMatrixInverse);
    this.steps.forEach(([quad, target]) => { renderer.setRenderTarget(target); quad.render(renderer); });
    renderer.setRenderTarget(write); renderer.clear(); this.copy.render(renderer); this.renderWater(renderer);
  }

  renderWater(renderer) {
    const { autoClear, shadowMap } = renderer, mask = this.camera.layers.mask, shadows = shadowMap.autoUpdate;
    renderer.autoClear = false; shadowMap.autoUpdate = false; this.camera.layers.set(WATER_LAYER);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear; shadowMap.autoUpdate = shadows; this.camera.layers.mask = mask;
  }
}

/** Halo lumineux calculé en demi-résolution : il est flou par nature. */
class SoftBloomPass extends UnrealBloomPass {
  setSize(w, h) { super.setSize(w >> 1, h >> 1); }
}

const GRADE = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, veil: { value: 0 }, asp: { value: 1.7 } },
  vertexShader: QUAD,
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,veil,asp;
void main(){vec2 c=u-.5;float r=length(c*vec2(asp,1.));vec2 k=normalize(c+1e-5)*sin(r*26.-t*9.)*.012*veil;vec2 p=u+k;vec2 ca=c*r*.0035;
vec3 q=vec3(texture2D(tDiffuse,p+ca).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-ca).b);
float l=dot(q,vec3(.2126,.7152,.0722));q=mix(vec3(l),q,1.1);q=mix(q,q*q*(3.-2.*q),.28);q*=1.-.42*smoothstep(.45,1.15,r);
q+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
float iris=smoothstep(0.,1.,veil);gl_FragColor=vec4(mix(q,vec3(.008,.035,.045),iris),1.);}`,
};

export class CinemaRenderer {
  constructor(canvas, camera, { keepBuffer = false } = {}) {
    this.camera = camera;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: keepBuffer });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
    this.lens = new LensPass(camera);
    this.bloom = new SoftBloomPass(new THREE.Vector2(4, 4), 0.42, 0.7, 1.0);
    this.grade = new ShaderPass(GRADE);
    [this.lens, this.bloom, new OutputPass(), this.grade].forEach((p) => this.composer.addPass(p));
    this.ratio = Math.min(window.devicePixelRatio, 1.5);
    this.slowFrames = 0;
    this.resize();
  }

  resize() {
    const [w, h] = [window.innerWidth, window.innerHeight];
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.grade.uniforms.asp.value = w / h;
  }

  /** Baisse la résolution si la machine peine. */
  adapt(dt) {
    this.slowFrames = dt > 1 / 38 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.85); this.slowFrames = 0; this.resize(); }
  }

  /** Compile pour la cible de rendu hors écran : les programmes diffèrent de ceux d'un rendu direct à l'écran. */
  compile(scene, camera) {
    this.renderer.setRenderTarget(this.lens.target); const done = this.renderer.compileAsync(scene, camera); this.renderer.setRenderTarget(null);
    return done;
  }

  render(scene, { focus, aperture, bloom, veil, time }) {
    const { uniforms } = this.lens; this.lens.scene = scene;
    uniforms.exposure.value = scene.userData.exposure; uniforms.reach.value = scene.userData.reach; uniforms.focus.value = focus; uniforms.aperture.value = aperture;
    this.bloom.strength = bloom; this.grade.uniforms.veil.value = veil; this.grade.uniforms.t.value = time;
    this.composer.render();
  }
}
