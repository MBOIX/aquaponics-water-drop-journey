import { V } from '../kit.js';
import { earth } from '../earth.js';
import { picture } from '../pictures.js';
import colour from '../terre/couleur.webp';
import relief from '../terre/relief.webp';
import clouds from '../terre/nuages.webp';
import night from '../terre/nuit.webp';

/** Terre d'aujourd'hui, éclairée depuis `light`, et ses images à décoder avant de la montrer. */
export function terre(light, radius) {
  const maps = { colour: picture(colour, { colour: true }), relief: picture(relief), clouds: picture(clouds), night: picture(night) };
  return { globe: earth(Object.fromEntries(Object.entries(maps).map(([name, { texture }]) => [name, texture])), V(...light), radius), pictures: Object.values(maps) };
}
