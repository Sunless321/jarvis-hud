// talk.js: talking to jarvi(s).
//
// Typing: write in the command bar and press Enter.
// Speaking: hold the ` key (top-left of the keyboard, under Esc), or hold the
// microphone button, say your question, and let go. The audio is turned into
// text on your own computer (offline), then asked like a typed question.
// Esc stops the current answer.
//
// The answer streams in a few words at a time. As soon as a sentence is
// complete it's handed to the voice, so jarvi(s) starts talking while the rest
// of the answer is still arriving.

const Talk = (() => {
  const form = document.getElementById('command');
  const input = document.getElementById('ask');
  const said = document.getElementById('said');
  const reply = document.getElementById('reply');
  const dialogue = document.querySelector('.dialogue');
  const btnTalk = document.getElementById('btn-talk');

  let currentId = 0;   // each question gets a number; old answers are ignored
  let busy = false;    // waiting for an answer

  // ---- Asking ---------------------------------------------------------------

  async function ask(question) {
    question = question.trim();
    if (!question) return;
    if (busy) stop();
    const id = ++currentId;
    busy = true;

    input.value = '';
    said.textContent = question;
    reply.textContent = '';
    reply.classList.remove('is-error');
    Sound.stopSpeaking();
    if (!Sound.muted) window.jarvis.warmVoice(); // the answer will be spoken
    Core.setModel(null);
    Core.setState('thinking', 'Routing');
    Core.wake('think');
    speaker.reset();

    const result = await window.jarvis.ask(id, question, Dashboard.contextText());
    if (id !== currentId) return; // you asked something else (or pressed Esc)
    busy = false;
    Core.rest('think');

    if (!result.ok) {
      reply.textContent = result.error;
      reply.classList.add('is-error');
      Core.setState('error', Core.aiMode() === 'local' ? 'Local model' : 'Claude link');
      return;
    }
    speaker.flush();
    if (!Sound.speaking) Core.setState('idle');
  }

  // Pieces of the answer as they arrive.
  window.jarvis.onAssistant((e) => {
    if (e.id !== currentId) return;
    if (e.type === 'model') {
      Core.setModel(e.model);
    } else if (e.type === 'text') {
      const atBottom = dialogue.scrollHeight - dialogue.scrollTop - dialogue.clientHeight < 24;
      reply.textContent += e.text;
      if (atBottom) dialogue.scrollTop = dialogue.scrollHeight;
      speaker.push(e.text);
    } else if (e.type === 'added') {
      Dashboard.load('assignments'); // show the new assignment straight away
      Sound.ok();
    } else if (e.type === 'add-failed') {
      reply.textContent += `\n(The assignment wasn't added: ${e.error}.)`;
    } else if (e.type === 'remembered') {
      Sound.ok(); // saved to "JARVI(S) memory.md" in your Obsidian vault
    } else if (e.type === 'remember-failed') {
      reply.textContent += `\n(Not saved to memory: ${e.error}.)`;
    }
  });

  // Esc: stop talking and stop the answer.
  function stop() {
    currentId++;
    busy = false;
    window.jarvis.stopAssistant();
    Sound.stopSpeaking();
    speaker.reset();
    Core.rest('think');
    Core.setState('idle');
  }

  // ---- Turning the stream into spoken sentences --------------------------------
  const speaker = (() => {
    let buffer = '';
    // Lines that look like code are shown but not read aloud.
    const looksLikeCode = (line) => /[{};=<>]|=>|\(\)|^\s{2,}\S/.test(line);
    function speakPart(text) {
      const spoken = text
        .split('\n')
        .filter((line) => !looksLikeCode(line))
        .join(' ')
        .trim();
      if (spoken) Sound.say(spoken);
    }
    return {
      reset() {
        buffer = '';
      },
      push(text) {
        buffer += text;
        // Speak everything up to the last finished sentence (or line).
        const match = buffer.match(/^[\s\S]*[.!?:](?=\s)|^[\s\S]*\n/);
        if (match && match[0].trim().length >= 12) {
          speakPart(match[0]);
          buffer = buffer.slice(match[0].length);
        }
      },
      flush() {
        speakPart(buffer);
        buffer = '';
      },
    };
  })();

  Sound.onSpeaking((active) => {
    if (active) {
      Core.setState('speaking');
      Core.setLevelSource(() => Sound.level());
      Core.wake('speak');
    } else {
      Core.rest('speak');
      Core.setLevelSource(null);
      if (!busy && !listening) Core.setState('idle');
    }
  });

  // ---- Push-to-talk -------------------------------------------------------------
  // The microphone opens when you start talking and closes as soon as you
  // stop, so it isn't left on (and costs nothing) while you're not using it.
  let mic = null;        // { stream, ctx }
  let listening = false;
  let chunks = [];
  let micLevel = 0;

  async function openMic() {
    if (mic) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    // 16000 samples per second is what speech recognition expects; the
    // browser converts the microphone's own rate for us.
    const ctx = new AudioContext({ sampleRate: 16000 });
    const source = ctx.createMediaStreamSource(stream);
    const tap = ctx.createScriptProcessor(2048, 1, 1);
    tap.onaudioprocess = (e) => {
      if (!listening) return;
      const data = e.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(data));
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      micLevel = Math.min(1, Math.sqrt(sum / data.length) * 6);
    };
    source.connect(tap);
    tap.connect(ctx.destination); // required for it to run; it outputs silence
    mic = { stream, ctx };
  }

  // Close the microphone the moment you let go: an open microphone keeps
  // audio processing running, and jarvi(s) should cost nothing when idle.
  function closeMic() {
    if (!mic) return;
    mic.stream.getTracks().forEach((t) => t.stop());
    mic.ctx.close();
    mic = null;
  }

  async function startListening() {
    if (listening) return;
    listening = true;
    chunks = [];
    document.body.dataset.talk = 'listening';
    window.jarvis.warmSpeech(); // load speech recognition while you talk
    if (busy) stop();
    Sound.stopSpeaking();
    Core.setState('listening', 'Release to send');
    Core.setLevelSource(() => micLevel);
    Core.wake('listen');
    try {
      await openMic();
      if (mic && mic.ctx.state === 'suspended') await mic.ctx.resume();
    } catch (err) {
      listening = false;
      delete document.body.dataset.talk;
      Core.rest('listen');
      Core.setLevelSource(null);
      reply.textContent = `I can't reach the microphone. ${err.message}`;
      reply.classList.add('is-error');
      Core.setState('error', 'Microphone');
    }
  }

  async function stopListening() {
    if (!listening) return;
    listening = false;
    micLevel = 0;
    delete document.body.dataset.talk;
    Core.rest('listen');
    Core.setLevelSource(null);
    closeMic();

    const total = chunks.reduce((n, c) => n + c.length, 0);
    if (total < 16000 * 0.35) {
      // shorter than a third of a second: probably a tap, not speech
      Core.setState('idle', 'Hold to talk');
      return;
    }
    const samples = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      samples.set(c, offset);
      offset += c.length;
    }
    chunks = [];

    Core.setState('transcribing', 'Offline speech');
    Core.wake('think');
    const result = await window.jarvis.transcribe(samples, 16000);
    Core.rest('think');
    if (!result.ok) {
      reply.textContent = result.error;
      reply.classList.add('is-error');
      Core.setState('error', 'Speech');
      return;
    }
    const text = result.text.trim();
    if (!text) {
      Core.setState('idle', "Didn't catch that");
      return;
    }
    ask(text);
  }

  // ---- Wiring ---------------------------------------------------------------------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    ask(input.value);
  });
  // The suggestion buttons under an empty dialogue ask their question.
  document.querySelector('.suggest').addEventListener('click', (event) => {
    const button = event.target.closest('[data-ask]');
    if (button) ask(button.dataset.ask);
  });

  window.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('is-booting')) return;
    if (e.code === 'Backquote' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault(); // don't type the ` character
      if (!e.repeat) startListening();
    } else if (e.key === 'Escape') {
      if (busy || Sound.speaking) stop();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Backquote') stopListening();
  });
  btnTalk.addEventListener('pointerdown', (e) => {
    btnTalk.setPointerCapture(e.pointerId);
    startListening();
  });
  btnTalk.addEventListener('pointerup', stopListening);
  btnTalk.addEventListener('pointercancel', stopListening);
  // Keyboard users: Space/Enter on the focused mic button also hold-to-talk.
  btnTalk.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startListening();
    }
  });
  btnTalk.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') stopListening();
  });
  // If the window loses focus mid-sentence, send what we have.
  window.addEventListener('blur', stopListening);

  return { ask, stop };
})();
