// src/config.js: reads and writes your settings file, config.json.
//
// The file lives in Electron's "userData" folder, which is a private folder
// for this app on your computer:
//   Windows: C:\Users\<you>\AppData\Roaming\jarvi(s)\config.json
//   Mac:     ~/Library/Application Support/jarvi(s)/config.json
// It's created with the defaults below the first time the app starts.
// You can edit it with any text editor; restart the app to apply changes.

const { app } = require('electron');
const fs = require('fs');
const path = require('path');

// Old default values that have since been improved (see ensure() below).
const RETIRED_DEFAULTS = {
  emailKeywords: [['grade', 'graded', 'score', 'feedback', 'announcement', 'posted', 'exam',
      'midterm', 'final', 'quiz', 'due', 'deadline', 'extended', 'extension', 'cancelled', 'canceled']],
};

const DEFAULTS = {
  // Your name, and what jarvi(s) calls you in the greeting.
  userName: 'there',
  callMe: 'sir',
  // Your school's name (optional), so the assistant knows, e.g. "State University".
  school: '',

  // Which neural voice to speak with: "jarvis" (deep British butler),
  // "jarvis-classic" (brighter), "jarvis-deep", or the older "southern-male",
  // "alan" or "obadiah". Run `npm run voice-samples` to hear them.
  voice: 'jarvis',

  // How often the dashboard refreshes on its own.
  refreshMinutes: 10,

  // ---- The assistant's brain ----
  // "claude": Claude, through Claude Code (your subscription).
  // "local": a model running on this computer, through Ollama (see
  //   LOCAL-MODEL.md). Ollama only starts while you use it in this mode.
  // You can also switch with the Claude/Local key on the ring.
  assistant: 'claude',
  localModel: 'qwen2.5:7b',               // any model from `ollama list`
  localUrl: 'http://127.0.0.1:11434',     // where Ollama listens

  // ---- Memory (your Obsidian vault) ----
  // A folder of notes JARVI(S) reads to know you better, in both modes.
  // "" = use the vault Obsidian has open. See README, "Memory".
  memoryVault: '',

  // Stage 4: your Brightspace calendar subscription link (see README).
  brightspaceIcalUrl: '',

  // How many days ahead to look.
  assignmentDays: 14,
  calendarDays: 7,

  // ---- Priority mail (stage 3) ----
  // jarvi(s) searches your last `emailDays` days of mail with `emailQuery`
  // (written exactly like a search in Gmail's search box), gives each email
  // points using `emailScoring`, and shows the `emailCount` best ones.
  emailDays: 7,
  emailCount: 8,
  emailQuery:
    // Put your school's email domain first, like 'from:(myschool.edu OR brightspace) OR subject:('
    'from:(edu OR brightspace) OR subject:(' +
    'grade OR graded OR regrade OR exam OR midterm OR quiz OR deadline OR due OR overdue OR assignment OR homework ' +
    'OR announcement OR posted OR cancelled OR canceled OR rescheduled OR postponed OR "office hours" ' +
    'OR "action required" OR urgent OR mandatory OR reminder OR registration OR waitlist OR "financial aid" ' +
    'OR tuition OR scholarship OR advisor OR advising OR internship OR interview OR housing)',
  // Senders from these domains count as "school" (subdomains too, like
  // cs.myschool.edu). Put your school's domain here, e.g. ['myschool.edu'].
  schoolDomains: [],
  // Words that make an email more important.
  emailKeywords: [
    // grades and feedback
    'grade', 'graded', 'grades', 'score', 'feedback', 'regrade', 'curve',
    // exams
    'exam', 'midterm', 'final', 'quiz', 'makeup', 'make-up',
    // coursework and deadlines
    'assignment', 'homework', 'problem set', 'lab', 'submission', 'due', 'deadline',
    'overdue', 'late', 'extended', 'extension', 'syllabus',
    // class changes
    'cancelled', 'canceled', 'rescheduled', 'postponed', 'room change', 'office hours',
    'attendance', 'absence',
    // announcements and things you must act on
    'announcement', 'posted', 'action required', 'urgent', 'mandatory', 'required',
    'reminder', 'last day',
    // registration and money
    'registration', 'enrollment', 'waitlist', 'add/drop', 'withdraw', 'withdrawal',
    'hold', 'solar', 'financial aid', 'tuition', 'billing', 'scholarship',
    // advising, jobs and housing
    'advisor', 'advising', 'appointment', 'internship', 'interview', 'job offer', 'housing',
  ],
  // Points per rule. An email needs more than 0 points to be shown.
  emailScoring: {
    schoolSender: 5,        // the sender is from one of schoolDomains
    keywordInSubject: 3,    // for each keyword in the subject line
    keywordInSnippet: 1,    // for each other keyword in the preview text
    unread: 1,              // you haven't opened it yet
    important: 1,           // Gmail marked it as important
    promotionsOrSocial: -6, // it's in Gmail's Promotions or Social tab
    newsletter: -4,         // it's a mailing list (has an "unsubscribe" link)
  },
};

// Change one setting and save the file (keeps everything else as it is).
function update(key, value) {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch {
    // unreadable or missing: start from an empty file
  }
  saved[key] = value;
  fs.writeFileSync(configPath(), JSON.stringify(saved, null, 2));
}

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

// Create config.json with the defaults if it doesn't exist yet.
function ensure() {
  const file = configPath();
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(DEFAULTS, null, 2));
    return;
  }
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return; // unreadable: read() will explain and use the defaults
  }
  let changed = false;
  // Stage 1 had a "demoMode" setting. It's not used any more, so tidy it
  // out of your file to avoid confusion.
  if ('demoMode' in saved) {
    delete saved.demoMode;
    changed = true;
  }
  // Settings we improved later: if your file still has the OLD default
  // (you never changed it), it gets the new one. Values you edited stay.
  for (const [key, oldValues] of Object.entries(RETIRED_DEFAULTS)) {
    if (key in saved && oldValues.some((old) => JSON.stringify(old) === JSON.stringify(saved[key]))) {
      saved[key] = DEFAULTS[key];
      changed = true;
    }
  }
  // Settings added in later stages get written into your file, so you can
  // see and edit them. Your own values are never changed.
  for (const key of Object.keys(DEFAULTS)) {
    if (!(key in saved)) {
      saved[key] = DEFAULTS[key];
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(file, JSON.stringify(saved, null, 2));
}

// Read the settings. Any setting missing from the file falls back to the
// default, so an old config.json keeps working when new settings are added.
function read() {
  try {
    const saved = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    return {
      ...DEFAULTS,
      ...saved,
      // if you only changed some of the points, keep the defaults for the rest
      emailScoring: { ...DEFAULTS.emailScoring, ...saved.emailScoring },
    };
  } catch (err) {
    console.error('Could not read config.json, using defaults:', err.message);
    return { ...DEFAULTS };
  }
}

module.exports = { ensure, read, update, configPath, DEFAULTS };
