import * as THREE from 'three';
import { NOISE, NOISE_MAP, TIME, V, add, group } from './kit.js';

/** Inclinaison du pôle Nord vers la caméra et vers le soleil : l'éclairage est celui de juillet, comme la végétation et la neige de la carte. */
const TILT = { x: 0.16, z: 0.05 };
/** Longitude face à la caméra au début du plan, et vitesse de rotation en radians par seconde : l'Afrique et l'Europe restent en vue. */
const FIRST_LONGITUDE = 30, SPIN = 0.022;
/** Épaisseurs en rayons terrestres, agrandies pour rester visibles à cette distance. */
const TOP = 1.03, CLOUD_HEIGHT = 0.006;

const radians = THREE.MathUtils.degToRad;

/** Direction d'un lieu depuis le centre du globe, dans le repère des textures. */
export const place = (latitude, longitude) => V(Math.cos(radians(latitude)) * Math.cos(radians(longitude)), Math.sin(radians(latitude)), -Math.cos(radians(latitude)) * Math.sin(radians(longitude)));
/** Rotation qui amène une longitude face à la caméra, puis tourne vers l'est comme la vraie Terre. */
export const spin = (seconds) => -Math.PI / 2 - radians(FIRST_LONGITUDE) + seconds * SPIN;

/** Diffusion de la lumière par l'air (Rayleigh) et les brumes (Mie), en un seul rebond, dans un repère où le rayon du globe vaut 1. */
const AIR = /* glsl */`
const float RAYLEIGH_HEIGHT=.0042,MIE_HEIGHT=.0016;const vec3 RAYLEIGH=vec3(.036,.083,.2)/RAYLEIGH_HEIGHT;const float MIE=.009/MIE_HEIGHT;
vec2 hit(vec3 eye,vec3 ray,float radius){float b=dot(eye,ray),c=b*b-dot(eye,eye)+radius*radius;if(c<0.)return vec2(1.,-1.);c=sqrt(c);return vec2(-b-c,-b+c);}
/** Fonction de Chapman approchée : épaisseur d'air traversée vers le soleil, rapportée à celle d'une traversée verticale. */
float slant(float radius,float height,float up){float x=radius/height,c=sqrt(1.5708*x);if(up>=0.)return c/((c-1.)*up+1.);
float low=sqrt(max(1e-4,1.-up*up))*x;return 2.*sqrt(1.5708*low)*exp(min(x-low,50.))-c/((c-1.)*-up+1.);}
vec3 sunlight(vec3 at){float r=length(at),up=dot(at,sun)/r,h=max(0.,r-1.);
return exp(-min(vec3(60.),RAYLEIGH*RAYLEIGH_HEIGHT*exp(-h/RAYLEIGH_HEIGHT)*slant(r,RAYLEIGH_HEIGHT,up)+MIE*MIE_HEIGHT*exp(-h/MIE_HEIGHT)*slant(r,MIE_HEIGHT,up)));}
/** Lumière ajoutée par l'air entre deux points du regard ; \`veil\` est la part de lumière qui le traverse. */
vec3 air(vec3 eye,vec3 ray,float from,float to,bool ground,out vec3 veil){const int STEPS=12;vec3 sum=vec3(0.),haze=vec3(0.),depth=vec3(0.);float last=from;
for(int i=1;i<=STEPS;i++){float u=float(i)/float(STEPS),t=mix(from,to,ground?1.-(1.-u)*(1.-u):u),d=t-last;vec3 at=eye+ray*(last+t)*.5;last=t;float h=max(0.,length(at)-1.),r=exp(-h/RAYLEIGH_HEIGHT)*d,m=exp(-h/MIE_HEIGHT)*d;
vec3 step_=RAYLEIGH*r+MIE*m,seen=exp(-(depth+step_*.5))*sunlight(at);depth+=step_;sum+=seen*r;haze+=seen*m;}
float c=dot(ray,sun),g=.76;veil=exp(-depth);return 3.1416*(sum*RAYLEIGH*.0597*(1.+c*c)+haze*MIE*.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5));}`;

/** Le calcul se fait dans le repère du globe : seuls l'œil et le soleil y sont ramenés. */
const VERTEX = /* glsl */`uniform vec3 light;uniform float radius;varying vec3 p;varying vec3 eye;varying vec3 sun;
void main(){p=position/radius;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/radius;sun=normalize(transpose(mat3(modelMatrix))*light);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const HEAD = /* glsl */`uniform float power;varying vec3 p;varying vec3 eye;varying vec3 sun;${AIR}`;

const SURFACE = /* glsl */`${NOISE}uniform float uT;uniform sampler2D colour,relief,clouds,night;${HEAD}
vec2 chart(vec3 d){return vec2(atan(-d.z,d.x)/6.28319+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5);}
/** Lit une carte sans couture au méridien 180°, où la longitude saute d'un bord à l'autre de l'image. */
vec4 read(sampler2D map,vec3 d){vec2 c=chart(d),x=dFdx(c),y=dFdy(c);x.x-=round(x.x);y.x-=round(y.x);return textureGrad(map,c,x,y);}
vec3 drift(vec3 d){float a=uT*.0016,c=cos(a),s=sin(a);return vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);}
/** Densité des nuages : la photo donne les masses, le bruit les détails plus fins qu'un pixel de la photo. Les ombres, floues, s'en passent. */
float masses(vec3 d){return smoothstep(.1,.95,read(clouds,drift(d)).r);}
float cover(vec3 d){d=drift(d);float c=read(clouds,d).r,fine=fbm(d*46.)-.5;c+=fine*1.5*c*(1.-c);return smoothstep(.1,.95,c);}
float land(float v){return smoothstep(.05,.15,v);}
float altitude(vec3 d){return max(0.,read(relief,d).r-.188)/.812;}
void main(){
vec3 n=normalize(p),ray=normalize(p-eye),east=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-5,0.,0.)),north=cross(n,east);
float e=.0011,high=altitude(n),solid=land(read(relief,n).r);
vec2 slope=vec2(altitude(n+east*e)-altitude(n-east*e),altitude(n+north*e)-altitude(n-north*e))/(2.*e);
vec3 rough=normalize(n-.02*(east*slope.x+north*slope.y));
float up=dot(n,sun),lit=max(0.,mix(up,dot(rough,sun),smoothstep(-.02,.1,up)));vec3 day=sunlight(n*1.0005);

