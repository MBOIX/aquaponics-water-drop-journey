import { tune } from './music.js';

/**
 * Bruitages synthétisés, sans aucun fichier audio. Un instrument reçoit la console (booth), l'instant de départ et ses réglages.
 * Une bulle sonne comme une vraie : une sinusoïde brève dont la hauteur dépend de la taille et monte en s'éteignant (Minnaert).
 */
const NOISES = {
  white: () => () => Math.random() * 2 - 1,
  pink: () => { let a = 0, b = 0, c = 0; return () => { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; return (a + b + c + w * 0.1848) * 0.16; }; },
  brown: () => { let last = 0; return () => { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; return last * 3.4; }; },
};
/** Acoustique des lieux : [durée de réverbération en s, éclat de 0 à 1, part réverbérée]. */
const SPACES = { air: [0.7, 0.5, 0.1], serre: [0.9, 0.6, 0.2], eau: [1.3, 0.12, 0.4], tube: [1.6, 0.3, 0.55], fut: [2.0, 0.2, 0.45], micro: [1.8, 0.55, 0.4], gel: [2.2, 0.9, 0.5], ciel: [2.6, 0.35, 0.35], espace: [5, 0.25, 0.6] };

/** Une valeur fixe, ou tirée dans un intervalle [min, max]. */
export const pick = (value) => (Array.isArray(value) ? value[0] * (value[1] / value[0]) ** Math.random() : value);
const around = (spread = 0.8) => (Math.random() * 2 - 1) * spread;

/** Réserve de bruits et de réverbérations, calculés une seule fois par contexte audio. */
export class SoundBank {
  constructor(context) { this.context = context; this.noises = {}; this.halls = {}; }

  noise(color) {
    return (this.noises[color] ??= this.fill(5, () => NOISES[color]()));
  }

  hall(space) {
    const [duration, brightness] = SPACES[space];
    return (this.halls[space] ??= this.fill(duration, () => { let low = 0, i = 0; const total = duration * this.context.sampleRate; return () => { const decay = (1 - i++ / total) ** 3; low += (Math.random() * 2 - 1 - low) * (0.05 + brightness * 0.9); return low * decay; }; }));
  }

  fill(duration, voice) {
    const buffer = this.context.createBuffer(2, Math.ceil(duration * this.context.sampleRate), this.context.sampleRate);
    [0, 1].forEach((channel) => { const next = voice(), data = buffer.getChannelData(channel); for (let i = 0; i < data.length; i++) data[i] = next(); });
    return buffer;
  }
}

