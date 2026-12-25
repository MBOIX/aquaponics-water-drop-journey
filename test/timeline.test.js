import test from 'node:test';
import assert from 'node:assert/strict';
import { Timeline, frameDelta } from '../src/timeline.js';

const make = () => new Timeline([{ id: 'a', chapter: 'A', dur: 10 }, { id: 'b', chapter: 'A', dur: 10 }, { id: 'c', chapter: 'B', dur: 10 }]);

test('la lecture automatique passe à la sous-phase suivante', () => { const t = make(); t.tick(10.1); assert.equal(t.step.id, 'b'); assert.equal(t.elapsed, 0); });
test('le mode manuel reste sur la sous-phase et plafonne la progression', () => { const t = make(); t.toggleAuto(); t.tick(50); assert.equal(t.step.id, 'a'); assert.equal(t.progress, 1); });
test('la dernière sous-phase ne déborde pas', () => { const t = make(); t.goTo(2); t.tick(99); assert.equal(t.index, 2); t.next(); assert.equal(t.index, 2); });
test('revenir en arrière au début ne sort pas de la frise', () => { const t = make(); t.previous(); assert.equal(t.index, 0); });
test('navigation par chapitre', () => { const t = make(); t.next(); t.nextChapter(); assert.equal(t.step.id, 'c'); t.nextChapter(); assert.equal(t.step.id, 'c'); t.previousChapter(); assert.equal(t.step.id, 'a'); t.next(); t.previousChapter(); assert.equal(t.step.id, 'a'); });
test('une frise vide est refusée', () => { assert.throws(() => new Timeline([]), /au moins une/); });

test('la durée d’une image reste entre 0 et 50 ms, même si l’horloge recule', () => {
  assert.equal(frameDelta(990, 1000), 0);
  assert.equal(frameDelta(1016, 1000), 0.016);
  assert.equal(frameDelta(5000, 1000), 0.05);
});
