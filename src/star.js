import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, NOISE_MAP, TIME, V, add, group, random } from './kit.js';

/** Étendue de la couronne et hauteur des protubérances, en rayons de l'étoile. */
const CORONA = 2.6, FLAMES = 1.3;
/** Groupes de taches, d'où partent les arches de gaz : latitude et longitude en degrés, taille en rayons. */
export const ACTIVE = [[16, 62, 0.2], [-19, 98, 0.17], [24, 128, 0.14], [-12, 34, 0.15], [-27, 150, 0.16], [13, 205, 0.18], [-17, 262, 0.17], [21, 318, 0.16]];

/** Nombre de filets de gaz par groupe d'arches. */
const STRANDS = 34;

const radians = THREE.MathUtils.degToRad;
/** Direction d'un point de la surface ; la longitude 90° fait face à la caméra. */
export const spot = (latitude, longitude) => V(Math.cos(radians(latitude)) * Math.cos(radians(longitude)), Math.sin(radians(latitude)), Math.cos(radians(latitude)) * Math.sin(radians(longitude)));

const VERTEX = /* glsl */`uniform float radius;varying vec3 p;varying vec3 eye;
void main(){p=position/radius;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/radius;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

/** Couleur d'un gaz de plus en plus chaud, du rouge sombre au blanc doré. */
const HEAT = /* glsl */`vec3 heat(float t){return vec3(1.5,1.12,.72)*pow(vec3(clamp(t,0.,1.25)),vec3(.95,2.1,4.4));}`;

const SURFACE = /* glsl */`${NOISE}${HEAT}uniform float uT;uniform vec4 groups[${ACTIVE.length}];varying vec3 p;varying vec3 eye;
/** Bulles de gaz chaud séparées par des sillons plus froids, à plusieurs tailles, qui se déforment lentement. */
float ridge(float v){return 1.-abs(2.*v-1.);}
float cells(vec3 q){float a=vn(q),b=vn(RT*q*1.13+7.3);return smoothstep(.0,.34,abs(a-.5)+abs(b-.5));}
void main(){
vec3 n=normalize(p),ray=normalize(p-eye);float mu=max(0.,-dot(n,ray));
vec3 flow=vec3(fbm(n*2.6+uT*.012),fbm(n*2.6+11.-uT*.01),fbm(n*2.6+23.))-.5,q=n+flow*.16;
float wide=fbm(q*3.1+3.),grain=cells(q*19.+uT*.05),fine=cells(q*47.-uT*.09),thread=ridge(fbm(q*9.+flow*3.+uT*.03));
float near=0.;for(int i=0;i<${ACTIVE.length};i++)near=max(near,1.-smoothstep(.1,1.7,distance(n+flow*.09,groups[i].xyz)/groups[i].w));
/** Les taches d'un groupe : cœur sombre, et pénombre striée autour. */
float seeds=vn(n*21.+flow*2.)*.72+vn(n*47.)*.28,limit=1.03-.485*smoothstep(.3,1.,near),umbra=smoothstep(.025,.085,seeds-limit),penumbra=smoothstep(-.045,.015,seeds-limit);
float t=.515+.46*(wide-.5)+.21*(grain-.5)+.09*(fine-.5)+.16*(thread-.62);
float dark=smoothstep(.72,.84,ridge(fbm(q*2.3+17.)))*smoothstep(.47,.62,fbm(q*5.+31.));t-=dark*.17;
float plage=near*smoothstep(.36,.66,fbm(n*13.+flow*4.));t+=plage*(.10+.36*pow(thread,2.5));
t=mix(t,.40+.20*(ridge(vn(n*120.+flow*14.))-.5),penumbra*.85);t=mix(t,.15,umbra*.9);
/** Le bord paraît plus sombre et plus rouge, sauf un mince liseré de gaz brillant. */
t*=mix(.50,1.10,pow(mu,.6));float edge=pow(1.-mu,5.);
gl_FragColor=vec4(heat(t)+vec3(1.1,.26,.05)*edge*(.55+.6*fbm(n*30.+uT*.1)),1.);}`;

/**
 * Autour du disque : couronne en longs rayons, et protubérances, nappes de gaz suivies pas à pas le long du regard.
 * Tout dépend de la direction depuis le centre, donc le dessin tourne avec l'étoile.
 */
const AROUND = /* glsl */`${NOISE}${HEAT}uniform float uT,flames,corona;varying vec3 p;varying vec3 eye;
void main(){vec3 ray=normalize(p-eye);float middle=-dot(eye,ray);vec3 closest=eye+ray*middle;float r=length(closest);if(r<.96)discard;r=max(r,1.);vec3 d=closest/r;
float rays=fbm(d*3.2+uT*.006),hair=fbm(vec3(d*13.)+rays*2.),long_=pow(smoothstep(.34,.72,rays),1.6);
float fall=1./(1.+pow((r-1.)*(4.6-2.9*long_),1.35)*7.)*(1.-smoothstep(corona*.55,corona,r));
vec3 c=mix(vec3(1.,.30,.09),vec3(.95,.62,.42),smoothstep(1.02,1.5,r))*fall*(.30+.75*long_)*(.6+.8*hair)*.62;
if(r<flames){float half_=sqrt(flames*flames-r*r),gas=0.,hot=0.;const int STEPS=14;float shift=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
for(int i=0;i<STEPS;i++){float s=(float(i)+shift)/float(STEPS)*2.-1.;vec3 at=closest+ray*half_*s;float h=length(at),up=(h-1.)/(flames-1.);if(up<0.)continue;vec3 a=at/h;
float where=smoothstep(.53,.70,vn(a*3.4+5.+uT*.004)),sheet=1.-abs(2.*fbm(at*7.5+vec3(0.,0.,uT*.03)+(vn(a*5.)-.5)*3.)-1.);
float g=where*smoothstep(.80,.97,sheet)*(1.-smoothstep(.15,.95,up));gas+=g;hot+=g*(1.-up);}
gas*=half_*2./float(STEPS);hot*=half_*2./float(STEPS);c+=vec3(1.6,.36,.08)*gas*3.2+vec3(1.4,.8,.4)*hot*hot*2.;}
float tips=1.012+.028*pow(vn(d*70.+uT*.12),2.)+.012*vn(d*26.);c+=vec3(1.5,.42,.10)*(1.-smoothstep(1.,tips,r))*.9;
gl_FragColor=vec4(c,1.);}`;

/** Arches de gaz guidées par le champ magnétique : la matière y circule, plus vive aux pieds. */
const ARCH_VERTEX = 'attribute float strand;varying vec2 u;varying float s;varying vec3 n,w;void main(){u=uv;s=strand;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);w=normalize(-q.xyz);gl_Position=projectionMatrix*q;}';
const ARCH = /* glsl */`${NOISE}uniform float uT;varying vec2 u;varying float s;varying vec3 n,w;
void main(){float foot=abs(u.x*2.-1.),clot=vn(vec3(u.x*9.-uT*(.25+.3*s),s*31.,2.)),soft=pow(max(0.,dot(n,w)),1.5);
vec3 c=mix(vec3(1.2,.26,.05),vec3(1.3,.72,.34),foot*foot*.6+clot*.25);gl_FragColor=vec4(c*soft*(.08+.95*clot*clot+.25*foot*foot*foot),1.);}`;

/** Un faisceau d'arches entre les deux pôles d'un groupe de taches. */
function arches([latitude, longitude, size], radius, seed) {
  const r = random(seed), up = spot(latitude, longitude), tangent = V(0, 1, 0).cross(up).normalize().applyAxisAngle(up, r.around(0.5)), side = up.clone().cross(tangent);
  return Array.from({ length: STRANDS }, (_, i) => {
    const wide = size * r.between(0.25, 1), high = wide * r.between(0.75, 1.15), lean = r.around(0.3), drift = r.around(size * 0.4);
    const foot = (sign) => up.clone().addScaledVector(tangent, sign * wide + r.around(0.02)).addScaledVector(side, drift + r.around(0.02)).normalize();
    const [a, b] = [foot(-1), foot(1)], points = Array.from({ length: 25 }, (__, k) => { const f = k / 24, lift = Math.sin(Math.PI * f); return a.clone().lerp(b, f).normalize().multiplyScalar(0.995 + high * lift).addScaledVector(side, lean * high * lift).multiplyScalar(radius); });
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, radius * r.between(0.0009, 0.0024), 5);
    g.setAttribute('strand', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i / STRANDS), 1)); return g;
  });
}

/** Étoile massive : surface bouillonnante, taches, arches de gaz, protubérances et couronne. `turn(seconds)` la fait tourner. */
export function star(radius) {
  const body = group(null), shared = { uN: NOISE_MAP, uT: TIME, radius: { value: radius } }, active = ACTIVE.map(([latitude, longitude, size]) => { const { x, y, z } = spot(latitude, longitude); return new THREE.Vector4(x, y, z, size); });
  const glowing = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  add(body, new THREE.SphereGeometry(radius, 192, 128), new THREE.ShaderMaterial({ uniforms: { ...shared, groups: { value: active } }, vertexShader: VERTEX, fragmentShader: SURFACE }));
  add(body, new THREE.SphereGeometry(radius * CORONA, 64, 48), new THREE.ShaderMaterial({ uniforms: { ...shared, flames: { value: FLAMES }, corona: { value: CORONA } }, vertexShader: VERTEX, fragmentShader: AROUND, side: THREE.BackSide, ...glowing }));
  add(body, mergeGeometries(ACTIVE.flatMap((group_, i) => arches(group_, radius, 300 + i))), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: ARCH_VERTEX, fragmentShader: ARCH, ...glowing }));
  body.turn = (seconds) => { body.rotation.y = seconds * 0.012; };
  return body;
}
