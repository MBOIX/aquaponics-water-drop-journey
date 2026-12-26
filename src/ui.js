import * as THREE from 'three';
import { workshopChoices } from './content.js';
import { LEVELS, explain, recallLevel, relabel, rememberLevel } from './levels.js';

const byId = (id) => document.getElementById(id);

/** Empêche un nombre d'être séparé de son unité ou de ses milliers en fin de ligne. */
const keepUnits = (text) => text.replace(/(\d) (?=\d|%|[°µ]|[a-zA-Z]{1,3}\b)/g, '$1\u00a0');

const storage = () => localStorage;

const appear = (node) => node.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-out' });

/** Lien vers la publication. */
function citation({ label, url }) {
  const link = document.createElement('a'); link.href = url; link.textContent = label; link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
}

/** Interface : textes, frise, étiquettes ancrées dans la 3D et commandes. */
export class Interface {
  constructor(timeline, director, ambience, debug) {
    Object.assign(this, { timeline, director, ambience, debug });
    this.el = Object.fromEntries(['labels', 'chapter', 'title', 'panel', 'science', 'equation', 'source', 'odometer', 'quote', 'track', 'count', 'auto', 'sound', 'panelToggle', 'next', 'level', 'levels', 'levelChoice', 'intro', 'view', 'workshop', 'bar', 'hint'].map((id) => [id, byId(id)]));
    this.current = -1; this.panelOpen = true; this.point = new THREE.Vector3(); this.tags = []; this.started = false;
    this.level = recallLevel(storage); this.timeline.auto = !this.level.manual;
    this.buildTrack(); this.buildWorkshop(); this.buildLevels(); this.bindControls(); this.syncButtons();
  }

  buildTrack() {
    this.ticks = [];
    let box, name;
    this.timeline.steps.forEach((s, i) => {
      if (s.chapter !== name) { name = s.chapter; box = document.createElement('div'); box.className = 'chapter'; box.style.flex = this.timeline.steps.filter((x) => x.chapter === name).length; this.el.track.append(box); }
      const tick = document.createElement('button'); tick.className = 'tick'; tick.setAttribute('aria-label', `${i + 1} · ${s.chapter} · ${s.title}`); tick.append(document.createElement('i'));
      tick.onpointerenter = tick.onfocus = () => this.showHint(tick, i); tick.onpointerleave = tick.onblur = () => { this.el.hint.hidden = true; };
      tick.onclick = () => { this.timeline.goTo(i); tick.blur(); }; box.append(tick); this.ticks.push(tick);
    });
  }

  /** Numéro et titre de l'étape survolée, au-dessus de la frise, sans déborder de la barre. */
  showHint(tick, index) {
    const { hint, bar } = this.el, frame = bar.getBoundingClientRect(), box = tick.getBoundingClientRect(); hint.hidden = false;
    hint.firstChild.textContent = index + 1; hint.lastChild.textContent = this.timeline.steps[index].title;
    const left = box.left + box.width / 2 - frame.left - hint.offsetWidth / 2; hint.style.transform = `translateX(${Math.max(0, Math.min(frame.width - hint.offsetWidth, left))}px)`;
  }

  /** Boutons de l'atelier : le premier choix du spectateur suspend la lecture automatique. */
  buildWorkshop() {
    this.choices = workshopChoices.flatMap(([legend, kind, options]) => {
      const row = document.createElement('fieldset'), title = document.createElement('legend'); title.textContent = legend; row.append(title); this.el.workshop.append(row);
      return options.map((option) => { const button = document.createElement('button'); button.textContent = option.label; button.onclick = () => { this.workshop.choose(kind, option.id); this.timeline.auto = false; this.syncButtons(); this.choice = option; this.showScience(option); button.blur(); }; row.append(button); return { button, kind, id: option.id }; });
    });
  }

