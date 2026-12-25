import { Booth } from './instruments.js';

const LEVEL = 1.6, BAR = 4.8, AHEAD = 0.05, note = (semitones) => 146.83 * 2 ** (semitones / 12);
/** Accords de ré majeur, en demi-tons au-dessus du ré grave : rien que des couleurs majeures, avec des notes ajoutées douces. */
const CHORDS = { D: [0, 7, 14, 16], G: [5, 12, 16, 21], A: [7, 14, 16, 19], Dhigh: [4, 7, 12, 14] };
/** Gamme pentatonique majeure : toutes ses notes s'accordent entre elles et avec chaque accord. */
export const SCALE = [0, 2, 4, 7, 9];
const DEGREES = [12, 14, 16, 19, 21, 24, 26, 28];

/**
 * Climats musicaux, tous enjoués : suite d'accords, chances qu'une note de mélodie sonne à chaque demi-temps,
 * registre de la mélodie en demi-tons et force de la nappe.
 */
export const MOODS = {
  jardin: { chords: ['D', 'G', 'D', 'A'], melody: 0.5, shift: 0, pad: 0.018 },
  ondes: { chords: ['D', 'Dhigh', 'G', 'D'], melody: 0.4, shift: 0, pad: 0.022 },
  atelier: { chords: ['G', 'D', 'A', 'D'], melody: 0.58, shift: 12, pad: 0.014 },
  envol: { chords: ['D', 'G', 'Dhigh', 'G'], melody: 0.3, shift: 12, pad: 0.026 },
};

/** Accorde une fréquence sur la note la plus proche de la gamme, pour que les bruitages sonnent avec la musique. */
export function tune(frequency) {
  const semitones = 12 * Math.log2(frequency / 146.83), octave = Math.floor(semitones / 12) * 12, choices = [...SCALE, 12].map((step) => octave + step);
  return note(choices.reduce((best, step) => (Math.abs(step - semitones) < Math.abs(best - semitones) ? step : best)));
}

/** Musique d'ambiance : une nappe chaude et une petite mélodie de kalimba, qui continuent d'une étape à l'autre. */
export class Music {
  constructor(bank, output) { this.booth = new Booth(bank, output, { space: 'serre', muffle: 5200, level: LEVEL }); this.bar = 0; this.degree = 3; this.next = null; this.setMood('jardin'); }

  setMood(name) { this.mood = MOODS[name]; }
  start(now) { this.next = now + AHEAD; this.booth.fade(1, 3); }
  schedule(until) { while (this.next !== null && this.next < until) { this.play(this.next); this.next += BAR; } }

  play(at) {
    const { chords, melody, shift, pad } = this.mood, chord = CHORDS[chords[this.bar++ % chords.length]];
    chord.forEach((step, i) => [-3, 3].forEach((detune) => this.booth.tone(at, { f: note(step) * 2 ** (detune / 1200), duration: BAR * 1.7, gain: pad / (1 + i * 0.25), attack: BAR * 0.35, shape: 'triangle', lowpass: 900, pan: (i % 2 ? 0.4 : -0.4) + detune * 0.05 })));
    for (let beat = 0; beat < 8; beat++) if (beat === 0 || Math.random() < melody) this.pluck(at + beat * BAR / 8 + Math.random() * 0.02, this.melodyNote() + shift, beat % 4 ? 0.05 : 0.075);
  }

  /** La mélodie avance par petits pas dans la gamme, sans jamais sauter loin. */
  melodyNote() { this.degree = Math.max(0, Math.min(DEGREES.length - 1, this.degree + Math.floor(Math.random() * 5) - 2)); return DEGREES[this.degree]; }

  pluck(at, step, gain) {
    const pan = Math.random() * 0.8 - 0.4; [[1, 1.5, 1], [2, 0.7, 0.3], [3, 0.25, 0.12]].forEach(([k, duration, share]) => this.booth.tone(at, { f: note(step) * k, duration, gain: gain * share, attack: 0.006, pan }));
  }
}
