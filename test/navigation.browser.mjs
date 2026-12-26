/** Contrôle de bout en bout dans Chrome, sur le fichier livré. Usage : npm run test:navigateur */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const file = process.argv[2] ? pathToFileURL(process.argv[2]).href : new URL("../../Le voyage d'une goutte d'eau.html", import.meta.url).href;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--incognito', '--use-angle=metal', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage(), errors = [], requests = []; await page.setViewport({ width: 1600, height: 900 });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  const count = () => page.$eval('#count', (n) => n.textContent), title = () => page.$eval('#title', (n) => n.textContent), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reaches = (n) => page.waitForFunction((n) => document.getElementById('count').textContent.startsWith(`${n} /`), { timeout: 15000 }, n);
  const phone = await browser.newPage(); await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await phone.goto(file); await wait(1500);
  const invitation = () => phone.$eval('#handheld', (n) => !n.hidden && n.scrollWidth <= innerWidth), preparing = () => phone.$eval('#start', (n) => n.disabled);
  assert.ok(await invitation()); assert.ok(await preparing()); await phone.tap('#handheld button'); assert.ok(!await invitation()); await phone.waitForFunction("!document.getElementById('start').disabled", { timeout: 40000 }); await phone.close(); console.log('invitation sur téléphone : correct');

  const started = Date.now(); await page.goto(file); await page.waitForFunction("!document.getElementById('start').disabled", { timeout: 40000 }); assert.ok(await page.$eval('#handheld', (n) => n.hidden)); console.log(`prêt en ${Date.now() - started} ms`);
  assert.equal(await page.$eval('#loading', (n) => getComputedStyle(n).display), 'none'); assert.ok(await page.$eval('#bar', (n) => getComputedStyle(n).visibility === 'visible'));
  const chosen = () => page.$$eval('#levelChoice [aria-pressed=true] b', (all) => all.map((n) => n.textContent)); assert.deepEqual(await chosen(), ['Lycée']);
  await page.click('#start'); await wait(600);

  await page.keyboard.press('ArrowRight'); await reaches(2); await page.keyboard.press('ArrowRight'); await reaches(3);
  await page.waitForFunction("document.getElementById('title').textContent === 'Le plongeon'", { timeout: 15000 });
  await page.keyboard.press('ArrowLeft'); await reaches(2); await page.keyboard.press('ArrowDown'); await reaches(3); await page.keyboard.press('ArrowUp'); await reaches(1);
  console.log('flèches : correct');

  await page.keyboard.press(' '); assert.equal(await page.$eval('#auto', (n) => n.textContent), 'Manuel'); await wait(1500);
  await page.keyboard.press('s'); assert.ok(await page.$eval('#panel', (n) => n.classList.contains('closed'))); await page.keyboard.press('s');
  await page.keyboard.press('m'); assert.ok(await page.$eval('#sound', (n) => n.classList.contains('off'))); await page.keyboard.press('m');
  await page.keyboard.press('h'); assert.ok(await page.evaluate(() => document.body.classList.contains('bare'))); await page.keyboard.press('h');
  console.log('manuel, science, son, interface masquée : correct');
  await page.keyboard.press('d'); await page.waitForFunction("document.querySelectorAll('#debug dd').length > 10", { timeout: 5000 }); assert.match(await page.$eval('#debug', (n) => n.textContent), /Images par seconde\s*\d/); await page.keyboard.press('d'); assert.ok(await page.$eval('#debug', (n) => n.hidden)); console.log('mesures techniques : correct');

  await page.keyboard.press(' '); await reaches(1); const before = Date.now(); await reaches(1);
  await page.waitForFunction("document.getElementById('count').textContent.startsWith('2 /')", { timeout: 30000 }); console.log(`avance automatique après ${Date.now() - before} ms`);
  const panel = () => page.$eval('#science', (n) => n.textContent), pick = async (rank) => { await page.click('#level'); await page.click(`#levels button:nth-child(${rank})`); assert.ok(await page.$eval('#levels', (n) => n.hidden)); return panel(); }, mode = () => page.$eval('#auto', (n) => n.textContent);
  // Le compteur avance dès le début du fondu, avant les textes.
  await page.waitForFunction("document.getElementById('title').textContent === 'Le circuit, vu du ciel'", { timeout: 15000 });
  const lycee = await panel(), licence = await pick(3); assert.equal(await mode(), 'Manuel'); const college = await pick(1); assert.equal(await mode(), 'Automatique'); assert.equal(new Set([college, lycee, licence]).size, 3); await reaches(2);
  await page.keyboard.press('n'); assert.equal(await panel(), lycee); assert.deepEqual(await chosen(), ['Lycée']); console.log('niveaux : correct');
  const hint = () => page.$eval('#hint', (n) => ({ hidden: n.hidden, text: n.textContent, left: n.getBoundingClientRect().left, right: n.getBoundingClientRect().right }));
  for (const [index, text] of [[0, '1Encore un tour ?'], [26, '27L’étage des cultures'], [48, '49Allez, encore un']]) { await (await page.$$('.tick'))[index].hover(); const h = await hint(); assert.equal(h.text, text); assert.ok(!h.hidden && h.left >= 0 && h.right <= 1600, JSON.stringify(h)); }
  await page.mouse.move(800, 300); assert.ok((await hint()).hidden); console.log('numéro au survol : correct');
  const choose = (label) => page.evaluate((label) => [...document.querySelectorAll('#workshop button')].find((b) => b.textContent === label).click(), label), science = () => page.$eval('#science', (n) => n.textContent);
  await page.keyboard.press('End'); await reaches(49); await page.keyboard.press('ArrowLeft'); await reaches(48); await page.waitForFunction("!document.getElementById('workshop').hidden", { timeout: 30000 });
  await choose('NH₄⁺'); assert.match(await science(), /ammonium/); assert.equal(await page.$eval('#auto', (n) => n.textContent), 'Manuel'); await choose('Noyau'); assert.match(await science(), /neutrons/); await wait(1500); await choose('O₂'); await wait(1500);
  assert.equal(await page.$eval('#workshop [aria-pressed=true]', (n) => n.textContent), 'Molécule'); console.log('atelier : correct');
  await page.keyboard.press('End'); await reaches(49); await page.waitForFunction("document.getElementById('title').textContent === 'Allez, encore un'", { timeout: 30000 });
  const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(), tick = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(tick) : done(Math.round(n / 3)); }; tick(); }));
  console.log(`${await count()} « ${await title()} », ${fps} images/s`); assert.deepEqual(errors, []); assert.deepEqual(requests, []); console.log('aucune erreur, aucun accès réseau');
} finally { browser.process().kill('SIGKILL'); } // la fermeture ordinaire peut rester bloquée tant que le rendu tourne
