---
name: JARVI(S)
description: A radial arc-reactor HUD whose core is the assistant; theatre at boot, stillness at idle.
colors:
  ground: "#03070a"
  panel: "rgba(7, 19, 28, 0.82)"
  reactor-cyan: "#46e1ff"
  signal-amber: "#ffb03a"
  alarm-red: "#ff4b5c"
  text: "#dcf6ff"
  text-secondary: "#93bccb"
  text-quiet: "#6f97a7"
  line: "rgba(70, 225, 255, 0.2)"
  line-soft: "rgba(70, 225, 255, 0.09)"
  line-strong: "rgba(70, 225, 255, 0.5)"
  hot-white: "#ffffff"
typography:
  numeral-giant:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "clamp(56px, 6.6vw, 104px)"
    fontWeight: 500
    lineHeight: 0.86
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  greeting:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(28px, 3.4vw, 44px)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "0.01em"
  wordmark:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "19px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.01em"
  hub-state:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(12px, calc(var(--core) * 0.029), 18px)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.2em"
  panel-heading:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.16em"
  title:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.3
  answer:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.14em"
  key-label:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(10px, calc(var(--core) * 0.021), 12.5px)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.16em"
  data:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.35
    fontFeature: "tnum"
  readout-value:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "clamp(11.5px, calc(var(--core) * 0.025), 14.5px)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.02em"
    fontFeature: "tnum"
  log:
    fontFamily: "JetBrains Mono, Consolas, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: "0.04em"
rounded:
  none: "0px"
spacing:
  gutter: "clamp(14px, 1.7vw, 26px)"
  stack: "clamp(12px, 1.6vh, 18px)"
  inset: "18px"
  topbar: "44px"
  core: "min(63vh, 41vw, calc(100vw - 2 * 250px - 4 * clamp(14px, 1.7vw, 26px)))"
components:
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
  panel-heading:
    textColor: "{colors.reactor-cyan}"
    typography: "{typography.panel-heading}"
    padding: "13px 18px 12px"
  panel-lost:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.alarm-red}"
  state-badge-live:
    textColor: "{colors.reactor-cyan}"
    typography: "{typography.label}"
    padding: "3px 7px"
  state-badge-demo:
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
    padding: "3px 7px"
  state-badge-offline:
    textColor: "{colors.alarm-red}"
    typography: "{typography.label}"
    padding: "3px 7px"
  command-bar:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
    height: "48px"
    width: "min(100%, 640px)"
  command-bar-listening:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.signal-amber}"
    height: "48px"
  suggestion-button:
    backgroundColor: "rgba(70, 225, 255, 0.05)"
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    height: "30px"
    padding: "0 13px"
  suggestion-button-hover:
    backgroundColor: "rgba(70, 225, 255, 0.14)"
    textColor: "{colors.hot-white}"
  button:
    backgroundColor: "rgba(70, 225, 255, 0.06)"
    textColor: "{colors.reactor-cyan}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    height: "32px"
    padding: "0 14px"
  button-hover:
    backgroundColor: "rgba(70, 225, 255, 0.16)"
    textColor: "{colors.hot-white}"
  button-retry:
    backgroundColor: "rgba(255, 75, 92, 0.08)"
    textColor: "{colors.alarm-red}"
    typography: "{typography.label}"
    height: "32px"
    padding: "0 14px"
  ring-key:
    textColor: "{colors.text-secondary}"
    typography: "{typography.key-label}"
  ring-key-button:
    textColor: "{colors.reactor-cyan}"
    typography: "{typography.key-label}"
  ring-key-lit:
    backgroundColor: "rgba(70, 225, 255, 0.85)"
    textColor: "{colors.ground}"
    typography: "{typography.key-label}"
  hub:
    textColor: "{colors.text}"
    typography: "{typography.hub-state}"
  panel-tool:
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.none}"
    size: "26px"
  panel-tool-on:
    backgroundColor: "rgba(70, 225, 255, 0.1)"
    textColor: "{colors.reactor-cyan}"
  undo-bar:
    backgroundColor: "rgba(70, 225, 255, 0.07)"
    textColor: "{colors.text-secondary}"
    padding: "9px 18px"
  remove-confirm:
    backgroundColor: "rgba(255, 75, 92, 0.14)"
    textColor: "{colors.hot-white}"
    typography: "{typography.label}"
    height: "24px"
    padding: "0 10px"
