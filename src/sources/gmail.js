// src/sources/gmail.js: the "Priority mail" panel. Read-only.
//
// No AI here, just rules you can edit in config.json:
//   1. Search the last `emailDays` days of mail with `emailQuery` (the same
//      search you could type into Gmail's search box).
//   2. Give each email points (see `emailScoring`): school senders and
//      words like "grade" or "exam" add points; Promotions, Social and
//      newsletters take points away.
//   3. Show the `emailCount` emails with the most points, from all your
//      linked Google accounts together.
// Clicking one opens it in Gmail in your web browser.

const { gmail } = require('@googleapis/gmail');
const googleAuth = require('../google-auth');

// How many search results to score per account. A busy school inbox can
// have 40+ matches in a week, so look at up to 100.
const MAX_CANDIDATES = 100;
// How many to fetch at the same time. Gmail limits how fast one account can
// ask, so we fetch in groups of 25 instead of all 100 at once.
const BATCH = 25;

// Labels shown under an email, from the first keyword group it matches.
// The first two groups that match are shown, so the order is the priority.
const TAG_GROUPS = [
  ['ACTION', ['action required', 'urgent', 'mandatory', 'required', 'overdue', 'last day']],
  ['GRADE', ['grade', 'graded', 'grades', 'score', 'regrade', 'curve']],
  ['EXAM', ['exam', 'midterm', 'final', 'quiz', 'makeup', 'make-up']],
  ['CANCELLED', ['cancelled', 'canceled']],
  ['CHANGED', ['rescheduled', 'postponed', 'room change']],
  ['DEADLINE', ['due', 'deadline', 'late', 'extended', 'extension']],
  ['COURSEWORK', ['assignment', 'homework', 'problem set', 'lab', 'submission', 'syllabus']],
  ['REGISTRATION', ['registration', 'enrollment', 'waitlist', 'add/drop', 'withdraw', 'withdrawal', 'hold', 'solar']],
  ['MONEY', ['financial aid', 'tuition', 'billing', 'scholarship']],
  ['ADVISING', ['advisor', 'advising', 'appointment', 'office hours']],
  ['CAREER', ['internship', 'interview', 'job offer']],
  ['HOUSING', ['housing']],
  ['FEEDBACK', ['feedback']],
  ['ATTENDANCE', ['attendance', 'absence']],
  ['ANNOUNCEMENT', ['announcement', 'posted', 'reminder']],
];

async function load(config, { interactive } = {}) {
  const accounts = await googleAuth.getClients({ interactive });
  const items = (await Promise.all(accounts.map((a) => loadAccount(a, config)))).flat();
  // Best first (newest first on a tie).
  return items
    .sort((a, b) => b.score - a.score || new Date(b.date) - new Date(a.date))
    .slice(0, config.emailCount);
}

// One account's emails that scored above zero.
async function loadAccount({ email, client }, config) {
  // Give up on any request after 20 seconds, so a bad connection can't
  // leave the panel stuck on "Syncing".
  const api = gmail({ version: 'v1', auth: client, timeout: 20000 });
  try {
    // 1. Search. "-in:chats" skips old Hangouts chats; skipping Promotions
    // and Social leaves room for the mail that matters.
    const q = `(${config.emailQuery}) newer_than:${config.emailDays}d -in:chats -category:promotions -category:social`;
    const list = await api.users.messages.list({ userId: 'me', q, maxResults: MAX_CANDIDATES });
    const ids = (list.data.messages || []).map((m) => m.id);

    // 2. Fetch just the headers and preview of each one, a group at a time.
    const messages = [];
    for (let i = 0; i < ids.length; i += BATCH) {
      const group = await Promise.all(
        ids.slice(i, i + BATCH).map((id) =>
          api.users.messages.get({
            userId: 'me',
            id,
            format: 'metadata',
            metadataHeaders: ['From', 'Subject', 'List-Unsubscribe'],
          })
        )
      );
      messages.push(...group);
    }

    // 3. Score them and keep the ones with points.
    return messages.map((r) => toItem(r.data, config, email)).filter((item) => item.score > 0);
  } catch (err) {
    throw googleAuth.explain(err, 'Gmail', email);
  }
}

