import test from 'node:test';
import assert from 'node:assert/strict';
import { Debug, GpuTimer, limit, summarize } from '../src/debug.js';

/** Carte graphique factice : chaque mesure vaut 5 ms et n'est lisible qu'après `finish`. */
function card({ supported = true, disjoint = false } = {}) {
  let done = false; const deleted = [];
  return { deleted, finish: () => { done = true; }, QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2, getExtension: (name) => (supported && name.includes('timer') ? { TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 } : null), createQuery: () => ({}), beginQuery() {}, endQuery() {}, deleteQuery: (q) => deleted.push(q), getParameter: () => disjoint, getQueryParameter: (_, what) => (what === 1 ? done : 5e6) };
}

test('la cadence se déduit de la durée moyenne des images', () => {
  assert.deepEqual(summarize([10, 20, 30]), { fps: 50, mean: 20, worst: 30 });
  assert.equal(summarize([]).fps, 0);
});

test('le facteur limitant est nommé, même sans mesure de la carte graphique', () => {
  assert.match(limit(60, 5, 30), /aucun/);
  assert.equal(limit(30, 5, 30), 'carte graphique');
  assert.equal(limit(30, 30, 5), 'processeur');
  assert.match(limit(30, 5, null), /carte graphique/);
});

test('le temps de la carte graphique arrive en différé, puis la mesure est libérée', () => {
  const gl = card(), timer = new GpuTimer(gl), frame = () => { timer.begin(); timer.end(); };
  frame(); assert.equal(timer.last, null);
  gl.finish(); frame();
  assert.equal(timer.last, 5);
  assert.equal(gl.deleted.length, 2);
});

test('une mesure interrompue est jetée, et un navigateur sans mesure ne bloque rien', () => {
  [card({ disjoint: true }), card({ supported: false })].forEach((gl) => { const timer = new GpuTimer(gl); gl.finish(); timer.begin(); timer.end(); assert.equal(timer.last, null); });
});

test('fermé, le panneau dessine sans rien mesurer ; ouvert, il additionne toutes les passes', () => {
  const info = { autoReset: true, resets: 0, reset() { this.resets++; } }, node = { hidden: true, querySelector: () => null }, debug = new Debug(node, { renderer: { info, getContext: () => card() } }), draws = []; debug.show = () => {};
  debug.measure(() => draws.push('fermé'), 16); assert.equal(info.resets, 0);
  debug.toggle(); debug.measure(() => draws.push('ouvert'), 16);
  assert.deepEqual([draws, info.resets, info.autoReset, debug.intervals], [['fermé', 'ouvert'], 1, false, [16]]);
  debug.toggle(); assert.equal(info.autoReset, true);
});
