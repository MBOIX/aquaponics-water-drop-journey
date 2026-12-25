import test from 'node:test';
import assert from 'node:assert/strict';
import { steps } from '../src/content.js';
import { scores } from '../src/sound/scores.js';
import { levels } from '../src/sound/levels.js';
import { instruments, pick } from '../src/sound/instruments.js';

test('chaque sous-phase a son propre paysage sonore et son niveau', () => {
  assert.deepEqual(Object.keys(scores).sort(), steps.map((s) => s.id).sort());
  assert.equal(new Set(Object.values(scores).map((s) => JSON.stringify(s))).size, steps.length);
  steps.forEach(({ id }) => assert.ok(levels[id] > 0, `${id} : niveau manquant`));
});

test('les partitions n’emploient que des instruments existants, à des instants valides', () => {
  Object.entries(scores).forEach(([id, { events = [], cues = [] }]) => {
    events.forEach(([name, rhythm]) => assert.ok(instruments[name] && (rhythm.every ?? rhythm) > 0, `${id} : ${name}`));
    cues.forEach(([at, name]) => assert.ok(instruments[name] && at >= 0 && at < 1, `${id} : ${name}`));
  });
});

test('un réglage peut être fixe ou tiré dans son intervalle', () => {
  assert.equal(pick(3), 3);
  for (let i = 0; i < 50; i++) { const value = pick([100, 400]); assert.ok(value >= 100 && value <= 400); }
});
