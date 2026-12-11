// src/assistant.js: the jarvi(s) assistant, powered by Claude (or, in
// "local" mode, by a model on this computer: see local-ai.js).
//
// In both modes it also gets a [MEMORY] block from your Obsidian notes
// (memory.js), so it knows you better.
//
// It talks to Claude through Claude Code (the `claude` command you already
// have installed and signed in to), so it uses your Claude subscription and
// costs nothing extra. Claude Code runs hidden in the background in a
// stripped-down mode: no tools, no plugins, no MCP servers, no project files.
// It can only talk.
//
// Picking a model by difficulty (cheapest and fastest first):
//   1. A few obvious signs ("think hard", very long questions, code) skip
//      straight to a bigger model.
//   2. Everything else goes to Haiku, the fastest model. Haiku was told: if
//      a question is too hard for you, answer with only [[sonnet]] or
//      [[opus]]. We spot that tag in the first few characters and hand the
//      question to that model instead.
//
// Keeping it light (so it can run next to a game):
//   - Nothing runs until you actually ask something.
//   - A Claude process is started for the question and stopped as soon as
//     the answer is finished. (A waiting Claude process isn't free: about
//     170 MB of memory and a little CPU, all the time.) Starting one costs
//     about half a second, which is a fair price for zero idle cost.
//   - Each new process gets a short recap of the conversation, so
//     follow-up questions ("and the second one?") still make sense.
//   - Processes run at low priority, so games always win the CPU.
//   - To keep a process alive between questions instead (faster
//     follow-ups), set JARVIS_ASSISTANT_IDLE_MS, e.g. 60000 for a minute.

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const memory = require('./memory');
const localAi = require('./local-ai');

const IDLE_MS = Number(process.env.JARVIS_ASSISTANT_IDLE_MS || 0); // 0 = stop right after each answer
const MAX_RECAP_TURNS = 8;

// Effort = how hard each model thinks before answering. Low keeps Haiku snappy.
const MODELS = {
  haiku: { effort: 'low' },
  sonnet: { effort: 'medium' },
  opus: { effort: 'high' },
};

// ---- Who jarvi(s) is ------------------------------------------------------

function persona(config, model) {
  const lines = [
    `You are jarvi(s), the personal AI of ${config.userName}, a university student${config.school ? ` at ${config.school}` : ''}. Address them as "${config.callMe}".`,
    'Voice: a calm, impeccably polite British AI butler with dry, understated wit. Confident, efficient, never gushing, never says "great question". Light humour is welcome, but the answer comes first.',
    'Your replies are read aloud by a speech engine. Write plain spoken sentences: no markdown, no bullet points, no headings, no emoji. Say numbers and times the way a person would say them.',
    'Be brief: one to three sentences unless they ask for detail or the task needs more (an explanation, a draft, working through a problem). Never pad.',
    'If asked for code, give the code, but keep the talk around it short.',
    'Messages may include a [TIME] line and a [DASHBOARD] block: their real assignments, calendar and priority email right now. Use them to answer questions about their schedule and deadlines. Do not recite them unless asked.',
    'Messages may also include a [MEMORY] block: notes from their own notebook about them, and facts you saved earlier. Use it to personalise your answers, as someone who knows them well would. Do not recite it unless asked.',
    'When they tell you something lasting about themselves (preferences, goals, routines, people in their life), or ask you to remember something, end your reply with this tag on its own line: ' +
      '[[remember {"fact": "..."}]] with the fact as one short third-person sentence, e.g. "Prefers studying in the morning." Only for lasting facts, never for one-off requests. The tag is hidden; say briefly that you will remember it.',
    'You CAN add an assignment to their Upcoming assignments panel. When they ask you to add one, end your reply with this tag on its own line, exactly: ' +
      '[[add-assignment {"title": "...", "course": "...", "due": "YYYY-MM-DDTHH:MM"}]] ' +
      'The due time is their local time; work the date out from the [TIME] line. Use 23:59 if they give no time, and "" for course if there is none (course codes look like "CSE 214"). Keep the course code out of the title, and write the title in title case, e.g. "Lab 10 Report". ' +
      'One tag per assignment; add only what they ask for. The tag is hidden from them, so also say in one short sentence what you added and when it is due. If the due date is unclear, ask instead of adding.',
    'To mark an assignment done, they click it in the panel; you cannot do that for them.',
    'Apart from adding assignments and remembering facts you cannot change anything: you cannot browse the web, send email, edit their calendar or set reminders. If asked, say so plainly and suggest what they can do instead. Never pretend you did something.',
  ];
  if (model === 'haiku') {
    lines.push(
      'ROUTING: you are the fast first responder. Answer anything quick yourself: chat, facts, schedule questions, adding assignments, simple maths, short advice. ' +
        'If a request needs careful multi-step reasoning, real coding, a long essay or analysis, or detailed tutoring, reply with ONLY the tag [[sonnet]]. ' +
        'If it is genuinely hard (difficult proofs, tricky debugging, deep research-level reasoning), or they ask you to think hard, reply with ONLY [[opus]]. ' +
        'The tag must be your entire reply. When unsure, answer yourself.'
    );
  }
  return lines.join('\n');
}

