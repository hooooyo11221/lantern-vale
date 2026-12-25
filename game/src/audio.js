// Procedural WebAudio soundscape: gentle wind, birdsong, pentatonic plucks, organic footsteps, hoofbeats, chimes & fireworks
export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBufShort = null;
  let muted = false;
  let started = false;
  let birdTimer = 3.5;
  let musicTimer = 1.8;
  let noteIndex = 0;
  const TARGET_MASTER_GAIN = 0.24;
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
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.14;
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(muted ? 0.0001 : TARGET_MASTER_GAIN, ctx.currentTime + 0.18);
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);
    started = true;
    const shortLen = Math.floor(ctx.sampleRate * 0.22);
    noiseBufShort = ctx.createBuffer(1, shortLen, ctx.sampleRate);
    const shortData = noiseBufShort.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < shortLen; i++) {
      const w = Math.random() * 2 - 1;
      prev = prev * 0.45 + w * 0.55;
      shortData[i] = prev;
    }
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.1;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 1.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 115;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0.13;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    const lowBreezeFilter = ctx.createBiquadFilter();
    lowBreezeFilter.type = 'lowpass';
    lowBreezeFilter.frequency.value = 175;
    const lowBreezeGain = ctx.createGain();
    lowBreezeGain.gain.value = 0.06;
    windSrc.connect(lowBreezeFilter);
    lowBreezeFilter.connect(lowBreezeGain);
    lowBreezeGain.connect(masterGain);
    windSrc.start();
  }
  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : TARGET_MASTER_GAIN, ctx.currentTime, 0.05);
    }
    return muted;
  }
  function playPluckAt(freq, volume = 0.12, duration = 1.15, delaySec = 0) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t0);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2400, freq * 3.2), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 0.9), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(filter);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.18;
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc2.start(t0);
    osc.stop(t0 + duration + 0.05);
    osc2.stop(t0 + duration + 0.05);
  }
  function playNoiseBurstAt(centerFreq, q, volume, duration, delaySec = 0) {
    if (!ctx || !noiseBufShort || muted || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = noiseBufShort;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, t0);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }
  function playBirdChirp() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const baseFreq = 1520 + Math.random() * 620;
    const notes = Math.random() > 0.45 ? 2 : 3;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 2900;
    lpf.connect(masterGain);
    for (let k = 0; k < notes; k++) {
      const t0 = now + k * (0.12 + Math.random() * 0.03);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const pitchShift = k === 1 ? 1.12 : 1.0;
      osc.frequency.setValueAtTime(baseFreq * pitchShift, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * pitchShift * (1.2 + Math.random() * 0.14), t0 + 0.055);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * pitchShift * 0.94, t0 + 0.11);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.032, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.115);
      osc.connect(g);
      g.connect(lpf);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    }
  }
  function playStep(isHorse = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (isHorse) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(148 + Math.random() * 24, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.058);
      g.gain.setValueAtTime(0.095, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.075);
      playNoiseBurstAt(430 + Math.random() * 110, 1.8, 0.085, 0.052, 0);
      playNoiseBurstAt(520 + Math.random() * 120, 2.0, 0.048, 0.04, 0.042);
    } else {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92 + Math.random() * 18, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.052);
      g.gain.setValueAtTime(0.052, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.068);
      playNoiseBurstAt(620 + Math.random() * 160, 1.4, 0.052, 0.048, 0);
    }
  }
  function playJump(isHorse = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHorse ? 118 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(isHorse ? 195 : 230, now + 0.095);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(isHorse ? 0.075 : 0.055, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
    playNoiseBurstAt(520, 1.2, 0.045, 0.08, 0);
  }
  function playMount(mounting = true) {
    if (!ctx || muted || ctx.state !== 'running') return;
    playNoiseBurstAt(mounting ? 380 : 320, 1.3, 0.07, 0.09, 0);
    playPluckAt(mounting ? 369.99 : 293.66, 0.075, 0.45, 0.02);
    playPluckAt(mounting ? 440.0 : 246.94, 0.065, 0.5, 0.09);
  }
  function playNpcGreet() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluckAt(440.0, 0.09, 0.45, 0.0);
    playPluckAt(587.33, 0.085, 0.55, 0.08);
  }
  function playShrineTone(stepIndex = 0) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const tones = [392.0, 493.88, 587.33, 783.99];
    const f = tones[stepIndex % tones.length];
    playPluckAt(f, 0.13, 1.35, 0.0);
    playPluckAt(f * 1.5, 0.06, 1.1, 0.04);
  }
  function playShrineFail() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluckAt(246.94, 0.11, 0.5, 0.0);
    playPluckAt(196.0, 0.12, 0.7, 0.12);
  }
  function playShrineSolved() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    for (let i = 0; i < notes.length; i++) playPluckAt(notes[i], 0.13, 1.85, i * 0.085);
  }
  function playRaceStart() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluckAt(440.0, 0.12, 0.35, 0.0);
    playPluckAt(554.37, 0.12, 0.35, 0.12);
    playPluckAt(659.25, 0.15, 0.75, 0.24);
  }
  function playRaceCheckpoint(gateIndex = 1) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const f = PENTATONIC[Math.min(PENTATONIC.length - 1, 2 + (gateIndex % 6))];
    playPluckAt(f, 0.13, 0.55, 0.0);
    playPluckAt(f * 1.5, 0.1, 0.65, 0.06);
  }
  function playRaceFinish() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const fanfare = [440.0, 587.33, 739.99, 880.0, 1174.66];
    for (let i = 0; i < fanfare.length; i++) playPluckAt(fanfare[i], 0.14, 1.4, i * 0.08);
  }
  function playPickup() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluckAt(587.33, 0.13, 0.55, 0.0);
    playPluckAt(880.0, 0.12, 0.65, 0.06);
    playPluckAt(1174.66, 0.095, 0.78, 0.12);
  }
  function playViewpointChime() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const chord = [293.66, 440.0, 587.33, 739.99, 880.0];
    for (let i = 0; i < chord.length; i++) {
      playPluckAt(chord[i], 0.11, 1.65, i * 0.075);
    }
  }
  function playDeliveryChime(isFinale = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    playPluckAt(146.83, 0.14, 2.2, 0.0);
    const notes = isFinale
      ? [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
      : [440.0, 587.33, 659.25, 880.0, 1174.66];
    for (let idx = 0; idx < notes.length; idx++) {
      playPluckAt(notes[idx], isFinale ? 0.15 : 0.145, 1.55, idx * 0.09);
    }
  }
  function playFirework() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(112 + Math.random() * 24, now);
    boom.frequency.exponentialRampToValueAtTime(36, now + 0.17);
    bg.gain.setValueAtTime(0.085, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    boom.connect(bg);
    bg.connect(masterGain);
    boom.start(now);
    boom.stop(now + 0.21);
    playNoiseBurstAt(1250 + Math.random() * 350, 1.6, 0.052, 0.15, 0.015);
    const baseIdx = Math.floor(Math.random() * (PENTATONIC.length - 2));
    playPluckAt(PENTATONIC[baseIdx] * 1.5, 0.075, 0.85, 0.03);
    playPluckAt(PENTATONIC[baseIdx + 2] * 1.5, 0.06, 0.95, 0.11);
  }
  function update(dt) {
    if (!started || muted || !ctx || ctx.state !== 'running') return;
    birdTimer -= dt;
    if (birdTimer <= 0) {
      playBirdChirp();
      birdTimer = 4.8 + Math.random() * 6.8;
    }
    musicTimer -= dt;
    if (musicTimer <= 0) {
      const idx = MELODY_PATTERN[noteIndex % MELODY_PATTERN.length];
      noteIndex++;
      playPluckAt(PENTATONIC[idx], 0.095, 1.6, 0);
      if (noteIndex % 4 === 1) {
        playPluckAt(PENTATONIC[0] * 0.5, 0.08, 2.2, 0); // Gentle warm bass root
      }
      musicTimer = 0.88 + (noteIndex % 3 === 0 ? 0.55 : 0.12);
    }
  }
  return {
    start,
    toggleMute,
    isMuted: () => muted,
    playStep,
    playJump,
    playMount,
    playNpcGreet,
    playShrineTone,
    playShrineFail,
    playShrineSolved,
    playRaceStart,
    playRaceCheckpoint,
    playRaceFinish,
    playPickup,
    playViewpointChime,
    playDeliveryChime,
    playFirework,
    update,
  };
}
