import test from 'node:test';
import assert from 'node:assert/strict';
import { Workshop, SCALES, PARTNERS } from '../src/workshop.js';
import { workshopChoices } from '../src/content.js';
import { NEIGHBOURHOODS, levelScale } from '../src/scenes/atelier.js';
import { wasteDrift } from '../src/scenes/fond-de-cuve.js';

test('chaque bouton de l’atelier correspond à un choix connu et documenté', () => {
  const ids = Object.fromEntries(workshopChoices.map(([, kind, options]) => [kind, options.map((o) => o.id)]));
  assert.deepEqual(ids, { scale: SCALES, partner: PARTNERS });
  workshopChoices.flatMap(([, , options]) => options).forEach((o) => { assert.ok(o.label && o.science && o.eq && o.src, o.id); assert.doesNotMatch(o.science + o.eq, /\d\.\d/, o.id); });
});

test('descendre dans l’atome isole la molécule, choisir un partenaire fait remonter', () => {
  const w = new Workshop(); w.choose('partner', 'nh4'); w.choose('scale', 'noyau'); assert.deepEqual([w.depth, w.partner], [2, 'seule']);
  w.choose('partner', 'o2'); assert.deepEqual([w.depth, w.partner], [0, 'o2']);
  assert.throws(() => w.choose('partner', 'or'), /inconnu/);
});

test('la visite guidée s’arrête dès que le spectateur choisit, et reprend à la visite suivante', () => {
  const w = new Workshop(); w.follow(0.3); assert.equal(w.scale, 'noyau'); w.choose('partner', 'no3'); w.follow(0.95); assert.equal(w.partner, 'no3'); w.reset(); w.follow(0.95); assert.equal(w.partner, 'o2');
});

test('l’eau tend son oxygène au cation, un hydrogène aux anions et à l’ammoniac, et ne se lie pas aux gaz', () => {
  const pole = (id) => (NEIGHBOURHOODS[id].bonds ? NEIGHBOURHOODS[id].pole : null);
  assert.deepEqual(['nh4', 'no2', 'no3', 'nh3', 'n2', 'o2'].map(pole), ['O', 'H', 'H', 'H', null, null]);
});

test('les molécules d’eau restent à distance de liaison hydrogène, entre 0,26 et 0,31 nm de l’atome lourd', () => {
  const nm = 0.0957 / 0.584; ['nh3', 'no2', 'no3'].forEach((id) => NEIGHBOURHOODS[id].seats.forEach(([at, toward]) => { const d = at.distanceTo(toward) * nm; assert.ok(d > 0.26 && d < 0.31, `${id} : ${d}`); }));
  NEIGHBOURHOODS.nh4.seats.forEach(([at]) => assert.ok(Math.abs(at.length() * nm - 0.29) < 0.005));
});

test('un niveau vaut 1 à sa propre profondeur et grandit quand on s’enfonce', () => {
  [0, 1, 2, 3].forEach((level) => assert.equal(levelScale(level, level), 1)); assert.ok(levelScale(1, 0.5) < 1 && levelScale(1, 1.5) > 1);
});

test('les fèces tournent lentement, à la même vitesse au début et après une heure', () => {
  const speed = (t) => wasteDrift(t + 0.1, [0, 0.2]).turn - wasteDrift(t, [0, 0.2]).turn;
  assert.ok(Math.abs(speed(1) - speed(3600)) < 1e-6 && speed(1) / 0.1 < 0.15);
});