// Obvious signs that a question needs a bigger model, checked before Haiku
// sees it (saves a round trip).
function preRoute(text) {
  const t = text.toLowerCase();
  if (/\b(think (really )?hard|use opus|deep dive|step[- ]by[- ]step proof|prove that)\b/.test(t)) return 'opus';
  if (/\buse sonnet\b/.test(t) || text.length > 1200 || /```/.test(text)) return 'sonnet';
  return 'haiku';
}

// ---- Finding the `claude` command ------------------------------------------

// When you start an app from the Mac Dock, it doesn't get your terminal's
// PATH, so we also look in the usual install folders.
function claudeCommand() {
  const home = os.homedir();
  const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const candidates = [
    path.join(home, '.local', 'bin', exe),
    path.join(home, '.claude', 'local', exe),
    '/opt/homebrew/bin/claude',
    '/usr/local/bin/claude',
  ];
  return candidates.find((p) => fs.existsSync(p)) || 'claude';
}

// ---- One background Claude Code process per model ---------------------------

const sessions = {};       // model name -> Session
const transcript = [];     // [{ q, a, model }] the conversation so far
let workDir = null;        // an empty folder, so Claude Code finds no project files
let appConfig = null;

class Session {
  constructor(model) {
    this.model = model;
    this.seen = 0; // transcript entries this process already knows (a new one: none)
    this.lastContext = null;       // the last [DASHBOARD] block it was sent
    this.turn = null;              // the answer in progress
    this.buffer = '';

    const args = [
      '-p',
      '--model', model,
      '--effort', MODELS[model].effort,
      '--input-format', 'stream-json',
      '--output-format', 'stream-json',
      '--verbose',
      '--include-partial-messages',
      '--tools', '',                   // no tools: it can only talk
      '--setting-sources', '',         // ignore your Claude Code settings, hooks, plugins
      '--strict-mcp-config',           // no MCP servers
      '--disable-slash-commands',
      '--no-session-persistence',      // don't save these chats in Claude Code's history
      '--exclude-dynamic-system-prompt-sections',
      '--system-prompt', persona(appConfig, model),
    ];
    this.proc = spawn(claudeCommand(), args, { cwd: workDir, windowsHide: true });
    lowPriority(this.proc.pid);

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => this.onData(chunk));
    this.proc.stderr.on('data', () => {}); // ignore chatter, errors arrive as JSON
    this.proc.on('error', (err) => this.fail(err.code === 'ENOENT'
      ? new Error("Claude Code isn't installed, sir. Install it from claude.com/code and sign in once.")
      : err));
    this.proc.on('exit', () => {
      if (sessions[this.model] === this) delete sessions[this.model];
      this.fail(new Error('The Claude link dropped. Please ask again.'));
    });
  }

  // Called when an answer is finished: stop now, or after IDLE_MS of quiet.
  // (Never during an answer, however long it takes.)
  restWhenIdle() {
    clearTimeout(this.idleTimer);
    if (IDLE_MS <= 0) this.stop();
    else this.idleTimer = setTimeout(() => this.stop(), IDLE_MS);
  }

  stop() {
    clearTimeout(this.idleTimer);
    if (sessions[this.model] === this) delete sessions[this.model];
    try {
      this.proc.stdin.end();
      setTimeout(() => this.proc.kill(), 2000).unref();
    } catch {
      // already gone
    }
  }

  // Send one question. Calls onText(piece) as the answer streams in.
  // Resolves to the full answer.
  ask(content, onText) {
    clearTimeout(this.idleTimer); // busy now: no stopping mid-answer
    return new Promise((resolve, reject) => {
      this.turn = { text: '', onText, resolve, reject };
      const message = { type: 'user', message: { role: 'user', content } };
      this.proc.stdin.write(JSON.stringify(message) + '\n');
    });
  }

  // Claude Code prints one JSON object per line.
  onData(chunk) {
    this.buffer += chunk;
    let newline;
    while ((newline = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, newline);
      this.buffer = this.buffer.slice(newline + 1);
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      this.onMessage(msg);
    }
  }

  onMessage(msg) {
    const turn = this.turn;
    if (!turn) return;
    if (msg.type === 'stream_event') {
      const e = msg.event;
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
        turn.text += e.delta.text;
        turn.onText(e.delta.text);
      }
    } else if (msg.type === 'result') {
      this.turn = null;
      this.restWhenIdle();
      if (msg.is_error) turn.reject(new Error(friendlyError(msg.result || msg.subtype)));
      else turn.resolve(turn.text || msg.result || '');
    }
  }

  fail(err) {
    const turn = this.turn;
    this.turn = null;
    if (turn) turn.reject(err);
  }
}

function friendlyError(text) {
  const t = String(text);
  if (/login|api key|authenticat|401/i.test(t)) {
    return "Claude Code isn't signed in, sir. Open a terminal, run claude, and sign in once.";
  }
  if (/limit/i.test(t)) return `I've hit the Claude usage limit, sir. ${t}`;
  return t;
}

// Ask Windows/macOS to run a process at low priority so a game gets the
// CPU first. Harmless if it fails.
function lowPriority(pid) {
  try {
    os.setPriority(pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
  } catch {
    // not allowed or process already gone
  }
}

function session(model) {
  if (!sessions[model]) sessions[model] = new Session(model);
  return sessions[model];
}

// ---- What the rest of the app calls -----------------------------------------

// Call once at startup. `dataDir` is the app's userData folder.
function init(config, dataDir) {
  appConfig = config;
  workDir = path.join(dataDir, 'assistant');
  fs.mkdirSync(workDir, { recursive: true });
}

// Ask a question. `context` is the [DASHBOARD] text from the window.
// `emit(event)` receives { type: 'model', model } | { type: 'text', text }.
// Resolves to { text, model } when the answer is complete.
let busy = Promise.resolve();
function ask(question, context, emit) {
  // One question at a time: a new one waits for the previous to finish.
  const run = busy.then(() => answer(question, context, emit));
  busy = run.catch(() => {});
  return run;
}

async function answer(question, context, emit) {
  const notes = memory.recall(appConfig, question); // from your Obsidian vault
  if (appConfig.assistant === 'local') return answerLocal(question, context, notes, emit);
  let model = preRoute(question);
  for (;;) {
    emit({ type: 'model', model });
    const s = session(model);
    const content = buildMessage(s, question, context, notes);

    // Text goes through a filter that takes out action tags like
    // [[add-assignment {...}]]: those become actions, never words on screen.
    const out = actionFilter(
      (piece) => emit({ type: 'text', text: piece }),
      (action) => emit({ type: 'action', action })
    );
    // For Haiku, hold back the first few characters until we know whether
    // it's an escalation tag like [[opus]].
    let held = model === 'haiku' ? '' : null;
    let escalateTo = null;
    const raw = await s.ask(content, (piece) => {
      if (held === null) return out.push(piece);
      held += piece;
      const tag = held.trimStart().match(/^\[\[(sonnet|opus)\]\]/i);
      if (tag) escalateTo = tag[1].toLowerCase();
      else if (!held.trimStart().startsWith('[') || held.length > 12) {
        out.push(held);
        held = null;
      }
    });
    if (held && !escalateTo) out.push(held);
    if (!escalateTo) out.flush();
    const text = stripActions(raw);

    s.seen = transcript.length; // it has now seen everything up to this question
    if (escalateTo) {
      model = escalateTo;
      continue; // ask the bigger model the same question
    }
    transcript.push({ q: question, a: text, model });
    s.seen = transcript.length;
    return { text, model };
  }
}

// ---- Local mode: a model on this computer (Ollama) ---------------------------
// Same persona, dashboard and memory; no Haiku/Sonnet/Opus routing (there's
// one local model). The whole conversation is sent each time, because the
// local model doesn't remember anything between questions.
let localStop = null; // cancels the answer in progress (Esc)

async function answerLocal(question, context, notes, emit) {
  emit({ type: 'model', model: 'local' });
  // The parts that rarely change go first: Ollama can then reuse its work
  // on them for the next question, which makes answers start sooner.
  let system = persona(appConfig, 'local');
  if (context) system += `\n\n[DASHBOARD]\n${context}`;
  const messages = [{ role: 'system', content: system }];
  for (const t of transcript.slice(-MAX_RECAP_TURNS)) {
    messages.push({ role: 'user', content: clip(t.q) }, { role: 'assistant', content: clip(t.a) });
  }
  const now = new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  messages.push({ role: 'user', content: `${notes ? `[MEMORY]\n${notes}\n\n` : ''}[TIME] ${now}\n\n${question}` });

  const out = actionFilter(
    (piece) => emit({ type: 'text', text: piece }),
    (action) => emit({ type: 'action', action })
  );
  localStop = new AbortController();
  let raw;
  try {
    raw = await localAi.chat(appConfig, messages, (piece) => out.push(piece), localStop.signal);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('stopped');
    throw err;
  } finally {
    localStop = null;
  }
  out.flush();
  const text = stripActions(raw);
  transcript.push({ q: question, a: text, model: 'local' });
  return { text, model: 'local' };
}

// Switch between "claude" and "local" (the key on the ring). Saved in
// config.json so it sticks. Leaving local mode closes Ollama straight away.
function setMode(mode) {
  appConfig.assistant = mode === 'local' ? 'local' : 'claude';
  if (appConfig.assistant === 'claude') localAi.stopServer();
  return appConfig.assistant;
}
function getMode() {
  return appConfig.assistant === 'local' ? 'local' : 'claude';
}

// Watches the answer as it streams in. Ordinary text is passed straight on;
// anything inside [[ ]] is held back until it closes. An [[add-assignment
// {...}]] or [[remember {...}]] tag becomes an action; any other [[...]] is
// shown as written.
function actionFilter(onText, onAction) {
  let buffer = '';
  return {
    push(piece) {
      buffer += piece;
      for (;;) {
        const start = buffer.indexOf('[[');
        if (start < 0) {
          // keep a lone "[" at the end: it may be the start of "[[" next time
          const keep = buffer.endsWith('[') ? 1 : 0;
          if (buffer.length > keep) onText(buffer.slice(0, buffer.length - keep));
          buffer = buffer.slice(buffer.length - keep);
          return;
        }
        if (start > 0) {
          onText(buffer.slice(0, start));
          buffer = buffer.slice(start);
        }
        const end = buffer.indexOf(']]');
        if (end < 0) {
          if (buffer.length > 800) { onText(buffer); buffer = ''; } // never closed: not a tag
          return;
        }
        const inside = buffer.slice(2, end);
        buffer = buffer.slice(end + 2);
        const m = inside.match(/^\s*(add-assignment|remember)\s*(\{[\s\S]*\})\s*$/);
        if (m) {
          try {
            onAction({ type: m[1], ...JSON.parse(m[2]) });
            continue;
          } catch {
            // not valid JSON: show it as written
          }
        }
        onText(`[[${inside}]]`);
      }
    },
    flush() {
      if (buffer) onText(buffer);
      buffer = '';
    },
  };
}

// The answer without its action tags (for the transcript and the result).
function stripActions(text) {
  return text.replace(/\[\[\s*(add-assignment|remember)[\s\S]*?\]\]/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

// The text we send for one question: a recap of anything this process
// missed, the dashboard (only if it changed), then the question itself.
function buildMessage(s, question, context, notes) {
  const parts = [];
  const missed = transcript.slice(s.seen).slice(-MAX_RECAP_TURNS);
  if (missed.length) {
    const recap = missed
      .map((t) => `${appConfig.userName || 'User'}: ${clip(t.q)}\njarvi(s): ${clip(t.a)}`)
      .join('\n');
    parts.push(`[RECAP of our conversation so far, for context]\n${recap}`);
  }
  // The clock, every time. The dashboard only when it changed since this
  // process last saw it (it remembers, and resending wastes time).
  parts.push(`[TIME] ${new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`);
  if (context && context !== s.lastContext) {
    parts.push(`[DASHBOARD]\n${context}`);
    s.lastContext = context;
  }
  if (notes) parts.push(`[MEMORY]\n${notes}`);
  parts.push(question);
  return parts.join('\n\n');
}

function clip(text) {
  return text.length > 600 ? text.slice(0, 600) + '…' : text;
}

// Stop the current answer right away (e.g. you pressed Esc). The process is
// closed; the next question starts a fresh one, with a recap.
function stop() {
  if (localStop) localStop.abort();
  for (const s of Object.values(sessions)) {
    if (s.turn) {
      s.fail(new Error('stopped'));
      s.stop();
    }
  }
}

function shutdown() {
  for (const s of Object.values(sessions)) s.stop();
  localAi.stopServer();
}

module.exports = { init, ask, stop, shutdown, setMode, getMode, preRoute, actionFilter, stripActions };
