// util.js: small helpers for dates, times and building HTML safely.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const Util = {
  // Escape text before putting it inside HTML, so an email subject like
  // "<b>hi</b>" shows up as text instead of being treated as HTML code.
  esc(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  // "9:04 PM"
  time(date) {
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  },

  // "Thu 11 Dec"
  shortDate(date) {
    const d = new Date(date);
    const wd = d.toLocaleDateString('en-US', { weekday: 'short' });
    const mo = d.toLocaleDateString('en-US', { month: 'short' });
    return `${wd} ${d.getDate()} ${mo}`;
  },

  // Midnight at the start of the given day (used to compare calendar days).
  startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  },

  // "Today", "Tomorrow" or "Fri 12 Dec"
  dayLabel(date) {
    const days = Math.round((Util.startOfDay(date) - Util.startOfDay(new Date())) / DAY);
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return Util.shortDate(date);
  },

  // Time left until a deadline: "5h 20m", "2d 4h", "45m".
  countdown(date) {
    const ms = new Date(date) - Date.now();
    if (ms <= 0) return 'now';
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  },

  // How long ago something happened: "just now", "12m ago", "3h ago", "2d ago".
  ago(date) {
    const ms = Date.now() - new Date(date);
    if (ms < MINUTE) return 'just now';
    if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m ago`;
    if (ms < DAY) return `${Math.floor(ms / HOUR)}h ago`;
    return `${Math.floor(ms / DAY)}d ago`;
  },

  // Urgency of a deadline: "critical" (< 24h), "soon" (< 3 days) or "normal".
  urgency(date) {
    const ms = new Date(date) - Date.now();
    if (ms < DAY) return 'critical';
    if (ms < 3 * DAY) return 'soon';
    return 'normal';
  },

  // "morning", "afternoon" or "evening" for the greeting.
  partOfDay() {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 18) return 'afternoon';
    return 'evening';
  },

  // Wait for some milliseconds: `await Util.sleep(500)`.
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  },

  // Does the computer ask for less motion? (Windows: Settings > Accessibility >
  // Visual effects > Animation effects.) If so we shorten the animations.
  reducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  // Smoothly change obj[prop] to `to` over `ms` milliseconds.
  // Resolves when done.
  tween(obj, prop, to, ms) {
    const from = obj[prop];
    const t0 = performance.now();
    return new Promise((resolve) => {
      function step(now) {
        const k = Math.min(1, (now - t0) / ms);
        const eased = 1 - Math.pow(1 - k, 3); // fast start, gentle stop
        obj[prop] = from + (to - from) * eased;
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
  },
};
