import * as THREE from 'three';

/** En-tête du fichier de lumière : origine, pas, nombres de points, luminance maximale et luminance de référence. */
export const HEADER = 9;

/**
 * Lumière précalculée par lancer de rayons (voir lumiere.mjs) : en chaque point d'une grille, luminance moyenne reçue
 * et direction d'où elle vient. Tout objet qui s'y trouve, fixe ou mobile, en déduit son éclairage indirect.
 */
export function lightField(bytes) {
  const [x, y, z, cell, nx, ny, nz, peak, reference] = new Float32Array(bytes.slice(0, HEADER * 4).buffer), count = nx * ny * nz * 4;
  const volume = (start) => Object.assign(new THREE.Data3DTexture(bytes.slice(start, start + count), nx, ny, nz), { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return {
    fieldTone: { value: volume(HEADER * 4) }, fieldAim: { value: volume(HEADER * 4 + count) },
    fieldMin: { value: new THREE.Vector3(x, y, z) }, fieldCell: { value: cell }, fieldSize: { value: new THREE.Vector3(nx, ny, nz) }, fieldLevels: { value: new THREE.Vector2(peak, reference) },
  };
}

const DECLARE = /* glsl */`uniform highp sampler3D fieldTone,fieldAim;uniform vec3 fieldMin,fieldSize;uniform float fieldCell;uniform vec2 fieldLevels;
vec3 fieldIrradiance(vec3 at,vec3 n,out vec3 mean){vec3 q=at/fieldSize;mean=texture(fieldTone,q).rgb;mean*=mean*fieldLevels.x;
vec3 aim=texture(fieldAim,q).xyz*2.-1.;float focus=min(length(aim),.98),k=.5+.5*dot(aim,n)/max(focus,1e-3),p=1.+2.*focus,flat_=(1.-focus)/(1.+focus);
return PI*mean*(flat_+(1.-flat_)*(p+1.)*pow(max(k,0.),p));}`;

/** Le point lu est décalé le long de la surface pour ne pas prendre la lumière de l'autre côté d'une paroi. */
const APPLY = /* glsl */`#if defined(RE_IndirectDiffuse) && defined(RE_IndirectSpecular)
{mat3 toWorld=transpose(mat3(viewMatrix));vec3 at=(cameraPosition-toWorld*vViewPosition-fieldMin)/fieldCell+.5+toWorld*nonPerturbedNormal*.75,rim=min(at,fieldSize-at);
float inside=smoothstep(.5,2.5,min(rim.x,min(rim.y,rim.z)));if(inside>0.){vec3 mean,e=fieldIrradiance(at,toWorld*geometryNormal,mean);irradiance=mix(irradiance,e,inside);
float lit=mix(1.,clamp(dot(mean,vec3(.2126,.7152,.0722))/fieldLevels.y,.04,1.2),inside);radiance*=lit;
#ifdef USE_CLEARCOAT
clearcoatRadiance*=lit;
#endif
}}
#endif
#include <lights_fragment_end>`;

/** Éclaire par le champ de lumière tous les matériaux du décor ; hors de la grille, l'éclairage habituel reprend. */
export function applyLightField(scene, field) {
  const materials = new Set(); scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) materials.add(o.material); });
  materials.forEach((m) => {
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function withField(shader, renderer) {
      compile.call(this, shader, renderer); Object.assign(shader.uniforms, field);
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${DECLARE}`).replace('#include <lights_fragment_end>', APPLY);
    };
    m.customProgramCacheKey = function withFieldKey() { return `${key.call(this)}|lumière`; };
  });
}
