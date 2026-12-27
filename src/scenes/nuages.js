import * as THREE from 'three';
import { group, random, noise3 } from '../kit.js';

let puffTexture;
function cloudTexture() {
  if (puffTexture) return puffTexture;
  const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), img = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1], d = Math.hypot(u, v);
    const f = noise3(u * 2.4 + 5, v * 2.4, 1) * 0.5 + noise3(u * 5.2, v * 5.2 + 3, 2) * 0.3 + noise3(u * 11, v * 11, 3) * 0.2;
    const a = Math.max(0, Math.min(1, (1 - d) * 1.5 - (1 - f) * 0.62)), k = (j * n + i) * 4, shade = 190 + 65 * Math.min(1, f + (-v) * 0.35 + 0.25);
    img.data.set([shade, shade, Math.min(255, shade + 6), a * 255], k);
  }
  x.putImageData(img, 0, 0); puffTexture = new THREE.CanvasTexture(c); return puffTexture;
}
/** Amas de volutes, éclairé par le haut. */
export function cloud(parent, count, spread, size, seed, tint = '#ffffff', opacity = 0.55) {
  const g = group(parent), r = random(seed);
  for (let i = 0; i < count; i++) {
    const y = r.around(1), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false, opacity, rotation: r() * 6, color: new THREE.Color(tint).multiplyScalar(1.3 + 1.3 * (y * 0.5 + 0.5)) }));
    s.position.set(r.around(1) * spread[0], y * spread[1], r.around(1) * spread[2]); s.scale.setScalar(size * r.between(0.6, 1.4)); s.userData.home = s.position.clone(); g.add(s);
  }
  return g;
}