vec3 ground=read(colour,n).rgb;float ice=smoothstep(.45,.75,min(ground.r,ground.b))*(1.-solid);
vec3 sea=mix(ground*vec3(.35,.5,.62),vec3(.004,.016,.045),.45);ground=mix(mix(sea,ground,ice),ground*1.12,solid);

vec3 aside=sun-n*up;float path=CLOUD/max(up,.12);
float shadow=masses(normalize(n+aside*path));
vec3 c=ground*day*lit*(1.-.72*shadow)+ground*vec3(.10,.16,.26)*smoothstep(-.12,.5,up);

vec2 wind=vec2(fbm(n*24.+uT*.01),fbm(n*24.+9.))-.5;vec3 wave=normalize(n+.10*(east*wind.x+north*wind.y)),halfway=normalize(sun-ray);
float a=mix(.05,.10,fbm(n*7.)),nh=max(0.,dot(wave,halfway)),k=nh*nh*(a-1.)+1.,gloss=a/(3.1416*k*k),fresnel=.02+.98*pow(1.-max(0.,dot(halfway,-ray)),5.);
c+=(1.-solid)*(1.-ice)*(1.-shadow)*day*gloss*fresnel*3.1416/4.*smoothstep(0.,.08,up)*2.2;

vec3 above=normalize(eye+ray*hit(eye,ray,1.+CLOUD).x);float dense=cover(above),toward=masses(normalize(above+aside*.007)),deep=masses(normalize(above+aside*.018)),sunny=dot(above,sun);
float shade=exp(-2.2*max(0.,toward-dense*.6)-1.2*max(0.,deep-dense*.45)),thick=dense*dense*(3.-2.*dense);
vec3 cloud=vec3(.80,.82,.85)*(sunlight(above*(1.+CLOUD))*smoothstep(-.02,1.,sunny+.04)*(.3+.8*shade)+vec3(.09,.13,.2)*smoothstep(-.12,.5,sunny));
c=mix(c,cloud,thick*.94);

float dark=smoothstep(.04,-.14,up),lamps=read(night,n).r;c+=vec3(1.,.62,.27)*(lamps*lamps*1.5+lamps*.35)*dark*(1.-thick*.85)/power*1.6;
c+=(ground*.02+vec3(.0006,.001,.002)+thick*.004)*vec3(.5,.7,1.)*dark;

vec3 veil,haze=air(eye,ray,hit(eye,ray,TOP).x,length(p-eye),true,veil);
gl_FragColor=vec4((c*veil+haze)*power,1.);}`;

/** Le liseré d'air vu au-delà du bord du globe. */
const HALO = /* glsl */`${HEAD}
void main(){vec3 ray=normalize(p-eye),veil;vec2 span=hit(eye,ray,TOP),globe=hit(eye,ray,1.);if(span.y<0.)discard;
vec3 c=air(eye,ray,max(0.,span.x),globe.y>0.?globe.x:span.y,false,veil);gl_FragColor=vec4(c*power,1.);}`;

const constants = (glsl) => glsl.replaceAll('CLOUD', CLOUD_HEIGHT.toFixed(4)).replaceAll('TOP', TOP.toFixed(4));

/**
 * La Terre d'aujourd'hui, d'après des images satellite : relief, océan, nuages et leur ombre, villes la nuit, atmosphère.
 * `maps` : textures `colour`, `relief`, `clouds` et `night` ; `light` : direction du soleil. `turn(seconds)` la fait tourner.
 */
export function earth(maps, light, radius) {
  const tilted = group(null), uniforms = { light: { value: light.clone().normalize() }, radius: { value: radius }, power: { value: 2.3 } };
  tilted.rotation.set(TILT.x, 0, TILT.z);
  const globe = add(tilted, new THREE.SphereGeometry(radius, 192, 128), new THREE.ShaderMaterial({ uniforms: { ...uniforms, uN: NOISE_MAP, uT: TIME, ...Object.fromEntries(Object.entries(maps).map(([name, value]) => [name, { value }])) }, vertexShader: VERTEX, fragmentShader: constants(SURFACE) }));
  add(globe, new THREE.SphereGeometry(radius * TOP * 1.002, 192, 128), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: constants(HALO), side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  tilted.turn = (seconds) => { globe.rotation.y = spin(seconds); };
  tilted.turn(0);
  return tilted;
}
