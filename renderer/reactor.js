// reactor.js: draws the arc reactor on a <canvas>.
//
// A canvas is a blank picture you draw on with code. The look is modelled
// on a hand-built arc reactor:
//   - ten dark-violet wound coils, with blue-lit glass between them and silver
//     rivets at their ends
//   - a black inner plate with a ring of glowing slots and three screw tabs
//   - steel rings over a cyan light
//   - a honeycomb mesh at the very centre
//
// Speed trick (so it can run next to a game): the detailed parts (hundreds
// of wire lines, holes and rivets) are drawn ONCE into hidden canvases
// ("layers") whenever the size changes. Each animation frame then only
// stacks four finished pictures, turns the coil ring a little and sets the
// brightness. Very little work per frame.
//
// There is only one reactor: it boots in the middle of the screen and then
// stays there as the assistant's "core". While something is happening
// (booting, syncing, thinking, listening, speaking) it runs at full speed.
// The rest of the time it either breathes slowly at a low frame rate (the
// idle pulse, about 12 pictures a second) or, if you switched the motion
// off, draws one still frame and stops completely: zero work per second.

// Colours. They match the variables at the top of styles.css.
const ASH = [216, 211, 221];      // the reactor's light: ash white (--glow)
const ICE = [250, 248, 252];      // its brightest light, near the centre
const LAVENDER = [179, 154, 230]; // the glow while YOU are talking (--accent)
const GROUND = [2, 1, 4];       // the page background (--ground)

function rgba([r, g, b], a) {
  return `rgba(${r},${g},${b},${a})`;
}

// Angles in this file are in degrees with 0 = straight up, clockwise, like a
// clock face. The canvas counts from "3 o'clock" in radians, so convert.
function rad(deg) {
  return ((deg - 90) * Math.PI) / 180;
}

class Reactor {
  // canvas: the <canvas> element. detail: 'full' or 'mini' (small icons).
  constructor(canvas, detail = 'full') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.detail = detail;

    // These numbers control the look. Other code changes them over time.
    this.power = 0;   // 0 = dark, 1 = fully lit
    this.ticks = 0;   // 0..1: how much of the coil ring is lit (boot sweep)
    this.spin = 1;    // rotation speed multiplier (0 = still)
    this.hub = 0;     // 0 = white-hot boot core, 1 = dimmed so the hub text reads
    this.level = 0;   // 0..1 glow (voice or microphone level, or the idle pulse)
    this.levelSource = null; // optional function returning the level each frame
    this.breathe = false;    // true = the glow slowly swells and fades (idle pulse)
    this.accent = ASH;      // glow colour: ash white for JARVI(S), lavender for you

