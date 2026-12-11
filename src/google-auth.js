// src/google-auth.js: signs you in to Google and keeps you signed in.
//
// How Google sign-in works for a desktop app ("OAuth 2.0 loopback flow"):
//   1. We start a tiny web server on your own computer (127.0.0.1) on a
//      random free port. Nothing outside your computer can reach it.
//   2. We open Google's sign-in page in your normal browser, and tell Google
//      to send you back to that tiny server when you're done.
//   3. After you click "Continue", Google redirects your browser to the tiny
//      server with a one-time "code" in the address. We trade the code for
//      tokens and shut the server down.
//   4. We save the tokens in google-accounts.json in the app's userData
//      folder. The "refresh token" in there lets us get fresh access without
//      asking you again, so you only sign in once per account.
//
// You can link more than one Google account (say, school and personal):
// the calendar and mail panels show all of them together. Add or remove
// accounts with the person button on the Priority mail panel.
//
// Files (both in the userData folder, both kept out of git by .gitignore):
//   credentials.json      the app's ID card, downloaded from Google Cloud (README)
//   google-accounts.json  your saved sign-ins. Delete it to sign out of all.

const { app, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { OAuth2Client, CodeChallengeMethod } = require('google-auth-library');

// READ-ONLY access, nothing more. jarvi(s) can never send, delete or change
// anything. We ask for both now so stage 3 (Gmail) won't need a second sign-in.
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
];

// How long to wait for you to finish signing in, in the browser.
const SIGN_IN_TIMEOUT = 5 * 60 * 1000;

function credentialsPath() {
  return path.join(app.getPath('userData'), 'credentials.json');
}
function accountsPath() {
  return path.join(app.getPath('userData'), 'google-accounts.json');
}

// Read the client ID and secret out of credentials.json.
function readCredentials() {
  const file = credentialsPath();
  if (!fs.existsSync(file)) {
    throw new Error("Google isn't set up yet: add credentials.json to the JARVI(S) settings folder (README, stage 2).");
  }
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  // A "Desktop app" client is stored under "installed".
  const info = json.installed || json.web;
  if (!info || !info.client_id) {
    throw new Error('credentials.json looks wrong. Download it again from Google Cloud (README, stage 2).');
  }
  return { clientId: info.client_id, clientSecret: info.client_secret };
}

// The sign-in itself (steps 1–3 above). `openUrl` opens a link in the
// browser; it's a parameter so a test can pretend to be the browser.
// `loginHint` (an email address) picks that account on Google's page.
// Resolves to the tokens Google gave us.
function signIn({ clientId, clientSecret }, openUrl, loginHint) {
  return new Promise((resolve, reject) => {
    // A random value we check on the way back, so another web page can't
    // trick the tiny server into accepting someone else's sign-in.
    const state = crypto.randomBytes(16).toString('hex');
    let client, codeVerifier, timer;

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      // Browsers also ask for /favicon.ico and similar; ignore those.
      if (!url.searchParams.has('code') && !url.searchParams.has('error')) {
        res.writeHead(404).end();
        return;
      }
      try {
        if (url.searchParams.get('state') !== state) throw new Error('Sign-in failed a security check. Press Retry.');
        if (url.searchParams.get('error')) throw new Error('Google sign-in was cancelled. Press Retry to try again.');
        // Trade the one-time code for tokens.
        const { tokens } = await client.getToken({ code: url.searchParams.get('code'), codeVerifier });
        sendPage(res, 'JARVI(S) is linked', 'You can close this tab and go back to JARVI(S).');
        finish(null, tokens);
      } catch (err) {
        sendPage(res, 'Sign-in failed', err.message);
        finish(err);
      }
    });

    function finish(err, tokens) {
      clearTimeout(timer);
      server.close();
      if (err) reject(err);
      else resolve(tokens);
    }

    // Port 0 means "any free port". Only listen on 127.0.0.1 (this computer).
    server.listen(0, '127.0.0.1', async () => {
      try {
        const redirectUri = `http://127.0.0.1:${server.address().port}`;
        client = new OAuth2Client({ clientId, clientSecret, redirectUri });
        // PKCE: one more secret, so a stolen code alone is useless.
        const pkce = await client.generateCodeVerifierAsync();
        codeVerifier = pkce.codeVerifier;
        const authUrl = client.generateAuthUrl({
          access_type: 'offline',          // gives us a refresh token
          prompt: 'select_account consent', // let you pick which account; always a fresh refresh token
          ...(loginHint ? { login_hint: loginHint } : {}),
          scope: SCOPES,
          state,
          code_challenge_method: CodeChallengeMethod.S256,
          code_challenge: pkce.codeChallenge,
        });
        timer = setTimeout(
          () => finish(new Error("Google sign-in wasn't finished. Press Retry to open it again.")),
          SIGN_IN_TIMEOUT
        );
        await openUrl(authUrl);
      } catch (err) {
        finish(err);
      }
    });
    server.on('error', reject);
  });
}

