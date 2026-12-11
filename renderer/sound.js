// sound.js: every sound in the app, made from scratch with the Web Audio API.
//
// There are no audio files. Each sound is built from "oscillators" (tones,
// like a synthesizer) and noise, shaped by volume envelopes and filters.
// Everything goes through one `master` volume knob, so muting is a single
// switch. The spoken greeting goes through the same knob.

const Sound = (() => {
  let ctx = null;      // the audio engine, created on first use
  let master = null;   // master volume
  let humNodes = null; // the background hum, so we can fade it out later
  let muted = localStorage.getItem('jarvis-muted') === '1';

  // Create the audio engine the first time a sound plays.
  //
  // An audio engine that's switched on keeps working even in silence, so we
  // pause ("suspend") it a few seconds after the last sound and wake it on
  // the next one. That keeps jarvi(s) at zero CPU while it sits idle.
  let analyser = null;  // measures how loud the voice is (for the core's glow)
  let levelData = null;
  let sleepTimer = null;
  function engine() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      levelData = new Float32Array(analyser.fftSize);
    }
    scheduleSleep();
    return ctx;
  }
  function scheduleSleep() {
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => {
      if (playing || humNodes) return scheduleSleep(); // still busy: check again later
      // Close it completely: that also frees the system's audio helper
      // process. The next sound makes a fresh one (it takes a few ms).
      ctx.close();
      ctx = null;
    }, 5000);
  }

  // ---- The voice "studio" ----------------------------------------------
  // The raw voice goes through a few effects so it sounds like a calm AI
  // speaking through the room's speakers rather than a plain recording:
  //   1. cut the low rumble          (high-pass filter)
  //   2. add a little crisp presence (boost around 3 kHz)
  //   3. even out loud/quiet parts   (compressor)
  //   4. a faint shimmer             (a short, slowly wobbling echo: "chorus")
  //   5. a small room around it      (reverb)
  let voiceSource = null;
  let voiceDone = null; // call to say "this sentence is finished"

  // Play one sentence. Resolves when it has finished (or was stopped).
  function playVoice({ samples, sampleRate }) {
    const ac = engine();
    stopVoice();
    const buffer = ac.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(samples instanceof Float32Array ? samples : Float32Array.from(samples), 0);
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const highpass = ac.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;

    const presence = ac.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3000;
    presence.Q.value = 0.9;
    presence.gain.value = 3;

    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;

    const out = ac.createGain();
    out.gain.value = 1.15;

    // chorus: a 12 ms echo whose delay drifts slightly with a slow wave (LFO)
    const chorusDelay = ac.createDelay();
    chorusDelay.delayTime.value = 0.012;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoDepth = ac.createGain();
    lfoDepth.gain.value = 0.0012;
    lfo.connect(lfoDepth).connect(chorusDelay.delayTime);
    const chorusLevel = ac.createGain();
    chorusLevel.gain.value = 0.22;

    // reverb: a burst of fading noise used as the "sound of the room"
    const reverb = ac.createConvolver();
    reverb.buffer = roomImpulse(ac, 0.9);
    const reverbLevel = ac.createGain();
    reverbLevel.gain.value = 0.16;

    src.connect(highpass).connect(presence).connect(comp);
    comp.connect(out);
    comp.connect(chorusDelay).connect(chorusLevel).connect(out);
    comp.connect(reverb).connect(reverbLevel).connect(out);
    out.connect(master);
    out.connect(analyser); // only measured, not played twice

    lfo.start();
    src.start();
    voiceSource = src;
    return new Promise((resolve) => {
      voiceDone = resolve;
      src.onended = () => {
        lfo.stop();
        if (voiceSource === src) voiceSource = null;
        resolve();
      };
    });
  }

  // Fading noise: a simple, fake "room" for the reverb.
  function roomImpulse(ac, seconds) {
    const length = Math.floor(ac.sampleRate * seconds);
    const impulse = ac.createBuffer(2, length, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    return impulse;
  }

  function stopVoice() {
    if (voiceSource) {
      try { voiceSource.stop(); } catch { /* already stopped */ }
      voiceSource = null;
    }
    if (voiceDone) {
      voiceDone();
      voiceDone = null;
    }
  }

  // ---- Speaking queue ----------------------------------------------------
  // Answers arrive a few words at a time. Each finished sentence is queued:
  // its audio starts being made at once, and sentences play back to back.
  let queue = [];        // promises of { audio, text }, in order
  let playing = false;
  let generation = 0;    // goes up on stop, so old sentences are dropped
  let onSpeaking = () => {};

  function say(text) {
    if (muted || !text.trim()) return;
    queue.push(window.jarvis.synthesize(text).then((audio) => ({ audio, text })));
    if (!playing) drain(generation);
  }

  async function drain(gen) {
    playing = true;
    onSpeaking(true);
    while (queue.length && gen === generation) {
      const { audio, text } = await queue.shift();
      if (gen !== generation) return;
      if (audio) await playVoice(audio);
      else await speakBuiltIn(text);
    }
    if (gen === generation) {
      playing = false;
      onSpeaking(false);
    }
  }

  function stopSpeaking() {
    generation++;
    queue = [];
    stopVoice();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (playing) {
      playing = false;
      onSpeaking(false);
    }
  }

  // Backup voice: the computer's built-in one. Resolves when it's done.
  async function speakBuiltIn(text) {
    if (!('speechSynthesis' in window)) return;
    const voice = await pickVoice();
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice ? voice.lang : 'en-GB';
    utterance.rate = 1.02;
    utterance.pitch = 0.9;
    return new Promise((resolve) => {
      utterance.onend = resolve;
      utterance.onerror = resolve;
      window.speechSynthesis.speak(utterance);
    });
  }

  // A single tone. type: 'sine' (soft), 'square' (buzzy), 'sawtooth' (bright).
  // Volume rises quickly ("attack") and fades out over `duration` seconds.
  function tone({ freq = 880, endFreq = null, type = 'sine', duration = 0.08, volume = 0.05, delay = 0 }) {
    const ac = engine();
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  // A buffer of random "white noise", the raw material for whooshes.
  function noiseBuffer(seconds) {
    const ac = engine();
    const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  return {
    get muted() {
      return muted;
    },

    setMuted(value) {
      muted = value;
      localStorage.setItem('jarvis-muted', value ? '1' : '0');
      if (master) master.gain.setTargetAtTime(value ? 0 : 0.8, ctx.currentTime, 0.05);
      if (value) stopSpeaking();
    },

    // Low electrical hum: two slightly detuned saw waves through a filter.
    // The detune makes it "beat" slowly, which sounds like a machine.
    humStart() {
      const ac = engine();
      const t = ac.currentTime;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 1.2);
      const oscs = [55, 55.7, 110.3].map((f) => {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(filter);
        o.start(t);
        return o;
      });
      filter.connect(gain).connect(master);
      humNodes = { oscs, gain };
    },

    // Fade the hum away over `seconds` (the dashboard itself stays quiet).
    humStop(seconds = 1.5) {
      if (!humNodes) return;
      const t = ctx.currentTime;
      humNodes.gain.gain.cancelScheduledValues(t);
      humNodes.gain.gain.setTargetAtTime(0.0001, t, seconds / 4);
      humNodes.oscs.forEach((o) => o.stop(t + seconds));
      humNodes = null;
    },

    // Rising "power up" sweep as the reactor ignites.
    powerUp() {
      tone({ freq: 60, endFreq: 900, type: 'sawtooth', duration: 1.6, volume: 0.035 });
      tone({ freq: 120, endFreq: 1800, type: 'sine', duration: 1.6, volume: 0.03 });
    },

    // Short blip for each line of the boot log.
    blip() {
      tone({ freq: 1400 + Math.random() * 600, type: 'square', duration: 0.03, volume: 0.012 });
    },

    // Two-note chirp when a data source reports OK.
    ok() {
      tone({ freq: 1320, type: 'sine', duration: 0.07, volume: 0.04 });
      tone({ freq: 1980, type: 'sine', duration: 0.09, volume: 0.04, delay: 0.07 });
    },

    // Low buzz when a data source fails.
    fail() {
      tone({ freq: 140, endFreq: 90, type: 'square', duration: 0.35, volume: 0.04 });
    },

    // Air "whoosh": noise through a band-pass filter that sweeps up then down.
    whoosh(duration = 0.7) {
      const ac = engine();
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(duration);
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(300, t);
      filter.frequency.exponentialRampToValueAtTime(3200, t + duration * 0.45);
      filter.frequency.exponentialRampToValueAtTime(250, t + duration);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + duration * 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(filter).connect(gain).connect(master);
      src.start(t);
    },

    // Mechanical "clunk" as a panel locks into place.
    lock(delay = 0) {
      tone({ freq: 220, endFreq: 110, type: 'triangle', duration: 0.12, volume: 0.06, delay });
      tone({ freq: 2600, type: 'sine', duration: 0.04, volume: 0.02, delay: delay + 0.02 });
    },

    // Speak right now, interrupting anything already being said. First
    // choice: the neural British voice (made by the main process, see
    // src/voice.js). Backup: the computer's built-in voice.
    speak(text) {
      stopSpeaking();
      say(text);
    },

    // Add a sentence to the end of what's being said.
    say,
    stopSpeaking,
    get speaking() {
      return playing;
    },
    // callback(true) when speech starts, callback(false) when it ends.
    onSpeaking(callback) {
      onSpeaking = callback;
    },

    // How loud the voice is right now, 0..1 (for the core's glow).
    level() {
      if (!analyser || !voiceSource) return 0;
      analyser.getFloatTimeDomainData(levelData);
      let sum = 0;
      for (let i = 0; i < levelData.length; i++) sum += levelData[i] * levelData[i];
      return Math.min(1, Math.sqrt(sum / levelData.length) * 5);
    },
  };

  // The list of voices loads in the background, so wait for it (up to 1.5 s).
  // Then prefer a British male voice, then any British voice, then English.
  async function pickVoice() {
    let voices = speechSynthesis.getVoices();
    if (!voices.length) {
      await new Promise((resolve) => {
        speechSynthesis.addEventListener('voiceschanged', resolve, { once: true });
        setTimeout(resolve, 1500);
      });
      voices = speechSynthesis.getVoices();
    }
    const british = voices.filter((v) => v.lang.replace('_', '-').startsWith('en-GB'));
    const male = british.find((v) => /george|daniel|ryan|arthur|male/i.test(v.name));
    return male || british[0] || voices.find((v) => v.lang.startsWith('en')) || null;
  }
})();
