// src/speech-worker.js: runs the speech-to-text engine on a separate thread.
//
// Loading the model and listening to a recording is heavy work. Doing it
// here, on a "worker thread", keeps the rest of the app (window, data
// loading) from freezing while it happens. src/speech.js starts and stops
// this thread.

const { parentPort, workerData } = require('worker_threads');
const sherpa = require('sherpa-onnx-node');

const { encoder, mergedDecoder, tokens } = workerData;

// The model was trained on 16000 samples per second; other rates are
// converted to this first.
const MODEL_RATE = 16000;

// This model gives up (returns nothing) on clips longer than about 9 seconds,
// so longer recordings are cut into pieces of at most this many seconds.
const MAX_SECONDS = 8;

let recognizer = null;
try {
  recognizer = new sherpa.OfflineRecognizer({
    featConfig: { sampleRate: MODEL_RATE, featureDim: 80 },
    modelConfig: {
      moonshine: { encoder, mergedDecoder },
      tokens,
      // 1 thread keeps the CPU free for other programs (like a game). 2
      // threads only saved about 20 ms on a 5 second clip in tests.
      numThreads: 1,
      provider: 'cpu',
      debug: 0,
    },
  });
  parentPort.postMessage({ type: 'ready' });
} catch (err) {
  parentPort.postMessage({ type: 'error', error: err.message });
}

// Converts audio to 16000 samples per second (e.g. from a 48000 microphone).
function toModelRate(samples, sampleRate) {
  if (sampleRate === MODEL_RATE) return samples;
  const resampler = new sherpa.LinearResampler(sampleRate, MODEL_RATE);
  return resampler.flush(samples); // flush = "this is all the audio there is"
}

// Cuts long audio into pieces of at most MAX_SECONDS. Each cut is made at the
// quietest moment in the second half of the piece (a pause between words or
// sentences), so words aren't chopped in half. Cutting mid-word makes the
// model garble the text or repeat itself. Short audio comes back as one piece.
function splitAtPauses(samples) {
  const maxLength = MAX_SECONDS * MODEL_RATE;
  const span = MODEL_RATE / 5;   // measure loudness over 200 ms, about one short pause...
  const step = MODEL_RATE / 50;  // ...trying a new spot every 20 ms
  const pieces = [];
  let start = 0;

  while (samples.length - start > maxLength) {
    let cut = start + maxLength;
    let quietest = Infinity;
    for (let at = start + maxLength / 2; at + span <= start + maxLength; at += step) {
      // "Loudness" of this 200 ms: the sum of the squared sample values.
      let loudness = 0;
      for (let i = at; i < at + span; i++) loudness += samples[i] * samples[i];
      if (loudness < quietest) {
        quietest = loudness;
        cut = at + span / 2; // cut in the middle of the quietest 200 ms
      }
    }
    pieces.push(samples.subarray(start, cut));
    start = cut;
  }
  pieces.push(samples.subarray(start));
  return pieces;
}

// Each request: { id, samples, sampleRate }. Reply: { id, text } or { id, error }.
parentPort.on('message', ({ id, samples, sampleRate }) => {
  try {
    const words = [];
    for (const piece of splitAtPauses(toModelRate(samples, sampleRate))) {
      // A "stream" holds one recording; the recognizer listens to it.
      const stream = recognizer.createStream();
      stream.acceptWaveform({ samples: piece, sampleRate: MODEL_RATE });
      recognizer.decode(stream);
      const text = recognizer.getResult(stream).text.trim();
      if (text) words.push(text);
    }
    parentPort.postMessage({ id, text: words.join(' ') });
  } catch (err) {
    parentPort.postMessage({ id, error: err.message });
  }
});
