import * as THREE from 'three';

/** Bruits périodiques : une texture se raccorde à elle-même sur ses quatre bords. */
const TOOLS = /* glsl */`
float hash(vec2 p,float s){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+s*.1379);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p,vec2 period,float s){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(hash(mod(i,period),s),hash(mod(i+vec2(1,0),period),s),f.x),mix(hash(mod(i+vec2(0,1),period),s),hash(mod(i+1.,period),s),f.x),f.y);}
float layers(vec2 p,vec2 cells,float s){float sum=0.,k=.53;for(int i=0;i<4;i++){sum+=k*noise(p*cells,cells,s+float(i));cells*=2.;k*=.5;}return sum;}
/** Pavage irrégulier : distance au centre le plus proche, écart avec le suivant, tirage propre à la case. */
vec3 cells(vec2 p,vec2 count,float s){vec2 g=p*count,i=floor(g);vec3 best=vec3(9.,9.,0.);
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),w=mod(c,count);float d=length(c+.5+.42*(vec2(hash(w,s),hash(w,s+7.))*2.-1.)-g);
if(d<best.x)best=vec3(d,best.x,hash(w,s+3.));else if(d<best.y)best.y=d;}return vec3(best.x,best.y-best.x,best.z);}
/** Bois scié sur dosse : cernes étirés dans le sens du fil, nœuds et fibres. u : le long du fil, v : en travers, en mètres. */
float wood(vec2 p,float width,float seed,float turns,inout vec3 tone,inout float rough){
float u=p.x/turns,across=p.y/width,line=across*mix(4.,8.,hash(vec2(seed,1.),2.))+3.4*layers(vec2(u,across*.25+seed*.37),vec2(4.,8.),seed),knot=0.;
for(int i=0;i<3;i++){vec2 c=vec2(hash(vec2(seed,i),4.),mix(.2,.8,hash(vec2(seed,i),5.)));float r=mix(.005,.013,hash(vec2(seed,i),6.)),dx=(fract(u-c.x+.5)-.5)*turns,dy=(across-c.y)*width,d=length(vec2(dx*.55,dy));
line+=2.6*exp(-d*d/(r*r*9.))*sign(dy);knot=max(knot,1.-smoothstep(r*.7,r*1.15,d));}
float ring=fract(line),late=smoothstep(.15,.86,ring)*(1.-smoothstep(.9,1.,ring)),fibre=layers(vec2(u,across+seed*.61),vec2(26.,64.),seed+9.),pore=smoothstep(.62,.8,noise(vec2(u*130.,p.y*900.),vec2(130.,9999.),seed));
tone=mix(vec3(.55,.34,.175),vec3(.27,.13,.055),late*.62);tone*=.72+.56*fibre;tone*=1.-.3*pore;tone=mix(tone,vec3(.085,.038,.017),knot*.85);
tone*=mix(.78,1.16,hash(vec2(seed,3.),8.));tone=mix(tone,vec3(dot(tone,vec3(.34)))*vec3(1.02,1.,.95),.1+.3*hash(vec2(seed,9.),1.)*layers(vec2(u,across),vec2(3.,4.),seed+4.));
rough=.74-.14*late+.1*pore;return .00032*late+.00042*fibre-.0003*pore-.0005*knot;}`;

