import { SoundBank, Booth, instruments, pick } from './instruments.js';
import { scores } from './scores.js';
import { levels } from './levels.js';
import { Music } from './music.js';

const FADE = 1.6, LOOKAHEAD = 1.4;

/** Paysage sonore d'une sous-phase : sons continus, bruits semés au hasard et bruitages calés sur l'image. */
export class Soundscape {
  constructor(bank, output, id) {
    this.score = scores[id]; this.played = 0; this.booth = new Booth(bank, output, { ...this.score, level: levels[id] ?? 1 });
    this.cues = [...(this.score.cues ?? [])].sort((a, b) => a[0] - b[0]);
  }

  start(now) {
    const { beds = [], drones = [], events = [] } = this.score;
    beds.forEach((bed) => this.booth.bed(now, bed)); drones.forEach((drone) => this.booth.drone(now, drone));
    this.queue = events.map(([name, rhythm, settings]) => ({ name, rhythm, settings, next: now + (rhythm.every ? 0.6 : Math.random() / rhythm) }));
  }

  /** Programme les bruits à venir, un peu en avance sur l'horloge audio. */
  schedule(until) {
    this.queue.forEach((event) => {
      while (event.next < until) { this.play(event.name, event.next, event.settings); event.next += event.rhythm.every ?? -Math.log(1 - Math.random()) / event.rhythm; }
    });
  }

  play(name, at, settings) { instruments[name](this.booth, at, { ...settings, ...(Array.isArray(settings.f) && ['door', 'bell'].includes(name) ? { f: pick(settings.f) } : {}) }); }

  /** Déclenche les bruitages dont l'instant vient d'être franchi. */
  progress(p, now) { while (this.played < this.cues.length && this.cues[this.played][0] <= p) { const [, name, settings] = this.cues[this.played++]; this.play(name, now + 0.02, settings); } }
}

/** Sonorisation de la cinématique : un paysage par sous-phase, fondu de l'un à l'autre, et une musique continue. */
export class Ambience {
  constructor() { this.muted = false; this.context = null; this.step = null; }

  start() {
    if (this.context) return;
    const ctx = this.context = new AudioContext(); this.bank = new SoundBank(ctx);
    this.master = new GainNode(ctx, { gain: 0 }); this.master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 5, attack: 0.004, release: 0.25 })).connect(ctx.destination);
    this.music = new Music(this.bank, this.master); this.music.start(ctx.currentTime); this.applyVolume(); if (this.step) this.setStep(this.step);
    setInterval(() => { this.landscape?.schedule(ctx.currentTime + LOOKAHEAD); this.music.schedule(ctx.currentTime + LOOKAHEAD); }, 400);
  }

  applyVolume() { this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.context.currentTime, 0.2); }
  toggle() { this.muted = !this.muted; this.applyVolume(); return this.muted; }

  setStep(id) {
    this.step = id; if (!this.context) return;
    this.music.setMood(scores[id].music); this.landscape?.booth.close(FADE);
    this.landscape = new Soundscape(this.bank, this.master, id); this.landscape.start(this.context.currentTime); this.landscape.schedule(this.context.currentTime + LOOKAHEAD); this.landscape.booth.fade(1, FADE);
  }

  progress(p) { this.landscape?.progress(p, this.context.currentTime); }
}
