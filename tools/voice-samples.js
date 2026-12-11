// tools/voice-samples.js: makes a short .wav sample with every installed voice,
// so you can listen and pick your favorite.
//
// Run:   node tools/voice-samples.js
// Then open the files in voices/samples/ (double-click to play).
// Put the name of the one you like in config.json as "voice" (see README).

const path = require('path');
const fs = require('fs');
const sherpa = require('sherpa-onnx-node');
const { VOICES } = require('../src/voice');

const text = 'Good evening, sir. You have three assignments due this week and five priority messages.';
const outDir = path.join(__dirname, '..', 'voices', 'samples');
fs.mkdirSync(outDir, { recursive: true });

// The three Jarvis voices share one model, so it's loaded only once.
const loaded = {};

for (const [name, v] of Object.entries(VOICES)) {
  const dir = path.join(__dirname, '..', 'voices', v.folder);
  if (!fs.existsSync(dir)) {
    console.log(`skip ${name} (not downloaded)`);
    continue;
  }
  const engine = v.kind === 'kokoro'
    ? { kokoro: {
        model: path.join(dir, v.file), voices: path.join(dir, 'voices.bin'), tokens: path.join(dir, 'tokens.txt'),
        dataDir: path.join(dir, 'espeak-ng-data'), lexicon: path.join(dir, 'lexicon-gb-en.txt'), lang: 'en-gb-x-rp',
      } }
    : { vits: { model: path.join(dir, v.file), tokens: path.join(dir, 'tokens.txt'), dataDir: path.join(dir, 'espeak-ng-data') } };
  const tts = loaded[v.folder] || (loaded[v.folder] = new sherpa.OfflineTts({
    model: { ...engine, numThreads: v.kind === 'kokoro' ? 4 : 2, provider: 'cpu' },
    maxNumSentences: 1,
  }));
  const audio = tts.generate({ text, sid: v.speaker || 0, speed: v.speed || 1 });
  const file = path.join(outDir, `${name}.wav`);
  sherpa.writeWave(file, { samples: audio.samples, sampleRate: audio.sampleRate });
  console.log(`wrote ${file}`);
}
