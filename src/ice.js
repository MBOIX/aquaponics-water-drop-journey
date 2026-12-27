import * as THREE from 'three';
import { NOISE, NOISE_MAP, V, mix, noise3, smooth } from './kit.js';

/** Le tunnel, de derrière la caméra jusqu'à la sortie : bornes en z, et découpage du maillage. */
const NEAR = 25, FAR = -40, AROUND = 300, ALONG = 330, FLOOR = -5.6;
/** Sortie de la grotte, cachée par un coude : seule sa lumière est visible. */
export const EXIT = V(15, 5, FAR);

/** Axe et rayon moyen du tunnel à la profondeur `z` : large autour du cristal, il tourne et se resserre vers la sortie. */
export function tunnel(z) {
  const turn = smooth(-6, FAR, z);
  return { x: EXIT.x * turn * turn, y: 1 + (EXIT.y - 1) * turn, radius: mix(8.6, 5.2, smooth(0, FAR, z)) };
}

const scatter = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Coupoles creusées par l'air tiède : creux lisses accolés, séparés par des arêtes. Vaut 1 au fond d'un creux, 0 vers l'arête. */
export function scallops(x, y, z, width, length) {
  const p = [x / width, y / width, z / length], [i, j, k] = p.map(Math.floor); let sum = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const u = i + a, v = j + b, w = k + c, d = (u + 0.15 + 0.7 * scatter(u, v, w, 1) - p[0]) ** 2 + (v + 0.15 + 0.7 * scatter(u, v, w, 2) - p[1]) ** 2 + (w + 0.15 + 0.7 * scatter(u, v, w, 3) - p[2]) ** 2;
    sum += Math.exp(-14 * d);
  }
  return Math.max(0, Math.min(1, 1 + Math.log(sum + 1e-9) / 14 / 0.7));
}

/** Point de la paroi, à l'angle `a` (la couture est au sol) et à la profondeur `z`. */
function wall(a, z) {
  const { x: cx, y: cy, radius } = tunnel(z), [c, s] = [Math.sin(a), -Math.cos(a)], bulge = (noise3(c * 1.7 + 9, s * 1.7 + 4, z * 0.11) - 0.5) * 4.2 + (noise3(c * 4 + 2, s * 4, z * 0.3) - 0.5) * 1.3;
  const x = cx + c * (radius + bulge) * 1.12, y = cy + s * (radius + bulge), wx = x + noise3(x * 0.4, y * 0.4, z * 0.3) * 1.5, floor = smooth(FLOOR + 2.2, FLOOR, y);
  const dig = (1.0 * scallops(wx, y, z, 2.7, 3.7) + 0.16 * scallops(wx + 40, y, z, 1, 1.3)) * (1 - 0.75 * floor);
  return [x + c * dig, mix(y + s * dig, FLOOR + (noise3(x * 0.35, 2, z * 0.35) - 0.5) * 0.9, floor), z];
}