  /** Choix du niveau, sur l'écran d'accueil et dans le menu de la barre. */
  buildLevels() {
    this.levelButtons = [this.el.levelChoice, this.el.levels].flatMap((parent) => LEVELS.map((level) => {
      const button = document.createElement('button'), name = document.createElement('b'), detail = document.createElement('span'); name.textContent = level.name; detail.textContent = level.manual ? `${level.detail} · lecture manuelle` : level.detail; button.append(name, detail);
      button.onclick = () => { this.setLevel(level); this.toggleLevels(false); button.blur(); }; parent.append(button); return { button, level };
    }));
    addEventListener('pointerdown', (e) => { if (!e.target.closest('#levelPicker')) this.toggleLevels(false); });
  }

  /** Change les textes sans interrompre l'étape. La lecture ne change de mode que si le nouveau niveau l'exige. */
  setLevel(level) {
    if (Boolean(level.manual) !== Boolean(this.level.manual)) this.timeline.auto = !level.manual;
    this.level = level; rememberLevel(storage, level); this.syncButtons(); if (this.current >= 0) this.showTexts();
  }

  nextLevel() { this.setLevel(LEVELS[(LEVELS.indexOf(this.level) + 1) % LEVELS.length]); }
  toggleLevels(open = this.el.levels.hidden) { this.el.levels.hidden = !open; this.el.level.setAttribute('aria-expanded', open); }

