import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { steps } from '../src/content.js';

const folder = new URL('../src/scenes/', import.meta.url);
const sources = (await Promise.all((await readdir(folder)).map((f) => readFile(new URL(f, folder), 'utf8')))).join('\n');

test('chaque sous-phase est complète et unique', () => {
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
  steps.forEach((s) => ['chapter', 'title', 'quote', 'science', 'eq', 'src', 'scene'].forEach((k) => assert.ok(s[k], `${s.id} : ${k} manquant`)));
});
test('chaque sous-phase a un plan de caméra et un décor', () => steps.forEach((s) => { assert.match(sources, new RegExp(`\\b${s.id}: \\{ path:`), s.id); assert.match(sources, new RegExp(`function ${s.scene}\\(`), s.scene); }));
test('la durée totale tient entre 15 et 20 minutes', () => { const minutes = steps.reduce((a, s) => a + s.dur, 0) / 60; assert.ok(minutes >= 15 && minutes <= 20, `${minutes} min`); });
test('les nombres utilisent la virgule décimale', () => steps.forEach((s) => assert.doesNotMatch(`${s.science}${s.eq}${s.quote}`, /\d\.\d/, s.id)));
test('le panneau reste lisible pendant la sous-phase', () => steps.forEach((s) => { const words = s.science.replace(/<[^>]+>/g, ' ').split(/\s+/).length; assert.ok(words / s.dur < 4, `${s.id} : ${words} mots en ${s.dur} s`); }));
