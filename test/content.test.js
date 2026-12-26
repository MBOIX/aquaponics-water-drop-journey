import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { steps } from '../src/content.js';
import { LEVELS, explain } from '../src/levels.js';

const folder = new URL('../src/scenes/', import.meta.url);
const sources = (await Promise.all((await readdir(folder)).map((f) => readFile(new URL(f, folder), 'utf8')))).join('\n');
const everyText = LEVELS.flatMap((level) => steps.map((s) => ({ ...explain(s, level), level })));
const wordCount = (html) => html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;

test('chaque sous-phase est complète et unique', () => {
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
  everyText.forEach((s) => ['chapter', 'title', 'quote', 'science', 'eq', 'src', 'scene'].forEach((k) => assert.ok(s[k], `${s.id}, ${s.level.name} : ${k} manquant`)));
});
test('chaque sous-phase a un plan de caméra et un décor', () => steps.forEach((s) => { assert.match(sources, new RegExp(`\\b${s.id}: \\{ path:`), s.id); assert.match(sources, new RegExp(`function ${s.scene}\\(`), s.scene); }));
test('la durée totale tient entre 15 et 20 minutes', () => { const minutes = steps.reduce((a, s) => a + s.dur, 0) / 60; assert.ok(minutes >= 15 && minutes <= 20, `${minutes} min`); });
// Les noms de gènes, comme NRT1.1, gardent leur point.
test('les nombres utilisent la virgule décimale', () => everyText.forEach((s) => assert.doesNotMatch(`${s.science}${s.eq}${s.quote}`, /(?<![A-Z])\d\.\d/, `${s.id}, ${s.level.name}`)));
test('en lecture automatique, le panneau se lit pendant la sous-phase', () => everyText.filter(({ level }) => !level.manual).forEach((s) => { const words = wordCount(s.science); assert.ok(words / s.dur < 4, `${s.id}, ${s.level.name} : ${words} mots en ${s.dur} s`); }));
test('en lecture manuelle, le texte tient dans le panneau', () => everyText.filter(({ level }) => level.manual).forEach((s) => assert.ok(wordCount(s.science) <= 110, s.id)));
