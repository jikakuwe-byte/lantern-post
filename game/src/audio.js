// Synthesised sound: engine and wind that follow the throttle and
// speed, and small tones for rings, drops, warnings and landings.
// Starts on the first key or click, as browsers require.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, wind = null, windGain = null;
  let muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 58;
    const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 29;
    engine.connect(filter); sub.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engine.start(); sub.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    wind.connect(band); band.connect(windGain); windGain.connect(ctx.destination);
    wind.start();
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }

  return {
    start,
    toggleMute() { muted = !muted; return muted; },
    setMuted(value) { muted = Boolean(value); return muted; },
    isMuted() { return muted; },
    update(plane, flying) {
      if (!ctx) return;
      const target = muted || !flying ? 0 : 0.035 + plane.throttle * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engine.frequency.setTargetAtTime(46 + plane.throttle * 52, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.012 + plane.speed / 1600, ctx.currentTime, 0.15);
    },
    ring() { tone(880, 0.16, 'sine', 0.14); tone(1320, 0.22, 'sine', 0.1); },
    drop() { tone(520, 0.3, 'sine', 0.12, -260); },
    photo() { tone(1560, 0.07, 'square', 0.06); },
    missed() { tone(220, 0.25, 'triangle', 0.1, -60); },
    warn() { tone(980, 0.12, 'square', 0.05); },
    scrape() { tone(140, 0.3, 'sawtooth', 0.12, -70); },
    landed(grade) {
      tone(grade === 'Butter' ? 660 : 440, 0.35, 'sine', 0.14);
      if (grade === 'Butter') setTimeout(() => tone(990, 0.4, 'sine', 0.12), 140);
    },
    crash() { tone(90, 0.7, 'sawtooth', 0.2, -50); },
  };
}
