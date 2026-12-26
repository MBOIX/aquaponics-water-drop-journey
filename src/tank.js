import * as THREE from 'three';
import { tile } from './surfaces.js';

/** Rayon de l'arrondi entre fond et paroi, et saillie des nervures moulées, en mètres : la signature d'une cuve en plastique. */
const FILLET = 0.09, RIB = { depth: 0.012, half: 0.03 }, LINER = 'polyethylene';

/** Profil intérieur, du bord du fond jusqu'en haut : arrondi, puis paroi légèrement évasée et nervurée. Points [rayon, hauteur]. */
export function tankProfile(radius, bottom, top, ribs = []) {
  const foot = radius * 0.95, corner = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI / 2; return [foot - FILLET + Math.sin(a) * FILLET, bottom + FILLET - Math.cos(a) * FILLET]; });
  const start = bottom + FILLET, count = Math.round((top - start) / 0.006), bulge = (y) => ribs.reduce((sum, at) => sum + RIB.depth * Math.max(0, 1 - ((y - at) / RIB.half) ** 2) ** 2, 0);
  return [...corner, ...Array.from({ length: count }, (_, i) => { const y = start + ((i + 1) / count) * (top - start); return [foot + (radius - foot) * (y - start) / (top - start) - bulge(y), y]; })];
}

/** Paroi et fond d'une cuve moulée, à l'échelle réelle. Assez de facettes pour que l'ombrage de contact n'en souligne aucune. */
export function tankLiner(radius, bottom, top, ribs) {
  const profile = tankProfile(radius, bottom, top, ribs), wall = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 224);
  // Un nombre entier de carreaux sur le tour : la texture se raccorde.
  const around = Math.round(2 * Math.PI * radius / 0.54) * 0.54;
  return { wall: tile(wall, LINER, around, top - bottom), floor: tile(new THREE.CircleGeometry(profile[0][0] + 0.002, 96).rotateX(-Math.PI / 2).translate(0, bottom, 0), LINER, radius * 2, radius * 2) };
}
