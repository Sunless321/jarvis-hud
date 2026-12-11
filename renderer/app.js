// app.js: starts everything. It runs last, after the other scripts load.
//
// 1. Set up the status bar (clock, buttons).
// 2. Start loading all data sources.
// 3. Play the boot sequence while the data arrives.
// 4. Keep the dashboard fresh: auto-refresh every N minutes.

(async function main() {
  const config = await window.jarvis.getConfig();

  // ---- Mac or Windows tweaks ----------------------------------------------
  // On Mac, the red/yellow/green buttons sit in our header, so we leave room
  // for them and hide our own Windows-style buttons.
  document.body.dataset.platform = window.jarvis.platform;

  // ---- Clock (left) and date (right) -----------------------------------------
  // Updated once a minute, exactly when the minute changes. (A seconds
  // display would mean redrawing every second, all day.)
  const clockTime = document.getElementById('clock-time');
  const clockAmpm = document.getElementById('clock-ampm');
  const clockDate = document.getElementById('clock-date');
  function tick() {
    const now = new Date();
    const h = now.getHours() % 12 || 12;
    clockTime.textContent = `${h}:${String(now.getMinutes()).padStart(2, '0')}`;
    clockTime.dateTime = now.toISOString();
    clockAmpm.textContent = now.getHours() < 12 ? 'AM' : 'PM';
    clockDate.textContent = `Good ${Util.partOfDay()}, ${config.callMe || config.userName}`;
    document.getElementById('date-day').textContent = now.getDate();
    document.getElementById('date-month').textContent = now.toLocaleDateString('en-US', { month: 'long' });
    document.getElementById('date-weekday').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });
    // Countdowns ("5h 20m") and "synced 3m ago" change on the same tick.
    Dashboard.rerender();
    setTimeout(tick, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 20);
  }
  tick();

  // ---- The core spins while data is syncing -----------------------------------
  const btnRefresh = document.getElementById('btn-refresh');
  Dashboard.setSyncListener((syncing) => {
    if (syncing) Core.wake('sync');
    else Core.rest('sync');
    btnRefresh.disabled = syncing;
  });
  Core.setState('idle');
  Core.setAiMode(config.assistant); // Claude or the local model

  // ---- Buttons on the core's ring ------------------------------------------------
  const btnMute = document.getElementById('btn-mute');
  function showMute() {
    btnMute.setAttribute('aria-pressed', String(Sound.muted));
    btnMute.textContent = Sound.muted ? 'Muted' : 'Mute';
    btnMute.title = Sound.muted ? 'Unmute sound and voice' : 'Mute sound and voice';
  }
  btnMute.addEventListener('click', () => {
    Sound.setMuted(!Sound.muted);
    showMute();
  });
  showMute();

  btnRefresh.addEventListener('click', () => refresh({ interactive: true }));

  const btnFull = document.getElementById('btn-full');
  btnFull.addEventListener('click', () => window.jarvis.toggleFullscreen());
  window.jarvis.onFullscreenChange((isFull) => {
    btnFull.title = isFull ? 'Exit fullscreen (Esc)' : 'Fullscreen (F11)';
    btnFull.textContent = isFull ? 'Exit' : 'Full';
  });

  document.getElementById('btn-min').addEventListener('click', () => window.jarvis.minimize());
  document.getElementById('btn-max').addEventListener('click', () => window.jarvis.maximize());
  document.getElementById('btn-close').addEventListener('click', () => window.jarvis.close());

  // ---- Boot ----------------------------------------------------------------
  const promises = Dashboard.loadAll();
  await Boot.run({ promises, callMe: config.callMe || config.userName });
  Core.layoutLeaders(); // the panels are in their final place now

  // ---- Keep things fresh ----------------------------------------------------
  function refresh(options) {
    if (!Dashboard.isSyncing()) Dashboard.loadAll(options);
  }
  setInterval(refresh, config.refreshMinutes * 60 * 1000);
})();
