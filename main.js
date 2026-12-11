// main.js: the "main process" of the app.
//
// Electron apps have two halves:
//   1. The MAIN process (this file). It runs in Node.js, so it can open
//      windows, read files, and talk to the internet with full permissions.
//   2. The RENDERER process (the files in /renderer). That's a web page
//      (HTML/CSS/JS) shown inside the window. For safety it can't touch your
//      files directly; it asks the main process for things through "IPC"
//      (inter-process communication) messages, which preload.js sets up.

const { app, BrowserWindow, ipcMain, shell } = require('electron');
const os = require('os');
const path = require('path');

const config = require('./src/config');
const sources = require('./src/sources');
const voice = require('./src/voice');
const assistant = require('./src/assistant');
const googleAuth = require('./src/google-auth');
const added = require('./src/sources/added');
const memory = require('./src/memory');

// ---- Keep memory low (about 200 MB in total) ----
// Measured on this laptop (JARVIS_METRICS=1), with the reactor pulsing:
//   graphics card on:  about 400 MB, 0.4% of one CPU core
//   graphics card off: about 200 MB, 1.1% of one CPU core
// The graphics-card process alone took ~230 MB, so it's off by default: the
// page is simple enough for the CPU to draw. JARVIS_GPU=1 turns it back on.
if (!process.env.JARVIS_GPU) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('in-process-gpu'); // no separate graphics process
}
// Run the network code inside the main process instead of its own process.
app.commandLine.appendSwitch('enable-features', 'NetworkServiceInProcess2');

// The name the user sees (window title, taskbar, menus).
const APP_NAME = 'jarvi(s)';    // also the settings folder's name: don't change
const DISPLAY_NAME = 'JARVI(S)'; // what you see in the title bar and taskbar
app.setName(APP_NAME);

// On Windows this ID groups the window under the right taskbar icon/name.
if (process.platform === 'win32') {
  app.setAppUserModelId('io.github.jarvis-hud');
}

let win = null;

