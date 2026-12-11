// tools/get-speech-model.js: downloads the speech-to-text model into /models/speech.
//
// Run:   npm run speech-model
//
// The model ("Moonshine tiny", English) is about 30 MB to download and 43 MB
// unpacked, so it isn't kept in git.
// Uses the `tar` command that comes with Windows 10/11 and macOS.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { MODEL_FOLDER, MODEL_FILES } = require('../src/speech');

const URL = `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${MODEL_FOLDER}.tar.bz2`;
const dir = path.join(__dirname, '..', 'models', 'speech');
fs.mkdirSync(dir, { recursive: true });

(async () => {
  const modelDir = path.join(dir, MODEL_FOLDER);
  const allThere = Object.values(MODEL_FILES).every((file) => fs.existsSync(path.join(modelDir, file)));
  if (allThere) {
    console.log('speech model: already downloaded');
    return;
  }

  // Everything happens in a temporary folder first. The model only moves into
  // its real place once it's fully downloaded and unpacked: a half-unpacked
  // model file would crash the whole app when it loads.
  const temp = path.join(dir, 'unpacking');
  fs.rmSync(temp, { recursive: true, force: true }); // leftovers of an earlier failed try
  fs.mkdirSync(temp);

  const archive = `${MODEL_FOLDER}.tar.bz2`;
  console.log('speech model: downloading (about 30 MB)...');
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  fs.writeFileSync(path.join(temp, archive), Buffer.from(await res.arrayBuffer()));

  console.log('speech model: unpacking...');
  // tar runs inside the folder and gets just the file name, because some
  // versions of tar (e.g. the one in Git Bash) misread "C:\..." paths.
  execFileSync('tar', ['xjf', archive], { cwd: temp });
  // The download also has some example recordings the app doesn't need.
  fs.rmSync(path.join(temp, MODEL_FOLDER, 'test_wavs'), { recursive: true, force: true });

  // Move the finished model into place (replacing any broken copy) and tidy up.
  fs.rmSync(modelDir, { recursive: true, force: true });
  fs.renameSync(path.join(temp, MODEL_FOLDER), modelDir);
  fs.rmSync(temp, { recursive: true, force: true });
  console.log('speech model: done');
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
