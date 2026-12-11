// src/sources/google-calendar.js: your next 7 days of Google Calendar events.
//
// It reads every calendar that's ticked (shown) in Google Calendar's sidebar,
// so what you see here matches what you see there. With more than one Google
// account linked, it reads them all. Read-only.

const { calendar } = require('@googleapis/calendar');
const googleAuth = require('../google-auth');
const brightspace = require('./brightspace');

async function load(config, { interactive } = {}) {
  const accounts = await googleAuth.getClients({ interactive });
  const events = (await Promise.all(accounts.map((a) => loadAccount(a, config)))).flat();

  // An event in two of your calendars (an invite sent to both accounts, or a
  // calendar both accounts show) appears once.
  const seen = new Set();
  return events
    .filter((e) => {
      const key = `${e.iCalUID || e.id}|${e.start.dateTime || e.start.date}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .filter((e) => !declined(e))
    // Once Brightspace is linked (stage 4), its due dates are in the
    // assignments panel, so skip them here if Google Calendar has them too.
    .filter((e) => !(config.brightspaceIcalUrl && brightspace.isBrightspaceDate(e.summary)))
    .map(toItem);
}

// One account's events, in Google's format.
async function loadAccount({ email, client }, config) {
  // Give up on any request after 20 seconds, so a bad connection can't
  // leave the panel stuck on "Syncing".
  const api = calendar({ version: 'v3', auth: client, timeout: 20000 });
  try {
    // 1. Which calendars are ticked in your sidebar?
    const list = await api.calendarList.list();
    const ids = list.data.items.filter((c) => c.selected).map((c) => c.id);
    if (!ids.length) ids.push('primary');

    // 2. Ask each one for its events, all at the same time.
    const timeMin = new Date();
    const timeMax = new Date(Date.now() + config.calendarDays * 24 * 60 * 60 * 1000);
    const answers = await Promise.all(
      ids.map((calendarId) =>
        api.events.list({
          calendarId,
          timeMin: timeMin.toISOString(),
          timeMax: timeMax.toISOString(),
          singleEvents: true,   // a weekly class comes back as separate events
          orderBy: 'startTime',
          maxResults: 100,
        })
      )
    );

    // load() turns them into the panel's simple format. (dashboard.js sorts
    // them and drops anything already over.)
    return answers.flatMap((answer) => answer.data.items || []);
  } catch (err) {
    throw googleAuth.explain(err, 'Google Calendar', email);
  }
}

// One Google event becomes { title, start, end, allDay, location }.
function toItem(e) {
  const allDay = !e.start.dateTime; // all-day events have a date, not a time
  return {
    title: e.summary || '(No title)',
    start: allDay ? localMidnight(e.start.date) : e.start.dateTime,
    end: allDay ? localMidnight(e.end.date) : e.end.dateTime,
    allDay,
    location: e.location || '',
  };
}

// "2026-12-11" means that day in YOUR time zone. new Date("2026-12-11")
// would read it as midnight in London, which is the evening before in New
// York, so we build the date from its parts instead.
function localMidnight(dateText) {
  const [y, m, d] = dateText.split('-').map(Number);
  return new Date(y, m - 1, d).toISOString();
}

// Hide invitations you said "No" to.
function declined(e) {
  const me = (e.attendees || []).find((a) => a.self);
  return !!me && me.responseStatus === 'declined';
}

module.exports = { load, toItem };
