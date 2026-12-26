import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { steps } from '../src/content.js';
import { LEVELS, explain, recallLevel, relabel, rememberLevel } from '../src/levels.js';

const [college, lycee, licence] = LEVELS, folder = new URL('../src/scenes/', import.meta.url);
const scenes = (await Promise.all((await readdir(folder)).map((f) => readFile(new URL(f, folder), 'utf8')))).join('\n');
const memory = () => { const kept = {}; return { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } }; };
const refused = () => { throw new Error('stockage interdit'); };

test('chaque étape a sa réplique, son explication et son équation à chaque niveau, sauf l’atelier', () => steps.filter(({ id }) => id !== 'atelier').forEach((step) => {
  ['quote', 'science', 'eq'].forEach((key) => [college, licence].forEach(({ name, texts }) => assert.ok(texts[step.id]?.[key], `${step.id}, ${name} : ${key}`)));
  assert.equal(new Set(LEVELS.map((level) => explain(step, level).science)).size, 3, step.id);
}));

test('aucun texte ne vise une étape inconnue', () => LEVELS.forEach(({ name, texts }) => assert.deepEqual(Object.keys(texts).filter((id) => !steps.some((s) => s.id === id)), [], name)));

test('chaque étiquette reformulée existe dans un décor', () => LEVELS.forEach(({ name, texts }) => Object.entries(texts).forEach(([id, { labels = {} }]) => Object.keys(labels).forEach((label) => assert.ok(scenes.includes(`['${label}'`), `${id}, ${name} : ${label}`)))));

test('une étiquette est reformulée, gardée ou retirée sans perdre son ancrage', () => {
  const level = { texts: { feuille: { labels: { A: ['a', 'simple'], B: null } } } };
  assert.deepEqual(relabel([['A', 'x', 1], ['B', 'y', 2], ['C', 'z', 3]], 'feuille', level), [['a', 'simple', 1], ['C', 'z', 3]]);
  assert.deepEqual(relabel([['A', 'x', 1]], 'autre', level), [['A', 'x', 1]]);
});

test('le niveau choisi est retrouvé, sinon c’est le lycée', (t) => {
  t.mock.method(console, 'warn', () => {});
  const storage = memory(); assert.equal(recallLevel(() => storage), lycee);
  rememberLevel(() => storage, licence); assert.equal(recallLevel(() => storage), licence);
  storage.setItem('voyage-niveau', 'inconnu'); assert.equal(recallLevel(() => storage), lycee);
  assert.equal(recallLevel(refused), lycee); assert.doesNotThrow(() => rememberLevel(refused, college));
});

test('seule la licence demande une lecture manuelle', () => assert.deepEqual(LEVELS.filter(({ manual }) => manual), [licence]));