/** Chaque matière : étendue d'un carreau en mètres, définition en pixels, teinte moyenne (pour le calcul de la lumière), et relief en mètres. */
const RECIPES = {
  bardage: { size: [2.4, 1.04], pixels: [2048, 1024], tone: '#a87c51', glsl: `float row=floor(uv.y*8.),l=fract(uv.y*8.);vec2 p=vec2(uv.x*2.4+hash(vec2(row,2.),1.)*2.4,l*.13);
float h=wood(p,.13,row+1.,2.4,tone,rough),edge=min(l,1.-l)*.13,gap=1.-smoothstep(.0016,.0042,edge);tone*=mix(1.,.16,gap);tone*=1.-.22*(1.-smoothstep(.004,.02,edge));rough=mix(rough,.95,gap);
vec2 nail=vec2((fract(uv.x*4.)-.5)*.6,(abs(l-.5)-.3)*.13);float head=1.-smoothstep(.003,.0042,length(nail));tone=mix(tone,vec3(.3,.3,.29),head);tone*=1.-.35*exp(-max(0.,-nail.y)*60.)*(1.-smoothstep(.002,.006,abs(nail.x)))*step(nail.y,0.)*(1.-head);
return h-.0035*gap+(l-.5)*.0012*(hash(vec2(row,5.),2.)-.3)-.0007*(1.-smoothstep(.0,.009,edge));` },
  charpente: { size: [2.4, 0.4], pixels: [2048, 512], tone: '#ad8055', glsl: 'return wood(vec2(uv.x*2.4,uv.y*.4),.4,21.,2.4,tone,rough)*1.2;' },
  gravier: { size: [1.2, 1.2], pixels: [1024, 1024], tone: '#8b857a', glsl: `vec3 big=cells(uv,vec2(46.),1.),small=cells(uv,vec2(104.),5.);float dome=smoothstep(0.,.34,big.y),fine=smoothstep(0.,.3,small.y),h=max(dome*(.6+.4*big.z),fine*.42*(.5+.5*small.z)),k=dome*(.6+.4*big.z)>fine*.42?big.z:small.z;
tone=mix(vec3(.17,.155,.135),vec3(.47,.44,.39),fract(k*7.3));tone=mix(tone,vec3(.36,.27,.19),step(.8,fract(k*3.1))*.6);tone*=(.75+.5*layers(uv,vec2(90.),3.))*mix(.22,1.,smoothstep(0.,.45,h));rough=.86;return h*.007;` },
  prairie: { size: [2.2, 2.2], pixels: [1024, 1024], tone: '#66853c', glsl: `vec2 bend=vec2(layers(uv,vec2(6.),1.),layers(uv,vec2(6.),2.))-.5;float h=0.;for(int i=0;i<5;i++){float f=float(i);vec2 q=uv+bend*(.16+.05*f)*(mod(f,2.)*2.-1.),c=mod(f,2.)<1.?vec2(150.,16.):vec2(18.,150.);h=max(h,noise(q*c,c,f*3.+4.)*(.7+.3*noise(uv*24.,vec2(24.),f)));}
float dry=layers(uv,vec2(5.),7.);tone=mix(vec3(.045,.075,.018),mix(vec3(.17,.30,.055),vec3(.36,.38,.13),smoothstep(.5,.72,dry)),smoothstep(.35,.95,h));rough=.92;return h*.012;` },
  sable: { size: [0.8, 0.8], pixels: [1024, 1024], tone: '#c9b185', glsl: `float grit=noise(uv*420.,vec2(420.),1.),speck=noise(uv*300.,vec2(300.),2.),damp=layers(uv,vec2(4.),3.);tone=mix(vec3(.58,.44,.25),vec3(.74,.62,.42),grit);tone=mix(tone,vec3(.16,.12,.08),smoothstep(.86,.94,speck)*.7);tone=mix(tone,vec3(.9,.86,.76),smoothstep(.1,.04,speck)*.6);tone*=mix(.62,1.05,smoothstep(.36,.62,damp));rough=.94;return .0009*grit+.004*layers(uv,vec2(14.),5.);` },
  mousse: { size: [0.8, 0.8], pixels: [512, 512], tone: '#d8caa0', glsl: `vec3 c=cells(uv,vec2(34.),2.);float puff=layers(uv,vec2(7.),4.),pit=smoothstep(.72,.9,noise(uv*90.,vec2(90.),6.));tone=mix(vec3(.60,.49,.27),vec3(.78,.70,.47),puff)*(1.-.1*pit)*(1.-.12*smoothstep(.12,0.,c.y));rough=.88;return .016*puff-.0045*c.x-.0006*pit;` },
  plastique: { size: [1, 1], pixels: [1024, 1024], tone: '#f0f0f0', glsl: `float haze=layers(uv,vec2(5.),1.),line=smoothstep(.83,.9,noise(vec2(uv.x*7.+uv.y*2.,uv.y*260.),vec2(9999.),2.))+smoothstep(.85,.9,noise(vec2(uv.x*240.,uv.y*6.+uv.x*2.),vec2(9999.),3.)),dust=smoothstep(.45,.75,layers(uv,vec2(12.),4.));tone=vec3(.93)-.1*dust*vec3(.5,.7,1.)+.05*line;rough=.3+.25*haze+.18*dust+.14*line;return .00035*layers(uv,vec2(60.),5.)-.0001*line;` },
  polyethylene: { size: [0.54, 0.54], pixels: [1024, 1024], tone: '#e2e2de', glsl: `float peel=layers(uv,vec2(90.),1.),wave=layers(uv,vec2(5.),2.),film=smoothstep(.5,.72,layers(uv,vec2(6.),3.))*(.45+.55*noise(uv*150.,vec2(150.),4.)),scratch=0.;
for(int i=0;i<3;i++){float f=float(i);vec2 q=vec2(uv.x*(f-1.)+uv.y*(2.-f),uv.y*(f-1.)-uv.x*(2.-f));scratch=max(scratch,smoothstep(.93,.97,noise(q*vec2(5.,330.),vec2(5.,330.),f+5.))*smoothstep(.45,.7,noise(uv*8.,vec2(8.),f+9.)));}
vec3 c=cells(uv,vec2(30.),6.);float speck=step(.86,c.z)*(1.-smoothstep(.05,.13,c.x));tone=vec3(.80)+.07*(peel-.5);tone=mix(tone,vec3(.60,.62,.42),film*.3);tone=mix(tone,vec3(1.),scratch*.7);tone=mix(tone,vec3(.98,.95,.82),speck*.8);
rough=.27+.1*peel+.34*film+.25*scratch+.3*speck;return .00042*peel+.0016*wave-.00012*scratch+.0004*speck;` },
  cellulose: { size: [1, 1], pixels: [1024, 1024], tone: '#d6d6cd', glsl: `float weave=0.,shade=0.;for(int i=0;i<6;i++){float f=float(i);vec2 d=i==0?vec2(1.,0.):i==1?vec2(2.,1.):i==2?vec2(1.,-2.):i==3?vec2(1.,1.):i==4?vec2(3.,-1.):vec2(0.,1.);vec2 q=vec2(dot(uv,d)*3.,dot(uv,vec2(-d.y,d.x))*46./length(d));vec2 n=vec2(3.,floor(46./length(d)));q.y=dot(uv,vec2(-d.y,d.x))*n.y;
float fibre=pow(1.-abs(2.*noise(q,n,f*3.+1.)-1.),7.);if(fibre>weave){weave=fibre;shade=hash(vec2(f,2.),3.);}}
float cloud=layers(uv,vec2(5.),9.),grit=noise(uv*180.,vec2(180.),4.);tone=vec3(.52+.2*cloud);tone=mix(tone,vec3(.97,.97,.9)*(.86+.14*shade),weave*.85);tone*=.95+.08*grit;rough=.42+.2*cloud-.1*weave;return .0034*weave+.0022*cloud+.0002*grit;` },
  lignine: { size: [1, 1], pixels: [512, 512], tone: '#e4e2d8', glsl: `float strand=layers(vec2(uv.x,uv.y),vec2(3.,26.),1.),band=layers(uv,vec2(4.,5.),6.);tone=mix(vec3(.60,.55,.45),vec3(.96,.94,.88),strand)*(.86+.24*band);rough=.32+.22*(1.-strand);return .0026*strand+.002*band;` },
  feuille: { size: [0.1, 0.1], pixels: [512, 512], tone: '#d6d6d4', glsl: `float side=abs(uv.y-.5)*2.,main=1.-smoothstep(.012,.05,side),slant=uv.x*9.-side*2.1+(uv.y>.5?.35:0.),off=abs(fract(slant)-.5),lateral=(1.-smoothstep(.02,.085,.5-off))*smoothstep(1.,.75,side);
vec3 net=cells(uv,vec2(38.),3.);float mesh=1.-smoothstep(.03,.16,net.y),bulge=sin(3.1416*clamp(off*2.,0.,1.))*smoothstep(1.,.2,side);tone=vec3(.56+.2*layers(uv,vec2(9.),2.));tone=mix(tone,vec3(1.,1.,.8),max(main,lateral*.75)*.8);tone*=1.-.2*mesh*(1.-main);rough=.5+.22*mesh+.12*layers(uv,vec2(22.),6.);return -.0014*max(main,lateral*.8)-.0003*mesh+.0012*bulge;` },
};

