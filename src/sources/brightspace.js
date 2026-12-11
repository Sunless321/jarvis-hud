// src/sources/brightspace.js: your upcoming assignments from Brightspace.
//
// Brightspace can give you a private "calendar subscription" link (an iCal
// feed, ending in .ics). It's the same list as Brightspace's own calendar:
// due dates for assignments, quizzes and discussions in all your courses.
// You paste that link into config.json as "brightspaceIcalUrl" (README,
// stage 4), and this file downloads and reads it. Read-only: the link can't
// change anything in Brightspace.
//
// An iCal file is plain text. Each event looks like this:
//   BEGIN:VEVENT
//   UID:6606-12345-Assignment
//   SUMMARY:Problem Set 7 - Due
//   DTSTART:20261212T045900Z
//   LOCATION:CSE 214 - Data Structures (Fall 2026)
//   END:VEVENT
// so we don't need a library for it: about 100 lines below do the job.

const DAY = 24 * 60 * 60 * 1000;

async function load(config) {
  const url = linkFrom(config.brightspaceIcalUrl);

  // Download the calendar. Give up after 20 seconds, so a bad connection
  // can't leave the panel stuck on "Syncing".
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  } catch {
    throw new Error('No connection to Brightspace. Check your internet, then press Retry.');
  }
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    throw new Error('Brightspace refused the calendar link. Copy a fresh one (README, stage 4), then press Retry.');
  }
  if (!response.ok) {
    throw new Error(`Brightspace answered with error ${response.status}. Press Retry in a minute.`);
  }
  const text = await response.text();
  if (!text.includes('BEGIN:VCALENDAR')) {
    throw new Error("That link isn't a calendar feed. Copy the Subscribe link again (README, stage 4).");
  }

  return toAssignments(parseEvents(text), config.assignmentDays);
}

// Check the link from config.json and tidy it up.
function linkFrom(value) {
  let url = String(value || '').trim();
  if (!url) {
    throw new Error("Brightspace isn't linked yet: paste your calendar link into config.json (README, stage 4), then press Retry.");
  }
  // Some calendar apps want "webcal://": it's the same as https://.
  url = url.replace(/^webcal:\/\//i, 'https://');
  if (!/^https:\/\//i.test(url)) {
    throw new Error('brightspaceIcalUrl in config.json should start with https://. Copy the link again (README, stage 4).');
  }
  return url;
}

// ---- Reading the iCal text ----------------------------------------------------

// Turn the file into a list of events: [{ UID: {value, params}, SUMMARY: ... }].
function parseEvents(text) {
  // Long lines are folded: a line starting with a space or tab continues
  // the line before it. Join those back together first.
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let current = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
    } else if (line === 'END:VEVENT') {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      // NAME;PARAM=x;PARAM2=y:value  (the value can contain more colons)
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const [name, ...paramParts] = line.slice(0, colon).split(';');
      const params = {};
      for (const p of paramParts) {
        const [key, val = ''] = p.split('=');
        params[key.toUpperCase()] = val.replace(/^"|"$/g, '');
      }
      current[name.toUpperCase()] = { value: line.slice(colon + 1), params };
    }
  }
  return events;
}

