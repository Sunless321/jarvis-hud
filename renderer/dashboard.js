// dashboard.js: the three panels. It loads each data source, remembers the
// result, and draws (renders) the panel's HTML from it.
//
// Each panel is in one of these states:
//   loading: first load, nothing to show yet (grey placeholder rows)
//   syncing: refreshing, while still showing the previous data
//   ok:      data is shown
//   lost:    the source failed ("SIGNAL LOST" with a Retry button)

const Dashboard = (() => {
  // One entry per panel. `id` matches data-source="..." in index.html.
  const PANELS = {
    assignments: {
      render: renderAssignments,
      empty: 'Nothing due in the next 14 days.',
    },
    calendar: {
      render: renderCalendar,
      empty: 'No events in the next 7 days.',
    },
    email: {
      render: renderEmail,
      empty: 'No priority messages in the last 7 days.',
    },
  };

  // What we currently know about each source.
  const state = {};
  for (const name of Object.keys(PANELS)) {
    state[name] = { status: 'loading', items: [], demo: false, error: null };
  }

  let onSyncChange = () => {};
  let lastSync = null;

  // ---- Loading ----------------------------------------------------------

  // Ask the main process for one source's data, then redraw its panel.
  // Returns the result so the boot sequence can report it.
  // options.interactive = true when you clicked (Retry/Refresh), which allows
  // the Google sign-in page to open again.
  async function load(name, options = {}) {
    const s = state[name];
    s.status = s.items.length ? 'syncing' : 'loading';
    renderPanel(name);
    notifySync();

    const result = await window.jarvis.loadSource(name, options);
    if (result.ok) {
      s.status = 'ok';
      s.raw = result.items; // everything, before filtering (for undo)
      s.items = prepare(name, s.raw);
      s.demo = !!result.demo;
      s.error = null;
    } else {
      s.status = 'lost';
      s.error = result.error;
    }
    renderPanel(name);
    notifySync();
    return { ok: result.ok, demo: s.demo, count: s.items.length, error: s.error, items: s.items };
  }

  // Load every source at the same time. Returns { name: promise }.
  function loadAll(options) {
    const promises = {};
    for (const name of Object.keys(PANELS)) promises[name] = load(name, options);
    Promise.allSettled(Object.values(promises)).then(() => {
      lastSync = new Date();
      updateSyncText();
    });
    return promises;
  }

  // Keep only what each panel should show, in the right order.
  // ---- Done assignments ---------------------------------------------------
  // Clicking an assignment means you've finished it: it leaves the panel
  // (and what the assistant sees). Remembered on this computer. For a few
  // seconds after a click, an Undo bar lets you take it back.
  const DONE_KEY = 'jarvis-done';
  const done = new Map(Object.entries(JSON.parse(localStorage.getItem(DONE_KEY) || '{}'))); // key -> when
  let undo = null; // { key, title, timer }

  // Each assignment's identity: its id, or course + title when it has none.
  function keyOf(a) {
    return a.id || `${a.course}|${a.title}`;
  }

  function saveDone() {
    const cutoff = Date.now() - 60 * DAY; // forget clicks older than 60 days
    for (const [key, when] of done) if (when < cutoff) done.delete(key);
    localStorage.setItem(DONE_KEY, JSON.stringify(Object.fromEntries(done)));
  }

  function setDone(key, isDone) {
    const s = state.assignments;
    const item = (s.raw || s.items).find((a) => keyOf(a) === key);
    if (!item) return;
    if (isDone) done.set(key, Date.now());
    else done.delete(key);
    saveDone();
    clearTimeout(undo && undo.timer);
    undo = isDone
      ? { key, title: item.title, timer: setTimeout(() => { undo = null; renderPanel('assignments'); }, 8000) }
      : null;
    s.items = prepare('assignments', s.raw || s.items);
    renderPanel('assignments');
    updateReadouts();
    if (isDone) Sound.ok();
  }

  function prepare(name, items) {
    const now = Date.now();
    if (name === 'assignments') {
      const limit = now + 14 * DAY;
      return items
        .filter((a) => !done.has(keyOf(a))) // you clicked it: done
        .filter((a) => new Date(a.due) > now && new Date(a.due) <= limit)
        .sort((a, b) => new Date(a.due) - new Date(b.due));
    }
    if (name === 'calendar') {
      const limit = Util.startOfDay(new Date(now + 7 * DAY));
      return items
        .filter((e) => new Date(e.end || e.start) > now && new Date(e.start) < limit)
        .sort((a, b) => new Date(a.start) - new Date(b.start));
    }
    return items.slice(0, 8); // email: the main process already sorted by score
  }

  // ---- Drawing ----------------------------------------------------------

  function panelEl(name) {
    return document.querySelector(`.panel[data-source="${name}"]`);
  }

  function renderPanel(name) {
    const s = state[name];
    const el = panelEl(name);
    const body = el.querySelector('.panel-body');
    el.dataset.state = s.status;

    // Header: count + status badge.
    el.querySelector('.panel-count').textContent = s.status === 'ok' || s.status === 'syncing' ? s.items.length : '';
    const badge = el.querySelector('.panel-state');
    const labels = { loading: 'Linking', syncing: 'Syncing', ok: s.demo ? 'Demo data' : 'Live', lost: 'Offline' };
    badge.textContent = labels[s.status];
    badge.dataset.kind = s.status === 'ok' && s.demo ? 'demo' : s.status;

    // Body
    if (s.status === 'loading') {
      body.innerHTML = skeleton();
    } else if (s.status === 'lost') {
      body.innerHTML = `
        <div class="lost" role="alert">
          <svg class="icon lost-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-signal-lost"/></svg>
          <p class="lost-title">Signal lost</p>
          <p class="lost-msg">${Util.esc(s.error)}</p>
          <button class="btn btn-retry" data-retry="${name}">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-refresh"/></svg>Retry
          </button>
        </div>`;
    } else if (!s.items.length) {
      body.innerHTML = `<p class="empty">${PANELS[name].empty}</p>`;
    } else {
      body.innerHTML = PANELS[name].render(s.items);
    }
    if (name === 'assignments' && undo && s.status !== 'lost') {
      body.insertAdjacentHTML('afterbegin', `
        <div class="undo-bar" role="status">
          <span>Done:</span><b>${Util.esc(undo.title)}</b>
          <button type="button" data-undo>Undo</button>
        </div>`);
    }
  }

  function skeleton() {
    let rows = '';
    for (let i = 0; i < 5; i++) rows += '<div class="skel"><i></i><i></i></div>';
    return `<div class="skeleton" aria-label="Loading">${rows}</div>`;
  }

  // Assignments: course, title, due time, countdown and a 14-day gauge.
  function renderAssignments(items) {
    return `<ol class="list">${items
      .map((a) => {
        const urgency = Util.urgency(a.due);
        const daysLeft = (new Date(a.due) - Date.now()) / DAY;
        // The gauge has 14 segments, one per day of the 14-day window.
        // The closer the deadline, the more segments light up.
        const lit = Math.max(1, Math.min(14, 14 - Math.floor(daysLeft)));
        let gauge = '';
        for (let i = 0; i < 14; i++) gauge += `<i${i < lit ? ' class="on"' : ''}></i>`;
        return `
          <li class="assignment" data-urgency="${urgency}" data-key="${Util.esc(keyOf(a))}"
              tabindex="0" role="button" title="Click when you've finished it"
              aria-label="${Util.esc(a.title)}: mark as done">
            <span class="a-course">${Util.esc(a.course)}</span>
            <span class="a-title">${Util.esc(a.title)}</span>
            <span class="a-when">${Util.dayLabel(a.due)} · ${Util.time(a.due)}</span>
            <span class="a-left">${Util.countdown(a.due)}</span>
            <span class="gauge" role="img" aria-label="${lit} of 14 days elapsed">${gauge}</span>
          </li>`;
      })
      .join('')}</ol>${horizon()}`;
  }

  // "Nothing else due through Thu 24 Dec.": tells you the list is
  // complete, so an empty-looking panel reads as good news, not missing data.
  function horizon() {
    const end = new Date(Date.now() + 14 * DAY);
    const day = end.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return `<p class="horizon">Nothing else due through ${day}.</p>`;
  }

  // Calendar: events grouped under a heading for each day.
  function renderCalendar(items) {
    const now = Date.now();
    const nextIndex = items.findIndex((e) => new Date(e.start) > now);
    let html = '';
    let currentDay = '';
    items.forEach((e, i) => {
      const day = Util.startOfDay(e.start).toDateString();
      if (day !== currentDay) {
        if (currentDay) html += '</ul></section>';
        currentDay = day;
        const label = Util.dayLabel(e.start);
        const sub = label === 'Today' || label === 'Tomorrow' ? Util.shortDate(e.start) : '';
        html += `<section class="day"><h3 class="day-label">${label}<span>${sub}</span></h3><ul class="list">`;
      }
      const isNow = new Date(e.start) <= now && new Date(e.end) > now;
      const isNext = i === nextIndex && new Date(e.start) - now < DAY;
      const flag = isNow
        ? '<span class="flag flag-now">Now</span>'
        : isNext
          ? `<span class="flag flag-next">In ${Util.countdown(e.start)}</span>`
          : '';
      const time = e.allDay
        ? '<span class="ev-time">All day</span>'
        : `<span class="ev-time">${Util.time(e.start)}<small>${Util.time(e.end)}</small></span>`;
      html += `
        <li class="event${isNow ? ' is-now' : ''}">
          ${time}
          <span class="ev-body">
            <span class="ev-title">${Util.esc(e.title)}${flag}</span>
            ${e.location ? `<span class="ev-loc">${Util.esc(e.location)}</span>` : ''}
          </span>
        </li>`;
    });
    return html + '</ul></section>';
  }

  // Email: each message is a button that opens it in Gmail.
  function renderEmail(items) {
    return `<ul class="list">${items
      .map(
        (m) => `
        <li>
          <button class="mail" data-url="${Util.esc(m.url)}" title="Open in Gmail">
            <span class="mail-from">${Util.esc(m.from)}${m.course ? ` <span class="mail-course">${Util.esc(m.course)}</span>` : ''}</span>
            <span class="mail-time">${Util.ago(m.date)}</span>
            <span class="mail-subject">${Util.esc(m.subject)}</span>
            ${m.snippet ? `<span class="mail-snippet">${Util.esc(m.snippet)}</span>` : ''}
            <span class="mail-tags">${(m.tags || []).map((t) => `<span class="tag">${Util.esc(t)}</span>`).join('')}</span>
          </button>
        </li>`
      )
      .join('')}</ul>`;
  }

  // ---- Readouts on the ring ---------------------------------------------
  // Four numbers on the reactor's diagonals: due in 24 hours, due in 7 days,
  // the next event's time, and how many priority emails there are.
  function updateReadouts() {
    const now = Date.now();
    const has = (name) => state[name].status === 'ok' || state[name].status === 'syncing';
    const set = (id, text, hot = false) => {
      const el = document.getElementById(id);
      el.textContent = text;
      el.classList.toggle('is-hot', hot);
    };
    const due = state.assignments.items.map((a) => new Date(a.due) - now);
    const due24 = due.filter((ms) => ms <= DAY).length;
    const hot = has('assignments') && due24 > 0; // red: something is due today
    set('read-due', has('assignments') ? due24 : '–', hot);
    set('read-week', has('assignments') ? due.filter((ms) => ms <= 7 * DAY).length : '–');
    const next = state.calendar.items.find((e) => new Date(e.start) > now);
    set('read-next', has('calendar') ? (next ? Util.time(next.start) : 'Clear') : '–');
    // "10:00 AM" is too wide for the segment: shrink the AM/PM part.
    const nextEl = document.getElementById('read-next');
    nextEl.innerHTML = nextEl.textContent.replace(/\s(AM|PM)$/, '<small>$1</small>');
    set('read-mail', has('email') ? state.email.items.length : '–');
    const seg = document.querySelector('.seg[data-key="due"]');
    if (seg) seg.classList.toggle('is-hot', hot);
  }

  // ---- Status bar sync text ----------------------------------------------

  function notifySync() {
    onSyncChange(isSyncing());
    updateSyncText();
    updateReadouts();
  }

  function isSyncing() {
    return Object.values(state).some((s) => s.status === 'loading' || s.status === 'syncing');
  }

  function updateSyncText() {
    const el = document.getElementById('sync-text');
    const when = document.getElementById('sync-when');
    const lost = Object.values(state).filter((s) => s.status === 'lost').length;
    const bar = document.querySelector('.sync');
    if (isSyncing()) {
      el.textContent = 'Syncing sources';
      bar.dataset.kind = 'syncing';
    } else if (lost) {
      el.textContent = `${lost} source${lost > 1 ? 's' : ''} offline`;
      bar.dataset.kind = 'lost';
    } else if (Object.values(state).every((s) => s.demo)) {
      el.textContent = 'Demo mode'; // nothing real is connected yet
      bar.dataset.kind = 'ok';
    } else {
      el.textContent = 'All systems nominal';
      bar.dataset.kind = 'ok';
    }
    when.textContent = lastSync ? `Synced ${Util.ago(lastSync)}` : '';
  }

  // ---- Clicks -----------------------------------------------------------
  // Keyboard: Enter or Space on a focused assignment marks it done too.
  document.addEventListener('keydown', (event) => {
    const row = event.target.closest && event.target.closest('.assignment[data-key]');
    if (row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setDone(row.dataset.key, true);
    }
  });


  // ---- Expanding a panel ----------------------------------------------------
  // Click a panel's header (or its expand button) to see every row at once,
  // laid out in columns. Only one panel is expanded at a time.
  const backdrop = document.querySelector('.panel-backdrop');
  let expanded = null; // name of the expanded panel, or null

  function setExpanded(name) {
    for (const el of document.querySelectorAll('.panel[data-source]')) {
      const on = el.dataset.source === name;
      el.classList.toggle('is-expanded', on);
      const btn = el.querySelector('[data-expand]');
      btn.setAttribute('aria-expanded', String(on));
      btn.title = on ? 'Back to the dashboard (Esc)' : 'Show everything';
      btn.querySelector('use').setAttribute('href', on ? '#i-shrink' : '#i-expand');
    }
    // Put the keyboard focus back where it was when a panel closes.
    if (!name && expanded) panelEl(expanded).querySelector('[data-expand]').focus();
    expanded = name;
    backdrop.hidden = !name;
  }
  backdrop.addEventListener('click', () => setExpanded(null));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded) setExpanded(null);
  });

  // One click listener for all panels ("event delegation"): it checks what
  // was clicked and reacts. This works even after the HTML is redrawn.
  document.addEventListener('click', (event) => {
    // The header (but not the other buttons in it) expands or shrinks its panel.
    const head = event.target.closest('.panel-head');
    if (head && (event.target.closest('[data-expand]') || !event.target.closest('button'))) {
      const name = head.closest('.panel').dataset.source;
      return setExpanded(expanded === name ? null : name);
    }
    const retry = event.target.closest('[data-retry]');
    if (retry) load(retry.dataset.retry, { interactive: true });
    if (event.target.closest('[data-undo]') && undo) return setDone(undo.key, false);
    const row = event.target.closest('.assignment[data-key]');
    if (row) setDone(row.dataset.key, true);
    const mail = event.target.closest('.mail[data-url]');
    if (mail) window.jarvis.openExternal(mail.dataset.url);
  });

  return {
    load,
    loadAll,
    // Redraw everything (keeps countdowns like "5h 20m" up to date).
    rerender() {
      for (const name of Object.keys(PANELS)) {
        if (state[name].status === 'ok') {
          state[name].items = prepare(name, state[name].raw || state[name].items);
          renderPanel(name);
        }
      }
      updateSyncText();
      updateReadouts();
    },
    setSyncListener(fn) {
      onSyncChange = fn;
    },
    isSyncing,
    contextText,
  };

  // A short plain-text summary of everything on the dashboard, sent to the
  // assistant with each question so it can answer "what's due tomorrow?".
  // (Only what's already on screen; nothing else leaves your computer.)
  function contextText() {
    const when = (d) => new Date(d).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const section = (name, title, line) => {
      const s = state[name];
      if (s.status === 'lost') return `${title}: unavailable (${s.error})`;
      if (!s.items.length) return `${title}: none`;
      const note = s.demo ? ' (DEMO DATA, not real yet)' : '';
      return `${title}${note}:\n` + s.items.slice(0, 12).map((x) => `- ${line(x)}`).join('\n');
    };
    return [
      section('assignments', 'ASSIGNMENTS due (next 14 days)', (a) => `${a.course}: ${a.title}, due ${when(a.due)}`),
      section('calendar', 'CALENDAR (next 7 days)', (e) =>
        `${e.title}, ${e.allDay ? new Date(e.start).toDateString() + ' (all day)' : `${when(e.start)} to ${Util.time(e.end)}`}${e.location ? `, ${e.location}` : ''}`),
      section('email', 'PRIORITY EMAIL (last 7 days)', (m) =>
        `from ${m.from}, ${when(m.date)}: "${m.subject}". ${String(m.snippet || '').slice(0, 140)}`),
    ].join('\n\n');
  }
})();