function createWindow() {
  const isMac = process.platform === 'darwin';

  win = new BrowserWindow({
    title: DISPLAY_NAME,
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#020104', // same as the page background: no white flash
    show: false,                 // we show it once it's ready (see below)
    // Frameless: no standard Windows title bar. We draw our own controls.
    // On Mac we keep the red/yellow/green buttons, inset into our header.
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,   // keep the web page and Node.js separate (safer)
      nodeIntegration: false,   // the web page can't use Node.js directly
      // Let the boot sequence play sound before you've clicked anything.
      autoplayPolicy: 'no-user-gesture-required',
      spellcheck: false,        // no spellcheck dictionaries in memory
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());

  // Esc leaves fullscreen and F11 toggles it. We catch the keys here in
  // the main process so they work no matter what has focus on the page.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'Escape' && win.isFullScreen()) {
      win.setFullScreen(false);
    } else if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // Tell the page when fullscreen changes so it can update its button.
  win.on('enter-full-screen', () => win.webContents.send('win:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('win:fullscreen', false));

  // Developer helper: `JARVIS_CAPTURE=shot.png npm start` saves a screenshot
  // after a few seconds and quits. Handy for checking the layout.
  if (process.env.JARVIS_CAPTURE) {
    // Also print the page's errors and logs in the terminal.
    win.webContents.on('console-message', (e) => console.log('[page]', e.message));
    const delay = Number(process.env.JARVIS_CAPTURE_DELAY || 9000);
    if (process.env.JARVIS_CAPTURE_SIZE) {
      const [w, h] = process.env.JARVIS_CAPTURE_SIZE.split('x').map(Number);
      win.setContentSize(w, h);
    }
    // JARVIS_CAPTURE_ASK="question" asks the assistant 1 s after the boot.
    // JARVIS_CAPTURE_JS="code" runs some JavaScript in the page 7 s in
    // (e.g. to click something before the screenshot).
    if (process.env.JARVIS_CAPTURE_JS) {
      setTimeout(() => win.webContents.executeJavaScript(process.env.JARVIS_CAPTURE_JS), 7000);
    }
    // JARVIS_CAPTURE_STT=1 tests speech recognition: the voice says a
    // sentence, and the recogniser should hear the same sentence.
    if (process.env.JARVIS_CAPTURE_STT) {
      setTimeout(() => win.webContents.executeJavaScript(`(async () => {
        const a = await window.jarvis.synthesize('What is due tomorrow?');
        const r = await window.jarvis.transcribe(a.samples, a.sampleRate);
        console.log('STT TEST: ' + JSON.stringify(r));
      })()`), 6000);
    }
    if (process.env.JARVIS_CAPTURE_ASK) {
      setTimeout(() => win.webContents.executeJavaScript(`Talk.ask(${JSON.stringify(process.env.JARVIS_CAPTURE_ASK)})`), 7000);
    }
    setTimeout(async () => {
      const image = await win.webContents.capturePage();
      require('fs').writeFileSync(process.env.JARVIS_CAPTURE, image.toPNG());
      app.quit();
    }, delay);
  }
}

// ---- IPC: requests coming from the web page --------------------------------

// Load one data source by name ("assignments", "calendar" or "email").
// Always resolves to { ok: true, items, demo } or { ok: false, error }:
// it never throws, so one broken source can't crash the app.
ipcMain.handle('source:load', async (_event, name, options) => {
  try {
    const result = await sources.load(name, config.read(), { interactive: !!(options && options.interactive) });
    return { ok: true, ...result };
  } catch (err) {
    console.error(`[${name}]`, err);
    return { ok: false, error: err.message || String(err) };
  }
});

// Settings the page needs (what to call you, refresh interval).
ipcMain.handle('config:get', () => {
  const c = config.read();
  return { userName: c.userName, callMe: c.callMe, refreshMinutes: c.refreshMinutes, assistant: assistant.getMode(), localModel: c.localModel };
});

// Turn a sentence into speech audio with the neural voice. Returns
// { samples, sampleRate }, or null so the page can use the built-in voice.
ipcMain.handle('voice:speak', (_event, text) => voice.synthesize(String(text).slice(0, 500), config.read().voice));

// Google accounts (the person button on the Priority mail panel).
// Each answer is { ok: true, ... } or { ok: false, error }.
ipcMain.handle('google:accounts', () => {
  return { ok: true, setUp: googleAuth.isSetUp(), accounts: googleAuth.listAccounts() };
});
ipcMain.handle('google:add', async () => {
  try {
    return { ok: true, email: await googleAuth.addAccount() };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
ipcMain.handle('google:remove', async (_event, email) => {
  await googleAuth.removeAccount(String(email));
  return { ok: true };
});

// Open a link in your normal web browser. Only Gmail and your Brightspace
// site (taken from your Brightspace link) are allowed, so a weird email
// can't make the app open something else.
ipcMain.handle('shell:open', (_event, url) => {
  const allowed = ['https://mail.google.com/'];
  try {
    const link = config.read().brightspaceIcalUrl.replace(/^webcal:/i, 'https:');
    if (link) allowed.push(new URL(link).origin + '/');
  } catch {
    // no Brightspace link (or a broken one): only Gmail links open
  }
  if (typeof url === 'string' && allowed.some((prefix) => url.startsWith(prefix))) {
    shell.openExternal(url);
  }
});

// ---- The assistant (Claude) -------------------------------------------------

// The assistant asked to change something. It may only do two things:
// add an assignment, or save a fact to its memory note in your Obsidian
// vault. Anything else is ignored.
function runAction(action) {
  if (action && action.type === 'add-assignment') {
    try {
      return { type: 'added', item: added.add(action) };
    } catch (err) {
      return { type: 'add-failed', error: err.message };
    }
  }
  if (action && action.type === 'remember') {
    try {
      return { type: 'remembered', fact: memory.remember(config.read(), action.fact) };
    } catch (err) {
      return { type: 'remember-failed', error: err.message };
    }
  }
  return { type: 'ignored' };
}

// Switch the assistant between Claude and the local model (and save it).
ipcMain.handle('assistant:set-mode', (_event, mode) => {
  const now = assistant.setMode(mode);
  config.update('assistant', now);
  return now;
});

// Ask a question. The answer streams back as 'assistant:event' messages
// ({ id, type: 'model' | 'text', ... }); the final result is returned.
ipcMain.handle('assistant:ask', async (event, id, question, context) => {
  const emit = (e) => {
    if (e.type === 'action') e = runAction(e.action);
    if (!event.sender.isDestroyed()) event.sender.send('assistant:event', { id, ...e });
  };
  try {
    return { ok: true, ...(await assistant.ask(String(question).slice(0, 8000), String(context || ''), emit)) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
// Start loading the voice when a question is asked (not before): it loads
// while Claude is thinking, so it's ready for the first sentence.
ipcMain.on('voice:warm', () => voice.warmUp(config.read().voice));
ipcMain.on('assistant:stop', () => assistant.stop());

// ---- Speech recognition (push-to-talk) ---------------------------------------
// Loaded only when first used, so it costs nothing until you talk.
ipcMain.on('speech:warm', () => require('./src/speech').warmUp());
ipcMain.handle('speech:transcribe', async (_event, samples, sampleRate) => {
  try {
    return { ok: true, text: await require('./src/speech').transcribe(samples, sampleRate) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Our home-made title bar buttons.
ipcMain.on('win:minimize', () => win.minimize());
ipcMain.on('win:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.on('win:close', () => win.close());
ipcMain.on('win:fullscreen-toggle', () => win.setFullScreen(!win.isFullScreen()));

// ---- App lifecycle ---------------------------------------------------------

// Run every jarvi(s) process at "below normal" priority, so a game (or
// anything else you're doing) always gets the CPU first.
function lowerPriority() {
  for (const p of app.getAppMetrics()) {
    try {
      os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // some system processes can't be changed; that's fine
    }
  }
}

app.whenReady().then(() => {
  config.ensure(); // creates config.json in your userData folder on first run
  assistant.init(config.read(), app.getPath('userData'));
  voice.warmUp(config.read().voice); // start loading the voice in the background
  createWindow();
  lowerPriority();
  // The window's helper processes start a moment later; catch those too.
  setTimeout(lowerPriority, 8000);

  // Developer helper: JARVIS_METRICS=1 prints each process's memory and CPU
  // every 15 seconds, to keep an eye on how light the app is.
  if (process.env.JARVIS_METRICS) {
    setInterval(() => {
      const rows = app.getAppMetrics().map((m) =>
        `${m.type.padEnd(8)} ${String(Math.round(m.memory.workingSetSize / 1024)).padStart(4)} MB (private ${Math.round((m.memory.privateBytes || 0) / 1024)} MB)  cpu ${m.cpu.percentCPUUsage.toFixed(2)}%`);
      console.log(`[metrics] main heap ${Math.round(process.memoryUsage().heapUsed / 1048576)} MB, rss ${Math.round(process.memoryUsage().rss / 1048576)} MB\n  ${rows.join('\n  ')}`);
    }, 15000);
  }

  // Mac: clicking the dock icon with no windows open makes a new one.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Close the assistant's background processes when the app quits.
app.on('before-quit', () => assistant.shutdown());

// Windows/Linux: closing the window quits the app. (Macs keep apps running.)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