// iCal text escapes commas, semicolons and new lines with a backslash.
function unescape(value) {
  return String(value || '')
    .replace(/\\[nN]/g, ' ')
    .replace(/\\([,;\\])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// An iCal date becomes milliseconds since 1970 (what JavaScript dates use).
//   20261212T045900Z                  a time in UTC (the Z)
//   TZID=America/New_York:20261211T235900   a time in a named time zone
//   20261211T235900                   a time in YOUR time zone
//   VALUE=DATE:20261211               a whole day: we use 11:59 PM that day
function parseDate(prop) {
  const m = prop && prop.value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', utc] = m;
  if (h === undefined) return new Date(+y, +mo - 1, +d, 23, 59).getTime();
  if (utc) return Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  if (prop.params.TZID) {
    const t = inTimeZone([+y, +mo - 1, +d, +h, +mi, +s], prop.params.TZID);
    if (t !== null) return t;
  }
  return new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime();
}

// "11:59 PM on Dec 11 in New York" → the real moment, using the time zone
// rules built into Node. Returns null for a time zone name it doesn't know.
function inTimeZone(parts, zone) {
  let format;
  try {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
  } catch {
    return null;
  }
  // How far is that zone from UTC at a given moment (in milliseconds)?
  const offsetAt = (t) => {
    const p = Object.fromEntries(format.formatToParts(new Date(t)).map((x) => [x.type, +x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
  };
  const guess = Date.UTC(...parts);
  // Twice, because the offset can change near a daylight-saving switch.
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}

// ---- From events to assignments ----------------------------------------------

// Brightspace adds a word to the end of each event's name that says what
// the date means: "Quiz 6 - Due", "Quiz 6 - Availability Ends",
// "Quiz 6 - Available". We keep due dates and end dates, and skip start
// dates (a quiz OPENING isn't a deadline). Events your professor typed in
// by hand (like "Midterm 2") have no ending: they're kept if they belong to
// a course. School-wide ones ("Winter session begins") are skipped.
const STARTS = /\s+-\s+(availability starts|available|start date|starts|opens)$/i;
const DUE = /\s+-\s+(due|due date)$/i;
const ENDS = /\s+-\s+(availability ends|end date|ends|closes)$/i;

function toAssignments(events, days = 14) {
  const now = Date.now();
  const limit = now + days * DAY;
  const best = new Map(); // one entry per assignment (see below)

  for (const e of events) {
    const summary = unescape(e.SUMMARY && e.SUMMARY.value);
    if (!summary || STARTS.test(summary)) continue;
    const due = parseDate(e.DTSTART);
    if (!due || due < now || due > limit) continue; // already over, or too far off

    const isDue = DUE.test(summary);
    if (!isDue && !ENDS.test(summary) && !courseCode(e)) continue; // school-wide event
    const title = summary.replace(DUE, '').replace(ENDS, '').trim();
    const course = courseName(e);
    const item = {
      id: `bs-${unescape(e.UID && e.UID.value) || `${course}|${title}|${due}`}`,
      title: title.slice(0, 160),
      course,
      due: new Date(due).toISOString(),
    };

    // An assignment can have both "- Due" and "- Availability Ends". Show
    // it once: the due date wins, otherwise the earliest date.
    const key = `${course}|${title}`;
    const old = best.get(key);
    if (!old || (isDue && !old.isDue) || (isDue === old.isDue && due < old.time)) {
      best.set(key, { item, isDue, time: due });
    }
  }
  return [...best.values()].map((b) => b.item);
}

// The short course label shown on each row, like "MAT 101". Brightspace
// puts the course's full name in LOCATION, like
// "-MAT 101.02 Calculus I - Fall 2026"; we pick the course code
// out of it. Something that isn't a class (a training module) keeps the
// start of its name instead.
function courseName(e) {
  const place = unescape(e.LOCATION && e.LOCATION.value).replace(/^[-\s]+/, '');
  return courseCode(e) || place.slice(0, 30) || 'Brightspace';
}

// "MAT 101", or null if the event doesn't name a course.
function courseCode(e) {
  for (const p of [e.LOCATION, e.SUMMARY, e.DESCRIPTION]) {
    const m = unescape(p && p.value).match(/\b([A-Z]{2,4})[ -]?(\d{3})\b/);
    if (m) return `${m[1]} ${m[2]}`;
  }
  return null;
}

// Is this a Brightspace date ("Homework #9 - Due")? google-calendar.js uses
// it: if Google Calendar also shows your Brightspace calendar, those dates
// would otherwise appear twice.
function isBrightspaceDate(summary) {
  const text = String(summary || '').trim();
  return STARTS.test(text) || DUE.test(text) || ENDS.test(text);
}

module.exports = { load, parseEvents, toAssignments, isBrightspaceDate };