const pending = new Map(), ready = new Map();

/** Textures d'une matière (teinte, relief, rugosité et creux), partagées par tous les décors et peintes par `paintSurfaces`. */
export function surface(name) {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`Matière inconnue : ${name}`);
  if (!ready.has(name)) {
    const target = new THREE.WebGLRenderTarget(...recipe.pixels, { count: 3, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
    target.textures[0].colorSpace = THREE.SRGBColorSpace; ready.set(name, target); pending.set(name, target);
  }
  const [map, normalMap, roughnessMap] = ready.get(name).textures;
  return { map, normalMap, roughnessMap, aoMap: roughnessMap };
}

export const surfaceSize = (name) => RECIPES[name].size;
export const surfaceTone = (map) => { const found = [...ready].find(([, target]) => target.textures[0] === map); return found && RECIPES[found[0]].tone; };

const painter = ({ glsl, size, pixels }) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { size: { value: new THREE.Vector2(...size) }, texel: { value: new THREE.Vector2(1 / pixels[0], 1 / pixels[1]) } },
  vertexShader: 'out vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `precision highp float;in vec2 at;uniform vec2 size,texel;layout(location=0) out vec4 outTone;layout(location=1) out vec4 outNormal;layout(location=2) out vec4 outRough;${TOOLS}
float relief(vec2 uv,out vec3 tone,out float rough){tone=vec3(1.);rough=1.;${glsl}}
void main(){vec3 tone,skip;float rough,none,h=relief(at,tone,rough),r=relief(at+vec2(texel.x,0.),skip,none),l=relief(at-vec2(texel.x,0.),skip,none),t=relief(at+vec2(0.,texel.y),skip,none),b=relief(at-vec2(0.,texel.y),skip,none);
vec2 slope=vec2(r-l,t-b)/(2.*texel*size);float hollow=clamp(1.-max(0.,(r+l+t+b)*.25-h)/(texel.x*size.x)*1.5,.35,1.);
outTone=vec4(clamp(tone,0.,1.),1.);outNormal=vec4(normalize(vec3(-slope,1.))*.5+.5,1.);outRough=vec4(hollow,clamp(rough,.05,1.),0.,1.);}`,
});

/** Peint sur la carte graphique, une seule fois, les textures demandées depuis le dernier appel. */
export function paintSurfaces(renderer) {
  if (!pending.size) return;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), camera = new THREE.Camera(), previous = renderer.getRenderTarget();
  quad.frustumCulled = false; scene.add(quad);
  pending.forEach((target, name) => { quad.material = painter(RECIPES[name]); renderer.setRenderTarget(target); renderer.render(scene, camera); quad.material.dispose(); });
  renderer.setRenderTarget(previous); quad.geometry.dispose(); pending.clear();
}

/** Exprime en carreaux de matière des coordonnées de texture allant de 0 à 1 sur une surface de `width` × `height` mètres. */
export function tile(geometry, name, width, height) {
  const uv = geometry.attributes.uv, [w, h] = surfaceSize(name);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width / w, uv.getY(i) * height / h);
  return geometry;
}

/** Pièce de bois dont le fil suit la plus grande longueur, ou l'axe imposé. `shift` choisit la partie de la texture. */
export function plankBox(dimensions, { name = 'charpente', along = dimensions.indexOf(Math.max(...dimensions)), shift = [0, 0] } = {}) {
  const g = new THREE.BoxGeometry(...dimensions), { position: p, normal: n, uv } = g.attributes, [length, width] = surfaceSize(name);
  for (let i = 0; i < p.count; i++) {
    const facing = [n.getX(i), n.getY(i), n.getZ(i)].findIndex((v) => Math.abs(v) > 0.5), inPlane = [0, 1, 2].filter((axis) => axis !== facing);
    const grain = inPlane.includes(along) ? along : inPlane[0], across = inPlane.find((axis) => axis !== grain);
    uv.setXY(i, p.getComponent(i, grain) / length + shift[0], (p.getComponent(i, across) + dimensions[across] / 2) / width + shift[1]);
  }
  return g;
}
