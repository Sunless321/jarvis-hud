// src/voice.js: turns text into speech with an offline neural voice.
//
// It uses sherpa-onnx (an offline speech engine) with British-English voice
// models stored in the /voices folder: "Jarvis LVM" (a Kokoro model tuned
// to a deep British butler voice, the default) or one of three "Piper"
// voices. Nothing is sent to the internet. If a voice isn't downloaded, the app falls back to the computer's
// built-in voice (see renderer/sound.js).
//
// Which voice to use is set by "voice" in config.json. Choices are listed
// below. To hear them all: `node tools/voice-samples.js`.

const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');

// Each entry: folder inside /voices, model file, and for multi-speaker
// models which speaker to use. `speed` below 1 talks a bit slower.
// `kind: 'kokoro'` marks the Jarvis voices (a different kind of model).
const VOICES = {
  // Jarvis LVM (huggingface.co/broduer/Jarvis): three presets of one model.
  jarvis: { kind: 'kokoro', folder: 'kokoro-jarvis', file: 'model.onnx', speaker: 0, speed: 0.95 },
  'jarvis-classic': { kind: 'kokoro', folder: 'kokoro-jarvis', file: 'model.onnx', speaker: 1, speed: 0.95 },
  'jarvis-deep': { kind: 'kokoro', folder: 'kokoro-jarvis', file: 'model.onnx', speaker: 2, speed: 0.95 },
  'southern-male': {
    folder: 'vits-piper-en_GB-southern_english_male-medium',
    file: 'en_GB-southern_english_male-medium.onnx',
    speed: 0.95,
  },
  alan: {
    folder: 'vits-piper-en_GB-alan-medium',
    file: 'en_GB-alan-medium.onnx',
    speed: 0.95,
  },
  obadiah: {
    folder: 'vits-piper-en_GB-semaine-medium',
    file: 'en_GB-semaine-medium.onnx',
    speaker: 2,
    speed: 1.0,
  },
};

// When the app is packaged (stage 5) the voices live next to the app's
// resources; while developing they're in the project folder.
function voicesDir() {
  const { app } = require('electron');
  return app.isPackaged ? path.join(process.resourcesPath, 'voices') : path.join(__dirname, '..', 'voices');
}

let worker = null; // the background thread running the speech engine
let ready = null;  // a promise that resolves to true once the voice is loaded
let nextId = 1;
const waiting = new Map(); // request id -> function to call with the reply

// After this long without speaking, the voice is unloaded to free its memory
// (about 250 MB). It's loaded again (about 3 seconds) as soon as you click
// into the command bar or hold the talk key, so it's ready by the time
// there's something to say.
const IDLE_MS = Number(process.env.JARVIS_VOICE_IDLE_MS || 30 * 1000);
let idleTimer = null;
function restartIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!worker || waiting.size) return restartIdleTimer();
    worker.terminate();
    worker = null;
    ready = null;
  }, IDLE_MS);
}

// Start loading the voice in the background. Safe to call more than once.
function warmUp(name) {
  if (ready) return ready;
  const v = VOICES[name];
  const dir = v && path.join(voicesDir(), v.folder);
  if (!v || !fs.existsSync(path.join(dir, v.file))) {
    console.warn(`Voice "${name}" is not downloaded; using the built-in voice.`);
    ready = Promise.resolve(false);
    return ready;
  }

  worker = new Worker(path.join(__dirname, 'voice-worker.js'), {
    workerData: {
      kind: v.kind || 'piper',
      model: path.join(dir, v.file),
      tokens: path.join(dir, 'tokens.txt'),
      dataDir: path.join(dir, 'espeak-ng-data'),
      // only the Jarvis (Kokoro) voices use these two
      voices: path.join(dir, 'voices.bin'),
      lexicon: path.join(dir, 'lexicon-gb-en.txt'),
      speaker: v.speaker || 0,
      speed: v.speed || 1,
    },
  });

  ready = new Promise((resolve) => {
    worker.on('message', (msg) => {
      if (msg.type === 'ready') {
        restartIdleTimer();
        return resolve(true);
      }
      if (msg.type === 'error') {
        console.warn('Voice failed to load:', msg.error);
        return resolve(false);
      }
      const reply = waiting.get(msg.id);
      if (reply) {
        waiting.delete(msg.id);
        reply(msg.error ? null : { samples: msg.samples, sampleRate: msg.sampleRate });
      }
    });
    worker.on('error', (err) => {
      console.warn('Voice worker crashed:', err.message);
      resolve(false);
      for (const reply of waiting.values()) reply(null);
      waiting.clear();
    });
  });
  return ready;
}

// Returns { samples: Float32Array, sampleRate } or null if unavailable.
async function synthesize(text, name) {
  if (!(await warmUp(name))) return null;
  restartIdleTimer();
  return new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    worker.postMessage({ id, text });
  });
}

module.exports = { VOICES, warmUp, synthesize };
