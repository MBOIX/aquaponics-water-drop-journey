/** Fabrique les cartes de la Terre (étape 47) à partir d'images de la NASA, du domaine public. Usage : node terre.mjs. Demande ffmpeg et cwebp. */
import { execFile, spawn } from 'node:child_process';
import { access, mkdir, rename } from 'node:fs/promises';
import { promisify } from 'node:util';

const local = (path) => decodeURIComponent(new URL(path, import.meta.url).pathname), run = promisify(execFile);
const NASA = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images', ARCHIVE = 'https://web.archive.org/web/2020id_/https://eoimages.gsfc.nasa.gov/images/imagerecords';
const ORIGINALS = {
  'couleur.jpg': `${NASA}/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg`,
  'relief.jpg': 'https://commons.wikimedia.org/wiki/Special:FilePath/Srtm_ramp2.world.21600x10800.jpg',
  'nuages.jpg': `${ARCHIVE}/57000/57747/cloud_combined_2048.jpg`,
  'nuit.jpg': `${NASA}/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg`,
};

/** Télécharge un original absent, sous un nom provisoire tant qu'il n'est pas complet. */
async function original(name) {
  const path = local(`originaux/${name}`);
  try { await access(path); } catch {
    console.log(`Téléchargement de ${name}`);
    await run('curl', ['-sSL', '--fail', '--retry', '2', '-o', `${path}.partiel`, ORIGINALS[name]]); await rename(`${path}.partiel`, path);
  }
  return path;
}

/** Pixels d'une image, réduite à `width` × `width / 2`, avec `channels` octets par pixel. */
async function pixels(name, width, channels) {
  const size = width * width / 2 * channels, args = ['-v', 'error', '-i', await original(name), '-vf', `scale=${width}:${width / 2}:flags=area`, '-frames:v', '1', '-pix_fmt', channels === 3 ? 'rgb24' : 'gray', '-f', 'rawvideo', '-'];
  const { stdout } = await run('ffmpeg', args, { encoding: 'buffer', maxBuffer: size + 1024 });
  if (stdout.length !== size) throw new Error(`${name} : ${stdout.length} octets lus, ${size} attendus`);
  return stdout;
}

async function save(name, width, channels, data, quality) {
  const output = local(`src/terre/${name}.webp`), encoder = spawn('cwebp', ['-quiet', '-m', '6', '-q', String(quality), '-o', output, '--', '-'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => encoder.on('error', reject).on('close', (code) => (code ? reject(new Error(`cwebp : code ${code}`)) : resolve())));
  encoder.stdin.end(Buffer.concat([Buffer.from(`P${channels === 3 ? 6 : 5}\n${width} ${width / 2}\n255\n`), data])); await done;
}

const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** Relief : l'eau vaut 0 et la terre commence à 48, pour que la même carte donne l'altitude et le tracé des côtes. */
function reliefWithCoasts(relief, colour) {
  const SEA_LEVEL = 11, SHORE = 48;
  return relief.map((v, i) => { const [r, g, b] = colour.subarray(i * 3, i * 3 + 3), water = v <= SEA_LEVEL + 3 && b > r * 1.35 && b > g * 1.08; return water ? 0 : byte(SHORE + (v - SEA_LEVEL) * (255 - SHORE) / (255 - SEA_LEVEL)); });
}

/** Lumières des villes seules : le fond de carte, bleuté, est retiré. */
const cityLights = (night) => Uint8Array.from({ length: night.length / 3 }, (_, i) => { const [r, g, b] = night.subarray(i * 3, i * 3 + 3); return byte((Math.min(r, g * 1.15) - Math.max(26, b * 0.55)) * 1.25); });

await mkdir(local('originaux/'), { recursive: true }); await mkdir(local('src/terre/'), { recursive: true });
const [colour, relief, clouds, night] = await Promise.all([pixels('couleur.jpg', 4096, 3), pixels('relief.jpg', 4096, 1), pixels('nuages.jpg', 2048, 1), pixels('nuit.jpg', 2048, 3)]);
await Promise.all([save('couleur', 4096, 3, colour, 80), save('relief', 4096, 1, reliefWithCoasts(relief, colour), 72), save('nuages', 2048, 1, clouds, 80), save('nuit', 2048, 1, cityLights(night), 72)]);
