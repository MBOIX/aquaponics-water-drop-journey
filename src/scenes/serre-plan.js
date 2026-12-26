/**
 * Plan de la serre, en mètres : x vers l'est, z vers le sud, y vers le haut ; origine au centre des 6 × 4 m.
 * Les places viennent du plan final ; les hauteurs respectent l'écoulement par gravité, des cuves jusqu'à la pompe.
 */
export const TANKS = [[0.27, -3.2], [2.03, -3.2]];
export const TANK = { radius: 0.68, insulated: 0.775, height: 0.9, water: 0.8, floor: 0.42 };
export const FILTERS = [[2.32, -1.39], [1.545, -1.39]];
export const BIOFILTERS = [[-2.08, -1.26], [-0.82, -1.26], [0.42, -1.26]];
export const BIOFILTER = { width: 1.12, depth: 0.86 };
export const BUCKETS = Array.from({ length: 12 }, (_, i) => [-2.31 + i * 0.2727, -0.03]);
export const TROUGH = { x: -0.81, z: -0.03, width: 3.46, depth: 0.38, height: 0.2 };
export const SAND = { x: -0.1, z: 1.29, width: 3, depth: 0.9, height: 0.5 };
export const SUMP = { x: -2.19, z: 1.29, width: 1.05, depth: 0.9, height: 0.34, water: 0.24 };
export const PUMP = [-2.13, 0.16, 1.55];
export const DOOR = { from: 1.4, to: 2.72 };
/** Habillage en bois autour des cuves : [x, z, longueur, orientation]. */
export const ENCLOSURE = { height: 0.8, thickness: 0.18 };
export const ENCLOSURE_WALLS = [[1.15, -4.08, 3.7, 0], [1.15, -2.32, 3.7, 0], [-0.61, -3.2, 1.6, 1], [1.15, -3.2, 1.6, 1], [2.91, -3.2, 1.6, 1]];

const [TANK_1, TANK_2] = TANKS.map(([x]) => x), FEED = -1.76, OUTSIDE = -2.12, HEDGE = BUCKETS[5][0], LAST = BUCKETS[11][0];
/** Boucle suivie par la goutte : cuve, filtres, biofiltre, seau, puisard, pompe, retour. */
export const LOOP = [
  [TANK_1, 0.76, -3.2], [TANK_1, 0.75, OUTSIDE], [2.76, 0.74, OUTSIDE], [2.76, 0.73, -1.39], [2.32, 0.72, -1.39], [1.07, 0.71, -1.39], [1.07, 0.69, FEED], [-0.36, 0.68, FEED], [-0.36, 0.67, -1.45],
  [-0.86, 0.6, -0.95], [-0.86, 0.57, -0.72], [-2.6, 0.56, -0.72], [-2.6, 0.55, -0.12], [HEDGE, 0.54, -0.12], [HEDGE, 0.29, -0.03], [HEDGE, 0.27, 0.2], [-2.5, 0.26, 0.2], [-2.5, 0.25, 0.98], PUMP,
  [-2.73, 0.2, 1.5], [-2.73, 0.2, -2.24], [-0.83, 0.2, -2.24], [-0.83, 1, -2.24], [-0.23, 1, -2.6], [0.15, 1, -2.6], [0.15, 0.8, -2.6],
];
const CLEAR = '#6fe6ff', CULTURE = '#9df5c4', RETURN = '#7fb6ff', SLUDGE = '#ffb35c';
/** Autres tuyaux du plan : { points, color, radius }. */
export const BRANCHES = [
  { color: CLEAR, points: [[TANK_2, 0.76, -3.2], [TANK_2, 0.74, OUTSIDE]] },
  { color: CLEAR, points: [[-0.36, 0.68, FEED], [-2.82, 0.66, FEED], [-2.82, 0.64, 1.02], [-2.82, 0.3, 1.06], [-2.5, 0.3, 1.06]] },
  ...[-1.59, 0.88].map((x) => ({ color: CLEAR, points: [[x, 0.68, FEED], [x, 0.67, -1.45]] })),
  { color: CLEAR, points: [[0.4, 0.6, -0.95], [0.4, 0.58, -0.72], [-0.86, 0.57, -0.72]] },
  { color: CLEAR, points: [[-2.1, 0.6, -0.95], [-2.1, 0.56, -0.72]] },
  { color: CLEAR, points: [[-2.6, 0.55, -0.12], [-2.6, 0.54, 0.92], [-2.6, 0.3, 0.98]] },
  { color: CULTURE, radius: 0.012, points: [[HEDGE, 0.54, -0.12], [LAST, 0.54, -0.12]] },
  { color: CULTURE, radius: 0.016, points: [[LAST, 0.28, 0.2], [HEDGE, 0.27, 0.2]] },
  { color: SLUDGE, points: [[2.32, 0.12, -1.1], [2.32, 0.1, -0.62], [-2.68, 0.1, -0.62], [-2.68, 0.1, 0.76], [1.48, 0.1, 0.76], [1.48, 0.54, 0.76], [1.48, 0.54, 1.11], [1.3, 0.54, 1.11]] },
  { color: SLUDGE, points: [[1.48, 0.54, 1.11], [1.48, 0.54, 1.47], [1.3, 0.54, 1.47]] },
  { color: SLUDGE, points: [[1.545, 0.12, -1.1], [1.545, 0.1, -0.62]] },
  ...[1.11, 1.47].map((z) => ({ color: CLEAR, points: [[-1.5, 0.3, z], [-1.8, 0.28, z]] })),
  { color: RETURN, points: [[-0.83, 0.2, -2.24], [0.91, 0.2, -2.24], [0.91, 1, -2.24], [1.53, 1, -2.6], [1.91, 1, -2.6], [1.91, 0.8, -2.6]] },
];
/** Vannes manuelles : position et axe du tuyau (x ou z). */
export const VALVES = [[TANK_1, 0.75, -2.2, 'z'], [TANK_2, 0.75, -2.2, 'z'], [-1.75, 0.67, FEED, 'x'], [-1.59, 0.675, -1.6, 'z'], [-0.36, 0.675, -1.6, 'z'], [0.88, 0.675, -1.6, 'z'], [-2.45, 0.55, -0.12, 'x']];
/** Électrovanne des boues, entre les filtres et le lit de sable. */
export const SOLENOID = [1.38, 0.1, -0.62];
