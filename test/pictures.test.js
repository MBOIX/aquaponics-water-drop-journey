import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { picture } from '../src/pictures.js';
import { Director } from '../src/director.js';
import { Timeline } from '../src/timeline.js';

test('la texture reçoit l’image une fois décodée, retournée pour que le nord soit en haut', async () => {
  const image = { width: 2, height: 1 }, asked = [], { texture, loading } = picture(new Uint8Array([1, 2, 3]), { colour: true, decode: async (blob, options) => { asked.push(blob, options); return image; } });
  assert.equal(texture.version, 0);
  await loading;
  assert.equal(texture.image, image); assert.equal(texture.version, 1);
  assert.equal(asked[0].size, 3); assert.equal(asked[1].imageOrientation, 'flipY');
});

test('une carte en niveaux de gris n’occupe qu’un canal et n’est pas traitée comme une couleur', () => {
  const { texture } = picture(new Uint8Array(1), { decode: async () => ({}) });
  assert.equal(texture.format, THREE.RedFormat); assert.equal(texture.colorSpace, THREE.NoColorSpace);
});

test('une image illisible est signalée', () => assert.rejects(picture(new Uint8Array(1), { decode: async () => { throw new Error('image illisible'); } }).loading, /illisible/));

test('un décor n’est prêt qu’une fois ses images décodées et envoyées à la carte graphique', async () => {
  let decoded; const loading = new Promise((resolve) => { decoded = resolve; }), sent = [], texture = {};
  const director = new Director(new Timeline([{ id: 'atomes', scene: 'cosmos', dur: 1 }]), {}, { compile: async () => {}, renderer: { initTexture: (t) => sent.push(t) } }, null);
  director.sets.cosmos = { scene: { userData: {} }, pictures: [{ texture, loading }] };
  const preparing = director.prepare('cosmos'); await new Promise(setImmediate);
  assert.equal(director.ready.has('cosmos'), false);
  decoded(); await preparing;
  assert.deepEqual(sent, [texture]); assert.ok(director.ready.has('cosmos'));
});

test('les cartes embarquées sont des images WebP deux fois plus larges que hautes', async () => {
  for (const name of ['couleur', 'relief', 'nuages', 'nuit']) {
    const file = await readFile(new URL(`../src/terre/${name}.webp`, import.meta.url)); assert.equal(file.toString('latin1', 8, 16), 'WEBPVP8 ', name);
    const [width, height] = [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff]; assert.equal(width, height * 2, name);
  }
});
