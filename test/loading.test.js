import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { painted } from '../src/loading.js';

/** Horloge jouée à la main : `frame` affiche une image, `after` laisse passer un délai. */
function browser() {
  const frames = [], timers = [];
  return { requestAnimationFrame: (f) => frames.push(f), setTimeout: (f, delay = 0) => timers.push([delay, f]), frame: () => frames.splice(0).forEach((f) => f()), after: (delay) => timers.filter(([d]) => d <= delay).forEach(([, f]) => f()) };
}
const settled = async (promise) => { let done = false; promise.then(() => { done = true; }); await new Promise(setImmediate); return done; };

test('le calcul attend que l’annonce soit affichée', async () => {
  const page = browser(), wait = painted(page); page.after(0);
  assert.equal(await settled(wait), false);
  page.frame(); page.after(0);
  assert.equal(await settled(wait), true);
});

test('un onglet masqué, qui n’affiche aucune image, se prépare quand même', async () => {
  const page = browser(), wait = painted(page); page.after(300);
  assert.equal(await settled(wait), true);
});

test('le chargement est annoncé par la page elle-même, avant tout script', async () => {
  const page = await readFile(new URL('../src/template.html', import.meta.url), 'utf8');
  assert.match(page, /<body class="loading">/);
  assert.ok(page.indexOf('Chargement en cours') > 0 && page.indexOf('Chargement en cours') < page.indexOf('<script>'));
});
