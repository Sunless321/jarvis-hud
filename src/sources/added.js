// src/sources/added.js: assignments you asked jarvi(s) to add ("add my
// physics lab report, due Friday at 5").
//
// They're saved in added-assignments.json in the settings folder, so they
// survive restarts, and shown in the assignments panel next to the ones
// from Brightspace. Click one when you've done it, like any other.

const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const DAY = 24 * 60 * 60 * 1000;

function file() {
  return path.join(app.getPath('userData'), 'added-assignments.json');
}

function list() {
  try {
    const items = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return Array.isArray(items) ? items : [];
  } catch {
    return []; // no file yet
  }
}

// Check what the assistant sent and save it. Returns the saved assignment,
// or throws with a short reason if it doesn't make sense.
function add({ title, course, due }) {
  title = String(title || '').trim().slice(0, 160);
  course = String(course || '').trim().slice(0, 30);
  const when = parseLocal(due);
  if (!title) throw new Error('it had no title');
  if (!when) throw new Error("its due date wasn't clear");
  const now = Date.now();
  if (when < now - DAY || when > now + 366 * DAY) throw new Error('its due date is too far off');

  const item = { id: `added-${now}`, title, course, due: new Date(when).toISOString(), added: true };
  // Tidy up: forget added assignments that were due over 30 days ago.
  const keep = list().filter((a) => new Date(a.due).getTime() > now - 30 * DAY);
  keep.push(item);
  fs.writeFileSync(file(), JSON.stringify(keep, null, 2));
  return item;
}

// "2026-12-14T17:00" (no time zone) means 5 PM in YOUR time zone.
// A date without a time means 11:59 PM that day.
function parseLocal(text) {
  const m = String(text || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h = '23', mi = '59'] = m;
  const t = new Date(+y, +mo - 1, +d, +h, +mi).getTime();
  return Number.isFinite(t) ? t : null;
}

module.exports = { list, add, parseLocal };
