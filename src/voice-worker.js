// src/voice-worker.js: runs the speech engine on a separate thread.
//
// Loading a voice takes a few seconds of heavy work. Doing it here, on a
// "worker thread", keeps the rest of the app (window, data loading) from
// freezing while it happens.

const { parentPort, workerData } = require('worker_threads');
const sherpa = require('sherpa-onnx-node');

const { kind, model, tokens, dataDir, voices, lexicon, speaker, speed } = workerData;

// Piper voices are "vits" models. The Jarvis voice is a "kokoro" model: it
// also needs its table of voices, and a British pronunciation dictionary
// (words it doesn't know are spelled out by espeak, in British English).
// ('en-gb-x-rp' is espeak's name for "received pronunciation" British.)
const kokoro = kind === 'kokoro';
const engine = kokoro
  ? { kokoro: { model, voices, tokens, dataDir, lexicon, lang: 'en-gb-x-rp' } }
  : { vits: { model, tokens, dataDir } };

// The Jarvis voice is a bigger model: it uses 4 CPU threads, only while it
// is actually making speech, so it keeps ahead of the playback.
let tts = null;
try {
  tts = new sherpa.OfflineTts({
    model: { ...engine, numThreads: kokoro ? 4 : 2, provider: 'cpu' },
    maxNumSentences: 3,
  });
  parentPort.postMessage({ type: 'ready' });
} catch (err) {
  parentPort.postMessage({ type: 'error', error: err.message });
}

// Each request: { id, text }. Reply: { id, samples, sampleRate } or { id, error }.
parentPort.on('message', ({ id, text }) => {
  try {
    // enableExternalBuffer: false is required inside Electron, which refuses
    // audio memory owned by the native library ("External buffers are not allowed").
    const audio = tts.generate({ text, sid: speaker, speed, enableExternalBuffer: false });
    let samples = audio.samples;
    // The Jarvis cadence: a measured 240 ms pause after each sentence, so
    // answers sound deliberate rather than rushed.
    if (kokoro) {
      samples = new Float32Array(audio.samples.length + Math.round(audio.sampleRate * 0.24));
      samples.set(audio.samples);
    }
    parentPort.postMessage({ id, samples, sampleRate: audio.sampleRate });
  } catch (err) {
    parentPort.postMessage({ id, error: err.message });
  }
});
