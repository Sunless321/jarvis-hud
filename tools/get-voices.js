// tools/get-voices.js: downloads the neural voice models into /voices.
//
// Run:   npm run voices            (downloads the default voice, "jarvis")
//        npm run voices -- all     (downloads every choice)
//
// The models are big (about 90 to 160 MB each), so they aren't kept in git.
// Uses the `tar` command that comes with Windows 10/11 and macOS.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { VOICES } = require('../src/voice');

const BASE = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/';
const dir = path.join(__dirname, '..', 'voices');
fs.mkdirSync(dir, { recursive: true });

const wanted = process.argv[2] === 'all' ? Object.keys(VOICES) : ['jarvis'];

// Download a file (unless it's already there from an earlier try).
async function download(url, file) {
  if (fs.existsSync(file)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status} for ${url}`);
  fs.writeFileSync(file + '.part', Buffer.from(await res.arrayBuffer()));
  fs.renameSync(file + '.part', file);
}

// ---- Piper voices (southern-male, alan, obadiah): one archive each ----------
async function getPiper(folder) {
  const archive = path.join(dir, `${folder}.tar.bz2`);
  await download(BASE + `${folder}.tar.bz2`, archive);
  execFileSync('tar', ['xjf', path.basename(archive)], { cwd: dir }); // plain name: works with any tar
  fs.unlinkSync(archive);
}

// ---- The JARVIS voice ---------------------------------------------------------
// It's "Jarvis LVM" (huggingface.co/broduer/Jarvis, Apache-2.0): the Kokoro
// voice model plus three "style vectors" that set a deep British butler
// timbre. (It is not a clone of any actor's voice.) We use:
//   1. the Kokoro model packaged for sherpa-onnx (the engine we already use).
//      The full-size one: the smaller "int8" one sounds the same but is about
//      3 times slower on a PC, too slow to talk in real time.
//   2. the three Jarvis style vectors, written into that package's voice
//      table in place of its first three voices (American voices we don't
//      use), so jarvis = speaker 0, jarvis-classic = 1, jarvis-deep = 2.
const KOKORO = 'kokoro-multi-lang-v1_0';
const JARVIS_HF = 'https://huggingface.co/broduer/Jarvis/resolve/main/';
const PRESETS = ['jarvis-prime', 'jarvis-classic', 'jarvis-deep'];
const STYLE_FLOATS = 510 * 256; // one style vector: 510 rows of 256 numbers

async function getJarvis(folder) {
  const archive = path.join(dir, `${KOKORO}.tar.bz2`);
  console.log('  (about 350 MB, a few minutes)');
  await download(BASE + `${KOKORO}.tar.bz2`, archive);
  execFileSync('tar', ['xjf', path.basename(archive)], { cwd: dir }); // plain name: works with any tar
  const unpacked = path.join(dir, KOKORO);

  // Keep only what English needs (the rest is for Chinese). Build it in a
  // temporary folder and rename it at the end, so a failed download never
  // leaves a half-made voice behind.
  const out = path.join(dir, `${folder}-unpacking`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const name of ['model.onnx', 'voices.bin', 'tokens.txt', 'lexicon-gb-en.txt', 'espeak-ng-data']) {
    fs.renameSync(path.join(unpacked, name), path.join(out, name));
  }
  fs.renameSync(path.join(unpacked, 'LICENSE'), path.join(out, 'LICENSE-kokoro.txt'));

  // Write the three Jarvis style vectors into the voice table.
  const table = fs.readFileSync(path.join(out, 'voices.bin'));
  for (let slot = 0; slot < PRESETS.length; slot++) {
    const npy = path.join(out, `${PRESETS[slot]}.npy`);
    await download(`${JARVIS_HF}voices/${PRESETS[slot]}.npy`, npy);
    const floats = readNpy(fs.readFileSync(npy));
    Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength).copy(table, slot * STYLE_FLOATS * 4);
    fs.unlinkSync(npy);
  }
  fs.writeFileSync(path.join(out, 'voices.bin'), table);
  await download(`${JARVIS_HF}LICENSE`, path.join(out, 'LICENSE-jarvis-lvm.txt'));
  await download(`${JARVIS_HF}NOTICE`, path.join(out, 'NOTICE-jarvis-lvm.txt'));

  fs.rmSync(unpacked, { recursive: true, force: true });
  fs.unlinkSync(archive);
  fs.renameSync(out, path.join(dir, folder));
}

// A .npy file is a short text header followed by the raw numbers. Check it
// holds exactly one style vector of 32-bit floats, and return the numbers.
function readNpy(buf) {
  const headerLen = buf.readUInt16LE(8);
  const header = buf.toString('latin1', 10, 10 + headerLen);
  if (!header.includes("'<f4'") || !/\(510,\s*1,\s*256\)/.test(header)) {
    throw new Error('A Jarvis style file has an unexpected shape; not using it.');
  }
  const start = 10 + headerLen;
  return new Float32Array(buf.buffer.slice(buf.byteOffset + start, buf.byteOffset + start + STYLE_FLOATS * 4));
}

(async () => {
  for (const name of wanted) {
    const { folder, kind } = VOICES[name];
    if (fs.existsSync(path.join(dir, folder))) {
      console.log(`${name}: already downloaded`);
      continue;
    }
    console.log(`${name}: downloading...`);
    if (kind === 'kokoro') await getJarvis(folder);
    else await getPiper(folder);
    console.log(`${name}: done`);
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
