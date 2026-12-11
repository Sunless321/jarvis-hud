// src/speech.js: turns your voice into text (push-to-talk), fully offline.
//
// It uses sherpa-onnx (the same offline speech engine as src/voice.js) with
// the small English "Moonshine tiny" model stored in the /models/speech
// folder. Nothing is sent to the internet.
//
// How the app uses it:
//   1. Push-to-talk key goes DOWN: call warmUp(). The model starts loading in
//      the background while you talk (it takes under a second).
//   2. Key comes UP: call transcribe(samples, sampleRate) with the recorded
//      audio. You get back the words as text.
//   3. After 2 minutes without use the model is unloaded, so its memory
//      (about 100 MB) goes back to the computer, e.g. for a game. The next
//      warmUp() or transcribe() simply loads it again.
//
// Download the model once with:   npm run speech-model

const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');

// The model: the folder name inside /models/speech (also the name of the
// file to download, see tools/get-speech-model.js) and the files it needs.
const MODEL_FOLDER = 'sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27';
const MODEL_FILES = {
  encoder: 'encoder_model.ort',
  mergedDecoder: 'decoder_model_merged.ort',
  tokens: 'tokens.txt',
};

// How long the model may sit unused before it is unloaded, in milliseconds.
// Normally 30 seconds; the JARVIS_SPEECH_IDLE_MS environment variable can
// change it (handy for testing).
const IDLE_MS = Number(process.env.JARVIS_SPEECH_IDLE_MS) || 30 * 1000;

// Recordings shorter than this (in seconds) can't hold a word, e.g. an
// accidental tap of the key. We return '' for them without using the model.
const MIN_SECONDS = 0.25;

// When the app is packaged (stage 5) the models live next to the app's
// resources; while developing (or in plain Node) they're in the project folder.
function modelDir() {
  // process.versions.electron is only set when running inside Electron.
  const packaged = process.versions.electron && require('electron').app.isPackaged;
  const base = packaged ? path.join(process.resourcesPath, 'models') : path.join(__dirname, '..', 'models');
  return path.join(base, 'speech', MODEL_FOLDER);
}

let worker = null;    // the background thread holding the model (null = not loaded)
let ready = null;     // a promise that resolves once the model is loaded
let idleTimer = null; // the countdown to unloading the model
let nextId = 1;
const waiting = new Map(); // request id -> { worker, resolve, reject } of the caller

// Load the model on a background thread, if it isn't already.
// Returns a promise that resolves when it's loaded, or rejects with an Error.
function load() {
  if (ready) return ready;

  const dir = modelDir();
  const missing = Object.values(MODEL_FILES).filter((file) => !fs.existsSync(path.join(dir, file)));
  if (missing.length > 0) {
    return Promise.reject(new Error(
      `The speech-to-text model is not downloaded (looked in ${dir}). ` +
      'Download it once with:  npm run speech-model'
    ));
  }

  const w = new Worker(path.join(__dirname, 'speech-worker.js'), {
    workerData: {
      encoder: path.join(dir, MODEL_FILES.encoder),
      mergedDecoder: path.join(dir, MODEL_FILES.mergedDecoder),
      tokens: path.join(dir, MODEL_FILES.tokens),
    },
  });
  worker = w;

  ready = new Promise((resolve, reject) => {
    w.on('message', (msg) => {
      if (msg.type === 'ready') return resolve();
      if (msg.type === 'error') return reject(new Error('The speech model failed to load: ' + msg.error));
      // Otherwise it's the answer to one transcribe() request.
      const caller = waiting.get(msg.id);
      if (!caller) return;
      waiting.delete(msg.id);
      if (msg.error) caller.reject(new Error('Speech recognition failed: ' + msg.error));
      else caller.resolve(msg.text);
    });

    // The thread crashed. ('exit' below then runs as well.)
    w.on('error', (err) => {
      console.warn('Speech worker crashed:', err.message);
      reject(new Error('The speech worker crashed: ' + err.message));
    });

    // The thread stopped: unloaded on purpose, or after a crash. Anyone still
    // waiting for an answer gets an error instead of waiting forever.
    w.on('exit', () => {
      reject(new Error('The speech worker stopped before the model loaded.'));
      for (const [id, caller] of waiting) {
        if (caller.worker !== w) continue; // belongs to a newer thread
        waiting.delete(id);
        caller.reject(new Error('The speech worker stopped.'));
      }
      if (worker === w) {
        // Forget it, so the next call starts a fresh one.
        worker = null;
        ready = null;
      }
    });
  });

  // If loading fails, stop the thread so the next call tries again from scratch.
  ready.catch(() => {
    if (worker === w) unload();
  });
  return ready;
}

// Restart the 2-minute countdown. Called on every use.
function restartIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    // Still in the middle of a transcription? Check again later.
    if (waiting.size > 0) return restartIdleTimer();
    unload();
  }, IDLE_MS);
}

// Stop the background thread and free the model's memory. After this the app
// does no speech work at all until the next warmUp() or transcribe().
function unload() {
  clearTimeout(idleTimer);
  idleTimer = null;
  if (!worker) return;
  worker.terminate();
  worker = null;
  ready = null;
}

// Start loading the model in the background. Safe to call more than once.
// Returns a promise that resolves to true once the model is loaded, or false
// if it can't be (transcribe() then explains why). It never throws.
function warmUp() {
  return load().then(
    () => {
      restartIdleTimer();
      return true;
    },
    () => false
  );
}

// Turns recorded speech into text.
//   samples:    Float32Array of mono audio, values between -1 and 1
//   sampleRate: samples per second, e.g. 16000 (best) or 48000
// Returns a promise for the text ('' if nothing was said). It rejects with an
// Error whose message says what went wrong, e.g. the model isn't downloaded.
async function transcribe(samples, sampleRate = 16000) {
  if (!(samples instanceof Float32Array)) samples = Float32Array.from(samples || []);
  if (!(sampleRate > 0)) throw new Error('transcribe(): sampleRate must be a positive number, e.g. 16000');
  if (samples.length < sampleRate * MIN_SECONDS) return '';

  await load();
  restartIdleTimer(); // so the model isn't unloaded while it's listening
  const text = await new Promise((resolve, reject) => {
    if (!worker) return reject(new Error('The speech model was unloaded before it could listen.'));
    const id = nextId++;
    waiting.set(id, { worker, resolve, reject });
    worker.postMessage({ id, samples, sampleRate });
  });
  restartIdleTimer(); // the 2 minutes count from the end of the last use
  return text;
}

module.exports = { MODEL_FOLDER, MODEL_FILES, warmUp, transcribe, unload };
