import test from 'node:test';
import assert from 'node:assert/strict';
import { steps, workshopChoices } from '../src/content.js';
import { LEVELS, explain } from '../src/levels.js';
import { references } from '../src/references.js';

const cited = [...LEVELS.flatMap((level) => steps.map((s) => explain(s, level))), ...workshopChoices.flatMap(([, , options]) => options)];

test('chaque étape et chaque choix cite des références connues', () => cited.forEach(({ id, src }) => { assert.ok(src.length > 0, id); src.forEach((reference) => assert.ok(reference?.label, id)); }));
test('chaque référence est citée et mène à une adresse sûre', () => Object.entries(references).forEach(([key, reference]) => { assert.ok(cited.some(({ src }) => src.includes(reference)), key); assert.match(reference.url, /^https:\/\//, key); }));
