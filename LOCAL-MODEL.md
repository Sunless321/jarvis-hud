# Running JARVI(S) on a local AI model (no Claude needed)

JARVI(S) normally answers with **Claude**, through Claude Code and your
Claude subscription. If that subscription ever ends (or you just want to
stay offline), it can answer with an AI model that runs **on your own
computer** instead, using a free program called **Ollama**.

Everything else keeps working exactly the same: the dashboard, the voice,
push-to-talk, adding assignments, and your Obsidian memory.

| | Claude mode | Local mode |
|---|---|---|
| Cost | your Claude subscription | free |
| Internet | needed | not needed for the AI |
| Smarts | very smart (Haiku → Sonnet → Opus) | good for everyday questions, weaker at hard maths and long essays |
| Speed | answers start in about 1–2 s | about 15–20 s for the first question (the model loads), then about 1–2 s |
| Privacy | your question, the dashboard summary and memory notes go to Anthropic | nothing leaves your computer |
| Uses your PC | barely | the graphics chip and about 5 GB of memory **while answering**, freed 2 minutes later |

---

## Step 1: install Ollama

1. Open https://ollama.com/download in your browser.
2. Click **Download for Windows** and run `OllamaSetup.exe`.
3. Click **Install**. It installs for your user only (no admin password).
4. When it finishes, Ollama opens and puts a small llama icon in the
   system tray (bottom right, next to the clock).

**Stop it starting with Windows** (so it never uses power unless JARVI(S)
needs it):

5. Press **Windows key + R**, type `shell:startup`, press Enter.
6. Delete **Ollama.lnk** from the folder that opens.
7. Right-click the llama icon in the tray → **Quit Ollama**.

JARVI(S) starts Ollama by itself when you ask a question in local mode,
and closes it again 2 minutes after the last answer. In Claude mode it
never starts it at all.

## Step 2: download a model

A "model" is the AI's brain: one big file. Pick one that fits your
computer's memory (RAM). To check your RAM: **Settings → System → About →
Installed RAM**.

| Your RAM | Model to download | Size | Notes |
|---|---|---|---|
| 8 GB | `qwen2.5:3b` | 1.9 GB | fast, simpler answers |
| 16 GB | **`qwen2.5:7b`** (recommended) | 4.7 GB | good all-rounder, follows instructions well |
| 16 GB | `llama3.1:8b` | 4.9 GB | similar, a bit chattier |
| 32 GB or more | `qwen2.5:14b` | 9 GB | noticeably smarter, slower |

1. Open **PowerShell** (Windows key, type `PowerShell`, Enter).
2. Type this and press Enter (use the name of the model you picked):
   ```
   ollama pull qwen2.5:7b
   ```
3. Wait for the download to reach 100% and say `success`.

## Step 3: check that it works

In the same PowerShell window:
```
ollama run qwen2.5:7b "Say hello in one sentence."
```
After a few seconds it should answer. If it does, the model works.

## Step 4: switch JARVI(S) to local mode

The easy way:

1. Open JARVI(S).
2. On the left side of the ring around the reactor (9 o'clock) there's a
   key that says **CLAUDE**. Click it.
3. It turns copper and says **LOCAL**. The hub says **Local model ready**.
4. Ask something. The first answer takes 15–20 seconds while the model
   loads; after that it's quick.

Click the key again to go back to Claude. The choice is saved, so it stays
after a restart.

The settings-file way (does the same thing):

1. Press **Windows key + R**, type `%APPDATA%\jarvi(s)`, press Enter.
2. Open `config.json` with Notepad.
3. Change `"assistant": "claude",` to `"assistant": "local",`.
4. Save and restart JARVI(S).

## Step 5 (optional): use a different model

1. Download it: `ollama pull llama3.1:8b` (for example).
2. In `config.json`, change `"localModel": "qwen2.5:7b",` to
   `"localModel": "llama3.1:8b",`.
3. Save and restart JARVI(S).

To see every model you have: `ollama list`. To delete one and get the
space back: `ollama rm qwen2.5:3b`.

## If your Claude subscription ends

You'll know because JARVI(S) answers with something like *"Claude Code
isn't signed in"* or *"I've hit the Claude usage limit"*. Do step 4 above.
Nothing else needs changing.

## Troubleshooting

| JARVI(S) says | What to do |
|---|---|
| "Ollama isn't installed" | Do step 1. |
| "The local model "…" isn't downloaded yet" | Run the `ollama pull …` command it shows (step 2). |
| "Ollama didn't start" | Open Ollama once from the Start menu, quit it from the tray, then ask again. Or restart the PC. |
| "I can't reach the local model at …" | `localUrl` in config.json was changed. Set it back to `"http://127.0.0.1:11434"`. |
| Answers are very slow (over a minute) | Pick a smaller model (step 5), or close games/apps using lots of memory. The first question after a while is always slower (the model loads). |
| Answers are wrong or ignore your schedule | Smaller models make more mistakes. Try a bigger one if your RAM allows, or switch back to Claude for hard questions. |

## How it works (for the curious)

- The code is in `src/local-ai.js`. It talks to Ollama's API at
  `http://127.0.0.1:11434/api/chat`, the same way the Claude code talks
  to Claude Code.
- The local model gets the same instructions ("persona") as Claude, plus
  the dashboard summary, your memory notes and the last few questions and
  answers, every time (it doesn't remember anything on its own).
- `keep_alive: '2m'` tells Ollama to free the model's memory 2 minutes
  after the last answer, and JARVI(S) closes Ollama itself at the same
  time (only if JARVI(S) was the one that started it).
