// renderer/accounts.js: the Google accounts sheet.
//
// The person button on the Priority mail panel opens it. It lists the Google
// accounts JARVI(S) reads, lets you link another one (say, school and
// personal), or remove one. The calendar and mail panels show all linked
// accounts together.

const Accounts = (() => {
  const button = document.getElementById('btn-accounts');
  const sheet = document.getElementById('accounts');
  let busy = false;     // a sign-in is open in the browser
  let message = '';     // the last result ("Linked …" or an error)
  let armed = null;     // the account whose Remove was clicked once
  let disarmTimer = null;

  function isOpen() {
    return !sheet.hidden;
  }

  function open() {
    sheet.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.classList.add('is-on');
    message = '';
    render();
  }

  function close() {
    sheet.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.classList.remove('is-on');
    armed = null;
  }

  async function render() {
    const info = await window.jarvis.googleAccounts();
    const rows = info.accounts
      .map((a) => {
        const isArmed = armed === a.email;
        return `
          <li class="acc">
            <span class="acc-email">${Util.esc(a.email)}</span>
            ${a.signedIn ? '' : '<span class="acc-state">Signed out</span>'}
            <button type="button" class="acc-remove${isArmed ? ' is-armed' : ''}" data-remove="${Util.esc(a.email)}">
              ${isArmed ? 'Confirm' : 'Remove'}
            </button>
          </li>`;
      })
      .join('');
    sheet.innerHTML = `
      <p class="acc-title">Google accounts</p>
      ${rows ? `<ul class="acc-list">${rows}</ul>` : '<p class="acc-empty">No Google account linked yet.</p>'}
      <button type="button" class="btn acc-add" data-add ${busy || !info.setUp ? 'disabled' : ''}>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-accounts"/></svg>
        ${busy ? 'Waiting for Google…' : rows ? 'Add another account' : 'Add an account'}
      </button>
      <p class="acc-note">${
        info.setUp
          ? 'Opens Google in your browser: pick the account there. JARVI(S) can only read your calendar and mail, never send or change anything.'
          : "Google isn't set up yet: add credentials.json to the JARVI(S) settings folder first (README, stage 2)."
      }</p>
      <p class="acc-msg" role="status">${Util.esc(message)}</p>`;
  }

  // The calendar and mail panels load again with the new set of accounts.
  function reloadPanels() {
    Dashboard.load('calendar');
    Dashboard.load('email');
  }

  async function add() {
    busy = true;
    message = '';
    render();
    const result = await window.jarvis.addGoogleAccount();
    busy = false;
    message = result.ok ? `Linked ${result.email}.` : result.error;
    if (isOpen()) render();
    if (result.ok) reloadPanels();
  }

  // Remove needs two clicks: the first turns the button into "Confirm".
  async function remove(email) {
    clearTimeout(disarmTimer);
    if (armed !== email) {
      armed = email;
      disarmTimer = setTimeout(() => {
        armed = null;
        if (isOpen()) render();
      }, 4000);
      return render();
    }
    armed = null;
    await window.jarvis.removeGoogleAccount(email);
    message = `Removed ${email}.`;
    render();
    reloadPanels();
  }

  button.addEventListener('click', () => (isOpen() ? close() : open()));
  sheet.addEventListener('click', (event) => {
    if (event.target.closest('[data-add]')) add();
    const rm = event.target.closest('[data-remove]');
    if (rm) remove(rm.dataset.remove);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) close();
  });

  return { open, close };
})();