/** Console d'une étape : les instruments y entrent, un filtre et une réverbération les placent dans le lieu. */
export class Booth {
  constructor(bank, output, { space = 'air', muffle = 16000, level = 1 }) {
    const ctx = this.context = bank.context; this.bank = bank; this.sources = new Set();
    this.input = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: muffle, Q: 0.3 }); this.fader = new GainNode(ctx, { gain: 0 });
    const trim = new GainNode(ctx, { gain: level }), wet = new GainNode(ctx, { gain: SPACES[space][2] }), hall = new ConvolverNode(ctx, { buffer: bank.hall(space) });
    this.input.connect(trim); this.input.connect(hall).connect(wet).connect(trim); trim.connect(this.fader).connect(output);
  }

  keep(source, start, stop) {
    this.sources.add(source); source.onended = () => this.sources.delete(source); source.start(start); if (stop) source.stop(stop);
  }

  /** Son bref : montée, puis extinction exponentielle. */
  envelope(start, gain, duration, attack, pan) {
    const amp = new GainNode(this.context, { gain: 0 }), place = new StereoPannerNode(this.context, { pan });
    amp.gain.setValueAtTime(0, start); amp.gain.linearRampToValueAtTime(gain, start + attack); amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    amp.connect(place).connect(this.input); return amp;
  }

  tone(start, { f, to = f, duration = 0.2, gain = 0.1, attack = 0.004, shape = 'sine', pan = around(), lowpass }) {
    const osc = new OscillatorNode(this.context, { type: shape, frequency: f }); osc.frequency.setValueAtTime(f, start); osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    const amp = this.envelope(start, gain, duration, attack, pan);
    if (lowpass) osc.connect(new BiquadFilterNode(this.context, { type: 'lowpass', frequency: lowpass })).connect(amp); else osc.connect(amp);
    this.keep(osc, start, start + duration + 0.02);
  }

  hiss(start, { f, to = f, duration = 0.1, gain = 0.1, attack = 0.002, q = 1, type = 'bandpass', color = 'white', pan = around() }) {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.bank.noise(color), loop: true }), filter = new BiquadFilterNode(this.context, { type, frequency: f, Q: q });
    filter.frequency.setValueAtTime(f, start); filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    source.connect(filter).connect(this.envelope(start, gain, duration, attack, pan)); source.loopStart = Math.random() * 2; this.keep(source, start, start + duration + 0.02);
  }

  /** Fond continu : bruit filtré qui respire lentement. */
  bed(start, { color = 'pink', type = 'lowpass', f, q = 0.7, gain, rate = 0.11, sway = 0.25, swell = 0.25, pan = 0 }) {
    const ctx = this.context, source = new AudioBufferSourceNode(ctx, { buffer: this.bank.noise(color), loop: true }), filter = new BiquadFilterNode(ctx, { type, frequency: f, Q: q }), amp = new GainNode(ctx, { gain });
    this.wave(start, rate, f * sway, filter.frequency); this.wave(start, rate * 1.37, gain * swell, amp.gain);
    source.connect(filter).connect(amp).connect(new StereoPannerNode(ctx, { pan })).connect(this.input); this.keep(source, start);
  }

  /** Son tenu : ronflement de pompe, nappe, bourdonnement. */
  drone(start, { f, gain, shape = 'sine', rate = 0.07, swell = 0.4, detune = 0, lowpass, pan = 0 }) {
    const ctx = this.context, osc = new OscillatorNode(ctx, { type: shape, frequency: f, detune }), amp = new GainNode(ctx, { gain });
    this.wave(start, rate, gain * swell, amp.gain);
    (lowpass ? osc.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: lowpass })) : osc).connect(amp).connect(new StereoPannerNode(ctx, { pan })).connect(this.input); this.keep(osc, start);
  }

  wave(start, frequency, depth, target) {
    const osc = new OscillatorNode(this.context, { frequency }); osc.connect(new GainNode(this.context, { gain: depth })).connect(target); this.keep(osc, start);
  }

  fade(level, seconds) { this.fader.gain.setTargetAtTime(level, this.context.currentTime, seconds / 3); }
  close(seconds) { this.fade(0, seconds); const end = this.context.currentTime + seconds * 1.6; this.sources.forEach((s) => s.stop(end)); setTimeout(() => this.fader.disconnect(), seconds * 1600 + 200); }
}

const series = (count, action) => { for (let i = 0; i < count; i++) action(i); };

