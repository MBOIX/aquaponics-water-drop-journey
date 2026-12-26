import test from 'node:test';
import assert from 'node:assert/strict';
import { isHandheld } from '../src/device.js';

const screen = ({ hover, pointer }) => ({ matchMedia: (query) => ({ matches: query === `(hover: ${hover}) and (pointer: ${pointer})` }) });

test('un téléphone ou une tablette est reconnu', () => assert.equal(isHandheld(screen({ hover: 'none', pointer: 'coarse' })), true));
test('un ordinateur, même à écran tactile, ne l’est pas', () => assert.equal(isHandheld(screen({ hover: 'hover', pointer: 'fine' })), false));
