import * as THREE from 'three';
import { Timeline, frameDelta } from './timeline.js';
import { steps } from './content.js';
import { builders } from './scenes/index.js';
import { CinemaRenderer } from './render.js';
import { Director } from './director.js';
import { Ambience } from './sound/ambience.js';
import { Interface } from './ui.js';
import { isHandheld, suggestComputer } from './device.js';

const studio = new URLSearchParams(location.search).has('studio');

async function launch() {
  if (isHandheld(window)) await suggestComputer(document.getElementById('handheld'));
  const timeline = new Timeline(steps), camera = new THREE.PerspectiveCamera(40, 1, 0.08, 160);
  const cinema = new CinemaRenderer(document.getElementById('view'), camera, { keepBuffer: studio });
  const director = new Director(timeline, builders, cinema, camera), ui = new Interface(timeline, director, new Ambience());
  const wanted = steps.findIndex((s) => s.id === decodeURIComponent(location.hash.slice(1))); if (wanted > 0) timeline.goTo(wanted);
  addEventListener('resize', () => cinema.resize());

  const frame = (dt) => { if (!ui.started) timeline.elapsed = Math.min(timeline.elapsed, 1); director.update(dt); director.render(); ui.update(camera); };
  await director.prepare(timeline.step.scene); ui.setReady();
  if (studio) { await director.prepareAll(); window.studio = { timeline, director, ui, cinema, frame, steps }; return; }

  let last = performance.now(), settled = 0;
  cinema.renderer.setAnimationLoop((now) => {
    const real = (now - last) / 1000; frame(frameDelta(now, last)); last = now;
    settled = director.veil === 0 ? settled + 1 : 0;
    if (settled > 20 && real < 0.5) cinema.adapt(real);
  });
  await director.prepareAll();
}

launch().catch((error) => {
  console.error(error); const message = document.getElementById('failure'); message.hidden = false;
  message.textContent = `La cinématique n’a pas pu démarrer : ${error.message}. Vérifiez que l’accélération graphique (WebGL 2) est activée dans le navigateur.`;
});
