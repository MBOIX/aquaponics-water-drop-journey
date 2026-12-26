const HISTORY = 120, REFRESH = 500, UNKNOWN = 'non fourni par ce navigateur';
const decimal = (value, digits = 1) => value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const whole = (value) => Math.round(value).toLocaleString('fr-FR');
const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Résume les dernières images : cadence, durée moyenne et durée de la plus lente. */
export function summarize(intervals) {
  if (!intervals.length) return { fps: 0, mean: 0, worst: 0 };
  const mean = average(intervals); return { fps: 1000 / mean, mean, worst: Math.max(...intervals) };
}

/** Ce qui freine la cadence ; une carte graphique traite parfois deux images à la fois, sa durée peut donc dépasser celle d'une image. */
export function limit(fps, cpu, gpu) {
  if (fps > 55) return 'aucun, 60 images par seconde tenues';
  if (gpu === null) return cpu > 12 ? 'processeur' : 'sans doute la carte graphique';
  return cpu > gpu ? 'processeur' : 'carte graphique';
}

/** Temps passé par la carte graphique, connu quelques images plus tard ; `null` si le navigateur ne le mesure pas. */
export class GpuTimer {
  constructor(gl) { this.gl = gl; this.extension = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.waiting = []; this.last = null; }

  begin() { if (!this.extension) return; this.active = this.gl.createQuery(); this.gl.beginQuery(this.extension.TIME_ELAPSED_EXT, this.active); }

  end() {
    if (!this.active) return;
    const { gl, extension, waiting } = this; gl.endQuery(extension.TIME_ELAPSED_EXT); waiting.push(this.active); this.active = null;
    const interrupted = gl.getParameter(extension.GPU_DISJOINT_EXT);
    while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) { const query = waiting.shift(); if (!interrupted) this.last = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(query); }
  }
}

/** Panneau de mesures (touche D, ou `?debug` dans l'adresse). Fermé, il ne coûte rien. */
export class Debug {
  constructor(node, cinema, director, timeline) {
    Object.assign(this, { node, cinema, director, timeline, intervals: [], cpu: [], shown: 0 });
    const gl = cinema.renderer.getContext(), names = gl.getExtension('WEBGL_debug_renderer_info');
    this.timer = new GpuTimer(gl); this.card = names ? gl.getParameter(names.UNMASKED_RENDERER_WEBGL) : UNKNOWN;
    this.table = node.querySelector('dl'); this.graph = node.querySelector('canvas');
  }

  get open() { return !this.node.hidden; }

  toggle() {
    this.node.hidden = this.open; this.intervals = []; this.cpu = []; this.shown = 0;
    this.cinema.renderer.info.autoReset = !this.open; // une image compte plusieurs passes : on les additionne
  }

  /** Dessine une image en la mesurant ; `interval` est le temps écoulé depuis la précédente, en millisecondes. */
  measure(draw, interval) {
    if (!this.open) { draw(); return; }
    const start = performance.now(); this.cinema.renderer.info.reset(); this.timer.begin(); draw(); this.timer.end();
    this.intervals.push(interval); this.cpu.push(performance.now() - start); [this.intervals, this.cpu].forEach((list) => { if (list.length > HISTORY) list.shift(); });
    if (start - this.shown > REFRESH) { this.shown = start; this.show(); }
  }

  show() {
    this.table.replaceChildren(...this.rows().flatMap(([name, value]) => { const term = document.createElement('dt'), detail = document.createElement('dd'); term.textContent = name; detail.textContent = value; return [term, detail]; }));
    this.plot();
  }

  rows() {
    const { renderer, ratio } = this.cinema, { render, memory, programs } = renderer.info, { fps, mean, worst } = summarize(this.intervals), cpu = average(this.cpu), gpu = this.timer.last;
    const heap = performance.memory, { width, height } = renderer.domElement, eye = this.director.camera.position, { id, scene } = this.timeline.step;
    return [
      ['Images par seconde', whole(fps)], ['Durée d’une image', `${decimal(mean)} ms (pire : ${decimal(worst)})`],
      ['Processeur', `${decimal(cpu)} ms par image`], ['Carte graphique', gpu === null ? UNKNOWN : `${decimal(gpu)} ms par image`], ['Facteur limitant', limit(fps, cpu, gpu)],
      ['Mémoire JavaScript', heap ? `${whole(heap.usedJSHeapSize / 1048576)} Mo sur ${whole(heap.jsHeapSizeLimit / 1048576)}` : UNKNOWN],
      ['Résolution', `${width} × ${height} (× ${decimal(ratio, 2)})`], ['Triangles', whole(render.triangles)], ['Appels de dessin', whole(render.calls)],
      ['En mémoire graphique', `${memory.geometries} formes, ${memory.textures} textures, ${programs.length} programmes`],
      ['Étape', `${this.timeline.index + 1} · ${id} (décor ${scene})`], ['Caméra', eye.toArray().map((v) => decimal(v)).join(' ; ')], ['Carte', this.card],
    ];
  }

  /** Durée des dernières images ; les deux repères sont 60 et 30 images par seconde. */
  plot() {
    const { graph, intervals } = this, { width, height } = graph, pen = graph.getContext('2d'), y = (ms) => height - Math.min(1, ms / 50) * height, step = width / HISTORY;
    pen.clearRect(0, 0, width, height); pen.fillStyle = '#ffffff40'; [1000 / 60, 1000 / 30].forEach((ms) => pen.fillRect(0, y(ms), width, 1));
    intervals.forEach((ms, i) => { pen.fillStyle = ms < 18 ? '#7fe0ea' : ms < 35 ? '#ffc27a' : '#ff7b62'; pen.fillRect(i * step, y(ms), Math.max(1, step - 1), height); });
  }
}
