import test from 'node:test';
import assert from 'node:assert/strict';
import { blurGrid } from '../src/render.js';

test('le disque de flou ne dépasse jamais les cases voisines de la grille de repérage', () => {
  [[2592, 1675], [1600, 900], [3840, 2160], [900, 1600], [4, 4]].forEach(([w, h]) => {
    const [columns, rows] = blurGrid(w, h), radius = h * 15 / 1080;
    assert.ok(w / columns >= radius - 1e-9 && h / rows >= radius - 1e-9, `${w} × ${h}`);
  });
});