/** Bruitages disponibles. Ceux qui ont une hauteur nette s'accordent à la musique. */
export const instruments = {
  // --- Eau ---
  bubble: (b, at, { f = [350, 1300], gain = [0.02, 0.07], pan }) => { const pitch = pick(f); b.tone(at, { f: pitch, to: pitch * 1.7, duration: Math.min(0.3, 0.03 + 45 / pitch), gain: pick(gain), pan }); },
  drip: (b, at, { f = [700, 1700], gain = [0.05, 0.13] }) => { const pan = around(), pitch = pick(f), level = pick(gain); b.hiss(at, { f: 4200, duration: 0.015, gain: level * 0.5, pan }); b.tone(at + 0.018, { f: pitch, to: pitch * 1.9, duration: 0.09, gain: level, pan }); },
  gurgle: (b, at, { f = [130, 380], count = 7, gain = 0.12 }) => { let t = at; const pan = around(0.5); series(count, () => { instruments.bubble(b, t, { f, gain: [gain * 0.5, gain], pan }); t += 0.05 + Math.random() * 0.11; }); },
  splash: (b, at, { gain = 0.3, count = 34 }) => {
    b.hiss(at, { f: 2600, to: 420, duration: 0.9, gain, q: 0.6, pan: 0 }); b.tone(at, { f: 150, to: 45, duration: 0.35, gain, pan: 0 });
    series(count, (i) => instruments.bubble(b, at + 0.12 + (i / count) ** 1.6 * 2.2 + Math.random() * 0.05, { f: [220, 1500], gain: [gain * 0.08, gain * 0.35] }));
  },
  slurp: (b, at, { duration = 1, gain = 0.14 }) => { b.hiss(at, { f: 260, to: 1900, duration, gain, q: 4, attack: duration * 0.6, pan: 0 }); series(Math.ceil(duration * 14), () => instruments.bubble(b, at + Math.random() * duration, { f: [240, 900], gain: [gain * 0.3, gain * 0.7] })); },
  gulp: (b, at, { gain = 0.16 }) => { const pan = around(); b.hiss(at, { f: 900, to: 300, duration: 0.09, gain: gain * 0.7, q: 2, pan }); b.tone(at + 0.03, { f: 170, to: 560, duration: 0.13, gain, pan }); instruments.bubble(b, at + 0.17, { gain: [gain * 0.3, gain * 0.5], pan }); },
  lap: (b, at, { gain = 0.12 }) => { b.hiss(at, { f: 420, to: 1100, duration: 0.28, gain, q: 1.4, attack: 0.09, pan: -0.2 }); series(4, (i) => instruments.drip(b, at + 0.22 + i * 0.07, { gain: [gain * 0.2, gain * 0.5] })); },
  pearl: (b, at, { gain = 0.06 }) => { const pan = around(), f = tune(pick([1500, 3200])); series(5, (i) => b.tone(at + i * 0.045, { f: tune(f * 1.15 ** i), duration: 0.05, gain, pan })); },

  // --- Air, pluie, orage ---
  gust: (b, at, { f = 380, gain = 0.12, duration = 4 }) => b.hiss(at, { f, to: f * 1.9, duration, gain, q: 1.2, attack: duration * 0.45, color: 'pink', pan: around(0.6) }),
  patter: (b, at, { f = [1800, 6500], gain = [0.01, 0.06] }) => b.hiss(at, { f: pick(f), duration: 0.022, gain: pick(gain), q: 1.8 }),
  thunder: (b, at, { gain = 0.8, duration = 5 }) => { b.hiss(at, { f: 1500, to: 200, duration: 0.5, gain: gain * 0.35, q: 0.5, pan: -0.3 }); series(6, (i) => b.hiss(at + i * 0.32 * Math.random() + i * 0.22, { f: 260 - i * 22, to: 60, duration: duration - i * 0.4, gain: gain * (0.9 - i * 0.1), type: 'lowpass', color: 'brown', attack: 0.05 })); },
  breath: (b, at, { gain = 0.13, half = 2 }) => { b.hiss(at, { f: 480, to: 1500, duration: half, gain, q: 1.1, attack: half * 0.7, color: 'pink', pan: 0 }); b.hiss(at + half * 1.15, { f: 1100, to: 320, duration: half * 1.2, gain: gain * 1.1, q: 0.9, attack: half * 0.25, color: 'pink', pan: 0 }); },

  // --- Animaux ---
  bird: (b, at, { f = [2600, 4600], gain = [0.03, 0.09] }) => { const pan = around(1), base = pick(f), level = pick(gain), rising = Math.random() < 0.5 ? 1.25 : 0.78; series(3 + Math.floor(Math.random() * 5), (i) => b.tone(at + i * 0.13, { f: base * (i % 2 ? 1.18 : 1), to: base * rising * (i % 2 ? 1.1 : 1), duration: 0.1, gain: level, attack: 0.012, pan })); },
  buzzard: (b, at, { gain = 0.05 }) => { b.tone(at, { f: 2350, to: 1500, duration: 1.1, gain, attack: 0.09, pan: 0.4 }); b.tone(at, { f: 4700, to: 3000, duration: 0.9, gain: gain * 0.35, attack: 0.09, pan: 0.4 }); },
  cricket: (b, at, { f = 4300, gain = 0.045 }) => { const pan = around(1); series(4, (i) => b.tone(at + i * 0.032, { f, duration: 0.026, gain, attack: 0.008, pan })); },
  frog: (b, at, { gain = 0.1, f = [520, 760] }) => { const pan = around(1), pitch = pick(f); series(11, (i) => b.tone(at + i * 0.034, { f: pitch * (1 + i * 0.012), duration: 0.03, gain: gain * Math.sin((i + 1) / 12 * Math.PI), shape: 'triangle', pan })); },
  heart: (b, at, { gain = 0.7, f = 72 }) => { b.tone(at, { f, to: f * 0.62, duration: 0.2, gain, attack: 0.012, pan: 0 }); b.tone(at + 0.21, { f: f * 1.25, to: f * 0.8, duration: 0.15, gain: gain * 0.6, attack: 0.012, pan: 0 }); },
  chew: (b, at, { gain = 0.12 }) => { const pan = around(0.5); series(4, (i) => { b.hiss(at + i * 0.19, { f: 620, to: 260, duration: 0.07, gain, q: 1.5, pan }); b.hiss(at + i * 0.19 + 0.02, { f: 2100, duration: 0.03, gain: gain * 0.5, q: 2, pan }); }); },
  swish: (b, at, { gain = 0.16, f = 190 }) => b.hiss(at, { f, to: f * 2.4, duration: 0.8, gain, q: 1.3, attack: 0.3, color: 'pink' }),
  step: (b, at, { gain = 0.9 }) => { b.tone(at, { f: 62, to: 26, duration: 0.6, gain, attack: 0.008, pan: 0 }); b.hiss(at, { f: 240, to: 70, duration: 0.7, gain: gain * 0.6, type: 'lowpass', color: 'brown', pan: 0 }); series(6, () => b.hiss(at + 0.05 + Math.random() * 0.3, { f: pick([900, 2600]), duration: 0.03, gain: gain * 0.05 })); },
  bellow: (b, at, { gain = 0.3, duration = 3 }) => { [41, 41.7, 62, 83].forEach((f, i) => b.tone(at, { f, to: f * 0.78, duration, gain: gain / (1 + i * 0.5), attack: duration * 0.3, shape: 'sawtooth', lowpass: 240, pan: 0.15 })); b.hiss(at, { f: 180, to: 110, duration, gain: gain * 0.4, attack: duration * 0.4, color: 'brown', q: 2, pan: 0.15 }); },

  // --- Matière ---
  clink: (b, at, { f = [900, 2100], gain = [0.02, 0.06] }) => { const pan = around(), pitch = pick(f), level = pick(gain); [1, 2.76, 5.4].forEach((k, i) => b.tone(at, { f: pitch * k, duration: 0.2 / (i + 1), gain: level / (i + 1), attack: 0.001, pan })); },
  grit: (b, at, { f = [700, 3200], gain = [0.02, 0.07] }) => { const pan = around(); series(3 + Math.floor(Math.random() * 5), () => b.hiss(at + Math.random() * 0.16, { f: pick(f), duration: 0.018, gain: pick(gain), q: 2.5, pan })); },
  scuttle: (b, at, { gain = 0.05, f = 1700 }) => { const from = around(0.9); series(16, (i) => b.hiss(at + i * 0.055, { f: f * (0.8 + Math.random() * 0.5), duration: 0.014, gain, q: 5, pan: Math.max(-1, Math.min(1, from + i * 0.04)) })); },
  thud: (b, at, { f = 95, gain = 0.3 }) => { b.tone(at, { f, to: f * 0.45, duration: 0.2, gain, attack: 0.003 }); b.hiss(at, { f: f * 5, duration: 0.04, gain: gain * 0.4, type: 'lowpass' }); },
  snap: (b, at, { gain = 0.16, f = 2600 }) => { b.hiss(at, { f, duration: 0.02, gain, q: 1.2 }); b.tone(at, { f: f * 0.6, to: f * 0.2, duration: 0.06, gain: gain * 0.6 }); },
  crack: (b, at, { gain = 0.4 }) => { const pan = around(); b.hiss(at, { f: 3000, to: 500, duration: 0.16, gain, q: 0.8, pan }); b.tone(at, { f: 2100, to: 190, duration: 0.5, gain: gain * 0.35, pan }); b.hiss(at + 0.04, { f: 300, to: 60, duration: 1.7, gain: gain * 0.8, type: 'lowpass', color: 'brown', pan }); },
  door: (b, at, { f = 220, gain = 0.14 }) => { const pan = around(0.6); b.tone(at, { f, to: f * 0.8, duration: 0.09, gain, shape: 'triangle', pan }); b.tone(at + 0.11, { f: f * 1.5, to: f * 1.3, duration: 0.14, gain: gain * 0.8, shape: 'triangle', pan }); b.hiss(at + 0.03, { f: f * 5, to: f * 9, duration: 0.2, gain: gain * 0.3, attack: 0.06, q: 2, pan }); },
  gear: (b, at, { f = 300, gain = 0.08 }) => { const pan = around(0.3); [0, 0.07, 0.14].forEach((d, i) => b.hiss(at + d, { f: f * (1 + i * 0.4), duration: 0.03, gain, q: 6, pan })); b.tone(at + 0.14, { f, to: f * 0.7, duration: 0.12, gain: gain * 0.8, shape: 'triangle', pan }); },

  // --- Molécules, électricité, cosmos : pas de son réel, on illustre ---
  plink: (b, at, { f = [500, 1900], gain = [0.02, 0.06], duration = 0.7, pan = around() }) => { const pitch = tune(pick(f)), level = pick(gain); b.tone(at, { f: pitch, duration, gain: level, pan }); b.tone(at, { f: pitch * 2, duration: duration * 0.4, gain: level * 0.4, pan }); },
  hop: (b, at, { gain = 0.12 }) => { b.tone(at, { f: 587, to: 1175, duration: 0.16, gain, pan: 0.2 }); instruments.plink(b, at + 0.15, { f: 1175, gain, pan: -0.3 }); },
  spark: (b, at, { gain = [0.03, 0.09] }) => { const pan = around(), level = pick(gain); series(3, (i) => b.hiss(at + i * 0.012, { f: pick([3000, 7500]), duration: 0.012, gain: level, q: 0.8, pan })); b.tone(at, { f: 1900, to: 260, duration: 0.07, gain: level * 0.5, shape: 'sawtooth', lowpass: 3500, pan }); },
  zap: (b, at, { gain = 0.2 }) => { b.tone(at, { f: 2600, to: 90, duration: 0.45, gain, shape: 'sawtooth', lowpass: 4200, pan: 0 }); b.hiss(at, { f: 5200, to: 900, duration: 0.3, gain: gain * 0.8, q: 0.7, pan: 0 }); b.tone(at, { f: 110, to: 50, duration: 0.5, gain, pan: 0 }); },
  scale: (b, at, { count = 8, gain = 0.09, every = 0.32, f = 294 }) => series(count, (i) => instruments.plink(b, at + i * every, { f: f * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12), gain, pan: -0.7 + 1.4 * i / count })),
  whoosh: (b, at, { f = 400, to = 1600, duration = 3, gain = 0.15 }) => [-0.6, 0.6].forEach((pan) => b.hiss(at, { f: f * (1 + pan * 0.1), to, duration, gain, q: 0.6, attack: duration * 0.4, color: 'pink', pan })),
  lift: (b, at, { duration = 3, gain = 0.05 }) => [294, 370, 440, 587, 740].forEach((f, i) => b.tone(at + i * duration * 0.12, { f: tune(f), duration, gain, attack: duration * 0.3, shape: 'triangle', lowpass: 2200, pan: -0.5 + i * 0.25 })),
  bell: (b, at, { f = 220, gain = 0.1, duration = 5, pan = around(0.5) }) => [1, 2, 3, 4].forEach((k, i) => b.tone(at, { f: tune(f) * k, duration: duration / (1 + i * 0.6), gain: gain / (1 + i * 1.4), attack: 0.02, pan })),
};
