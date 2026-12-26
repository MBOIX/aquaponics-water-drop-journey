import { references } from './references.js';
import { college } from './texts/college.js';
import { licence } from './texts/licence.js';
import { lycee } from './texts/lycee.js';

/** Niveaux d'explication, du plus simple au plus avancé. `manual` : les textes sont trop longs pour l'avance automatique. */
export const LEVELS = [
  { id: 'college', name: 'Collège', detail: '4e et 3e', texts: college },
  { id: 'lycee', name: 'Lycée', detail: 'terminale scientifique', texts: lycee },
  { id: 'licence', name: 'Licence', detail: 'biologie, 3e année', texts: licence, manual: true },
];
const DEFAULT = 'lycee', KEY = 'voyage-niveau';
const find = (id) => LEVELS.find((level) => level.id === id);

/** Textes d'une étape au niveau voulu ; ce qu'un niveau ne précise pas est repris du lycée. */
export function explain(step, level) {
  const { refs, ...text } = { ...lycee[step.id], ...level.texts[step.id] };
  return { ...step, ...text, src: refs ? refs.map((key) => references[key]) : step.src };
}

/** Étiquettes 3D [nom, détail, ancrage] reformulées pour le niveau. */
export function relabel(labels, id, level) {
  const own = level.texts[id]?.labels ?? {};
  return labels.filter(([name]) => own[name] !== null).map(([name, detail, anchor]) => [...(own[name] ?? [name, detail]), anchor]);
}

/** Dernier niveau choisi sur cet appareil. Le stockage peut être interdit (navigation privée) : on repart alors du niveau par défaut. */
export function recallLevel(storage) {
  try { return find(storage().getItem(KEY)) ?? find(DEFAULT); } catch { return find(DEFAULT); }
}

export function rememberLevel(storage, level) {
  try { storage().setItem(KEY, level.id); } catch (error) { console.warn('Niveau non mémorisé :', error.message); }
}
