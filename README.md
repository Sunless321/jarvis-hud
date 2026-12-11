# JARVI(S)

Made by Zarif Salauddin ([@Sunless321](https://github.com/Sunless321)).

A personal heads-up display for school. When it starts it plays a dramatic
arc-reactor boot sequence and greets you out loud. The reactor then stays in
the middle of the screen as **the assistant**: ask it anything by typing or
by holding a key and talking, and it answers out loud using Claude. Around it:

1. **Upcoming assignments** from Brightspace (next 14 days), left
2. **Calendar**: your next 7 days of Google Calendar events, right
3. **Priority mail**: school-related Gmail messages that are probably important, right

It's built to sit open next to a game: when nothing is happening it uses
practically no CPU (see "Performance" below).

> **Fan project. Not affiliated with Marvel, Disney, Anthropic, Google, D2L
> or Obsidian.** See [Legal and privacy](#legal-and-privacy) before you use
> it: it reads your email and calendar, and in Claude mode it sends a
> summary of them to Anthropic.

It's built in stages so you can test each one:

| Stage | What it adds | Status |
|---|---|---|
| 1 | Boot sequence + dashboard with **demo data** | **done** |
| 2 | Google sign-in + real Calendar | **done** (needs your Google Cloud setup, below) |
| + | Claude assistant, push-to-talk, radial HUD | **done** |
| 3 | Real Gmail priority emails, more than one Google account | **done** (uses the stage 2 setup) |
| + | Add assignments by asking, click one when it's done | **done** |
| 4 | Real Brightspace assignments | **done** (needs your Brightspace calendar link, below) |
| 5 | Windows installer (.exe) with a desktop shortcut | **done** |

---

## Stage 1: run it

You need **Node.js** (version 18 or newer). Check by opening a terminal
(Windows: press the Windows key, type `PowerShell`, press Enter) and typing:

```
node -v
```

If you see something like `v24.22.1`, you're set. If not, install the
"LTS" version from https://nodejs.org and open a new terminal.

Then:

1. Go to the project folder:
   ```
   cd $HOME\jarvis
   ```
2. Install the building blocks (only needed once, or after updating):
   ```
   npm install
   ```
3. Download the voice (about 90 MB, only needed once):
   ```
   npm run voices
   ```
   Skip this and the app still works, using Windows' built-in voice.
4. Start the app:
   ```
   npm start
   ```

5. Download the speech recognition model (30 MB, only needed once) so you
   can talk to it:
   ```
   npm run speech-model
   ```

### Things to try

- **Skip the boot**: click anywhere or press any key.
- **Ask something**: type in the bar at the bottom and press **Enter**.
- **Talk**: hold the **`** key (under Esc), speak, let go. Or hold the
  microphone button.
- **Stop** an answer: **Esc**.
- **Add an assignment**: ask it, e.g. "add my CHE 133 lab report, due Friday
  at 5". It appears in Upcoming assignments and is kept after a restart.
  No time given means 11:59 PM; if the date isn't clear, it asks you.
- **Finished one?** Click it (or select it and press Enter). It leaves the
  list. Clicked by mistake? Press **Undo** in the bar that appears.
- **See everything in a panel**: click a panel's header (or the square
  button on its right). It opens big, with every row in columns, no
  scrolling. **Esc** or a click outside closes it.
- **Motion** (right side of the ring): the reactor slowly pulses while
  idle. Click to stop it (**Still**); click again to start it. It stops by
  itself while JARVI(S) is minimised or covered by a fullscreen game.
- **Claude / Local** (left side of the ring): which AI answers. It only
  changes when you click it. See [LOCAL-MODEL.md](LOCAL-MODEL.md).
- **Refresh / Mute / Full(screen)**: the three keys on the bottom of the ring.
  **F11** also toggles fullscreen, and **Esc** leaves it.
- **Drag the window** by the top strip.
- **Demo data everywhere** (no Google needed): `$env:JARVIS_DEMO="1"; npm start`
- **See a broken source**: start it like this, and the email panel shows
  "SIGNAL LOST" with a Retry button:
  ```
  $env:JARVIS_FAIL="email"; npm start
  ```
  (Close the terminal afterwards, or run `$env:JARVIS_FAIL=""`, to go back to normal.)

## Stage 2: connect Google Calendar

You do this once. It creates a private "app" in your own Google account that
only you can use, with **read-only** access. Takes about 10 minutes.

> **Which Google account?** Use the account whose calendar and mail you want
> to see. If your school account refuses (some schools block personal
> projects), make the project with your personal Gmail account instead; the
> school account may still be blocked from signing in to it by school policy.

### Part A: create a project and switch on the APIs

1. Open https://console.cloud.google.com and sign in.
2. At the top, click the project picker (it may say "Select a project"), then
   **New project**. Name it `jarvis`, click **Create**, and make sure it's
   selected in the project picker afterwards.
3. Open the menu (☰, top left) → **APIs & Services** → **Library**.
4. Search for **Google Calendar API**, open it, click **Enable**.
5. Go back to the Library, search for **Gmail API**, open it, click
   **Enable**. (Stage 3 uses it; turning it on now means one sign-in.)

### Part B: the consent screen (what you see when signing in)

6. Menu → **APIs & Services** → **OAuth consent screen**. (Google may call
   this section **Google Auth Platform**.) Click **Get started**.
7. **App name**: `jarvi(s)`. **User support email**: your email. **Next**.
8. **Audience**: choose **External**. **Next**.
9. **Contact information**: your email. **Next**, tick the agreement box,
   **Continue**, then **Create**.
10. In the left menu click **Audience**. Under **Test users** click
    **+ Add users**, type your Gmail address, and **Save**. Leave the
    publishing status on **Testing**.
11. In the left menu click **Data Access** → **Add or remove scopes**. In the
    box at the bottom ("Manually add scopes") paste these two lines:
    ```
    https://www.googleapis.com/auth/calendar.readonly
    https://www.googleapis.com/auth/gmail.readonly
    ```
    Click **Add to table**, then **Update**, then **Save**.

### Part C: download credentials.json

12. In the left menu click **Clients** → **+ Create client**.
13. **Application type**: **Desktop app**. Name: `jarvi(s) desktop`.
    Click **Create**.
14. In the window that appears, click **Download JSON**. (Missed it? Click
    the download icon on the client's row in the list.)
15. Rename the downloaded file to exactly `credentials.json`.
16. Open the **jarvi(s) settings folder**:
    - Windows: press **Windows key + R**, type `%APPDATA%\jarvi(s)` and
      press Enter.
    - Mac: in Finder press **Cmd+Shift+G** and type
      `~/Library/Application Support/jarvi(s)`.

    Move `credentials.json` into that folder (next to `config.json`).

### Part D: sign in

17. Start the app (`npm start`). Your browser opens Google's sign-in page.
18. Pick your account. Google warns **"Google hasn't verified this app"**:
    that's expected, because the app is yours. Click **Continue**.
19. Tick the boxes to allow read-only access to Calendar and Gmail, then
    **Continue**. The page says **JARVI(S) is linked**. Close the tab.
20. Back in JARVI(S), the calendar and mail panels fill with your real
    events and email.

**Good to know**

- While the project is in **Testing** mode, Google makes the sign-in expire
  after 7 days. The calendar panel then says your sign-in expired: press
  **Retry** and sign in again.
- **Sign out**: the person button on the Priority mail panel → **Remove**.
  (Or delete `google-accounts.json` from the settings folder.)
- Missed the browser tab, or closed it? Press **Retry** on the panel.

## Stage 3: priority mail (and more accounts)

Nothing to set up: it uses the sign-in from stage 2 (you switched the Gmail
API on in step 5 and allowed read-only Gmail in step 19).

**How it picks emails.** No AI, just points you can change in config.json:
it searches your last 7 days of mail for school senders and words like
"grade" or "exam", then gives each email points. Mail from your
school's domain (`schoolDomains` in config.json) +5, a keyword in the subject +3, in the preview +1, unread
+1, marked important +1; Promotions or Social −6, newsletters −4. The 8
emails with the most points are shown. Click one to open it in Gmail.
Promotions and Social aren't searched at all. About 60 keywords count:
grades, exams, deadlines, class changes, "action required", registration
and SOLAR holds, financial aid, advising, internships and housing. The tags
under each email (GRADE, EXAM, ACTION, MONEY…) say why it was picked.

**More than one Google account** (say, school and personal):

1. Click the **person button** at the top right of the Priority mail panel.
2. Click **Add another account**. Your browser opens Google's sign-in.
3. Pick the other account and allow read-only access, like in stage 2.
4. Both panels now show both accounts together. Clicking an email opens it
   in the right inbox.

If an account isn't allowed to sign in, it's still in **Testing** with only
your first account as a test user: add the other address in Google Cloud
(Part B, step 10) and try again. To stop reading an account, click
**Remove** next to it, then **Confirm**.

## Stage 4: connect Brightspace (assignments)

Brightspace can give you a private **calendar link** with every due date
from all your courses. JARVI(S) reads that link: no sign-in, read-only.
Takes about 3 minutes.

### Part A: copy your calendar link

1. Open your school's Brightspace site (for example
   `https://mycourses.myschool.edu`) and sign in.
2. Open any course, then click **Calendar** in the course's top menu.
3. Click **Subscribe** (near the top of the calendar).
   - Don't see it? Click **Settings** on the calendar page, tick
     **Enable Calendar Feeds**, click **Save**, and look again.
4. If the box that opens has a drop-down, pick **All Courses**.
5. Copy the link. It starts with
   `https://<your Brightspace site>/d2l/le/calendar/feed/`.

### Part B: paste it into config.json

6. Press **Windows key + R**, type `%APPDATA%\jarvi(s)` and press Enter.
7. Right-click `config.json` → **Open with** → **Notepad**.
8. Find this line:
   ```
   "brightspaceIcalUrl": "",
   ```
   and paste your link between the two quotes, so it looks like:
   ```
   "brightspaceIcalUrl": "https://mycourses.myschool.edu/d2l/le/calendar/feed/...",
   ```
   Keep the quotes and the comma at the end.
9. Save (**Ctrl+S**) and close Notepad.
10. In JARVI(S), press **Retry** on the assignments panel (or the
    **Refresh** key on the ring). No restart needed. The panel's badge
    changes from "Demo data" to **Live**.

**Good to know**

- **Treat the link like a password.** Anyone who has it can see your due
  dates. It lives only in the settings folder, never in the project folder.
- What's shown: due dates and "availability ends" dates for the next 14
  days. "Available from" dates are skipped (a quiz opening isn't a
  deadline). If an assignment has both a due date and an end date, you see
  it once, with the due date.
- New or changed due dates appear at the next refresh (every 10 minutes).
- Assignments you added by asking still show up next to these.
- If your Google Calendar also shows your Brightspace calendar, its due
  dates ("Homework #9 - Due") leave the calendar panel once the link is
  set, so you don't see each deadline twice. Google Calendar itself is
  unchanged.
- The panel says **"Brightspace refused the calendar link"**? The link was
  reset or mistyped. Copy it again (steps 1 to 9).

## Stage 5: build the installer (.exe)

This makes one file, `dist\JARVIS-Setup-0.1.0.exe`, that installs JARVI(S)
like any other program: a **desktop shortcut** and a Start menu entry,
both with the arc reactor icon. Your settings and sign-ins stay where they
are (the settings folder), so nothing needs setting up again.

1. Make sure the voice and speech model are downloaded (they go inside
   the installer):
   ```
   npm run voices
   npm run speech-model
   ```
2. Close JARVI(S) if it's open.
3. Build (takes a few minutes; the installer is about 600 MB because of
   the voices):
   ```
   npm run dist
   ```
4. Double-click `dist\JARVIS-Setup-0.1.0.exe`. It installs and starts
   JARVI(S) straight away, with no questions.
   - Windows may say **"Windows protected your PC"**. That's because the
     installer isn't signed (signing costs money). Click **More info** →
     **Run anyway**.
5. From now on, start it from the **JARVI(S)** shortcut on your desktop.

**Good to know**

- It installs for you only, in `%LOCALAPPDATA%\Programs\jarvis`. No
  administrator password needed.
- **Updating**: change the code, run `npm run dist` again and run the new
  installer. It replaces the old version and keeps your settings.
- **Uninstall**: Windows Settings → Apps → Installed apps → **jarvi(s)** →
  Uninstall. Your settings folder is kept; delete `%APPDATA%\jarvi(s)`
  yourself to remove those too.
- **New icon**: the icon is drawn from the reactor code itself. If you
  change how the reactor looks, run `npm run icon` before `npm run dist`.
- The installer includes the JARVIS voices and `southern-male` only. To use
  `alan` or `obadiah` in the installed app, add their folders to
  `"extraResources"` in package.json and rebuild.

## The assistant (Claude)

The reactor in the middle is the assistant. It talks to Claude through
**Claude Code**, the `claude` command you already have installed, so it runs
on your Claude subscription and **costs nothing extra**. It does count toward
your plan's usage limits.

- **Needs**: Claude Code installed and signed in. If you can open a terminal,
  type `claude` and chat, jarvi(s) can too.
- **Picking a model by difficulty**: every question goes to **Haiku** first
  (fastest, about one second). Haiku answers anything quick itself; if a
  question needs real reasoning, code or a long answer, it hands it to
  **Sonnet**, and genuinely hard problems to **Opus**. The key on the ring
  that lights up shows which model answered. Say "think hard" to go straight
  to Opus.
- **What it knows**: your question, the conversation so far, and a short
  text summary of what's on the dashboard (assignment titles and due dates,
  calendar events, priority email senders, subjects and snippets). That goes
  to Anthropic with the question. Nothing else on your computer is shared,
  and it can't run tools, browse, or change anything, with one exception:
  it can **add an assignment** to your list when you ask it to.
- **Its own settings**: it runs Claude Code in a stripped-down mode (no
  tools, no plugins, no MCP servers, no project files, chats not saved), so
  your Claude Code setup doesn't change how jarvi(s) behaves.

## Memory (your Obsidian vault)

JARVI(S) reads your **Obsidian** notes so it knows you, in Claude mode and
in local mode. It uses the vault Obsidian has open. If that folder doesn't exist yet, it's
created the first time you ask something, with a starter note.

1. Open Obsidian and create or open a vault (**Open folder as vault**).
   No Obsidian? Any folder works: put its path in `"memoryVault"`.
2. Open the note **About me** and fill it in: your classes, goals,
   routines, how you like answers. JARVI(S) reads it before every answer.
3. Write any other notes you like (class notes, plans). When a question
   shares words with a note ("what's on my MAT 101 final?"), up to 3
   matching notes are included.
4. Tell it things to remember: "remember that I work Tuesdays". It adds a
   line to the note **JARVI(S) memory** (you'll hear the OK chime). Edit
   or delete lines there any time. That's the only note it ever changes.

To use a different folder, put its path in `"memoryVault"` in config.json
(write backslashes twice: `"C:\\Users\\you\\Notes"`).

**Privacy:** in Claude mode, "About me", the saved facts and any matching
notes go to Anthropic with your question. Keep private things out of the
vault, or use local mode.

## Talking to it (push-to-talk)

Hold **`** (or the microphone button), talk, let go. Your voice is turned into
text **on your computer** by a small offline model (Moonshine tiny), then
asked like a typed question. Download the model once with
`npm run speech-model`. The microphone is only open while you're using it
and closes the moment you let go.

## Performance (running next to a game)

- **Idle CPU**: practically zero. Nothing animates unless something is
  happening (boot, syncing, thinking, listening, speaking). The clock
  updates once a minute.
- **Low priority**: every jarvi(s) process runs at "below normal" priority,
  so a game always gets the CPU first.
- **The AI only runs while it's working**: Claude starts when you send a
  question and exits as soon as the answer is finished. (A waiting Claude
  process would cost about 170 MB and a little CPU the whole time.) The
  price is about half a second extra per question. Follow-ups still work:
  each new process gets a short recap of the conversation.
- **Everything else loads only when needed and unloads when idle**: the
  voice (30 seconds after it last spoke), speech recognition (30 seconds
  after you last talked), the microphone (the moment you let go), the audio
  engine (5 seconds after the last sound).
- **Memory**: about 200 MB once it has settled. A blank Electron window
  alone takes about 145 MB. While JARVI(S) speaks, the JARVIS voice model
  adds about 400 MB, freed 30 seconds after it stops (the `southern-male`
  voice adds only about 80 MB). Local mode runs Ollama as a separate
  program (about 5 GB while answering, closed 2 minutes later).
- **Graphics card**: off by default. It drew the reactor with a little less
  CPU (0.4% of one core against 1.1%), but its process took about 230 MB.
  Motion off (the key on the ring) brings CPU to about 0%. To use the
  graphics card anyway: `$env:JARVIS_GPU="1"; npm start`.

## Settings (config.json)

The first time the app runs it creates `config.json` here:

- Windows: `%APPDATA%\jarvi(s)\config.json`
- Mac: `~/Library/Application Support/jarvi(s)/config.json`

Open it with Notepad, change values, save, and restart the app.

| Setting | What it does |
|---|---|
| `callMe` | What the greeting calls you. Default `"sir"`. |
| `userName` | Your name. |
| `voice` | `"jarvis"` (default), `"jarvis-classic"`, `"jarvis-deep"`, `"southern-male"`, `"alan"` or `"obadiah"` |
| `assistant` | `"claude"` (default) or `"local"`. Same as the Claude/Local key. |
| `localModel` | The Ollama model for local mode. Default `"qwen2.5:7b"`. |
| `localUrl` | Where Ollama listens. Default `"http://127.0.0.1:11434"`. |
| `memoryVault` | Your notes folder. `""` = the vault Obsidian has open. |
| `refreshMinutes` | How often panels refresh on their own. Default `10`. |
| `brightspaceIcalUrl` | Your private Brightspace calendar link (stage 4). |
| `emailDays` | How many days of mail to search. Default `7`. |
| `emailCount` | How many emails to show. Default `8`. |
| `emailQuery` | The Gmail search used to find candidates (same as Gmail's search box). |
| `schoolDomains` | Senders from these get school points, e.g. `["myschool.edu"]`. Default `[]`. |
| `school` | Your school's name, so the assistant knows (optional). |
| `emailKeywords` | Words that earn points in a subject or preview. |
| `emailScoring` | The points themselves. Change only the ones you want; the rest keep their defaults. |

New settings from later stages are added to your config.json automatically,
without changing anything you set.

### Picking a voice

The voice is an offline neural text-to-speech model (Piper, run by
sherpa-onnx). Nothing you say or hear goes to the internet. To compare the
three British voices:

```
npm run voices -- all
npm run voice-samples
```

Then open the `voices\samples` folder and double-click each `.wav` file.
Put the name of the one you like into `"voice"` in config.json.

The voice models come from open datasets and are for **personal use**:
`alan` and `obadiah` don't allow commercial use, and `southern-male` is CC BY-SA 4.0.

## How the code is organized

```
main.js            the "main process": opens the window, loads data, plays the voice
preload.js         the safe bridge between the window and main.js
src/config.js      reads/writes config.json
src/google-auth.js Google sign-in (read-only), one or more accounts
src/sources/       where each panel's data comes from: brightspace.js,
                   google-calendar.js, gmail.js, added.js (assignments you
                   asked for), demo.js
src/assistant.js   the assistant: talks to Claude Code, picks the model
src/local-ai.js    local mode: a model on this PC through Ollama
src/memory.js      reads your Obsidian notes (and saves facts it's told)
src/voice.js       neural voice (runs on a background thread: voice-worker.js)
src/speech.js      speech recognition for push-to-talk (speech-worker.js)
renderer/          the window itself (HTML, CSS, JavaScript)
  index.html       page structure
  styles.css       all colors, sizes and animations (colors are at the top)
  boot.js          the boot sequence timeline
  reactor.js       draws the arc reactor
  core.js          the ring around the reactor: states, model keys
  talk.js          asking questions, push-to-talk, reading answers aloud
  sound.js         synthesized sound effects + voice effects
  dashboard.js     the three panels (and marking assignments done)
  accounts.js      the Google accounts sheet on the mail panel
  app.js           starts everything
tools/             helper scripts (voice + speech model downloads, samples,
                   make-icon.js draws the app icon)
build/             the app icon (icon.ico, icon.png) used by the installer
dist/              the built installer (made by `npm run dist`)
```

## Moving to a new laptop

Three things make up your JARVI(S): the **project folder** (the code), the
**settings folder** (settings, sign-ins, done assignments, saved choices)
and your **Obsidian vault** (memory).

> The settings folder contains your Google sign-ins and your private
> Brightspace link. Copy it with a USB stick or your own OneDrive, never
> to a public place or a GitHub repository.

**On the old laptop**

1. Close JARVI(S).
2. Copy these three folders to a USB stick (or a private OneDrive folder):
   - the project folder, e.g. `%USERPROFILE%\jarvis` (skip its `node_modules` and `dist`
     folders: they're rebuilt)
   - `%APPDATA%\jarvi(s)` (press Windows key + R, paste that, Enter)
   - your Obsidian vault folder

**On the new laptop**

3. Install **Node.js** LTS from https://nodejs.org.
4. Install **Claude Code** from https://claude.com/code, then open
   PowerShell, type `claude` and sign in once.
5. Optional: install **Obsidian** (https://obsidian.md) and **Ollama**
   (LOCAL-MODEL.md, steps 1–2).
6. Put the folders back:
   - the project folder at `C:\Users\<your name>\jarvis`
   - the settings folder at `%APPDATA%\jarvi(s)`
   - the vault anywhere; in Obsidian use **Open folder as vault** to open
     it (JARVI(S) then finds it by itself)
7. In PowerShell:
   ```
   cd $HOME\jarvis
   npm install
   npm run voices
   npm run speech-model
   npm run dist
   ```
8. Double-click `dist\JARVIS-Setup-0.1.0.exe`. The desktop shortcut
   appears.
9. If a panel says your Google sign-in expired, press **Retry** and sign
   in again.

**Shortcut** (just to run it, not change the code): copy only the
installer `dist\JARVIS-Setup-0.1.0.exe`, the settings folder and the
vault. Do steps 4–6 (skip the project folder), then run the installer.

## Security notes

- Google access is **read-only**: JARVI(S) can never send, delete or change
  your mail or calendar.
- `credentials.json` and `google-accounts.json` (your sign-ins) are listed
  in `.gitignore` so they're never uploaded to GitHub by accident. Don't
  share them. Removing an account also cancels its access at Google.
- Your Brightspace calendar link is private, like a password. It's kept
  in `config.json` in the settings folder, which is outside the project
  folder, so it can't end up on GitHub.
- The only thing the assistant can change is your own list of added
  assignments (`added-assignments.json` in the settings folder).

## Legal and privacy

### No warranty

JARVI(S) is a personal hobby project, shared as-is under the
[MIT License](LICENSE). It comes with **no warranty**: use it at your own
risk. It is not a service: the author runs no server, collects nothing
and never sees your data.

### Names and trademarks

"JARVIS", "Iron Man" and the arc reactor are associated with Marvel
characters; this is an independent fan project, **not affiliated with or
endorsed by Marvel or Disney**, and it contains no Marvel or Disney art,
audio or footage. The reactor is drawn from scratch in code. The optional
"jarvis" voice is a mix of standard Kokoro voices (see below); it contains
no recording of any actor.

Claude is a trademark of Anthropic; Gmail and Google Calendar of Google;
Brightspace of D2L; Obsidian of Dynalist Inc.; Ollama of Ollama Inc. They
are named only to say what JARVI(S) works with. None of them endorse it.

### Your data: what JARVI(S) reads and where it goes

| Data | Where it comes from | Where it goes |
|---|---|---|
| Calendar events | Google Calendar (read-only) | stays on your PC, except below |
| Emails (sender, subject, preview) | Gmail (read-only) | stays on your PC, except below |
| Assignments | your Brightspace calendar link | stays on your PC, except below |
| Your notes | your Obsidian vault | stays on your PC, except below |
| Your voice | your microphone, only while you hold the talk key | turned into text **on your PC** (no recording is kept or sent) |
| Your questions | you | **Claude mode:** sent to Anthropic, with a short summary of the dashboard and any matching notes. **Local mode:** stay on your PC. |

- In **Claude mode**, your question goes to Anthropic through Claude Code,
  with a summary of your assignments, calendar, priority email (senders,
  subjects, previews) and the matching notes from your vault. Anthropic's
  terms and privacy policy apply. Use **local mode** to keep everything on
  your computer.
- There is **no tracking, analytics or telemetry**. Nothing is uploaded
  anywhere else.
- Google access is **read-only** (`calendar.readonly`, `gmail.readonly`).
  JARVI(S) can't send, delete or change email or events. You can remove its
  access any time at https://myaccount.google.com/permissions.
- You use **your own** Google Cloud project and **your own** Claude Code
  sign-in. Follow Google's and Anthropic's terms, and your school's rules
  for its systems.

### Keep your secrets out of GitHub

Your private files live in your settings folder (`%APPDATA%\jarvi(s)` on
Windows), **not** in the project folder: `config.json` (including your
Brightspace link, which works like a password), `credentials.json`,
`google-accounts.json` (your Google sign-ins) and `added-assignments.json`.
`.gitignore` also blocks these names in the project folder in case you
copy one there by mistake. Never paste them into an issue or a chat.

If a secret ever leaks: reset the Brightspace link (Calendar → Subscribe →
reset or regenerate the feed), remove the app at
https://myaccount.google.com/permissions, and delete the OAuth client in
Google Cloud Console and make a new one.

### Downloaded parts (not included in this repository)

`npm run voices`, `npm run speech-model` and Ollama download these from
their own publishers, under their own licenses:

| Part | License |
|---|---|
| Kokoro-82M voice model (hexgrad), via sherpa-onnx | Apache 2.0 |
| "Jarvis LVM" voice style vectors (StealthAI, huggingface.co/broduer/Jarvis): blends of Kokoro voices | Apache 2.0 |
| Piper voices (rhasspy) | see each voice's model card |
| Moonshine speech recognition (Useful Sensors) | MIT |
| sherpa-onnx (k2-fsa) | Apache 2.0 |
| Qwen2.5 local model (Alibaba), via Ollama | Apache 2.0 |

Fonts in `renderer/fonts/` (Chakra Petch, JetBrains Mono) are under the SIL
Open Font License; their license files are next to them.