// One Gmail message becomes { from, subject, snippet, date, url, tags, score }.
// `account` is the address it arrived at, so the link opens the right inbox.
function toItem(m, config, account) {
  const header = (name) => {
    const h = (m.payload && m.payload.headers || []).find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h ? h.value : '';
  };
  const sender = parseFrom(header('From'));
  const subject = header('Subject') || '(no subject)';
  const snippet = decodeEntities(m.snippet || '');
  const labels = m.labelIds || [];
  const points = config.emailScoring;
  const words = (config.emailKeywords || []).map((w) => w.toLowerCase());

  let score = 0;
  const domain = sender.address.split('@')[1] || '';
  if ((config.schoolDomains || []).some((d) => domain === d || domain.endsWith('.' + d))) score += points.schoolSender;
  const inSubject = words.filter((w) => hasWord(subject, w));
  const inSnippet = words.filter((w) => !inSubject.includes(w) && hasWord(snippet, w));
  score += inSubject.length * points.keywordInSubject;
  score += inSnippet.length * points.keywordInSnippet;
  if (labels.includes('UNREAD')) score += points.unread;
  if (labels.includes('IMPORTANT')) score += points.important;
  if (labels.includes('CATEGORY_PROMOTIONS') || labels.includes('CATEGORY_SOCIAL')) score += points.promotionsOrSocial;
  if (header('List-Unsubscribe')) score += points.newsletter;

  const found = [...inSubject, ...inSnippet];
  const tags = TAG_GROUPS.filter(([, group]) => group.some((w) => found.includes(w)))
    .map(([tag]) => tag)
    .slice(0, 2);

  const tidy = tidyForDisplay(sender, subject, snippet);
  return {
    from: tidy.from,
    course: tidy.course,
    subject: tidy.subject,
    snippet: tidy.snippet,
    date: new Date(Number(m.internalDate)).toISOString(),
    url: `https://mail.google.com/mail/?authuser=${encodeURIComponent(account || '')}#all/${m.threadId}`,
    tags,
    score,
  };
}

// Make an email easier to read at a glance (scoring above already used the
// full text). Brightspace emails look like this:
//   From:    donotreply@notifications.mycourses.myschool.edu
//   Subject: -MAT 101.02 Calculus I - Fall 2026 - Announcements: Exam room
//   Preview: -MAT 101.02 Calculus I - Fall 2026 - Announcements: Exam room...
// and become: from "Brightspace", course "MAT 101", subject
// "Announcements: Exam room", and no preview (it only repeated the subject).
function tidyForDisplay(sender, subject, snippet) {
  let from = sender.name;
  if (/(^|\.)(mycourses|brightspace|d2l)\./i.test(sender.address.split('@')[1] || '')) from = 'Brightspace';

  let course = '';
  let shortSubject = subject;
  const m = subject.match(/^\s*-?\s*([A-Z]{2,4}) ?(\d{3})\b.*? - (?:Fall|Spring|Summer|Winter) \d{4} - (.+)$/);
  if (m) {
    course = `${m[1]} ${m[2]}`;
    shortSubject = m[3].trim();
  }

  // A preview that starts by repeating the subject: keep only what's new.
  let preview = snippet;
  const start = subject.slice(0, 30).toLowerCase();
  if (start && preview.toLowerCase().startsWith(start)) preview = preview.slice(subject.length).trim();
  // Brightspace then adds "Posted Tuesday, December 8, 2026 8:17 AM EST": the
  // panel already shows how long ago it came, so drop that too.
  preview = preview.replace(/^Posted \w+, \w+ \d{1,2}, \d{4} \d{1,2}:\d{2} [AP]M [A-Z]{2,4}\s*/, '');

  return { from, course, subject: shortSubject, snippet: preview };
}

// '"Prof. Ada Example" <aexample@myschool.edu>' becomes
// { name: 'Prof. Ada Example', address: 'aexample@myschool.edu' }.
function parseFrom(from) {
  const match = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim() || match[2], address: match[2].trim().toLowerCase() };
  return { name: from.trim(), address: from.trim().toLowerCase() };
}

// True if `word` appears as a whole word ("due" matches "Due Friday" but
// not "residue").
function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

// Gmail's preview text comes with HTML codes like &#39; for an apostrophe.
function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return named[code.toLowerCase()] ?? whole;
  });
}

module.exports = { load, toItem, parseFrom, decodeEntities };
