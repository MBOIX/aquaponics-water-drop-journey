/** Échelles visitées, de la molécule au proton ; chacune est une profondeur de zoom entière. */
export const SCALES = ['molecule', 'atome', 'noyau', 'proton'];
/** Partenaires proposés à la molécule d'eau. */
export const PARTNERS = ['seule', 'eau', 'nh3', 'nh4', 'no2', 'no3', 'n2', 'o2'];

/** Visite guidée de la lecture automatique : [avancement de départ, échelle, partenaire]. */
const TOUR = [[0, 'molecule', 'seule'], [0.12, 'atome', 'seule'], [0.26, 'noyau', 'seule'], [0.38, 'proton', 'seule'], [0.52, 'molecule', 'eau'], [0.66, 'molecule', 'nh4'], [0.8, 'molecule', 'no3'], [0.9, 'molecule', 'o2']];

/** État de l'atelier : ce que le spectateur regarde, choisi par lui ou par la visite guidée. */
export class Workshop {
  constructor() { this.reset(); }

  reset() { this.scale = 'molecule'; this.partner = 'seule'; this.lastChoice = null; }

  /** Descendre dans l'atome isole la molécule ; choisir un partenaire fait remonter à l'échelle des molécules. */
  choose(kind, value) {
    if (kind === 'scale' && SCALES.includes(value)) { this.scale = value; if (value !== 'molecule') this.partner = 'seule'; } else if (kind === 'partner' && PARTNERS.includes(value)) { this.partner = value; this.scale = 'molecule'; } else throw new Error(`Choix inconnu : ${kind} ${value}`);
    this.lastChoice = value;
  }

  /** Suit la visite guidée, sauf si le spectateur a pris la main. */
  follow(progress) {
    if (this.lastChoice) return;
    const [, scale, partner] = TOUR.findLast(([start]) => start <= progress); this.scale = scale; this.partner = partner;
  }

  get depth() { return SCALES.indexOf(this.scale); }
}
