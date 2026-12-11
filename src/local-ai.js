// src/local-ai.js: talks to an AI model running on THIS computer, through
// Ollama (ollama.com). Used when the assistant is in "local" mode
// (LOCAL-MODEL.md explains how to set it up).
//
// Ollama only runs while you're using it:
//   - Nothing happens in Claude mode: Ollama is never started.
//   - In local mode, Ollama is started when you ask a question...
//   - ...and stopped 2 minutes after the last answer (a model in memory
//     takes about 5 GB, so it shouldn't sit there while you game).
//   - If Ollama was ALREADY running when JARVI(S) needed it (you opened it
//     yourself), JARVI(S) uses it but leaves it running: not ours to close.

const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const STOP_AFTER_MS = 2 * 60 * 1000;

let server = null;     // the `ollama serve` process WE started (null = none)
let startError = null; // why it couldn't start, if it couldn't
let stopTimer = null;

// Where's the ollama program? The Windows installer puts it in your user
// folder, which isn't always on the PATH of an app started from a shortcut.
function ollamaCommand() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'),
    '/usr/local/bin/ollama',
    '/opt/homebrew/bin/ollama',
    path.join(os.homedir(), '.local', 'bin', 'ollama'),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || 'ollama';
}

// Is Ollama answering at `url`?
async function isUp(url) {
  try {
    const res = await fetch(`${url}/api/version`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

// Make sure Ollama is running; start it (hidden) if it isn't.
async function ensureServer(url) {
  clearTimeout(stopTimer);
  if (await isUp(url)) return;
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
    throw new Error(`I can't reach the local model at ${url}, sir. Check "localUrl" in config.json.`);
  }
  if (!server) {
    startError = null;
    server = spawn(ollamaCommand(), ['serve'], {
      windowsHide: true,
      stdio: 'ignore',
      env: { ...process.env, OLLAMA_HOST: new URL(url).host },
    });
    server.on('error', (err) => {
      startError = err.code === 'ENOENT'
        ? new Error("Ollama isn't installed, sir. LOCAL-MODEL.md, step 1, shows how.")
        : err;
      server = null;
    });
    server.on('exit', () => {
      server = null;
    });
  }
  // It takes a second or two to be ready.
  for (let i = 0; i < 80; i++) {
    if (startError) throw startError;
    if (await isUp(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Ollama didn't start, sir. Try opening it once from the Start menu, then ask again.");
}

// Stop Ollama, if we were the ones who started it. On Windows the model runs
// in a helper process, so we close the whole process tree.
function stopServer() {
  clearTimeout(stopTimer);
  if (!server) return;
  const pid = server.pid;
  server = null;
  if (process.platform === 'win32') execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => {});
  else {
    try {
      process.kill(pid);
    } catch {
      // already gone
    }
  }
}

// Ask the model. `messages` is the chat so far ([{ role, content }]).
// Calls onText(piece) as the answer streams in; resolves to the full text.
async function chat(config, messages, onText, signal) {
  const url = config.localUrl.replace(/\/+$/, '');
  await ensureServer(url);
  try {
    const res = await fetch(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.localModel,
        messages,
        stream: true,
        think: false,          // answer straight away, no long hidden reasoning
        keep_alive: '2m',      // free the model's memory 2 minutes after use
        options: { num_ctx: 8192 }, // room for the dashboard and your notes
      }),
      signal,
    });
    if (res.status === 404) {
      throw new Error(`The local model "${config.localModel}" isn't downloaded yet, sir. In a terminal, run: ollama pull ${config.localModel}`);
    }
    if (!res.ok) throw new Error(`The local model failed (error ${res.status}). ${(await res.text()).slice(0, 200)}`);

    // Ollama sends one small JSON message per line as the answer is written.
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    for await (const chunk of res.body) {
      buffer += decoder.decode(chunk, { stream: true });
      let newline;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        if (msg.error) throw new Error(`The local model failed: ${msg.error}`);
        const piece = (msg.message && msg.message.content) || '';
        if (piece) {
          full += piece;
          onText(piece);
        }
      }
    }
    return full;
  } finally {
    // Done (or failed): stop Ollama after a while, if we started it.
    clearTimeout(stopTimer);
    if (server) stopTimer = setTimeout(stopServer, STOP_AFTER_MS);
  }
}

module.exports = { chat, stopServer };