  bindControls() {
    const t = this.timeline, press = (id, action) => { byId(id).onclick = (e) => { action(); this.syncButtons(); e.currentTarget.blur(); }; };
    press('previous', () => t.previous()); press('next', () => t.next()); press('auto', () => t.toggleAuto());
    press('panelToggle', () => this.togglePanel()); press('level', () => this.toggleLevels()); press('sound', () => this.ambience.toggle()); press('full', () => this.toggleFullscreen()); press('start', () => this.begin());
    const keys = { ArrowRight: () => t.next(), ArrowLeft: () => t.previous(), ArrowDown: () => t.nextChapter(), ArrowUp: () => t.previousChapter(), ' ': () => t.toggleAuto(), s: () => this.togglePanel(), n: () => this.nextLevel(), Escape: () => this.toggleLevels(false), m: () => this.ambience.toggle(), d: () => this.debug.toggle(), f: () => this.toggleFullscreen(), h: () => document.body.classList.toggle('bare'), Home: () => t.goTo(0), End: () => t.goTo(t.steps.length - 1) };
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!this.started) { if (this.el.levelChoice.contains(document.activeElement) && e.key !== 'ArrowRight') return; if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); this.begin(); } return; }
      const action = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!action || (e.key === ' ' && document.activeElement?.tagName === 'BUTTON')) return;
      e.preventDefault(); action(); this.syncButtons();
    });
    this.bindPointer();
  }

  bindPointer() {
    const { view } = this.el, look = this.director.look; let last = null;
    view.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', (e) => { if (!last) return; look.targetYaw -= (e.clientX - last[0]) * 0.004; look.targetPitch = Math.max(-0.9, Math.min(0.9, look.targetPitch - (e.clientY - last[1]) * 0.003)); last = [e.clientX, e.clientY]; });
    ['pointerup', 'pointercancel'].forEach((n) => view.addEventListener(n, () => { last = null; }));
    view.addEventListener('wheel', (e) => { e.preventDefault(); look.targetZoom = Math.max(0.55, Math.min(1.7, look.targetZoom * Math.exp(e.deltaY * 0.0008))); }, { passive: false });
  }

  setReady() { this.isReady = true; document.body.classList.remove('loading'); byId('start').disabled = false; }
  begin() { if (this.started || !this.isReady) return; this.started = true; this.el.intro.classList.add('gone'); this.ambience.start(); this.timeline.goTo(this.timeline.index); }
  togglePanel() { this.panelOpen = !this.panelOpen; this.el.panel.classList.toggle('closed', !this.panelOpen); }
  toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }

  syncButtons() {
    this.el.auto.textContent = this.timeline.auto ? 'Automatique' : 'Manuel';
    this.el.sound.classList.toggle('off', this.ambience.muted); this.el.panelToggle.classList.toggle('off', !this.panelOpen);
    this.levelButtons.forEach(({ button, level }) => button.setAttribute('aria-pressed', level === this.level)); this.el.level.title = `Niveau des explications : ${this.level.name} (N)`; this.el.level.setAttribute('aria-label', this.el.level.title);
  }

  update(camera) {
    if (this.director.shown !== this.current) this.showStep(this.director.shown);
    const { index, progress, steps, auto, isLast } = this.timeline;
    this.el.next.classList.toggle('ready', this.started && !auto && !isLast && progress >= 1);
    this.ticks.forEach((tick, i) => tick.style.setProperty('--p', i < index ? 1 : i === index ? progress.toFixed(3) : 0));
    this.director.panelShiftTarget = this.panelOpen && this.started && innerWidth > 1000 && !document.body.classList.contains('bare') ? 190 : 0;
    this.el.count.textContent = `${index + 1} / ${steps.length}`; if (this.workshop) this.choices.forEach(({ button, kind, id }) => button.setAttribute('aria-pressed', this.workshop[kind] === id)); this.placeLabels(camera); this.ambience.progress(progress);
  }

  showStep(index) {
    const s = this.timeline.steps[index], e = this.el; this.current = index; this.choice = null;
    e.chapter.textContent = s.chapter; e.title.textContent = s.title; appear(e.title); this.showTexts();
    this.workshop = this.director.workshop(); this.workshop?.reset(); e.workshop.hidden = !this.workshop; e.odometer.textContent = s.odometer ?? ''; e.odometer.classList.toggle('on', Boolean(s.odometer));
    this.ambience.setStep(s.id); history.replaceState(null, '', `#${s.id}`);
  }

  /** Réplique, explication et étiquettes de l'étape affichée, au niveau choisi. Un choix en cours dans l'atelier reste affiché. */
  showTexts() {
    const text = explain(this.timeline.steps[this.current], this.level), { quote, labels } = this.el;
    quote.textContent = `« ${text.quote} »`; appear(quote); if (!this.choice) this.showScience(text);
    labels.replaceChildren(); this.tags = relabel(this.director.labels(), text.id, this.level).map(([name, detail, anchor]) => {
      const tag = document.createElement('div'), inner = document.createElement('div'), b = document.createElement('b'), span = document.createElement('span'); tag.className = 'label'; b.textContent = name; span.textContent = detail; inner.append(b, span); tag.append(inner); labels.append(tag); return { tag, anchor };
    });
  }

  /** Remplit le panneau scientifique, pour une étape ou pour un choix de l'atelier. */
  showScience({ science, eq, src }) {
    const e = this.el; e.science.innerHTML = keepUnits(science); e.equation.textContent = keepUnits(eq); e.source.replaceChildren(src.length > 1 ? 'Sources : ' : 'Source : ', ...src.flatMap((reference, i) => (i ? [' · ', citation(reference)] : [citation(reference)]))); e.panel.scrollTop = 0; [e.science, e.equation].forEach(appear);
  }

  placeLabels(camera) {
    const limit = innerWidth - (this.panelOpen ? 430 : 20), hidden = this.director.veil > 0.3 || !this.started || this.timeline.elapsed < 1.2;
    const title = this.el.title.getBoundingClientRect(), placed = [{ x: title.left, y: title.top + title.height / 2 + 20, w: title.width + 20 }], collides = (x, y, w) => placed.some((p) => x < p.x + p.w && x + w > p.x && Math.abs(y - p.y) < 50);
    this.tags.forEach(({ tag, anchor }) => {
      if (anchor.isObject3D) anchor.getWorldPosition(this.point); else this.point.copy(anchor);
      this.point.project(camera); const x = (this.point.x * 0.5 + 0.5) * innerWidth, y = (-this.point.y * 0.5 + 0.5) * innerHeight;
      const inside = !(anchor.isObject3D && !anchor.visible) && this.point.z < 1 && x > 20 && x < limit && y > 120 && y < innerHeight - 170, width = tag.offsetWidth, left = x > limit - width || (inside && collides(x, y, width) && !collides(x - width, y, width)), start = left ? x - width : x;
      tag.classList.toggle('left', left); const visible = inside && !hidden && !collides(start, y, width); if (visible) placed.push({ x: start, y, w: width });
      tag.style.opacity = visible ? 1 : 0; tag.style.transform = `translate(${start}px,${y}px)`;
    });
  }
}