---

# Design System: JARVI(S)

## Overview

**Creative North Star: "The Reactor Is the Assistant"**

JARVI(S) is a radial heads-up display built around one object: an arc-reactor core set high in the centre of the window. That core is the assistant. It ignites during the boot and stays as JARVI(S) itself. Its hub says what it is doing (Standby, Listening, Decoding, Thinking, Speaking, Fault). Its segmented ring lights the Claude model that is answering, and the day's data orbits it. Deadlines sit to the left, the calendar and priority mail sit to the right, and the command bar sits underneath, so every column leans toward the core. The world is blue-black glass and cyan light: hairline rings, thick segmented key arcs, tick rings, a faint hex grid, and chamfered slab panels whose cut corners point at the reactor.

The intent source is the direction contract in `.impeccable/surfaces/renderer-index-html.md` (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM). The layout comes from a radial JARVIS desktop reference that the user pinned. All artwork is original. This file records the world as shipped in `renderer/styles.css`, `index.html`, `core.js`, `reactor.js`, `boot.js`, `talk.js`, `dashboard.js` and `app.js`. Where the build and the contract differ, the build wins and the difference is noted. Reference captures are in `.impeccable/review/`: `desktop.png` (idle), `desktop-answer.png` (Speaking, Sonnet lit), `small.png` (short window) and `boot.png` (boot). The `old-world/` folder there shows the discarded previous design and is not a reference.

Mode is Operate: the window stays open all day, often beside a running game. The drama is spent once, at boot, at Experience grade. After that the dashboard is an instrument: dense, legible, and still. Theatre at launch, calm afterwards.

**Key Characteristics:**
- Radial composition: a central reactor core flanked by two columns, with leader lines tying ring readouts to their panels.
- One accent of structure (cyan), one of the human and time pressure (amber), one of alarm (red). Nothing else carries hue.
- Two typefaces with strict jobs: JetBrains Mono for anything you count or read as a time, and Chakra Petch for the interface voice.
- Square geometry only: chamfer cuts, L-brackets, diamonds, skewed bars and rings. There is no border radius anywhere.
- Light is emitted rather than cast. Glow belongs to emitters, and surfaces carry no drop shadows.
- At idle nothing moves except the minute.

### Motion and idle cost (binding)

**The Still Idle Rule.** The app must cost about 0% CPU/GPU when nothing is happening. These rules are binding on every future surface and change:
- **No infinite animation or rAF loop at idle.** The canvas reactor runs a `requestAnimationFrame` loop only while a reason is registered (`Core.wake('boot' | 'sync' | 'think' | 'listen' | 'speak')`). When the last reason rests, it draws one still frame and stops.
- **One minute tick.** The clock, the date, every countdown ("5h 19m"), "Synced N ago" and the ring readouts update on a single `setTimeout` that is aligned to the minute boundary. Never add a seconds display or a per-second timer.
- **Static layers only.** The hex grid, scanlines, top light and core vignette are backgrounds of one `.hexgrid` element, painted once. It is `position: absolute`, not `fixed`. Do not add full-window animated layers.
- **Leader lines are redrawn only on resize.** `Core.layoutLeaders()` runs once after boot and then on `resize`. Nothing else may redraw them.
- Infinite CSS animations are allowed only on transient states: the amber blink of a pending boot status, a syncing sync-dot, a loading or syncing panel badge, and the skeleton shimmer. Each one ends when its state ends. The Signal-lost icon blinks 3 times and stops.
- The boot's 50 ms readout timer is cleared at hand-off. Tweens (`Util.tween`) use rAF only for their own duration.
- `prefers-reduced-motion: reduce` shortens every animation and transition to 0.01 ms with 1 iteration. The boot then runs its fast path.

Divergence from the contract: the contract says the inner arcs spin "only while thinking". The build also spins the reactor at speed 1.4 while sources sync, and lets it drift slowly at speed 0.25 while listening or speaking. In every case it returns to stillness.

## Colors

A blue-black ground lit by a single cyan, with amber and red held back for meaning.

