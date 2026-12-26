/** Calcule par lancer de rayons la lumière indirecte de la serre. À relancer si le décor change. Usage : node lumiere.mjs [rayons par point] */
import { build } from 'esbuild';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { encode, fillBuried, gridSize } from './lumiere/grille.js';

const rays = Number(process.argv[2] ?? 512), workers = Math.max(1, availableParallelism() - 3), start = performance.now();
const grid = { min: [-3.5, -0.03, -4.6], max: [3.5, 3.03, 2.54], cell: 0.17 }, size = gridSize(grid), outfile = join(await mkdtemp(join(tmpdir(), 'lumiere-')), 'ouvrier.mjs');
// Le décor crée une petite texture sur un canevas : ses dessins sont sans effet hors du navigateur.
const canvas = 'const context=new Proxy({},{get:()=>()=>({addColorStop(){},data:[]}),set:()=>true});globalThis.document={createElement:()=>({getContext:()=>context})};';
await build({ entryPoints: [decodeURIComponent(new URL('lumiere/ouvrier.js', import.meta.url).pathname)], bundle: true, format: 'esm', platform: 'node', outfile, loader: { '.lumiere': 'empty' }, banner: { js: canvas }, logLevel: 'error' });
const shares = await Promise.all(Array.from({ length: workers }, (_, share) => new Promise((resolve, reject) => { new Worker(outfile, { workerData: { grid, rays, share, workers } }).on('message', resolve).on('error', reject); })));
const probes = []; shares.forEach(({ found }) => found.forEach(([i, probe]) => { probes[i] = probe; }));
const buried = probes.filter((p) => p.buried > 0.3).length, bytes = encode(grid, size, fillBuried(probes, size), shares[0].reference);
await writeFile(new URL('src/scenes/serre.lumiere', import.meta.url), bytes);
console.log(`${size.join(' × ')} points (${buried} dans la matière), ${rays} rayons, ${shares[0].triangles} triangles : ${Math.round(bytes.length / 1024)} Ko en ${((performance.now() - start) / 1000).toFixed(0)} s`);