// The small page you see in the browser after signing in.
function sendPage(res, title, message) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>
<body style="background:#04080c;color:#cfe8f2;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0">
<div style="text-align:center"><h1 style="color:#5fd4f4;font-weight:500">${esc(title)}</h1><p>${esc(message)}</p></div>`);
}

// ---- Your accounts ----------------------------------------------------------
//
// google-accounts.json is a list like:
//   [ { "email": "you@myschool.edu", "tokens": { ... } }, ... ]
// "tokens": null means Google stopped accepting that sign-in (it expired or
// you removed access): Retry signs that account in again.

function readAccounts() {
  try {
    const list = JSON.parse(fs.readFileSync(accountsPath(), 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return []; // no file yet: nobody signed in
  }
}

function saveAccounts(list) {
  // mode 0o600: only your user account can read the file (on Mac; Windows
  // already keeps your AppData folder private to you).
  fs.writeFileSync(accountsPath(), JSON.stringify(list, null, 2), { mode: 0o600 });
}

// Add an account, or update one that's already in the list.
function saveTokens(email, tokens) {
  const list = readAccounts();
  const old = list.find((a) => a.email === email);
  // Google only sends the refresh token now and then: keep the old one.
  if (old) old.tokens = { ...old.tokens, ...tokens };
  else list.push({ email, tokens });
  saveAccounts(list);
}

// ---- What the data sources use --------------------------------------------

const clients = new Map(); // email -> signed-in client, made once and reused
let pending = null;        // a sign-in in progress (so two panels share one)
let gaveUp = false;        // true after a sign-in was cancelled or timed out

// Returns every linked account as [{ email, client }]. If none is linked
// yet, signs in first.
//
// `interactive` is true when you pressed Retry or Refresh. If a sign-in was
// cancelled, the automatic 10-minute refresh won't keep opening your browser:
// it waits until you ask.
async function getClients({ interactive = false } = {}) {
  const creds = readCredentials();
  if (pending) await pending.catch(() => {}); // a sign-in is open: wait for it

  if (!readAccounts().length) {
    if (gaveUp && !interactive) {
      throw new Error("Google sign-in wasn't finished. Press Retry to open it again.");
    }
    await signInOnce();
  }

  // Accounts whose sign-in Google no longer accepts.
  const expired = readAccounts().filter((a) => !a.tokens);
  if (expired.length && !interactive) {
    throw new Error(`Your Google sign-in for ${expired[0].email} expired. Press Retry to sign in again.`);
  }
  for (const account of expired) await signInOnce(account.email); // one at a time

  return readAccounts()
    .filter((a) => a.tokens)
    .map((a) => ({ email: a.email, client: clientFor(creds, a) }));
}

function clientFor(creds, account) {
  if (!clients.has(account.email)) {
    const client = new OAuth2Client(creds);
    client.setCredentials(account.tokens);
    // Google sometimes sends updated tokens while we use the client; save them.
    client.on('tokens', (tokens) => saveTokens(account.email, tokens));
    clients.set(account.email, client);
  }
  return clients.get(account.email);
}

// Open Google's sign-in in the browser and save the account you pick.
// Resolves to that account's email address. If a sign-in is already open,
// this waits for that one instead of opening a second tab.
function signInOnce(loginHint) {
  if (!pending) {
    pending = (async () => {
      const creds = readCredentials();
      const tokens = await signIn(creds, (url) => shell.openExternal(url), loginHint);
      const email = await whoIs(creds, tokens);
      saveTokens(email, tokens);
      clients.delete(email); // make a fresh client with the new tokens
      gaveUp = false;
      return email;
    })()
      .catch((err) => {
        gaveUp = true;
        throw err;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

// Which Google account did you just sign in with? (Asks Gmail, which the
// read-only access already covers.)
async function whoIs(creds, tokens) {
  const client = new OAuth2Client(creds);
  client.setCredentials(tokens);
  const res = await client.request({ url: 'https://gmail.googleapis.com/gmail/v1/users/me/profile', timeout: 20000 });
  return res.data.emailAddress;
}

// ---- What the accounts button uses ----------------------------------------

// [{ email, signedIn }] for every linked account.
function listAccounts() {
  return readAccounts().map((a) => ({ email: a.email, signedIn: !!a.tokens }));
}

// Link another account (opens Google's sign-in). Resolves to its email.
function addAccount() {
  return signInOnce();
}

// Unlink an account: tell Google to cancel JARVI(S)'s access, then forget it.
async function removeAccount(email) {
  const account = readAccounts().find((a) => a.email === email);
  saveAccounts(readAccounts().filter((a) => a.email !== email));
  clients.delete(email);
  const token = account && account.tokens && (account.tokens.refresh_token || account.tokens.access_token);
  if (token) {
    try {
      await new OAuth2Client(readCredentials()).revokeToken(token);
    } catch {
      // offline or already cancelled: it's forgotten here either way
    }
  }
}

// Call this when Google rejects an account's saved sign-in (for example,
// it expired). The next Retry signs that account in again.
function forget(email) {
  clients.delete(email);
  const list = readAccounts();
  const account = list.find((a) => a.email === email);
  if (account) {
    account.tokens = null;
    saveAccounts(list);
  }
}

// Turn Google's error messages into something readable in a panel, and
// throw away a sign-in Google no longer accepts.
// `apiName` is for the message, e.g. "Google Calendar"; `email` is the
// account the request was for.
function explain(err, apiName, email) {
  const data = err.response && err.response.data;
  const code = data && typeof data.error === 'string' ? data.error : '';
  const text = `${code} ${err.code || ''} ${err.message || err}`;
  if (/invalid_grant|insufficient.*scope/i.test(text)) {
    forget(email);
    return new Error(`Your Google sign-in for ${email} expired. Press Retry to sign in again.`);
  }
  if (/has not been used|is disabled/i.test(text)) {
    return new Error(`The ${apiName} API is switched off in your Google Cloud project. Turn it on (README, stage 2, part A), then press Retry.`);
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|EAI_AGAIN|network/i.test(text)) {
    return new Error('No connection to Google. Check your internet, then press Retry.');
  }
  return err instanceof Error ? err : new Error(text);
}

// True once credentials.json is in the settings folder.
function isSetUp() {
  return fs.existsSync(credentialsPath());
}

module.exports = { getClients, listAccounts, isSetUp, addAccount, removeAccount, explain, forget, signIn, SCOPES };
