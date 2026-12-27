import * as THREE from 'three';

/**
 * Texture tirée d'une image embarquée dans le fichier. Le décodage se fait hors du fil principal ; `loading` se termine
 * quand l'image est prête, et échoue si le navigateur ne sait pas la lire. `colour` : image en couleurs, sinon niveaux de gris.
 */
export function picture(bytes, { colour = false, decode = globalThis.createImageBitmap } = {}) {
  const texture = Object.assign(new THREE.Texture(), { flipY: false, wrapS: THREE.RepeatWrapping, anisotropy: 8, format: colour ? THREE.RGBAFormat : THREE.RedFormat, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  const loading = decode(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).then((image) => { texture.image = image; texture.needsUpdate = true; });
  return { texture, loading };
}
