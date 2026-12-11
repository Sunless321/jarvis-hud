# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Electron + plain HTML/CSS/JS, no frameworks (user's choice). Runs on Windows (primary) and macOS on Apple Silicon. Packaged as a Windows .exe with electron-builder.

## Users

One person: a university student and beginner programmer (knows some C, little JavaScript). The app is left open all day, often on a second screen or behind other windows, and glanced at between classes and while working.

## Product Purpose

A personal heads-up display that answers "what do I need to deal with?" in one glance: upcoming Brightspace assignments (next 14 days), the next 7 days of Google Calendar events, and school-related Gmail messages that are probably important. At its centre is a Claude assistant: the reactor core is JARVI(S) itself, answering typed or spoken questions about the dashboard and school work, and adding assignments when asked. Success: nothing due is missed, and the dashboard is comfortable to keep open for hours.

## Positioning

A private, single-user school command center that combines three sources the student otherwise checks separately, and opens with a deliberately theatrical boot sequence that makes checking deadlines feel like an event.

## Operating Context

- Data sources: Brightspace calendar iCal feed (URL in config), Google Calendar (calendar.readonly), Gmail (gmail.readonly) through OAuth Desktop credentials stored locally. One or more Google accounts (e.g. school and personal) can be linked from the accounts button on the Priority mail panel; the calendar and mail panels merge them.
- Assignments the user asks the assistant to add are stored locally (added-assignments.json) and listed with the Brightspace ones.
- Clicking an assignment marks it completed: it leaves the list (remembered locally), with an 8-second Undo.
- Priority email is decided by editable rules in config.json (no AI).
- Clicking an email opens it in Gmail in the default browser.
- Auto-refresh every 10 minutes plus a manual refresh button.
- Assistant: the reactor core is the assistant. It talks to Claude through the Claude Code CLI (`claude -p`) on the user's own Claude subscription, so there is no API cost. Each question starts on Haiku and escalates to Sonnet or Opus by difficulty; the answering model lights on the ring. The assistant's only write action is adding an assignment to the local list; it cannot change Google data.
- Push-to-talk: hold the `` ` `` key or the mic button. Speech is transcribed offline by the Moonshine tiny model.
- Privacy: with each question, a short text summary of the dashboard (assignment titles and due dates, calendar events, priority email senders, subjects and snippets) is sent to Anthropic. The user approved this. Google account addresses and mail links are not included. Google access stays read-only.

## Capabilities and Constraints

- Full boot sequence plays on every launch (about 4–6 s), skippable by click or key press.
- Spoken greeting and answers in an offline British neural voice (Piper models via sherpa-onnx), falling back to the system voice (Web Speech API), with a mute toggle; synthesized sound effects only (Web Audio), with no audio files.
- Idle cost: the app must run beside a game. About 0% CPU at idle; Claude processes start only when a question is sent and exit right after the answer; the mic closes on release; the voice and speech models unload 30 s after use.
- Frameless, fullscreen-capable window; Esc exits fullscreen.
- Read-only access to Google data; secrets (credentials.json, google-accounts.json) never go into git. Removing an account revokes its access at Google.
- Each panel fails on its own into a "SIGNAL LOST" state with retry; the app never crashes because one source is down.
- Built in stages: 1) boot + demo data, 2) Google sign-in + Calendar, 3) Gmail + multiple accounts, 4) Brightspace, 5) packaging. Stages 1–3 are built; 2–3 await the user's Google Cloud setup for a live test.

## Brand Commitments

- Name is written exactly `JARVI(S)` (capitals, "S" in parentheses) everywhere the user sees it (user's decision, 2026-12-10). `jarvi(s)` survives only as the settings-folder name, so saved settings and sign-ins are kept; `jarvis` only for the npm package and folder.
- Visual direction pinned by the user: Iron Man–style futuristic HUD, glowing cyan with amber accents, arc-reactor boot animation, hex-grid background, scanlines, live clock. Original artwork only; no film logos, characters or audio.
- Greeting addresses the user by the form of address in config `callMe` (default "sir").

## Evidence on Hand

No live data yet: Google needs the user's credentials.json, and Brightspace is stage 4. Demo data is labeled DEMO in the UI until real sources are connected.

## Product Principles

1. The glance comes first: urgency (due within 24 h / 3 days) must read instantly.
2. Theatre at launch, calm afterwards: the drama lives in the boot; the dashboard must be comfortable to leave open all day.
3. Fail loudly per panel, never globally.
4. Code a beginner can read: simple files, plain comments.
