/** Durée d'une image en secondes, bornée : l'horodatage du navigateur peut précéder le départ du chronomètre. */
export const frameDelta = (now, last) => Math.max(0, Math.min((now - last) / 1000, 0.05));

/** Frise de lecture : position dans la suite des sous-phases, sans dépendance au rendu. */
export class Timeline {
  constructor(steps) {
    if (!steps.length) throw new Error('La frise exige au moins une sous-phase');
    this.steps = steps;
    this.index = 0;
    this.elapsed = 0;
    this.auto = true;
  }

  get step() { return this.steps[this.index]; }
  get progress() { return Math.min(1, this.elapsed / this.step.dur); }
  get isLast() { return this.index === this.steps.length - 1; }

  /** Avance le temps ; passe à la sous-phase suivante uniquement en lecture automatique. */
  tick(seconds) {
    this.elapsed += seconds;
    if (this.auto && this.elapsed >= this.step.dur && !this.isLast) this.goTo(this.index + 1);
  }

  goTo(index) {
    this.index = Math.max(0, Math.min(this.steps.length - 1, index));
    this.elapsed = 0;
  }

  next() { this.goTo(this.index + 1); }
  previous() { this.goTo(this.index - 1); }

  nextChapter() {
    const target = this.steps.findIndex((s, i) => i > this.index && s.chapter !== this.step.chapter);
    if (target >= 0) this.goTo(target);
  }

  /** Revient au début du chapitre courant, ou au chapitre précédent si l'on y est déjà. */
  previousChapter() {
    const start = this.steps.findIndex((s) => s.chapter === this.step.chapter);
    if (this.index > start || start === 0) return this.goTo(start);
    this.goTo(this.steps.findIndex((s) => s.chapter === this.steps[start - 1].chapter));
  }

  toggleAuto() { this.auto = !this.auto; }

  get totalDuration() { return this.steps.reduce((sum, s) => sum + s.dur, 0); }
}
