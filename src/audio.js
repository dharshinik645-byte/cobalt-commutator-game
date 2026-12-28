(() => {
  const G1408 = (window.G1408 = window.G1408 || {});

  let ctx = null;
  let buzzOsc = null;
  let buzzGain = null;
  let rotorOsc = null;
  let rotorGain = null;
  let unlocked = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!unlocked && ctx) {
      unlocked = true;
      // Continuous electrical buzz (60 Hz sawtooth filtered)
      buzzOsc = ctx.createOscillator();
      buzzOsc.type = 'sawtooth';
      buzzOsc.frequency.value = 60;
      const buzzFilter = ctx.createBiquadFilter();
      buzzFilter.type = 'lowpass';
      buzzFilter.frequency.value = 220;
      buzzGain = ctx.createGain();
      buzzGain.gain.value = 0;
      buzzOsc.connect(buzzFilter);
      buzzFilter.connect(buzzGain);
      buzzGain.connect(ctx.destination);
      buzzOsc.start();

      // Continuous rotor spinning hum
      rotorOsc = ctx.createOscillator();
      rotorOsc.type = 'triangle';
      rotorOsc.frequency.value = 90;
      rotorGain = ctx.createGain();
      rotorGain.gain.value = 0;
      rotorOsc.connect(rotorGain);
      rotorGain.connect(ctx.destination);
      rotorOsc.start();
    }
    return ctx;
  }

  function updateContinuous(state) {
    if (!ctx || !buzzGain || !rotorGain) return;
    const now = ctx.currentTime;
    const playing = state.mode === 'PLAYING';
    const el = state.electrical;

    const targetBuzz = playing && el.breakerClosed ? (el.commutationSynced ? 0.032 : 0.055) : 0;
    buzzGain.gain.setTargetAtTime(targetBuzz, now, 0.08);
    if (buzzOsc) {
      buzzOsc.frequency.setTargetAtTime(el.commutationSynced ? 60 : 95, now, 0.05);
    }

    const rpmRatio = Math.max(0, Math.min(1.5, el.commutatorRpm / Math.max(1, el.targetRpm)));
    const targetRotor = playing && el.commutatorRpm > 40 ? 0.022 * Math.min(1, rpmRatio) : 0;
    rotorGain.gain.setTargetAtTime(targetRotor, now, 0.08);
    if (rotorOsc) {
      rotorOsc.frequency.setTargetAtTime(75 + rpmRatio * 140, now, 0.08);
    }
  }

  function playSwitchFlip() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  function playSpark() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const bufferSize = Math.floor(c.sampleRate * 0.06);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    noise.start(now);
  }

  function playEMP() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.55);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  function playTremor() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  function playFailure() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.6);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  function playVictory() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  G1408.audio = {
    unlock: ensureContext,
    updateContinuous,
    playSwitchFlip,
    playSpark,
    playEMP,
    playTremor,
    playFailure,
    playVictory,
  };
})();
