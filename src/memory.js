// src/memory.js: JARVI(S)'s memory, kept in your Obsidian vault.
//
// An Obsidian "vault" is just a folder of Markdown notes (.md files), so
// JARVI(S) can read it directly. With every question (in Claude mode and in
// local mode) it adds a short [MEMORY] block made of:
//   1. "About me.md": whatever you wrote there about yourself
//   2. "JARVI(S) memory.md": facts it saved when you told it something
//      worth remembering ("remember that I work Tuesdays")
//   3. up to 3 other notes that share words with your question
//      (ask about "calculus" and your MAT 101 notes come along)
//
// It only reads when you ask something, so it costs nothing while idle.
// The only file it ever changes is "JARVI(S) memory.md" (it adds lines).
//
// Privacy: in Claude mode, the [MEMORY] block goes to Anthropic with your
// question, like the dashboard summary does. In local mode nothing leaves
// your computer. Keep anything private out of the vault, or out of notes
// whose words you'd ask about.

const fs = require('fs');
const os = require('os');
const path = require('path');

const ABOUT = 'About me.md';
const SAVED = 'JARVI(S) memory.md';
const MAX_NOTES = 3000;          // stop looking after this many notes
const MAX_NOTE_BYTES = 200000;   // skip giant notes (200 KB)
const MAX_BLOCK = 6000;          // the whole [MEMORY] block, in characters

// Which folder is the vault? config.json's "memoryVault", or else the vault
// Obsidian has open (Obsidian lists its vaults in obsidian.json).
function vaultDir(config) {
  if (config.memoryVault) return config.memoryVault;
  const appData = process.env.APPDATA || path.join(os.homedir(), 'Library', 'Application Support');
  try {
    const list = JSON.parse(fs.readFileSync(path.join(appData, 'obsidian', 'obsidian.json'), 'utf8')).vaults || {};
    const vaults = Object.values(list).sort((a, b) => (b.open ? 1 : 0) - (a.open ? 1 : 0) || (b.ts || 0) - (a.ts || 0));
    return vaults.length ? vaults[0].path : '';
  } catch {
    return ''; // Obsidian isn't installed: no memory
  }
}

// If the vault folder doesn't exist yet, make it, with a starter note.
function ensureVault(dir) {
  if (fs.existsSync(dir)) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, ABOUT), [
    '# About me',
    '',
    'JARVI(S) reads this note before every answer. Write anything that helps it know you.',
    '',
    '- Name, year, major:',
    '- Classes this semester:',
    '- How I like answers (short? detailed? examples?):',
    '- Goals this semester:',
    '- Routines (gym, work, sleep):',
    '- Things I find hard / want help with:',
    '',
  ].join('\n'));
}

// ---- Reading notes -------------------------------------------------------------

const cache = new Map(); // file path -> { mtimeMs, text } (re-read only when changed)

// Every note in the vault, skipping hidden folders like .obsidian and .trash.
function listNotes(dir) {
  const found = [];
  const walk = (folder) => {
    let entries;
    try {
      entries = fs.readdirSync(folder, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (found.length >= MAX_NOTES || e.name.startsWith('.')) continue;
      const full = path.join(folder, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.toLowerCase().endsWith('.md')) found.push(full);
    }
  };
  walk(dir);
  return found;
}

function readNote(file) {
  try {
    const { mtimeMs, size } = fs.statSync(file);
    if (size > MAX_NOTE_BYTES) return '';
    const hit = cache.get(file);
    if (hit && hit.mtimeMs === mtimeMs) return hit.text;
    const text = fs.readFileSync(file, 'utf8');
    cache.set(file, { mtimeMs, text });
    return text;
  } catch {
    return '';
  }
}

// Words worth searching for: 3+ letters, minus very common ones.
const COMMON = new Set(('the and for you your are with that this what when where which who how why can could would should ' +
  'will was were has have had not but all any about from into out get got does did done just like make me my mine our ' +
  'they them their there then than too very also some more most much many tell give show need want know think please ' +
  'today tomorrow tonight week jarvis jarvi sir').split(' '));
function words(text) {
  return [...new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9'-]{2,}/g) || []).filter((w) => !COMMON.has(w)))];
}

// A piece of a note around the first place a search word appears.
function excerpt(text, terms, length = 700) {
  const lower = text.toLowerCase();
  let at = -1;
  for (const t of terms) {
    const i = lower.indexOf(t);
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  const start = Math.max(0, at - 150);
  const piece = text.slice(start, start + length).trim();
  return (start > 0 ? '…' : '') + piece + (start + length < text.length ? '…' : '');
}

// ---- What the assistant uses ------------------------------------------------------

// The [MEMORY] text for one question ('' if there's no vault).
function recall(config, question) {
  const dir = vaultDir(config);
  if (!dir) return '';
  try {
    ensureVault(dir);
  } catch {
    return '';
  }
  const parts = [];
  const about = readNote(path.join(dir, ABOUT)).trim();
  if (about) parts.push(`From their note "About me":\n${about.slice(0, 2500)}`);
  const saved = readNote(path.join(dir, SAVED)).trim();
  if (saved) parts.push(`Facts you saved earlier ("${SAVED}"):\n${saved.split('\n').slice(-40).join('\n')}`);

  // Find the notes that share the most words with the question.
  const terms = words(question);
  if (terms.length) {
    const scored = [];
    for (const file of listNotes(dir)) {
      const name = path.basename(file);
      if (name === ABOUT || name === SAVED) continue;
      const title = name.slice(0, -3).toLowerCase();
      const text = readNote(file);
      const lower = text.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (title.includes(t)) score += 4;
        let n = 0;
        for (let i = lower.indexOf(t); i >= 0 && n < 5; i = lower.indexOf(t, i + t.length)) n++;
        score += n;
      }
      if (score >= 2) scored.push({ name: name.slice(0, -3), text, score });
    }
    scored.sort((a, b) => b.score - a.score);
    for (const note of scored.slice(0, 3)) {
      parts.push(`From their note "${note.name}":\n${excerpt(note.text, terms)}`);
    }
  }
  return parts.join('\n\n').slice(0, MAX_BLOCK);
}

// Save one fact to "JARVI(S) memory.md" (a new line at the end).
function remember(config, fact) {
  const dir = vaultDir(config);
  if (!dir) throw new Error('there is no Obsidian vault to save it in');
  ensureVault(dir);
  fact = String(fact || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!fact) throw new Error('it was empty');
  const file = path.join(dir, SAVED);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, '# JARVI(S) memory\n\nThings JARVI(S) was asked to remember. Edit or delete any line.\n\n');
  }
  const day = new Date().toISOString().slice(0, 10);
  fs.appendFileSync(file, `- ${day}: ${fact}\n`);
  return fact;
}

module.exports = { recall, remember, vaultDir };
