// boot.js: the dramatic start-up sequence.
//
// Timeline (roughly, in seconds):
//   0.0  black screen, a scan line sweeps down
//   0.2  hum + power-up sound, the reactor ignites and spins up
//   0.4  diagnostics text types out. Lines about data sources wait for the
//        REAL data and print OK/FAILED the moment each source answers
//   3.3  "All systems nominal" + spoken greeting with real counts
//   4.4  the reactor's white-hot centre cools into the assistant hub, its key
//        ring switches on, and the side columns slide in toward it
//   5.3  done: the reactor stops animating and holds still
// Clicking or pressing any key skips straight to the dashboard.

const Boot = (() => {
  const $ = (sel) => document.querySelector(sel);
  const tween = Util.tween;

  async function run({ promises, callMe }) {
    const boot = $('#boot');
    const log = $('#boot-log');
    const reactor = Core.reactor; // the same reactor that becomes the assistant core
    const reduced = Util.reducedMotion();
    const started = performance.now();

    // ---- Skip handling ----------------------------------------------------
    let skipped = false;
    let resolveSkip;
    const skipSignal = new Promise((r) => (resolveSkip = r));
    const skip = () => {
      if (skipped) return;
      skipped = true;
      boot.classList.add('is-skipping');
      resolveSkip();
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    // wait(): like sleep, but returns immediately once the user skips.
    const wait = (ms) => (skipped ? Promise.resolve() : Promise.race([Util.sleep(ms), skipSignal]));

    // ---- Readout (top right): elapsed time and boot percentage ------------
    const readTime = $('#boot-time');
    const readPct = $('#boot-pct');
    let progress = 0;
    const readoutTimer = setInterval(() => {
      readTime.textContent = `T+${((performance.now() - started) / 1000).toFixed(2)}s`;
      readPct.textContent = `${Math.round(progress * 100)}%`;
    }, 50);
    const setProgress = (p) => {
      progress = Math.max(progress, p);
      reactor.ticks = progress;
    };

    // ---- Typing a diagnostics line ----------------------------------------
    // Returns the line's status <span> so it can be filled in later.
    async function line(text, { status = 'OK', kind = 'ok' } = {}) {
      const row = document.createElement('div');
      row.className = 'log-line';
      row.innerHTML = '<span class="log-text"></span><span class="log-leader"></span><span class="log-status"></span>';
      log.appendChild(row);
      const textEl = row.querySelector('.log-text');
      const statusEl = row.querySelector('.log-status');
      if (!skipped) Sound.blip();
      // Type 3 characters every 12 ms: fast, like a machine.
      for (let i = 0; i < text.length && !skipped; i += 3) {
        textEl.textContent = text.slice(0, i + 3);
        await Util.sleep(12);
      }
      textEl.textContent = text;
      setStatus(statusEl, status, kind);
      return statusEl;
    }

    function setStatus(el, text, kind) {
      if (text == null) return;
      el.textContent = text;
      el.dataset.kind = kind;
    }

    // A diagnostics line tied to a real data source. It shows "WAIT" until
    // the data arrives, then OK with a count, or FAILED.
    async function sourceLine(text, name, unit) {
      const el = await line(text, { status: 'Wait', kind: 'pending' });
      promises[name].then((res) => {
        if (res.ok && res.demo) {
          setStatus(el, `DEMO · ${res.count} ${unit}`, 'demo'); // not real data yet
          if (!skipped) Sound.ok();
        } else if (res.ok) {
          setStatus(el, `OK · ${res.count} ${unit}`, 'ok');
          if (!skipped) Sound.ok();
        } else {
          setStatus(el, 'FAILED', 'fail');
          if (!skipped) Sound.fail();
        }
      });
    }

    // ---- The sequence -----------------------------------------------------
    boot.classList.add('is-on');
    Core.wake('boot');
    await wait(reduced ? 0 : 180);

    if (!skipped) {
      Sound.humStart();
      Sound.powerUp();
    }
    tween(reactor, 'power', 1, reduced ? 1 : 1400);
    reactor.spin = 0.2;
    tween(reactor, 'spin', 1.6, 2400);
    await wait(260);

    const lines = [
      () => line('JARVI(S) CORE v0.1 :: COLD START', { status: null }),
      () => line('POWERING ARC CORE'),
      () => line('INITIALIZING NEURAL INTERFACE'),
      () => line('CALIBRATING HUD OPTICS'),
      () => sourceLine('ESTABLISHING BRIGHTSPACE LINK', 'assignments', 'ASSIGNMENTS'),
      () => sourceLine('SYNCING CALENDAR UPLINK', 'calendar', 'EVENTS'),
      () => sourceLine('DECRYPTING PRIORITY MAIL CHANNEL', 'email', 'MESSAGES'),
      async () => {
        const el = await line('RUNNING THREAT ASSESSMENT ON DEADLINES', { status: 'Wait', kind: 'pending' });
        promises.assignments.then((res) => {
          if (!res.ok) return setStatus(el, 'NO DATA', 'fail');
          const critical = res.items.filter((a) => Util.urgency(a.due) === 'critical').length;
          setStatus(el, critical ? `${critical} CRITICAL` : 'CLEAR', critical ? 'fail' : 'ok');
        });
      },
    ];
    for (let i = 0; i < lines.length && !skipped; i++) {
      await lines[i]();
      setProgress((i + 1) / (lines.length + 2));
      await wait(150);
    }

    // Wait for every source to answer, but never past ~4.3 s into the boot.
    const results = {};
    const settle = Promise.all(
      Object.entries(promises).map(([name, p]) => p.then((r) => (results[name] = r)))
    );
    const deadline = Math.max(0, 4300 - (performance.now() - started));
    await Promise.race([settle, wait(deadline)]);

    // Final status line.
    if (!skipped) {
      const online = Object.values(results).filter((r) => r.ok).length;
      const total = Object.keys(promises).length;
      const allDemo = Object.values(results).every((r) => r.ok && r.demo);
      if (allDemo) await line('DEMO MODE · NO LIVE SOURCES YET', { status: `0/${total} LIVE`, kind: 'demo' });
      else if (online === total) await line('ALL SYSTEMS NOMINAL', { status: `${online}/${total}`, kind: 'ok' });
      else await line('SYSTEMS DEGRADED', { status: `${online}/${total} ONLINE`, kind: 'fail' });
      setProgress(1);
    }

    // ---- Greeting ---------------------------------------------------------
    const greeting = buildGreeting(callMe, results);
    $('#boot-hello').textContent = greeting.title;
    $('#boot-summary').textContent = greeting.summary;
    let spoken = false;
    if (!skipped) {
      boot.classList.add('is-greeting');
      Sound.speak(greeting.speech);
      spoken = true;
      await wait(1150);
    }

    // ---- Hand-off to the dashboard ----------------------------------------
    window.removeEventListener('keydown', skip);
    window.removeEventListener('pointerdown', skip);
    clearInterval(readoutTimer);
    await exit(boot, reactor, { fast: skipped || reduced });

    // If the user skipped before the greeting, say it once the data is in.
    if (!spoken) {
      Promise.race([settle, Util.sleep(6000)]).then(() => {
        Sound.speak(buildGreeting(callMe, results).speech);
      });
    }
  }

  // The reactor stays where it is: its white-hot centre cools into the dark
  // hub, the key ring switches on, and the columns slide in toward it.
  async function exit(boot, reactor, { fast }) {
    const app = document.getElementById('app');
    Sound.humStop(fast ? 0.4 : 1.6);

    app.classList.add('is-assembling');
    document.body.classList.remove('is-booting');
    boot.classList.add('is-leaving');
    if (!fast) {
      Sound.whoosh(0.8);
      [0.25, 0.37, 0.49].forEach((d) => Sound.lock(d));
    }
    reactor.power = 1;
    reactor.ticks = 1;
    tween(reactor, 'spin', 0.3, fast ? 200 : 900);
    await tween(reactor, 'hub', 1, fast ? 250 : 800);

    boot.remove();
    // Let the assemble animations finish, then switch them off.
    // (Looping animations, like a blinking label, never "finish", so skip them.)
    const oneShot = app.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations !== Infinity);
    await Promise.all(oneShot.map((a) => a.finished.catch(() => {})));
    app.classList.remove('is-assembling');
    app.classList.add('is-ready');
    Core.rest('boot'); // from now on the reactor only moves when something happens
  }

  // Text for the greeting, using whatever data has arrived.
  function buildGreeting(name, results) {
    const part = Util.partOfDay();
    const title = `Good ${part}, ${name}.`;
    const plural = (n, word) => `${n === 0 ? 'no' : n} ${word}${n === 1 ? '' : 's'}`;
    const facts = [];
    const spoken = [];

    const a = results.assignments;
    if (a && a.ok) {
      const week = a.items.filter((x) => new Date(x.due) - Date.now() < 7 * DAY).length;
      facts.push(`${week} due this week`);
      spoken.push(`${plural(week, 'assignment')} due this week`);
    }
    const m = results.email;
    if (m && m.ok) {
      facts.push(`${m.count} priority message${m.count === 1 ? '' : 's'}`);
      spoken.push(`${plural(m.count, 'priority message')}`);
    }

    let speech = title;
    if (spoken.length) speech += ` You have ${spoken.join(' and ')}.`;
    const offline = Object.values(results).filter((r) => !r.ok).length;
    if (offline) speech += ` ${offline === 1 ? 'One source is' : 'Some sources are'} offline.`;

    return { title, summary: facts.join('  ·  '), speech };
  }

  return { run };
})();
