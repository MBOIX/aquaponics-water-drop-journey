import * as THREE from 'three';
import { workshopChoices } from './content.js';

const byId = (id) => document.getElementById(id);

/** Empêche un nombre d'être séparé de son unité ou de ses milliers en fin de ligne. */
const keepUnits = (text) => text.replace(/(\d) (?=\d|%|[°µ]|[a-zA-Z]{1,3}\b)/g, '$1\u00a0');

const appear = (node) => node.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-out' });

/** Lien vers la publication ; simple texte quand la source n'a pas d'adresse. */
function citation({ label, url }) {
  if (!url) return label;
  const link = document.createElement('a'); link.href = url; link.textContent = label; link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
}

/** Interface : textes, frise, étiquettes ancrées dans la 3D et commandes. */
export class Interface {
  constructor(timeline, director, ambience) {
    Object.assign(this, { timeline, director, ambience });
    this.el = Object.fromEntries(['labels', 'chapter', 'title', 'panel', 'science', 'equation', 'source', 'odometer', 'quote', 'track', 'count', 'auto', 'sound', 'panelToggle', 'intro', 'view', 'workshop', 'bar', 'hint'].map((id) => [id, byId(id)]));
    this.current = -1; this.panelOpen = true; this.point = new THREE.Vector3(); this.tags = []; this.started = false;
    this.buildTrack(); this.buildWorkshop(); this.bindControls(); this.syncButtons();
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
      return options.map((option) => { const button = document.createElement('button'); button.textContent = option.label; button.onclick = () => { this.workshop.choose(kind, option.id); this.timeline.auto = false; this.syncButtons(); this.showScience(option); button.blur(); }; row.append(button); return { button, kind, id: option.id }; });
    });
  }

  bindControls() {
    const t = this.timeline, press = (id, action) => { byId(id).onclick = (e) => { action(); this.syncButtons(); e.currentTarget.blur(); }; };
    press('previous', () => t.previous()); press('next', () => t.next()); press('auto', () => t.toggleAuto());
    press('panelToggle', () => this.togglePanel()); press('sound', () => this.ambience.toggle()); press('full', () => this.toggleFullscreen()); press('start', () => this.begin());
    const keys = { ArrowRight: () => t.next(), ArrowLeft: () => t.previous(), ArrowDown: () => t.nextChapter(), ArrowUp: () => t.previousChapter(), ' ': () => t.toggleAuto(), s: () => this.togglePanel(), m: () => this.ambience.toggle(), f: () => this.toggleFullscreen(), h: () => document.body.classList.toggle('bare'), Home: () => t.goTo(0), End: () => t.goTo(t.steps.length - 1) };
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!this.started) { if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); this.begin(); } return; }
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

  setReady() { this.isReady = true; const b = byId('start'); b.disabled = false; b.textContent = 'Commencer le voyage'; }
  begin() { if (this.started || !this.isReady) return; this.started = true; this.el.intro.classList.add('gone'); this.ambience.start(); this.timeline.goTo(this.timeline.index); }
  togglePanel() { this.panelOpen = !this.panelOpen; this.el.panel.classList.toggle('closed', !this.panelOpen); }
  toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }

  syncButtons() {
    this.el.auto.textContent = this.timeline.auto ? 'Automatique' : 'Manuel';
    this.el.sound.classList.toggle('off', this.ambience.muted); this.el.panelToggle.classList.toggle('off', !this.panelOpen);
  }

  update(camera) {
    if (this.director.shown !== this.current) this.showStep(this.director.shown);
    const { index, progress, steps } = this.timeline;
    this.ticks.forEach((tick, i) => tick.style.setProperty('--p', i < index ? 1 : i === index ? progress.toFixed(3) : 0));
    this.director.panelShiftTarget = this.panelOpen && this.started && innerWidth > 1000 && !document.body.classList.contains('bare') ? 190 : 0;
    this.el.count.textContent = `${index + 1} / ${steps.length}`; if (this.workshop) this.choices.forEach(({ button, kind, id }) => button.setAttribute('aria-pressed', this.workshop[kind] === id)); this.placeLabels(camera); this.ambience.progress(progress);
  }

  showStep(index) {
    const s = this.timeline.steps[index], e = this.el; this.current = index;
    e.chapter.textContent = s.chapter; e.title.textContent = s.title; e.quote.textContent = `« ${s.quote} »`;
    this.showScience(s); this.workshop = this.director.workshop(); this.workshop?.reset(); e.workshop.hidden = !this.workshop; e.odometer.textContent = s.odometer ?? ''; e.odometer.classList.toggle('on', Boolean(s.odometer));
    [e.title, e.quote].forEach(appear);
    e.labels.replaceChildren(); this.tags = this.director.labels().map(([name, detail, anchor]) => {
      const tag = document.createElement('div'), inner = document.createElement('div'), b = document.createElement('b'), span = document.createElement('span'); tag.className = 'label'; b.textContent = name; span.textContent = detail; inner.append(b, span); tag.append(inner); e.labels.append(tag); return { tag, anchor };
    });
    this.ambience.setStep(s.id); history.replaceState(null, '', `#${s.id}`);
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