    this.angle = 0;   // total rotation so far (radians)
    this.last = performance.now();
    this.running = false;
    this.fps = 60;    // drops to a low frame rate for the idle pulse
    this.lastDraw = 0;
    this.layers = null; // the pre-drawn pictures (made by build())
    this.resize();
  }

  // Match the canvas's internal pixels to its size on screen. Screens with
  // high pixel density (like most laptops) need extra pixels to look sharp.
  resize() {
    // Capped at 1.25x: sharper looks the same, but costs more memory and CPU.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const rect = this.canvas.getBoundingClientRect();
    this.size = Math.max(1, Math.min(rect.width, rect.height));
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = rect.width;
    this.h = rect.height;
    this.layers = null; // the size changed: redraw the layers next time
  }

  start() {
    if (this.running) return;
    this.running = true;
    // Each start gets a number. A loop from an earlier start sees that its
    // number is old and quits, so two loops can never run at once.
    const run = (this.runs = (this.runs || 0) + 1);
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running || run !== this.runs) return;
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      this.angle += dt * this.spin;
      if (this.levelSource) {
        // ease toward the new level so the glow doesn't flicker
        const target = Math.min(1, this.levelSource());
        this.level += (target - this.level) * (target > this.level ? 0.5 : 0.15);
      } else if (this.breathe) {
        // one slow breath every 4 seconds: the glow swells, then fades
        const breath = 0.5 - 0.5 * Math.cos((now / 4000) * Math.PI * 2);
        this.level += (0.1 + 0.55 * breath - this.level) * 0.5;
      } else {
        this.level *= 0.85;
      }
      // Slow frame rates (the idle pulse) wait on a timer between pictures
      // instead of waking up for every screen refresh: that's what keeps the
      // pulse cheap. Fast ones (boot, thinking) use every refresh.
      const slow = this.fps < 30;
      if (slow || now - this.lastDraw >= 1000 / this.fps - 2) {
        this.lastDraw = now;
        this.draw(now / 1000);
      }
      if (slow) setTimeout(() => requestAnimationFrame(loop), 1000 / this.fps);
      else requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  // Stop animating and leave one still frame on screen.
  still() {
    this.running = false;
    this.level = 0;
    requestAnimationFrame(() => this.draw(0));
  }

  // ---- One frame: stack the four layers -----------------------------------
  draw(t) {
    const { ctx, w, h } = this;
    if (!this.layers || this.layers.size !== this.size) this.build();
    const L = this.layers;
    const R = this.size / 2 * 0.96; // radius of the whole reactor
    const p = this.power;
    const lv = this.level;
    const turn = this.angle * 0.15; // the coil ring turns slowly

    ctx.clearRect(0, 0, w, h);
    if (p <= 0) return;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const put = (layer) => ctx.drawImage(layer, -this.size / 2, -this.size / 2, this.size, this.size);

    // 1. A soft blue halo around the whole reactor. "lighter" makes
    //    overlapping light add up, like real light does.
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, R * 0.45, 0, 0, R * 1.04);
    halo.addColorStop(0, rgba(ASH, (0.22 + 0.22 * lv) * p));
    halo.addColorStop(1, rgba(ASH, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // 2. The light inside (glass, slots, honeycomb holes). It brightens
    //    with the power, and swells with the voice or the idle pulse.
    ctx.globalAlpha = p * (0.62 + 0.38 * lv);
    put(L.innerLight);
    ctx.save();
    if (this.ticks < 1) {
      // During the boot the coil ring lights up clockwise from the top.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 1.02, rad(0), rad(this.ticks * 360));
      ctx.closePath();
      ctx.clip();
    }
    ctx.rotate(turn);
    put(L.ringLight);
    ctx.restore();

    // 3. The metal on top: violet coils, rivets, the dark plate, steel rings.
    ctx.globalAlpha = Math.min(1, p * 1.25);
    ctx.save();
    ctx.rotate(turn);
    put(L.ringMetal);
    ctx.restore();
    put(L.innerMetal);
    ctx.globalAlpha = 1;

    // 4. The centre. At boot it's white-hot; on the dashboard it dims so
    //    the assistant's status text can sit on it.
    const whiteHot = 1 - this.hub;
    if (whiteHot > 0) {
      const pulse = this.running ? 1 + Math.sin(t * 2.2) * 0.05 : 1;
      const coreR = R * 0.36 * pulse * (0.4 + 0.6 * p);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * p * whiteHot})`);
      g.addColorStop(0.35, rgba(ICE, 0.75 * p * whiteHot));
      g.addColorStop(1, rgba(ICE, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.hub > 0) {
      // A ring of light around the honeycomb, in the accent colour (blue
      // for JARVI(S), lavender while you talk). It swells with the level.
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, R * 0.18, 0, 0, R * (0.4 + lv * 0.08));
      glow.addColorStop(0, rgba(this.accent, (0.4 + 0.5 * lv) * this.hub));
      glow.addColorStop(1, rgba(this.accent, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Then a dark veil, darkest in the middle, so the text stays readable
      // while the steel rings still show through.
      ctx.globalCompositeOperation = 'source-over';
      const veil = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.37);
      veil.addColorStop(0, rgba(GROUND, 0.92 * this.hub));
      veil.addColorStop(0.75, rgba(GROUND, 0.86 * this.hub));
      veil.addColorStop(1, rgba(GROUND, 0.25 * this.hub));
      ctx.fillStyle = veil;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.37, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- The layers: drawn once per size --------------------------------------
  build() {
    const size = this.size;
    const scale = this.canvas.width / this.w || 1; // screen pixels per CSS pixel
    const R = size / 2 * 0.96;
    const full = this.detail === 'full';
    // A hidden canvas with (0, 0) in its middle, measured in CSS pixels.
    const layer = (paint) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.max(1, Math.round(size * scale));
      const x = c.getContext('2d');
      x.scale(scale, scale);
      x.translate(size / 2, size / 2);
      paint(x);
      return c;
    };
    this.layers = {
      size,
      ringLight: layer((x) => paintRingLight(x, R, full)),
      ringMetal: layer((x) => paintRingMetal(x, R, full)),
      innerLight: layer((x) => paintInnerLight(x, R)),
      innerMetal: layer((x) => paintInnerMetal(x, R, full)),
    };
  }
}

// ---- Shape helpers --------------------------------------------------------------

// A ring slice between two angles (degrees) and two radii.
function sector(x, a0, a1, r0, r1) {
  x.beginPath();
  x.arc(0, 0, r1, rad(a0), rad(a1));
  x.arc(0, 0, r0, rad(a1), rad(a0), true);
  x.closePath();
}

// A pill shape pointing outwards at angle `a`, centred at radius r.
function capsule(x, a, r, length, width) {
  x.save();
  x.rotate(rad(a) + Math.PI / 2);
  x.translate(0, -r);
  x.beginPath();
  x.roundRect(-width / 2, -length / 2, width, length, width / 2);
  x.restore();
}

// Where a point at angle `a` (degrees) and radius r is.
function at(a, r) {
  return [Math.cos(rad(a)) * r, Math.sin(rad(a)) * r];
}

// ---- The coil ring ----------------------------------------------------------------
// Ten coils, centred at 18°, 54°, 90°... so blue glass sits at the top.
const COILS = 10;
const COIL_HALF = 11.5; // each coil covers 23° of the circle
const coilAngles = Array.from({ length: COILS }, (_, i) => 18 + i * (360 / COILS));

// The light: blue glass all the way round (the coils cover most of it).
function paintRingLight(x, R, full) {
  const g = x.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 0.97);
  g.addColorStop(0, rgba(ICE, 0.95));
  g.addColorStop(0.35, rgba(ASH, 0.9));
  g.addColorStop(1, rgba(ASH, 0.35));
  x.fillStyle = g;
  sector(x, 0, 360, R * 0.6, R * 0.97);
  x.fill();
  // the edges of the glass panes catch the light
  if (full) {
    x.strokeStyle = rgba(ICE, 0.55);
    x.lineWidth = Math.max(1, R * 0.006);
    for (const r of [0.7, 0.8, 0.9]) {
      x.beginPath();
      x.arc(0, 0, R * r, 0, Math.PI * 2);
      x.stroke();
    }
  }
}

// The metal: dark violet coils, a thin ash wire round the outside, rivets.
function paintRingMetal(x, R, full) {
  const r0 = R * 0.64;
  const r1 = R * 0.93;
  // thin ash wire round the outer edge
  x.strokeStyle = rgba(LAVENDER, 0.85);
  x.lineWidth = Math.max(1, R * 0.007);
  x.beginPath();
  x.arc(0, 0, R * 0.965, 0, Math.PI * 2);
  x.stroke();

  for (const a of coilAngles) {
    // the coil's body: dark violet wire, darker at its inner and outer edges
    sector(x, a - COIL_HALF, a + COIL_HALF, r0, r1);
    const body = x.createRadialGradient(0, 0, r0, 0, 0, r1);
    body.addColorStop(0, '#0c0518');   // the inner turns are darker
    body.addColorStop(0.2, '#150a28');
    body.addColorStop(0.24, '#0e061c');
    body.addColorStop(0.55, '#26144a');
    body.addColorStop(1, '#0a0414');
    x.fillStyle = body;
    x.fill();

    // the wire: many thin lines running out from the centre
    x.save();
    sector(x, a - COIL_HALF, a + COIL_HALF, r0, r1);
    x.clip();
    const step = full ? 0.5 : 2.2;
    x.lineWidth = Math.max(0.6, R * 0.0025);
    let dark = true;
    for (let d = a - COIL_HALF; d <= a + COIL_HALF; d += step) {
      const [ix, iy] = at(d, r0);
      const [ox, oy] = at(d, r1);
      x.strokeStyle = dark ? 'rgba(4, 1, 10, 0.55)' : 'rgba(210, 180, 255, 0.2)';
      x.beginPath();
      x.moveTo(ix, iy);
      x.lineTo(ox, oy);
      x.stroke();
      dark = !dark;
    }
    // shade the two sides, so each coil looks rounded
    const shade = (d) => {
      const [ix, iy] = at(d, r0);
      const [ox, oy] = at(d, r1);
      x.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      x.lineWidth = R * 0.03;
      x.beginPath();
      x.moveTo(ix, iy);
      x.lineTo(ox, oy);
      x.stroke();
    };
    shade(a - COIL_HALF);
    shade(a + COIL_HALF);
    x.restore();

    // silver rivets where each coil meets the glass, outside and inside
    for (const d of [a - COIL_HALF - 1.5, a + COIL_HALF + 1.5]) {
      for (const r of [R * 0.952, R * 0.625]) rivet(x, d, r, R * (r > R * 0.8 ? 0.032 : 0.024));
    }
  }
}

function rivet(x, a, r, size) {
  const [cx, cy] = at(a, r);
  x.save();
  x.translate(cx, cy);
  x.rotate(rad(a));
  const g = x.createLinearGradient(0, -size, 0, size);
  g.addColorStop(0, '#eef2f6');
  g.addColorStop(0.45, '#9aa3ad');
  g.addColorStop(1, '#4b525a');
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(0, 0, size * 0.62, size, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  x.lineWidth = Math.max(0.5, size * 0.08);
  x.stroke();
  x.restore();
}

// ---- The inside -------------------------------------------------------------------

// The light behind the plate: cyan-white in the middle, blue further out.
function paintInnerLight(x, R) {
  const g = x.createRadialGradient(0, 0, 0, 0, 0, R * 0.62);
  g.addColorStop(0, rgba(ICE, 1));
  g.addColorStop(0.55, rgba(ICE, 0.9));
  g.addColorStop(0.8, rgba(ASH, 0.85));
  g.addColorStop(1, rgba(ASH, 0.3));
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, R * 0.62, 0, Math.PI * 2);
  x.fill();
}

// Three screw tabs, at 10, 2 and 6 o'clock.
const TABS = [-60, 60, 180];

function paintInnerMetal(x, R, full) {
  // 1. The black plate, with a ring of pill-shaped slots cut out of it.
  sector(x, 0, 360, R * 0.37, R * 0.615);
  const plate = x.createRadialGradient(0, 0, R * 0.37, 0, 0, R * 0.615);
  plate.addColorStop(0, '#08050d');
  plate.addColorStop(1, '#020104');
  x.fillStyle = plate;
  x.fill();
  x.strokeStyle = 'rgba(160, 185, 220, 0.25)';
  x.lineWidth = Math.max(1, R * 0.004);
  x.beginPath();
  x.arc(0, 0, R * 0.615, 0, Math.PI * 2);
  x.stroke();

  const slots = full ? 28 : 12;
  x.globalCompositeOperation = 'destination-out'; // cut holes
  for (let i = 0; i < slots; i++) {
    capsule(x, (i + 0.5) * (360 / slots), R * 0.495, R * 0.09, R * (full ? 0.034 : 0.06));
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  // ash wire showing at the outer end of the slots
  if (full) {
    for (let i = 0; i < slots; i++) {
      const a = (i + 0.5) * (360 / slots);
      x.save();
      capsule(x, a, R * 0.495, R * 0.09, R * 0.034);
      x.clip();
      x.strokeStyle = rgba(LAVENDER, 0.8);
      x.lineWidth = Math.max(0.6, R * 0.004);
      for (const r of [0.515, 0.525, 0.535]) {
        x.beginPath();
        x.arc(0, 0, R * r, rad(a - 3), rad(a + 3));
        x.stroke();
      }
      x.restore();
    }
  }

  // 2. Steel rings over the light.
  for (const r of [0.255, 0.305, 0.35]) steelRing(x, R * r, R * 0.011);

  // 3. The screw tabs, each with a comb of bars reaching in over the rings.
  for (const a of TABS) {
    x.save();
    x.rotate(rad(a) + Math.PI / 2);
    x.fillStyle = '#0a0d14';
    x.strokeStyle = 'rgba(160, 185, 220, 0.18)';
    x.lineWidth = Math.max(0.6, R * 0.003);
    x.beginPath();
    x.rect(-R * 0.075, -R * 0.575, R * 0.15, R * 0.2);
    x.fill();
    x.stroke();
    if (full) {
      for (let b = 0; b < 4; b++) {
        x.fillRect(-R * 0.045 + b * R * 0.026, -R * 0.38, R * 0.012, R * 0.12);
      }
    }
    // the screw: a dark disc with a hexagon socket
    x.translate(0, -R * 0.475);
    x.fillStyle = '#151a24';
    x.beginPath();
    x.arc(0, 0, R * 0.032, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(200, 215, 235, 0.35)';
    x.stroke();
    x.fillStyle = '#020306';
    x.beginPath();
    for (let k = 0; k < 6; k++) {
      const q = (k / 6) * Math.PI * 2;
      x.lineTo(Math.cos(q) * R * 0.014, Math.sin(q) * R * 0.014);
    }
    x.closePath();
    x.fill();
    x.restore();
  }

  // 4. The honeycomb at the centre: a dark disc full of small round holes.
  const meshR = R * 0.2;
  x.fillStyle = full ? '#05070c' : 'rgba(5, 7, 12, 0.45)';
  x.beginPath();
  x.arc(0, 0, meshR, 0, Math.PI * 2);
  x.fill();
  if (full) {
    x.globalCompositeOperation = 'destination-out';
    const gap = R * 0.03;
    const rowH = gap * Math.sqrt(3) / 2;
    for (let row = -8; row <= 8; row++) {
      for (let col = -8; col <= 8; col++) {
        const hx = col * gap + (row % 2 ? gap / 2 : 0);
        const hy = row * rowH;
        if (Math.hypot(hx, hy) > meshR - gap * 0.6) continue;
        x.beginPath();
        x.arc(hx, hy, gap * 0.36, 0, Math.PI * 2);
        x.fill();
      }
    }
    x.globalCompositeOperation = 'source-over';
  }
  steelRing(x, meshR + R * 0.008, R * 0.02);
}

function steelRing(x, r, width) {
  const g = x.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#f0e2ff');
  g.addColorStop(0.5, '#7f6aa3');
  g.addColorStop(1, '#d4c3ef');
  x.strokeStyle = g;
  x.lineWidth = Math.max(1, width);
  x.beginPath();
  x.arc(0, 0, r, 0, Math.PI * 2);
  x.stroke();
}
