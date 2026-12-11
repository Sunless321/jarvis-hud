// src/sources/index.js: one place that knows where each panel's data comes from.
//
// Every source returns { items: [...], demo: true/false }.
// Connected: calendar (stage 2), email (stage 3) and assignments from
// Brightspace (stage 4).
//
// Developer helper: start with JARVIS_DEMO=1 to use demo data everywhere
// (handy for testing the look without signing in).

const demo = require('./demo');
const added = require('./added');

const real = {
  assignments: require('./brightspace'),
  calendar: require('./google-calendar'),
  email: require('./gmail'),
};

// `options.interactive` is true when you pressed Retry or Refresh
// (see google-auth.js for why that matters).
async function load(name, config, options = {}) {
  const result = process.env.JARVIS_DEMO || !real[name]
    ? { items: await demo.load(name), demo: true }
    : { items: await real[name].load(config, options), demo: false };
  // Assignments you asked jarvi(s) to add are real, even in demo mode.
  if (name === 'assignments') result.items = [...result.items, ...added.list()];
  return result;
}

module.exports = { load };
