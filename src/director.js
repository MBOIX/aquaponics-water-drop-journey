import * as THREE from 'three';
import { smooth, clamp01, bakeEnvironment, captureReflections, castShadows, TIME } from './kit.js';
import { paintSurfaces } from './surfaces.js';
import { applyLightField } from './lightfield.js';

const SCENE_FADE = 0.55;
const CAMERA_BLEND = 2.4;

/** Relie la frise aux décors : construction à la demande, fondus, trajectoires de caméra. */
export class Director {
  constructor(timeline, builders, cinema, camera) {
    Object.assign(this, { timeline, builders, cinema, camera });
    this.sets = {}; this.ready = new Set(); this.shown = -1; this.veil = 1; this.time = 0;
    this.look = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, zoom: 1, targetZoom: 1 };
    this.panelShift = 0; this.panelShiftTarget = 0;
    this.pose = { eye: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 };
    this.from = null; this.blend = 1;
  }

  get step() { return this.timeline.steps[Math.max(0, this.shown)]; }

  set(name) {
    if (!this.sets[name]) {
      const set = this.builders[name](); set.weights = {};
      bakeEnvironment(this.cinema.renderer, set.scene); if (!set.scene.userData.still) castShadows(set.scene);
      paintSurfaces(this.cinema.renderer); if (set.scene.userData.field) applyLightField(set.scene, set.scene.userData.field);
      this.sets[name] = set;
    }
    return this.sets[name];
  }

  /** Deux zones éloignées d'un même décor se raccordent par un fondu, pas par un travelling. */
  needsCut(from, to) {
    if (from.scene !== to.scene) return true;
    const { shots } = this.set(from.scene), start = ({ path }, end) => { const k = typeof path === 'function' ? path(end ? 1 : 0, 0)[1] : new THREE.Vector3(...path.at(end ? -1 : 0).slice(3, 6)); return k; };
    return start(shots[from.id], true).distanceTo(start(shots[to.id], false)) > 24;
  }

  /** Un plan peut reprendre exactement la dernière image du précédent : si celui-ci est allé au bout, on enchaîne sans fondu. */
  continues(from, to) { return this.finished === from.id && this.ready.has(to.scene) && this.set(to.scene).shots[to.id].continues === from.id; }

  /** Construit un décor, compile ses matériaux et décode ses images sans bloquer l'affichage. */
  async prepare(name) {
    const { scene, pictures = [] } = this.set(name); await Promise.all([this.cinema.compile(scene, this.camera), ...pictures.map((p) => p.loading)]);
    pictures.forEach(({ texture }) => this.cinema.renderer.initTexture(texture));
    if (scene.userData.probe) captureReflections(this.cinema.renderer, scene);
    this.ready.add(name);
  }

  /** Prépare tous les décors en tâche de fond, en commençant par celui que le spectateur attend. */
  async prepareAll() {
    const waiting = new Set(this.timeline.steps.map((s) => s.scene).filter((name) => !this.ready.has(name)));
    while (waiting.size) {
      const wanted = this.timeline.step.scene, name = waiting.has(wanted) ? wanted : [...waiting][0];
      waiting.delete(name); await this.prepare(name);
    }
  }

  show(index) {
    const smoothMove = this.shown >= 0 && !this.needsCut(this.step, this.timeline.steps[index]);
    this.shown = index;
    const { scene, id } = this.step, set = this.set(scene);
    this.look.targetYaw = this.look.targetPitch = 0; this.look.targetZoom = 1;
    if (smoothMove) { this.from = { eye: this.pose.eye.clone(), target: this.pose.target.clone(), fov: this.pose.fov }; this.blend = 0; return; }
    this.from = null; this.blend = 1;
    this.timeline.steps.filter((s) => s.scene === scene).forEach((s) => { set.weights[s.id] = s.id === id ? 1 : 0; });
  }

  /** Avance d'une image. La frise reste figée pendant les fondus entre décors. */
  update(dt) {
    this.time += dt; TIME.value = this.time;
    const { timeline } = this;
    if (this.shown !== timeline.index) {
      const sameScene = this.shown >= 0 && !this.needsCut(this.step, timeline.step);
      if (this.shown >= 0 && this.continues(this.step, timeline.step)) { this.show(timeline.index); timeline.elapsed = 0; }
      else if (!sameScene) this.veil = Math.min(1, this.veil + dt / SCENE_FADE);
      if (this.shown !== timeline.index && (sameScene || (this.veil >= 1 && this.ready.has(timeline.step.scene)))) { this.show(timeline.index); timeline.elapsed = 0; }
    } else {
      this.veil = Math.max(0, this.veil - dt / SCENE_FADE);
      this.finished = timeline.progress > 0.98 && timeline.step.id; timeline.tick(dt);
    }
    this.animate(dt);
  }

  animate(dt) {
    const { step, timeline } = this, set = this.set(step.scene);
    const elapsed = this.shown === timeline.index ? timeline.elapsed : step.dur;
    Object.keys(set.weights).forEach((id) => {
      const goal = id === step.id ? 1 : 0;
      set.weights[id] += (goal - set.weights[id]) * Math.min(1, dt * 2.6);
    });
    timeline.steps.forEach((s) => { if (s.scene === step.scene) set.weights[s.id] ??= 0; });
    const context = { id: step.id, s: elapsed, p: clamp01(elapsed / step.dur), t: this.time, dt, w: (...ids) => clamp01(ids.reduce((sum, i) => sum + (set.weights[i] ?? 0), 0)) };
    set.update?.(context);
    this.placeCamera(set, context);
  }

  placeCamera(set, { id, p, t, dt }) {
    const shot = set.shots[id], { eye, target } = this.pose;
    const u = smooth(0, 1, p) * 0.75 + p * 0.25;
    if (typeof shot.path === 'function') {
      const [e, a, fov] = shot.path(u, t); eye.copy(e); target.copy(a); this.pose.fov = fov ?? 40;
    } else {
      shot.eyes ??= new THREE.CatmullRomCurve3(shot.path.map((k) => new THREE.Vector3(k[0], k[1], k[2])));
      shot.aims ??= new THREE.CatmullRomCurve3(shot.path.map((k) => new THREE.Vector3(k[3], k[4], k[5])));
      shot.eyes.getPoint(u, eye); shot.aims.getPoint(u, target); this.pose.fov = shot.fov ?? 40;
    }
    if (this.from && this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / CAMERA_BLEND);
      const b = smooth(0, 1, this.blend);
      eye.lerpVectors(this.from.eye, eye.clone(), b); target.lerpVectors(this.from.target, target.clone(), b);
      this.pose.fov = this.from.fov + (this.pose.fov - this.from.fov) * b;
    }
    this.applyUserLook(dt);
    const cam = this.camera, offset = cam.position.copy(eye).sub(target);
    const polar = new THREE.Spherical().setFromVector3(offset);
    polar.theta += this.look.yaw + Math.sin(t * 0.21) * 0.012; polar.phi = Math.max(0.05, Math.min(3.09, polar.phi + this.look.pitch + Math.sin(t * 0.17) * 0.009));
    polar.radius *= this.look.zoom;
    cam.position.setFromSpherical(polar).add(target); cam.lookAt(target);
    cam.fov = this.pose.fov; cam.near = shot.near ?? 0.08; cam.far = shot.far ?? 160;
    const [w, h] = [window.innerWidth, window.innerHeight];
    this.panelShift += (this.panelShiftTarget - this.panelShift) * Math.min(1, dt * 4);
    cam.setViewOffset(w, h, this.panelShift, h * 0.045, w, h);
    this.followWithKeyLight(set.scene, target);
    this.focus = shot.focus ?? cam.position.distanceTo(target);
    this.lens = { focus: this.focus, aperture: shot.aperture ?? 0.55, bloom: shot.bloom ?? 0.42, veil: smooth(0, 1, this.veil), time: this.time };
  }

  /** Les zones d'un décor sont éloignées : la lumière principale suit le sujet, par pas entiers pour éviter que les ombres scintillent. */
  followWithKeyLight(scene, target) {
    const { key, keyPos, still } = scene.userData; if (still) return;
    key.target.position.copy(target).round(); key.position.copy(keyPos).normalize().multiplyScalar(26).add(key.target.position);
  }

  applyUserLook(dt) {
    const l = this.look, k = Math.min(1, dt * 6);
    l.yaw += (l.targetYaw - l.yaw) * k; l.pitch += (l.targetPitch - l.pitch) * k; l.zoom += (l.targetZoom - l.zoom) * k;
  }

  render() { this.cinema.render(this.set(this.step.scene).scene, this.lens); }

  /** Atelier interactif du décor courant, s'il en a un. */
  workshop() { return this.set(this.step.scene).workshop; }

  labels() { return this.set(this.step.scene).labels?.[this.step.id] ?? []; }
}
