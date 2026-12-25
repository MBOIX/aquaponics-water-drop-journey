/**
 * Un paysage sonore par sous-phase.
 * space : acoustique du lieu ; muffle : coupure des aigus (on entend « sous l'eau ») ; music : climat musical (voir music.js) ;
 * beds et drones : sons continus ; events : [instrument, fréquence par seconde ou { every }, réglages] ; cues : [avancement de 0 à 1, instrument, réglages].
 */
const BREEZE = { color: 'pink', type: 'bandpass', f: 520, q: 0.5, gain: 0.045, rate: 0.09, swell: 0.5 };
const TRICKLE = { color: 'white', type: 'bandpass', f: 2300, q: 0.9, gain: 0.012, rate: 0.6, sway: 0.2, swell: 0.3 };
const DEEP = { color: 'brown', f: 210, gain: 0.17, rate: 0.13 };
const HUSH = { color: 'pink', f: 700, gain: 0.018, rate: 0.17 };
const PUMP = [{ f: 100, gain: 0.05, shape: 'triangle', swell: 0.08 }, { f: 50, gain: 0.07, swell: 0.08 }];
const MOLECULES = ['plink', 2.6, { f: [620, 2200], gain: [0.008, 0.035] }];

export const scores = {
  // Prologue : la serre au matin, puis le circuit et sa pompe
  ouverture: { space: 'serre', music: 'jardin', beds: [BREEZE, TRICKLE], events: [['bird', 0.45, {}], ['drip', 0.7, {}]], cues: [[0.12, 'drip', { f: 1100, gain: 0.25 }]] },
  circuit: { space: 'air', music: 'jardin', beds: [BREEZE, { ...TRICKLE, gain: 0.03 }], drones: PUMP, events: [['bird', 0.3, {}], ['gurgle', 0.35, { gain: 0.07 }], ['drip', 1.4, {}]] },

  // Cuve et poissons
  plongeon: { space: 'eau', muffle: 1700, music: 'ondes', beds: [DEEP, HUSH], events: [['bubble', 7, {}], ['gurgle', 0.3, {}]], cues: [[0.2, 'splash', { gain: 0.6, count: 60 }]] },
  poissons: { space: 'eau', muffle: 1300, music: 'ondes', beds: [DEEP], events: [['swish', { every: 1.7 }, {}], ['chew', 0.22, {}], ['bubble', 1.2, { f: [260, 700] }]] },
  aliment: { space: 'eau', muffle: 3200, music: 'ondes', beds: [{ ...DEEP, gain: 0.25 }], events: [['drip', 6, { f: [500, 1100], gain: [0.03, 0.1] }], ['gulp', 1.1, {}], ['swish', 0.35, {}]] },

  // Branchie : le cœur du poisson, l'eau pompée, puis les molécules
  lamelles: { space: 'eau', muffle: 1100, music: 'ondes', beds: [DEEP], events: [['heart', { every: 1.25 }, { gain: 0.35 }], ['breath', { every: 2.5 }, { half: 1, gain: 0.2 }]] },
  contrecourant: { space: 'eau', muffle: 1900, music: 'ondes', beds: [{ color: 'pink', type: 'bandpass', f: 900, q: 1.5, gain: 0.13, pan: -0.9, rate: 0.35 }, { color: 'brown', type: 'bandpass', f: 230, q: 1.2, gain: 0.7, pan: 0.9, rate: 0.8, swell: 0.6 }], events: [['heart', { every: 1.25 }, { gain: 0.16 }], ['bubble', 1.5, { f: [900, 2000], gain: [0.01, 0.03] }]] },
  rhesus: { space: 'micro', music: 'ondes', beds: [HUSH], events: [['door', { every: 1.9 }, { f: 260, gain: 0.08 }], ['plink', 1.8, { f: [740, 1500] }]] },
  tan: { space: 'micro', music: 'ondes', beds: [HUSH], events: [MOLECULES], cues: [[0.19, 'plink', { f: 660, gain: 0.14 }], [0.42, 'plink', { f: 440, gain: 0.1 }], [0.59, 'plink', { f: 660, gain: 0.14 }], [0.665, 'hop', { gain: 0.2 }], [0.785, 'hop', { gain: 0.16 }], [0.84, 'bell', { f: 185, gain: 0.12 }]] },

  // Séparation des solides
  drain: { space: 'fut', muffle: 2200, music: 'ondes', beds: [DEEP, { color: 'pink', type: 'bandpass', f: 330, q: 3, gain: 0.3, rate: 0.4, swell: 0.5 }], events: [['gurgle', 0.8, { gain: 0.16 }], ['grit', 1.4, { f: [300, 1200] }]], cues: [[0.86, 'slurp', { duration: 2.4, gain: 0.3 }]] },
  conduite: { space: 'tube', muffle: 7000, music: 'ondes', beds: [{ color: 'pink', type: 'bandpass', f: 520, q: 0.8, gain: 0.1, rate: 0.22, swell: 0.35 }], events: [], cues: [[0.14, 'whoosh', { f: 300, to: 1100, duration: 3, gain: 0.16 }], [0.42, 'lift', { duration: 3.4, gain: 0.05 }], [0.53, 'whoosh', { f: 500, to: 1900, duration: 6.5, gain: 0.2 }], [0.755, 'whoosh', { f: 1500, to: 320, duration: 2.6, gain: 0.16 }], [0.85, 'splash', { gain: 0.16, count: 22 }]] },
  entree: { space: 'fut', muffle: 3600, music: 'ondes', beds: [{ color: 'white', type: 'bandpass', f: 780, q: 0.7, gain: 0.11, rate: 0.7, swell: 0.2 }, DEEP], events: [['gurgle', 1.2, { gain: 0.12 }], ['bubble', 6, {}]] },
  stokes: { space: 'fut', muffle: 1500, music: 'ondes', beds: [{ ...DEEP, gain: 0.22 }], events: [['thud', 1.1, { f: 120, gain: 0.12 }], ['grit', 0.9, { f: [250, 800], gain: [0.02, 0.05] }]] },
  bifurcation: { space: 'fut', music: 'ondes', beds: [{ ...TRICKLE, gain: 0.05, pan: 0.85 }, { color: 'brown', type: 'bandpass', f: 170, q: 1.5, gain: 0.8, pan: -0.85, rate: 0.3 }], events: [['drip', 2, {}], ['gurgle', 0.7, { f: [70, 170], gain: 0.25 }]] },

  // Nitrification : billes, biofilm, puis les enzymes comme un atelier
  billes: { space: 'fut', music: 'atelier', beds: [{ ...TRICKLE, gain: 0.035 }], events: [['clink', 1.6, {}], ['drip', 3, {}], ['gurgle', 0.3, { gain: 0.07 }]] },
  biofilm: { space: 'eau', muffle: 2400, music: 'atelier', beds: [{ ...DEEP, gain: 0.25 }], events: [['gurgle', 0.9, { f: [90, 260], count: 4, gain: 0.16 }], ['bubble', 5, { f: [1200, 2600], gain: [0.008, 0.03] }], ['swish', 0.3, { f: 120 }]] },
  cellule: { space: 'micro', muffle: 3000, music: 'atelier', beds: [HUSH], events: [['gear', { every: 0.8 }, { f: 240, gain: 0.05 }], ['bubble', 1.5, {}]] },
  amo: { space: 'micro', music: 'atelier', beds: [HUSH], events: [['gear', { every: 1.05 }, { f: 330, gain: 0.12 }], ['spark', 0.7, {}], ['plink', 0.8, {}]] },
  hao: { space: 'micro', music: 'atelier', beds: [{ ...HUSH, gain: 0.014 }], events: [['spark', 2.5, {}], ['plink', 1, {}], ['gear', { every: 1.4 }, { f: 200, gain: 0.08 }]] },
  nxr: { space: 'micro', music: 'atelier', beds: [HUSH], events: [['plink', 1.2, {}], ['gear', { every: 2.1 }, { f: 260, gain: 0.05 }]], cues: [[0.27, 'thud', { f: 180, gain: 0.2 }], [0.36, 'plink', { f: 660, gain: 0.16 }], [0.46, 'snap', { gain: 0.3 }], [0.49, 'snap', { gain: 0.3, f: 3200 }], [0.5, 'spark', { gain: 0.2 }], [0.55, 'spark', { gain: 0.2 }], [0.56, 'bell', { f: 262, gain: 0.14 }], [0.86, 'plink', { f: 880, gain: 0.14 }]] },
  bilan: { space: 'micro', music: 'atelier', events: [['scale', { every: 5 }, {}], ['spark', 0.5, { gain: [0.01, 0.03] }]] },
  comammox: { space: 'micro', music: 'atelier', beds: [HUSH], events: [['gear', { every: 0.6 }, { f: 294, gain: 0.07 }], ['plink', 1.4, {}], ['spark', 1, {}]] },

  // Lit de sable : la marée, la faune des pores, la décomposition
  maree: { space: 'fut', music: 'atelier', beds: [{ color: 'pink', type: 'bandpass', f: 640, q: 0.6, gain: 0.12, rate: 0.12, swell: 0.7 }], events: [['grit', 4, {}], ['bubble', 5, { f: [500, 1600] }]], cues: [[0.04, 'thud', { f: 150, gain: 0.4 }], [0.06, 'slurp', { duration: 8, gain: 0.14 }], [0.6, 'thud', { f: 150, gain: 0.4 }], [0.64, 'gurgle', { count: 34, gain: 0.22 }]] },
  jungle: { space: 'micro', muffle: 5000, music: 'atelier', beds: [{ ...DEEP, gain: 0.18 }], events: [['scuttle', 0.8, {}], ['chew', 0.45, { gain: 0.07 }], ['drip', 0.8, {}], ['swish', 0.4, { f: 300, gain: 0.07 }]] },
  mineralisation: { space: 'micro', muffle: 7000, music: 'atelier', beds: [{ color: 'white', type: 'highpass', f: 4200, gain: 0.008, rate: 0.3 }], events: [['patter', 22, { gain: [0.008, 0.035] }], ['snap', 0.7, { gain: 0.07 }], ['gurgle', 0.3, { f: [80, 200], gain: 0.13 }]] },
  elements: { space: 'micro', music: 'atelier', events: [['clink', 1.1, { f: [1300, 3000] }], ['pearl', 0.7, {}], ['bubble', 3, { f: [700, 1900] }]] },

  // Cultures et racines : oiseaux et gouttes, craquements du sol, portes des membranes
  seaux: { space: 'serre', music: 'atelier', beds: [{ color: 'white', type: 'bandpass', f: 3400, q: 0.5, gain: 0.006, rate: 0.12, swell: 0.4 }, { ...TRICKLE, gain: 0.008 }], events: [['bird', 0.55, { gain: [0.012, 0.035] }], ['drip', 1.4, { f: [1000, 2100], gain: [0.02, 0.05] }], ['pearl', 0.25, { gain: 0.015 }]] },
  rhizosphere: { space: 'micro', muffle: 3600, music: 'jardin', beds: [{ ...DEEP, gain: 0.16 }], events: [['snap', 1.3, { f: 900, gain: 0.09 }], ['grit', 1.6, {}]] },
  transporteurs: { space: 'micro', music: 'jardin', beds: [HUSH], events: [['door', { every: 1.2 }, { f: [165, 330], gain: 0.13 }], ['drip', 1.5, { gain: [0.02, 0.05] }]] },
  caspary: { space: 'micro', muffle: 4200, music: 'jardin', beds: [{ ...DEEP, gain: 0.16 }], events: [['thud', { every: 1.7 }, { f: 105, gain: 0.34 }], ['door', { every: 3.4 }, { f: 390, gain: 0.1 }], ['bubble', 1.2, {}]] },

  // Tige et feuille
  ascension: { space: 'tube', music: 'envol', beds: [{ color: 'pink', type: 'bandpass', f: 880, q: 3, gain: 0.13, rate: 0.2, sway: 0.4 }], events: [['whoosh', { every: 5.5 }, { f: 350, to: 1500, duration: 5, gain: 0.05 }], ['bubble', 3, { f: [800, 2000] }]] },
  cohesion: { space: 'tube', music: 'envol', beds: [{ color: 'pink', type: 'bandpass', f: 700, q: 1, gain: 0.05, rate: 0.2 }], events: [['plink', 1.6, {}], ['drip', 1, {}], ['snap', 0.3, { f: 3400, gain: 0.06 }]] },
  limbe: { space: 'air', music: 'jardin', beds: [{ color: 'white', type: 'bandpass', f: 3300, q: 0.6, gain: 0.03, rate: 0.23, swell: 0.8 }, { ...BREEZE, gain: 0.05 }], events: [['bird', 0.2, {}], ['gust', 0.2, { gain: 0.07 }], ['cricket', 1.2, { f: 5200, gain: 0.008 }]] },
  chloroplaste: { space: 'micro', music: 'atelier', beds: [HUSH], events: [['plink', 1.6, { f: [980, 2600], gain: [0.01, 0.03], duration: 1.4 }], ['swish', 0.3, { f: 260, gain: 0.07 }]] },
  photosysteme: { space: 'micro', music: 'atelier', beds: [HUSH], events: [['patter', 5, { gain: [0.006, 0.02] }], ['plink', 0.9, { gain: [0.01, 0.03] }]], cues: [...[0.24, 0.34, 0.44, 0.54].map((at) => [at, 'zap', { gain: 0.3 }]), [0.26, 'plink', { f: 1320, gain: 0.12 }], [0.46, 'plink', { f: 1320, gain: 0.12 }], [0.56, 'plink', { f: 1320, gain: 0.12 }], [0.575, 'plink', { f: 1760, gain: 0.12 }], [0.63, 'bell', { f: 294, gain: 0.16 }], [0.72, 'pearl', { gain: 0.14 }], [0.8, 'pearl', { gain: 0.1 }]] },

  // Puisard et retour
  bulles: { space: 'eau', muffle: 5200, music: 'ondes', beds: [{ color: 'white', type: 'bandpass', f: 1500, q: 0.7, gain: 0.07, rate: 1.1, swell: 0.3 }], drones: PUMP, events: [['bubble', 26, { f: [600, 2600], gain: [0.02, 0.07] }], ['gurgle', 0.5, {}]] },
  lentilles: { space: 'air', music: 'jardin', beds: [{ ...BREEZE, gain: 0.04 }], events: [['frog', 0.5, {}], ['gulp', 0.4, {}], ['drip', 0.8, {}], ['cricket', 1.6, { f: 4700, gain: 0.01 }]] },
  retour: { space: 'serre', music: 'jardin', beds: [{ ...TRICKLE, gain: 0.05 }, { ...BREEZE, gain: 0.04 }], drones: PUMP, events: [['gurgle', 0.8, {}], ['drip', 2.5, {}], ['bird', 0.2, {}]], cues: [[0.8, 'splash', { gain: 0.3 }]] },

  // Évaporation, ciel, pluie
  stomate: { space: 'air', music: 'envol', events: [['breath', { every: 5.2 }, { half: 2.2, gain: 0.3 }], ['pearl', 0.25, { gain: 0.02 }]] },
  envol: { space: 'ciel', music: 'envol', beds: [{ color: 'white', type: 'highpass', f: 3400, gain: 0.014, rate: 0.2, swell: 0.6 }, BREEZE], events: [['pearl', 0.8, { gain: 0.03 }], ['bird', 0.15, { gain: [0.01, 0.02] }]], cues: [[0.15, 'lift', { duration: 7, gain: 0.05 }]] },
  ascendance: { space: 'ciel', music: 'envol', beds: [{ ...BREEZE, gain: 0.16, f: 640 }, { color: 'pink', type: 'bandpass', f: 1250, q: 14, gain: 0.12, rate: 0.13, sway: 0.3, swell: 0.7 }], events: [['gust', 0.3, {}]], cues: [[0.2, 'buzzard', {}], [0.62, 'buzzard', { gain: 0.03 }]] },
  condensation: { space: 'ciel', muffle: 4000, music: 'ondes', beds: [{ color: 'brown', f: 320, gain: 0.3, rate: 0.1, swell: 0.6 }], events: [['drip', 2.4, { f: [1100, 2400], gain: [0.02, 0.06] }], ['pearl', 0.4, { gain: 0.03 }]] },
  pluie: { space: 'ciel', music: 'ondes', beds: [{ color: 'white', type: 'bandpass', f: 3000, q: 0.4, gain: 0.07, rate: 0.15 }, { color: 'pink', f: 500, gain: 0.08 }], events: [['patter', 45, {}], ['drip', 5, {}], ['gust', 0.15, {}]], cues: [[0.12, 'thunder', { gain: 0.3 }]] },

  // Mémoire de l'eau
  dinosaure: { space: 'air', music: 'envol', beds: [{ ...BREEZE, gain: 0.05 }, { color: 'white', type: 'bandpass', f: 5600, q: 5, gain: 0.02, rate: 0.5, swell: 0.8 }], events: [['lap', { every: 1.6 }, { gain: 0.2 }], ['cricket', 2, { f: 3600, gain: 0.012 }]], cues: [[0.04, 'step', {}], [0.1, 'step', {}], [0.36, 'bellow', { gain: 0.14 }], [0.72, 'step', {}], [0.78, 'step', { gain: 0.6 }], [0.86, 'bellow', { gain: 0.08 }]] },
  glace: { space: 'gel', music: 'ondes', beds: [{ color: 'pink', type: 'bandpass', f: 760, q: 7, gain: 0.13, rate: 0.09, sway: 0.35, swell: 0.7 }], events: [['snap', 1.8, { f: 4200, gain: 0.05 }], ['pearl', 0.35, { gain: 0.025 }]], cues: [[0.16, 'crack', {}], [0.55, 'crack', { gain: 0.6 }], [0.82, 'crack', { gain: 0.3 }]] },
  etoile: { space: 'espace', music: 'envol', beds: [{ color: 'pink', type: 'bandpass', f: 420, q: 0.7, gain: 0.06, rate: 0.2, swell: 0.5 }], events: [['bell', 0.2, { f: [294, 880], gain: 0.05 }], ['pearl', 0.4, { gain: 0.02 }]], cues: [[0.5, 'lift', { duration: 5, gain: 0.06 }]] },
  atomes: { space: 'espace', music: 'envol', beds: [{ ...HUSH, gain: 0.012 }], events: [['plink', 1.3, { f: [392, 1568], duration: 2, gain: [0.015, 0.05] }]], cues: [[0.48, 'bell', { f: 262, gain: 0.16 }], [0.7, 'snap', { gain: 0.14 }], [0.93, 'bell', { f: 330, gain: 0.18 }]] },

  // Atelier : de petites notes claires, le temps de manipuler
  atelier: { space: 'micro', music: 'atelier', beds: [{ ...HUSH, gain: 0.01 }], events: [['plink', 0.9, { f: [600, 1800], gain: [0.01, 0.03] }], ['pearl', 0.2, { gain: 0.02 }]] },

  // Épilogue : le soir tombe sur la serre
  epilogue: { space: 'serre', music: 'jardin', beds: [{ ...BREEZE, gain: 0.05 }, TRICKLE], events: [['cricket', 3.2, {}], ['drip', 0.8, {}], ['frog', 0.12, { gain: 0.03 }]], cues: [[0.9, 'drip', { f: 1000, gain: 0.3 }]] },
};