### Primary
- **Reactor Cyan** (#46e1ff): structure and live signal. It colours the ring hairlines, ticks, arcs and segments, the canvas reactor, the panel corner brackets and bevels, panel headings, the "Live" badge, OK statuses, the caret and focus outline, button text, the inverse month tag and the NOW flag. Most uses are alpha steps of cyan (`rgba(70, 225, 255, a)`) rather than new colours: 0.045 to 0.09 for segment fills and row washes, 0.12 to 0.26 for hover and active fills, and 0.85 for a lit model segment.

### Secondary
- **Signal Amber** (#ffb03a): the human, and things that are soon or waiting. It colours the greeting under the clock and the boot greeting, what you said (the `> ` line above an answer), the Listening hub state, the command bar frame and mic cell while you hold to talk, and toggles you set (Mute pressed). It also marks deadlines due within 3 days (the "soon" urgency), the "In 6h 53m" next-event flag, the pending WAIT status during boot, the syncing sync-dot, and the Refresh segment while a sync is running. The canvas reactor carries two small amber marker ticks on its scanning ring as part of its own artwork.

### Tertiary
- **Alarm Red** (#ff4b5c): due within 24 hours, and fault. It colours critical assignment rows (red countdown, red gauge, and a faint red wash from the left), the Due 24h readout and its ring segment, CRITICAL and FAILED boot statuses, the whole Signal-lost panel (frame, border, heading, hatching, title and Retry), the Offline badge, "N sources offline" in the top strip, the Fault hub state and error replies.

### Neutral
- **Reactor Ground** (#03070a): the page background, painted on `<html>` only so that the hex-grid layer can sit between `html` and `body`. It is also the text colour on solid cyan fills (the month tag, the NOW flag and a lit model key).
- **Panel Glass** (rgba(7, 19, 28, 0.82)): slab panels and the command bar. The translucency lets the hex grid read faintly through.
- **Ice Text** (#dcf6ff): primary text, the giant numerals and assignment, event and mail titles.
- **Steel Text** (#93bccb): secondary text such as due lines, locations, snippets, ring key labels, the Demo badge and the empty state.
- **Quiet Steel** (#6f97a7): quiet labels such as readout captions, the hub model line, hints, timestamps and the placeholder.
- **Hairline** (line, rgba(70, 225, 255, 0.2)), **Soft Hairline** (line-soft, 0.09) and **Strong Hairline** (line-strong, 0.5): panel borders and header rules, row dividers, and the edges of the command bar, buttons and keycaps.
- **Hot White** (#ffffff): the hover text colour for every interactive cyan element, the selection text and the bright core of the boot sweep line.

### Named Rules
**The Three Signals Rule.** Cyan is structure and live signal. Amber is the human, and "soon" or "waiting". Red is due within 24 hours, or a fault. Nothing decorative takes amber or red, and no other hue enters the palette. (The one exception is the Windows close button: its hover uses the platform's own close red.)

**The Alpha Ladder Rule.** Build new tints as alphas of Reactor Cyan, Signal Amber or Alarm Red through the `--cyan-rgb`, `--amber-rgb` and `--red-rgb` channels. Do not mint a new hex value.

**The Demo Is Never Live Rule.** Demo data never wears the colour of live data. The badge reads "Demo data" in Steel Text with a dashed border, boot statuses read "DEMO · n ITEMS" in Steel Text, and the top strip reads "Demo mode". Cyan "Live" and "OK" belong to real sources only.

## Typography

**Display / Numeral Font:** JetBrains Mono (with Consolas, monospace), self-hosted at weights 400, 500 and 700.
**Body / UI Font:** Chakra Petch (with Segoe UI, system-ui, sans-serif), self-hosted at weights 400, 500, 600 and 700.

**Character:** Chakra Petch's squared, cut terminals match the chamfered slabs and give the interface an engineered voice. JetBrains Mono gives every number a fixed width, so countdowns and times never jitter as they change.

### Hierarchy
- **Giant Numeral** (JetBrains Mono 500, clamp(56px, 6.6vw, 104px), line-height 0.86, -0.04em, tabular): the clock at top left and the day of the month at top right, with a soft cyan glow. AM/PM sits at 0.2em in cyan.
- **Greeting** (Chakra Petch 600, clamp(28px, 3.4vw, 44px), 1.1): the boot greeting only ("Good morning, sir."), in amber with an amber glow. The form of address comes from config `callMe`.
- **Wordmark** (JetBrains Mono 500, 19px): `JARVI(S)` in capitals in the top strip. Mono keeps the parentheses round and the capitals evenly spaced.
- **Hub State** (Chakra Petch 600, scales with the core up to 18px, 0.2em, caps): the assistant's state word in the hub.
- **Panel Heading** (Chakra Petch 600, 12.5px, 0.16em, caps, cyan): panel titles. At widths up to 1240px the tracking drops to 0.1em and "Upcoming" is dropped.
- **Title** (Chakra Petch 500, 15px, 1.3): assignment titles. Event titles and mail subjects use 14.5px.
- **Answer** (Chakra Petch 400, 15px, 1.55): the assistant's reply, `pre-wrap`, in a column no wider than 64ch. The command input also uses 15px.
- **Body** (Chakra Petch 400, 14px, 1.45): the base text, plus due lines and locations at 12.5px and mail snippets at 13px (clamped to 2 lines).
- **Label** (Chakra Petch 600, 11 to 11.5px, 0.14em, caps): buttons, badges, the sync line, the command hint, tags and suggestion buttons.
- **Key Label** (Chakra Petch 600, scales with the core between 10px and 12.5px, 0.16em, caps): ring keys and readout captions.
- **Data** (JetBrains Mono 500, 11.5 to 14px, tabular): course codes (11.5px, 0.06em), countdowns (14px), event times (13px), counts, mail ages and keycaps.
- **Readout Value** (JetBrains Mono 600, scales with the core between 11.5px and 14.5px, tabular): the four ring readouts. A trailing AM/PM shrinks to 0.68em.
- **Log** (JetBrains Mono 400, 12px, 1.75, 0.04em): the boot diagnostics. The boot percentage is a 44px mono numeral in cyan with a glow.

### Named Rules
**The Counted Things Are Mono Rule.** Numerals, times, countdowns, counts, course codes, timestamps and keys use JetBrains Mono with tabular figures. Everything you read as words uses Chakra Petch.

**The Tracked Caps Rule.** Interface labels (headings, keys, badges, buttons, hints and the hub state) are uppercase Chakra Petch tracked from 0.14em to 0.22em. Content (titles, snippets and answers) is never uppercased.

## Layout

The layout is a three-column radial grid: `minmax(0, 1fr) var(--core) minmax(0, 1fr)`, with a 44px top strip spanning all three columns. Column gap and outer padding are the gutter, `clamp(14px, 1.7vw, 26px)`. The window never scrolls, and only panel bodies and the dialogue scroll.

- **The core size** (`--core`) is `min(63vh, 41vw, 100vw - 2 × 250px - 4 × gutter)`. The reactor grows as large as the window allows while each side column keeps at least 250px.
- **The centre column** holds the core near the top (4px below the strip, so its centre sits at about 37% of the height). Under it is the dialogue, a reading band that takes the remaining height at `min(100%, 64ch)` wide. Then come the command bar (48px, at most 640px wide) and the keyboard hint.
- **The left column** holds the giant clock, the amber greeting line under it, and then the assignments panel.
- **The right column** holds the giant day numeral with an inverse cyan month tag and the weekday, then the calendar panel (flex-grow 1.15) and the priority mail panel.
- **Column stack gap** is `clamp(12px, 1.6vh, 18px)`. Panels split the remaining height with `flex: 1 1 0`.
- **Panel rhythm:** an 18px horizontal inset everywhere. Headers are padded 13px/12px vertically, and rows 12px top and 13px bottom, divided by Soft Hairlines.
- **Leader lines:** one SVG in window pixels. Each readout gets a short spoke from just outside the segments (ring radius 448) to just outside the outer ring (500). The line then runs to a bend 18px before the panel edge and across to that edge, ending in a 2.5px dot. A 1.5px dot marks the origin. The stroke is 1px cyan at 0.4. Due 24h (-45°) and Due 7d (-135°) lead to the assignments panel. Next (45°) leads to the calendar and Mail (135°) to priority mail.

**Responsive behaviour.** At a height of 780px or less, the boot log tightens, the keyboard hint and the empty-state sentence are hidden (the suggestion buttons stand alone), and the Signal-lost card drops its icon and sets its title at 18px. At a width of 1240px or less, "Upcoming" drops from the heading, gauges show 7 bars instead of 14, "Synced N ago" hides unless a source is offline, and heading tracking tightens. On macOS the top strip leaves 72px for the traffic lights and hides the custom window controls.

## Elevation & Depth

The interface is flat with emitted light. No surface casts a shadow. Depth comes from three planes: the ground with its single static background layer, the translucent Panel Glass slabs above it, and light-emitting elements on top. The background layer stacks fine horizontal scanlines, a faint cyan light falling from above, a radial fade that clears the hex grid around the core, and a 42 × 75px hex-grid SVG at 0.075 opacity. The canvas reactor composites additively (`lighter`), so overlapping rings add up like real light. Its dark hub is drawn with normal compositing so it can hold text.

### Shadow Vocabulary
- **Numeral glow** (`text-shadow: 0 0 28px rgba(70, 225, 255, 0.28)`): giant clock and date.
- **Wordmark glow** (`text-shadow: 0 0 16px rgba(70, 225, 255, 0.45)`): the wordmark.
- **Boot glow** (`text-shadow: 0 0 18px rgba(70, 225, 255, 0.5)`): the boot percentage. The sweep line uses `box-shadow: 0 0 18px 2px rgba(70, 225, 255, 0.6)`.
- **Status glow** (`text-shadow: 0 0 10px rgba(70, 225, 255, 0.6)`, or the red equivalent): OK and FAILED boot statuses.
- **Human glow** (`text-shadow: 0 0 24px rgba(255, 176, 58, 0.45)`): the amber boot greeting.
- **Alarm glow** (`text-shadow: 0 0 18px rgba(255, 75, 92, 0.5)`): the "Signal lost" title.

### Named Rules
**The Emitters Only Rule.** Glow is a property of things that emit light: the reactor, giant numerals, the wordmark, boot readouts, the greeting and alarms. Panels, rows and buttons never glow, and nothing uses an offset drop shadow.

## Shapes

All corners are square (`0px`). The form language is cut, bracketed and radial:

- **Chamfer cuts at 45°, facing the core.** Side panels cut the two corners nearest the reactor by 14px: left panels lean right and right panels lean left. The command bar cuts its two top corners by 10px. Suggestion buttons cut their top-left and bottom-right corners by 7px. Every cut carries a bevel line along it (2px on slabs, 1px on suggestions), drawn with gradients in the frame colour.
- **L-brackets.** Corners that are not cut carry 16 × 2px L-brackets in the frame colour (12 × 2px on the command bar). The bracket colour comes from `--frame`, so a faulted panel's brackets turn red.
- **Diamonds.** Status dots and urgency bullets are 6px squares rotated 45°.
- **Skewed bars.** The 14-day gauge uses 5 × 10px bars skewed -18°.
- **Rings and segments.** The core ring is built in a 1000-unit SVG: outer hairline at radius 492, tick ring at 474 (about 120 ticks), faint hairline at 444, key segments from 362 to 430, and an inner hairline at 352. Four accent arcs sit at radius 462: two thick (5px) arcs at -64° to -40° and 116° to 140°, and two thin (2px) arcs at 40° to 64° and -140° to -116°.
- **Hatching.** A faulted panel body carries 135° stripes of Alarm Red at 0.045.
- **Icons** are inline SVG symbols on a 24-unit grid, stroked at 1.6 with square line caps.

## Components

### The Core (signature)
The reactor is the assistant's face. It is a square of `--core` with four layers:
- **Segment ring:** 16 SVG segments of 22.5° each, drawn once, with a 0.9° gap either side. At rest a segment is filled cyan at 0.045 with a 0.3 stroke. Key segments are filled at 0.09 with a 0.55 stroke.
- **Model keys** at -22.5°, 0° and 22.5° (HAIKU, SONNET, OPUS) show which Claude model is answering. The lit segment fills cyan at 0.85 with a full stroke, and its label turns Reactor Ground at weight 700. Only one model is lit at a time, and none is lit while routing.
- **Button keys** at 157.5°, 180° and 202.5° are real `<button>`s: FULL (EXIT in fullscreen), MUTE (MUTED when pressed) and REFRESH. Their labels are rotated 180° so they read upright on the lower arc. On hover a button's segment tints cyan at 0.22. When pressed (Mute) or busy (Refresh during a sync), the segment turns amber.
- **Live readouts** on the ±45° and ±135° diagonals: DUE 24H, DUE 7D, NEXT and MAIL. Each has a key-label caption above a mono value, and the lower two are flipped to read upright. A value shows "–" until its source answers. When something is due within 24 hours, the Due 24h value turns red and its segment turns red (fill 0.14, stroke 0.8). Leader lines join each readout to its panel (see Layout).
- **Hub** (0.26 × core wide, centred): the state word over a model line in Quiet Steel. Standby is Ice Text with "Claude ready". Listening is amber with "Release to send". Decoding is Ice Text with "Offline speech". Thinking is cyan with "Routing" until a model is chosen. Speaking is cyan with the model name, such as "Claude Sonnet". Fault is red with its source ("Claude link", "Microphone" or "Speech").
- **Canvas reactor** (inset 15%, so 70% of the core): from outside in, an outer tick ring, a boundary circle, three slow long arcs, a scanning arc with a fading tail and two amber markers, a counter-rotating dashed ring, ten coil wedges, a bright inner ring, and a dark hub with a white-hot rim. Behind the hub is a ring of light in the accent colour: cyan for JARVI(S) and amber while you speak. That ring swells with the voice or microphone level. It spins at 1.4 while booting, syncing or thinking, drifts at 0.25 while listening or speaking, and otherwise holds one still frame.

### Cards / Containers (chamfered slab panels)
- **Corner Style:** square, with two 14px chamfers facing the core and bevel lines, plus L-brackets on the outer corners.
- **Background:** Panel Glass, with a 1px Hairline border. The header has a Hairline bottom rule.
- **Header:** a cyan tracked-caps heading, then a mono count in Steel Text, then a state badge pushed right. A panel may end its header with one **tool button**: a 26px square with a Hairline border and a 16px Steel Text icon; hover, and the open state of what it controls, give it a cyan border, cyan icon and cyan 0.1 fill. The only one today is the accounts button on Priority mail. The badge is outlined in its own colour and padded 3px 7px. It reads "Live" (cyan), "Demo data" (Steel Text, dashed), "Linking" or "Syncing" (Steel Text, blinking only while loading) or "Offline" (red).
- **Body:** scrolls with a 6px cyan scrollbar. Overflow fades out over the last 28px (64px on the calendar, so a day label never sits alone at the bottom).
- **Loading:** five skeleton rows that shimmer in cyan, only while loading.
- **Shadow Strategy:** none (see Elevation & Depth).

### Rows
- **Assignment:** a diamond-bulleted course code and countdown on one line, the title on the next, then the due line and a 14-bar gauge. The gauge lights one bar per elapsed day of the 14-day window. Urgency sets the countdown, bullet and gauge colour: cyan by default, amber under 3 days, red under 24 hours (with a red wash from the left). The whole row is a button that marks the assignment done (click, Enter or Space). On hover it takes a cyan 0.07 wash, the title turns cyan, and the diamond bullet turns into a check mark in the urgency colour.
- **Undo bar:** after an assignment is marked done, a bar sits at the top of the list for 8 seconds: a cyan 0.07 fill with a Hairline bottom rule, "Done:" in Steel Text, the title in Text (one line, ellipsis), and a 24px outlined Label-type UNDO button in cyan, flush right. Hover gives it a cyan border, a 0.14 fill and Hot White text. Completion never happens without this way back.
- **Calendar:** day groups headed in tracked caps with a mono date for Today and Tomorrow. Events sit on a 70px mono time column, with the end time below in Quiet Steel. A running event gets a cyan 0.07 wash and a solid cyan NOW flag. The next event within 24 hours gets an amber outlined "IN 6H 53M" flag.
- **Mail:** each message is a full-width button. The sender (600, Steel Text) and mono age sit on one line, then the subject, a 2-line snippet and outlined tags. On hover the row takes a cyan 0.06 wash and the subject turns cyan. Clicking opens the message in Gmail.

### Google accounts sheet
The accounts tool button on Priority mail opens a sheet that takes the mail list's place inside the same panel (no overlay, no new window). It starts with a "GOOGLE ACCOUNTS" Label in Steel Text, then one row per account: the address (Chakra Petch 14px, Text, ellipsis), an amber "SIGNED OUT" Label when its sign-in expired, and a 24px outlined REMOVE button in Steel Text that turns red on hover. Removing takes two clicks: the first turns the button into CONFIRM with a red border, a red 0.14 fill and Hot White text, and it reverts after 4 seconds. Below the list are a primary button ("Add another account", or "Add an account" when the list is empty, then "Waiting for Google…" while the browser sign-in is open), a Quiet Steel 13px note that says what will happen and that access is read-only, and a cyan 13px status line for the last result. Without credentials.json the add button is disabled at 0.5 opacity and the note says what to set up. The tool button or Esc closes the sheet.

### Fault: Signal lost
A source that fails takes over its own panel only. The frame, brackets, border and heading turn red, and the body is hatched. A centred card holds a 40px signal-lost icon (blinks 3 times, then holds), the title "SIGNAL LOST" (Chakra Petch 700, 22px, 0.22em, alarm glow), the error message in Steel Text (max 34ch), and a red Retry button. The badge reads "Offline". The top strip reads "N source(s) offline" in red with a red dot. The rest of the dashboard carries on.

### Buttons
- **Shape:** square, 32px tall, padded 0 14px, with a 1px Strong Hairline border.
- **Primary (`.btn`):** cyan label on a cyan 0.06 fill. Hover moves to 0.16, a full cyan border and Hot White text. Active is 0.26. Transitions run 0.15s ease.
- **Retry:** the same shape in red (border 0.6, fill 0.08). Hover is a full red border, 0.18 fill and Hot White text.
- **Focus:** every focusable element uses a 2px solid cyan outline offset 2px. Inside tight cells (ring keys, mic and send) it is inset.

### Suggestion buttons
These form the dialogue's empty state: "What's first tonight?", "Tomorrow's schedule" and "Mail to answer". One click asks the question. They are 30px tall with 7px chamfers on opposite corners and a 1px bevel, Steel Text tracked caps, and a cyan 0.05 fill. Hover turns the edge cyan, the fill to 0.14 and the text Hot White. A Quiet Steel sentence leads them ("Ask anything: deadlines, your schedule, a maths problem, an essay plan. Or try:"). Both disappear once a question has been asked.

### Inputs / Fields: the command bar
The command bar is the primary action: a 48px Panel Glass bar, at most 640px wide, with a Strong Hairline border. Its top corners are cut by 10px with bevels facing the core, and its bottom corners carry 12px L-brackets. Inside, from left to right: a 48px mic cell, the input ("Ask JARVI(S) anything", Chakra Petch 400 15px, cyan caret), and a 48px send cell, separated by Hairlines. Focus-within turns the border cyan. While you hold to talk, the frame and border turn amber and the mic cell takes an amber 0.14 fill. Below the bar, a hint in Label type shows keycaps: `Enter` ask · hold `` ` `` to talk · `Esc` stop. Keycaps are mono 11px with a 1px Strong Hairline border and a 2px bottom edge.

### Dialogue
The answer reads under the core in a column at most 64ch wide. What you said shows as an amber mono 12px line prefixed with a Quiet Steel `> `. The reply streams in Answer type, and errors turn red. A long answer fades out at the top over 18px instead of being cut off.

### Navigation: the top strip
A 44px drag region holds the wordmark, then a sync line in Label type. The sync line has a diamond dot (cyan when OK, blinking amber while syncing, red when a source is lost), a status ("All systems nominal", "Syncing sources", "Demo mode" or "N sources offline"), and "/ Synced N ago" in Quiet Steel. The window controls are flush right: 46 × 34px transparent cells, with a cyan 0.12 hover and the platform close red on the close button.

### Boot sequence (signature, Experience grade)
The boot is about 5.3 s from cold. A click or any key skips it.
1. **0.0 s:** four 44px viewfinder corners slide in 20px from the window edges, and a 2px cyan-to-white sweep line crosses the screen top to bottom in 1.1s.
2. **0.2 s:** the reactor ignites (power tweens up over 1.4s, spin rises from 0.2 to 1.6), and its outer ticks light clockwise as boot progress grows. Top right, a "BOOT SEQUENCE" caption sits over a 44px cyan percentage and a `T+0.00s` timer.
3. **0.4 s:** diagnostic lines type out bottom left in Log type, 3 characters every 12 ms, each prefixed `>` with a dotted leader to its status. Source lines wait in blinking amber "WAIT" for real data, then resolve to cyan "OK · 7 ASSIGNMENTS", Steel Text "DEMO · 7 ASSIGNMENTS" or red "FAILED". A deadline line reports "CLEAR" or "n CRITICAL". The last line is "ALL SYSTEMS NOMINAL", "SYSTEMS DEGRADED" or "DEMO MODE · NO LIVE SOURCES YET".
4. **About 3.3 s:** the amber greeting rises bottom right with a cyan mono summary ("5 DUE THIS WEEK · 8 PRIORITY MESSAGES") and is spoken.
5. **About 4.4 s, assemble:** the boot text fades out (0.35s) while the reactor stays put. Its white-hot centre cools into the dark hub, and its spin eases to 0.3. The top strip drops in 16px (0.6s). The side columns slide in 48px toward the core (0.75s, staggered by 0.12s per item). The ring scales up from 0.9 with a -12° turn (0.9s). Keys and hub flicker on (0.7s, after 0.35s). Dialogue and command bar rise 18px (0.7s, after 0.3s). Leader lines and the hex grid fade in. All entrances use `cubic-bezier(0.16, 1, 0.3, 1)`.
6. **About 5.3 s:** the one-shot animations finish, the assemble class is removed, and the reactor rests on a still frame.

When the boot is skipped or reduced motion is on, the hand-off takes 250ms. A skipped greeting is spoken once the data arrives.

## Do's and Don'ts

### Do:
- **Do** keep the reactor at the centre as the assistant. New assistant states belong in the hub word, the model line and the ring, not in a new panel.
- **Do** use Reactor Cyan (#46e1ff) for structure and live signal, Signal Amber (#ffb03a) for the human and for "soon" or "waiting", and Alarm Red (#ff4b5c) only for due within 24 hours and for faults.
- **Do** set every numeral, time, countdown, count and course code in JetBrains Mono with tabular figures, and every UI label in tracked-caps Chakra Petch.
- **Do** cut slab corners at 45° on the side that faces the core, with a bevel line, and bracket the other corners with 16 × 2px L-brackets.
- **Do** let a failing source fail inside its own panel as "Signal lost" with Retry, and keep the rest of the HUD live.
- **Do** give every action that removes something a way back: Undo for completed assignments, a two-click Confirm for removing an account.
- **Do** keep panel tools inside their panel: a header tool button, with its content taking the panel body's place.
- **Do** label demo data as demo everywhere it appears, in Steel Text with a dashed outline. Never use the cyan "Live" treatment for it.
- **Do** register motion with `Core.wake(reason)` and end it with `Core.rest(reason)`, so the reactor returns to one still frame.
- **Do** update anything time-based on the single minute tick, and redraw leader lines only on resize.
- **Do** keep background effects in the one static `.hexgrid` layer.

### Don't:
- **Don't** run an infinite animation or a rAF loop at idle. Infinite blinks and shimmers are allowed only on pending, syncing or loading states, and they must end with those states.
- **Don't** add a seconds display, a per-second timer or a ticking readout to the dashboard.
- **Don't** add full-window animated or `position: fixed` layers.
- **Don't** use border radius, offset drop shadows or glows on panels, rows or buttons.
- **Don't** introduce a hue outside cyan, amber and red, or use amber or red for decoration.
- **Don't** flatten the layout into three equal content columns under a header bar. The centre column is the core, sized by `--core`, and the side columns lean toward it.
- **Don't** use SHIELD or Marvel marks, film characters or third-party app logos. The artwork is original.
