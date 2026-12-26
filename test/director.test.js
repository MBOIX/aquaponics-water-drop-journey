import test from 'node:test';
import assert from 'node:assert/strict';
import { Director } from '../src/director.js';
import { Timeline } from '../src/timeline.js';

/** Deux décors fictifs dont le second reprend la dernière image du premier. */
function twoSets() {
  const timeline = new Timeline([{ id: 'drain', scene: 'cuve', dur: 1 }, { id: 'conduite', scene: 'conduite', dur: 1 }]), director = new Director(timeline, {}, null, null);
  director.sets = { cuve: { shots: { drain: {} }, weights: {} }, conduite: { shots: { conduite: { continues: 'drain' } }, weights: {} } };
  director.ready = new Set(['cuve', 'conduite']); director.animate = () => {}; director.show(0); director.veil = 0;
  return { timeline, director };
}

test('au bout de l’étape, le décor suivant enchaîne sans fondu', () => {
  const { timeline, director } = twoSets(); timeline.elapsed = 0.99;
  director.update(0.02); director.update(0.02);
  assert.equal(director.step.id, 'conduite'); assert.equal(director.veil, 0);
});

test('si le spectateur passe à la suite en cours d’étape, le fondu reste', () => {
  const { timeline, director } = twoSets(); timeline.elapsed = 0.3;
  director.update(0.02); timeline.goTo(1); director.update(0.02);
  assert.equal(director.step.id, 'drain'); assert.ok(director.veil > 0);
});