/** Grotte maillée d'un seul tenant, faces tournées vers l'intérieur. */
export function caveGeometry(around = AROUND, along = ALONG) {
  const positions = new Float32Array((around + 1) * (along + 1) * 3), index = [];
  for (let k = 0; k <= along; k++) for (let i = 0; i <= around; i++) {
    positions.set(wall((i % around) / around * Math.PI * 2, mix(NEAR, FAR, k / along)), (k * (around + 1) + i) * 3);
    if (i < around && k < along) { const o = k * (around + 1) + i, next = o + around + 1; index.push(o, o + 1, next, o + 1, next + 1, next); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(positions, 3)); g.setIndex(index); g.computeVertexNormals();
  const n = g.attributes.normal, one = new THREE.Vector3(), other = new THREE.Vector3();
  for (let k = 0; k <= along; k++) { const o = k * (around + 1); one.fromBufferAttribute(n, o).add(other.fromBufferAttribute(n, o + around)).normalize(); [o, o + around].forEach((i) => n.setXYZ(i, one.x, one.y, one.z)); }
  return g;
}

const SURFACE = /* glsl */`${NOISE}uniform vec3 exit;varying vec3 p,n;
/** La glace absorbe d'abord le rouge : plus la lumière y voyage, plus elle est bleue. */
const vec3 ABSORB=vec3(.80,.185,.055);
vec3 roll(vec3 q){q=fract(q*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
/** Jour qui filtre dans l'épaisseur : par la voûte, plus mince, et par la sortie. */
vec3 daylight(vec3 q){float roof=smoothstep(-7.,11.,q.y),thin=vn(q*.22+3.);return vec3(.80,.93,1.)*(.07+1.0*roof*roof*(.25+1.5*thin)+3.4*exp(-distance(q,exit)*.115));}
/** Couches annuelles, ployées par l'écoulement du glacier : neige d'été bulleuse et claire, neige d'hiver plus dense. */
float level(vec3 q){return q.y+.22*q.x+1.1*fbm(q*.13+5.)+.12*fbm(q*.9);}
float strata(float h){return .5*vn(vec3(h*2.6,3.,7.))+.5*vn(vec3(h*7.,9.,1.));}
/** Cendres et poussières des rares années sales. */
float ash(float h,float along){float year=smoothstep(.70,.80,vn(vec3(h*1.15,17.,4.)));return year<=0.?0.:year*smoothstep(.35,.75,vn(vec3(h*9.,2.,6.)))*(.45+.5*vn(vec3(along,h*3.,8.)));}
/** Deux familles de fractures, là où ces champs changent de signe. */
vec2 rifts(vec3 q){float ragged=vn(q*1.6)-.5;return vec2(vn(q*vec3(.42,.20,.36)+1.7)-.5+.06*ragged,vn(q*vec3(.3,.55,.24)+11.)-.52+.04*ragged);}
/** Bulle d'air vieille de plusieurs siècles, vue le long du regard. */
float bubble(vec3 q,vec3 ray,float cells,float share){vec3 g=q*cells,i=floor(g),h=roll(i+7.);if(h.z>share)return 0.;vec3 w=i+.3+.4*h-g;float size=.05+.16*h.x*h.y*2.,d=length(w-ray*dot(w,ray))/size;return smoothstep(1.,.86,d)*(.25+.75*smoothstep(.35,.95,d));}
/** Lumière venue de l'épaisseur. Jour et strates varient lentement : ils sont calculés aux deux bouts du trajet, puis interpolés. */
vec3 inside(vec3 at,vec3 ray){const float DEEP=7.5;const int STEPS=7;vec3 end=at+ray*DEEP,near=daylight(at),far=daylight(end),sum=vec3(0.),seen=vec3(1.);float last=0.,top=level(at),low=level(end);vec2 was=rifts(at);
for(int i=1;i<=STEPS;i++){float t=DEEP*pow(float(i)/float(STEPS),1.7),d=t-last,k=(last+t)*.5/DEEP;vec3 q=at+ray*(last+t)*.5,day=mix(near,far,k);
float h=mix(top,low,k),s=strata(h),milk=.045+.42*smoothstep(.45,.68,s);
sum+=seen*day*milk*d*1.25;
if(i<6)sum+=seen*day*bubble(q,ray,i<4?5.5:3.2,.16+.5*smoothstep(.45,.6,s))*.55;
seen*=exp(-(ABSORB+milk*.35+ash(h,q.x+q.z)*2.2)*d);
vec2 now=rifts(at+ray*t);bvec2 cut=lessThan(now*was,vec2(0.));
if(any(cut)){vec3 c=at+ray*mix(last,t,cut.x?was.x/(was.x-now.x):was.y/(was.y-now.y));float veil=smoothstep(.44,.73,fbm(c*1.25))*(.35+.65*vn(c*(cut.x?vec3(9.,2.5,9.):vec3(3.,8.,7.))));sum+=seen*day*veil*.85;seen*=1.-.45*veil;}
was=now;last=t;}
return sum+seen*far*.55;}
/** Ce que reflète la paroi mouillée : le jour vers la sortie, la voûte claire, le sol sombre. */
vec3 around(vec3 at,vec3 ray){float to=max(0.,dot(ray,normalize(exit-at))),up=ray.y*.5+.5;return vec3(.55,.80,1.)*(.05+.55*up*up*(.5+vn(ray*3.+at*.15)))+vec3(.95,.98,1.)*(pow(to,5.)*.8+pow(to,60.)*3.5);}
void main(){vec3 ray=normalize(p-cameraPosition),g=normalize(n);
vec3 fine=vec3(vn(p*3.1),vn(p*3.1+20.),vn(p*3.1+40.))-.5+.45*(vec3(vn(p*9.),vn(p*9.+20.),vn(p*9.+40.))-.5);vec3 k=normalize(g+fine*.24);
if(dot(k,ray)>-.02)k=normalize(k-ray*(dot(k,ray)+.02));
float facing=-dot(k,ray),fresnel=.02+.98*pow(1.-facing,5.);
float entry=dot(k,normalize(vec3(-.2,.75,.6)))*.5+.5;
vec3 c=inside(p,refract(ray,k,.763))*(.45+1.25*entry*entry)*(1.-fresnel)+around(p,reflect(ray,k))*fresnel*1.1;
vec3 sun=normalize(exit-p),lamp=normalize(vec3(-.25,1.,.35));
c+=vec3(1.)*(pow(max(0.,dot(reflect(ray,k),sun)),320.)*2.4+pow(max(0.,dot(reflect(ray,k),lamp)),700.)*1.3);
float rime=p.y>-3.6?0.:smoothstep(.55,.9,g.y+.35*(fbm(p*1.6)-.5))*smoothstep(-3.6,-5.,p.y);
if(rime>0.){float dune=.6+.55*fbm(p*vec3(.9,1.,.55)),speck=.82+.36*vn(p*17.);vec3 snow=vec3(.50,.76,1.)*(.16+daylight(p+vec3(0.,7.,0.))*.62)*(.45+.65*max(0.,dot(k,lamp)))*dune*speck;
c=mix(c,snow,rime*.88);}
float far=distance(p,cameraPosition);c=mix(c,vec3(.20,.48,.78)*(.22+2.2*exp(-distance(p,exit)*.10)),1.-exp(-far*.009));
gl_FragColor=vec4(c,1.);}`;

/** Glace de glacier vue de l'intérieur : reflets nets en surface, puis bulles, strates et fractures dans l'épaisseur. */
export const iceMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uN: NOISE_MAP, exit: { value: EXIT } },
  vertexShader: 'varying vec3 p,n;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: SURFACE,
});
