import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, SCALE, tune } from '../src/sound/music.js';
import { scores } from '../src/sound/scores.js';

test('chaque paysage sonore a un climat musical connu', () => Object.entries(scores).forEach(([id, { music }]) => assert.ok(MOODS[music], `${id} : ${music}`)));
test('les bruitages accordés tombent toujours dans la gamme majeure', () => {
  for (let f = 100; f < 4000; f *= 1.07) { const tuned = tune(f), step = Math.round(12 * Math.log2(tuned / 146.83)); assert.ok(SCALE.includes(((step % 12) + 12) % 12)); assert.ok(Math.abs(Math.log2(tuned / f)) < 2 / 12); }
});
