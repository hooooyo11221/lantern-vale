// Procedural WebAudio soundscape: gentle wind, birdsong, pentatonic plucks, footsteps, gallops, and chimes

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let muted = false;
  let started = false;
  let birdTimer = 3.5;
  let musicTimer = 1.8;
  let noteIndex = 0;

  // Warm D-major pentatonic scale frequencies (Hz)
  const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
  const MELODY_PATTERN = [0, 2, 3, 5, 4, 3, 2, 1, 0, 3, 5, 6, 5, 4, 2, 3];

  function start() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.22;
    masterGain.connect(ctx.destination);
    started = true;

    // Continuous soft breeze through a gentle modulated bandpass filter
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.2;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.16;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSrc.start();
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.22, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function playPluck(freq, volume = 0.14, duration = 1.15) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.22;
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  function playBirdChirp() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const baseFreq = 2100 + Math.random() * 900;
    for (let k = 0; k < 2; k++) {
      const t0 = now + k * 0.13;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.28 + Math.random() * 0.18), t0 + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t0 + 0.11);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }
  }

  function playStep(isHorse = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const startF = isHorse ? 145 + Math.random() * 25 : 115 + Math.random() * 25;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);
    g.gain.setValueAtTime(isHorse ? 0.15 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playPickup() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluck(880, 0.16, 0.55);
    setTimeout(() => playPluck(1174.66, 0.15, 0.7), 65);
    setTimeout(() => playPluck(1479.98, 0.12, 0.8), 130);
  }

  function playDeliveryChime(isFinale = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const notes = isFinale
      ? [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
      : [440.0, 587.33, 659.25, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      setTimeout(() => playPluck(f, 0.2, 1.5), idx * 95);
    });
  }

  function playFirework() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const freq = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 2;
    playPluck(freq, 0.11, 0.9);
  }

  function update(dt) {
    if (!started || muted || !ctx || ctx.state !== 'running') return;
    birdTimer -= dt;
    if (birdTimer <= 0) {
      playBirdChirp();
      birdTimer = 4.5 + Math.random() * 6.5;
    }
    musicTimer -= dt;
    if (musicTimer <= 0) {
      const idx = MELODY_PATTERN[noteIndex % MELODY_PATTERN.length];
      noteIndex++;
      playPluck(PENTATONIC[idx], 0.11, 1.6);
      if (noteIndex % 4 === 1) {
        playPluck(PENTATONIC[0] * 0.5, 0.09, 2.2); // Gentle warm bass root
      }
      musicTimer = 0.85 + (noteIndex % 3 === 0 ? 0.55 : 0.1);
    }
  }

  return {
    start,
    toggleMute,
    isMuted: () => muted,
    playStep,
    playPickup,
    playDeliveryChime,
    playFirework,
    update,
  };
}
