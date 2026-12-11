// core.js: the reactor in the middle of the screen, which is also the
// assistant's "face".
//
// - The ring of 16 segments is drawn once as SVG (no work after that).
// - The three segments at the top light up to show which Claude model is
//   answering: Haiku (fast), Sonnet (smarter), Opus (smartest).
// - The hub in the centre says what the assistant is doing.
// - The reactor spins fast while something is happening. Anything that
//   needs that calls Core.wake('reason') and Core.rest('reason') when it's
//   done. When no reasons are left, the reactor breathes slowly (the idle
//   pulse, cheap: about 12 pictures a second), or freezes on a still frame
//   if you switched motion off with the Motion key on the ring.

const Core = (() => {
  const el = document.querySelector('.core');
  const reactor = new Reactor(document.getElementById('core-reactor'), 'full');
  const hubState = document.getElementById('hub-state');
  const hubModel = document.getElementById('hub-model');

  // ---- Build the segment ring (once) ----------------------------------------
  // Angles are in degrees, 0 = straight up, going clockwise.
  const SEGMENTS = 16;
  const STEP = 360 / SEGMENTS;
  const KEYS = {
    '-22.5': 'haiku', 0: 'sonnet', 22.5: 'opus',          // model keys (top)
    157.5: 'full', 180: 'mute', 202.5: 'refresh',          // buttons (bottom)
    90: 'motion', '-90': 'mode',                           // buttons (sides)
    '-45': 'due', '-135': 'week', 45: 'next', 135: 'mail', // readouts (diagonals)
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  const group = document.getElementById('core-segments');

  // The outline of one ring segment between two angles and two radii.
  function segmentPath(a0, a1, r0, r1) {
    const pt = (a, r) => {
      const rad = (a * Math.PI) / 180;
      return `${(Math.sin(rad) * r).toFixed(2)} ${(-Math.cos(rad) * r).toFixed(2)}`;
    };
    return `M${pt(a0, r1)} A${r1} ${r1} 0 0 1 ${pt(a1, r1)} L${pt(a1, r0)} A${r0} ${r0} 0 0 0 ${pt(a0, r0)}Z`;
  }

  for (let i = 0; i < SEGMENTS; i++) {
    const centre = i * STEP > 180 ? i * STEP - 360 : i * STEP; // -157.5 .. 180
    const key = KEYS[centre] || KEYS[i * STEP]; // bottom keys are listed as 0..360
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', segmentPath(centre - STEP / 2 + 0.9, centre + STEP / 2 - 0.9, 362, 430));
    path.setAttribute('class', key ? 'seg is-key' : 'seg');
    if (key) path.dataset.key = key;
    group.appendChild(path);
  }
  // Two bright arcs on the outer ring, like the reference HUD's accents.
  for (const [a0, a1, cls] of [[-64, -40, 'ring-arc'], [116, 140, 'ring-arc'], [40, 64, 'ring-arc thin'], [-140, -116, 'ring-arc thin']]) {
    const arc = document.createElementNS(svgNS, 'path');
    const r = 462;
    const pt = (a) => `${(Math.sin((a * Math.PI) / 180) * r).toFixed(2)} ${(-Math.cos((a * Math.PI) / 180) * r).toFixed(2)}`;
    arc.setAttribute('d', `M${pt(a0)} A${r} ${r} 0 0 1 ${pt(a1)}`);
    arc.setAttribute('class', cls);
    group.appendChild(arc);
  }

  // Place each key label on its segment (the angle comes from data-angle).
  for (const k of el.querySelectorAll('.key')) k.style.setProperty('--a', `${k.dataset.angle}deg`);

  // ---- Motion ---------------------------------------------------------------
  const reasons = new Set();

  // The idle pulse is on unless you switched it off (remembered between
  // starts). If Windows is set to reduce animations, it starts off.
  const MOTION_KEY = 'jarvis-motion';
  const saved = localStorage.getItem(MOTION_KEY);
  let idleMotion = saved ? saved === '1' : !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IDLE_FPS = 12;

  function update() {
    if (reasons.size) {
      // Spinning for work (boot, syncing, thinking); a slow drift otherwise.
      const busy = reasons.has('boot') || reasons.has('sync') || reasons.has('think');
      if (!reasons.has('boot')) reactor.spin = busy ? 1.4 : 0.25;
      reactor.fps = 60;
      reactor.breathe = false;
      reactor.start();
    } else if (idleMotion && !document.hidden) {
      // Nothing happening: breathe slowly. document.hidden is true while
      // the window is minimised or completely covered (say, by a fullscreen
      // game), and then the pulse stops by itself.
      reactor.spin = 0.12;
      reactor.fps = IDLE_FPS;
      reactor.breathe = true;
      reactor.start();
    } else {
      reactor.spin = 0;
      reactor.breathe = false;
      reactor.still();
    }
  }
  document.addEventListener('visibilitychange', update);

  // The Motion key: switch the idle pulse on or off.
  const btnMotion = document.getElementById('btn-motion');
  function showMotion() {
    btnMotion.setAttribute('aria-pressed', String(idleMotion));
    btnMotion.textContent = idleMotion ? 'Motion' : 'Still';
    btnMotion.title = idleMotion ? "Stop the reactor's idle motion" : "Start the reactor's idle motion";
  }
  btnMotion.addEventListener('click', () => {
    idleMotion = !idleMotion;
    localStorage.setItem(MOTION_KEY, idleMotion ? '1' : '0');
    showMotion();
    update();
  });
  showMotion();
  function wake(reason) {
    reasons.add(reason);
    update();
  }
  function rest(reason) {
    reasons.delete(reason);
    update();
  }

  // ---- What the hub says ------------------------------------------------------
  const STATES = {
    idle: 'Standby',
    listening: 'Listening',
    transcribing: 'Decoding',
    thinking: 'Thinking',
    speaking: 'Speaking',
    error: 'Fault',
  };
  function setState(state, detail) {
    el.dataset.state = state;
    hubState.textContent = STATES[state] || state;
    if (detail !== undefined) hubModel.textContent = detail;
    // Lavender glow while you're talking, ash white while JARVI(S) is.
    reactor.accent = state === 'listening' ? LAVENDER : ASH;
  }

  const MODEL_NAMES = { haiku: 'Claude Haiku', sonnet: 'Claude Sonnet', opus: 'Claude Opus', local: 'Local model' };

  // ---- Claude or local model (the key at 9 o'clock) -------------------------
  // Local mode runs a model on this computer through Ollama (LOCAL-MODEL.md).
  let aiMode = 'claude';
  const btnMode = document.getElementById('btn-mode');
  function setAiMode(mode) {
    aiMode = mode === 'local' ? 'local' : 'claude';
    btnMode.setAttribute('aria-pressed', String(aiMode === 'local'));
    btnMode.textContent = aiMode === 'local' ? 'Local' : 'Claude';
    btnMode.title = aiMode === 'local'
      ? 'Answering with the local model. Click to switch to Claude.'
      : 'Answering with Claude. Click to switch to the local model.';
    if (el.dataset.state === 'idle') hubModel.textContent = aiMode === 'local' ? 'Local model ready' : 'Claude ready';
  }
  btnMode.addEventListener('click', async () => {
    setAiMode(await window.jarvis.setAssistantMode(aiMode === 'local' ? 'claude' : 'local'));
  });
  // Light the segment and label of the model that's answering (or none).
  function setModel(model) {
    for (const seg of group.querySelectorAll('.seg')) {
      seg.classList.toggle('is-lit', seg.dataset.key === model);
    }
    for (const k of el.querySelectorAll('.keys-top .key')) {
      k.classList.toggle('is-lit', k.dataset.model === model);
    }
    if (model) hubModel.textContent = MODEL_NAMES[model] || model;
  }

  // Where the glow level comes from right now (voice, microphone, or nothing).
  function setLevelSource(fn) {
    reactor.levelSource = fn;
  }

  // ---- Leader lines: from each ring readout out to the panel it sums up ----
  // [readout angle, the panel it points to]
  const LEADS = [
    [-45, '[data-source="assignments"]'],
    [-135, '[data-source="assignments"]'],
    [45, '[data-source="calendar"]'],
    [135, '[data-source="email"]'],
  ];
  // Drawn as one SVG in window pixels: a short spoke out from the ring, then
  // across to the panel's edge, ending in a dot. Only redrawn on resize.
  function layoutLeaders() {
    const box = el.getBoundingClientRect();
    if (!box.width) return;
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const scale = box.width / 1000; // the ring SVG is 1000 units across
    const at = (deg, r) => {
      const rad = (deg * Math.PI) / 180;
      return [cx + Math.sin(rad) * r * scale, cy - Math.cos(rad) * r * scale];
    };
    let svg = '';
    for (const [deg, selector] of LEADS) {
      const panel = document.querySelector(selector).getBoundingClientRect();
      const toRight = deg > 0;
      const [x0, y0] = at(deg, 448); // just outside the segments
      const [x1, y1] = at(deg, 500); // just outside the outer ring
      const edge = toRight ? panel.left : panel.right;
      const y = Math.min(Math.max(y1, panel.top + 26), panel.bottom - 26);
      const bend = edge + (toRight ? -18 : 18);
      const f = (n) => n.toFixed(1);
      svg += `<path d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}L${f(bend)} ${f(y)}L${f(edge)} ${f(y)}"/>`;
      svg += `<circle cx="${f(edge)}" cy="${f(y)}" r="2.5"/><circle cx="${f(x0)}" cy="${f(y0)}" r="1.5"/>`;
    }
    document.getElementById('leaders').innerHTML = svg;
  }

  // Keep the canvas sharp (and the leader lines in place) when the window
  // changes size or moves to another screen.
  window.addEventListener('resize', () => {
    reactor.resize();
    if (!reactor.running) reactor.draw(0);
    layoutLeaders();
  });

  return { reactor, wake, rest, setState, setModel, setLevelSource, layoutLeaders, setAiMode, aiMode: () => aiMode };
})();
