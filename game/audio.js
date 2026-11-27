// Alpine Gates — WebAudio: a gentle layered dawn theme, engine hum, wind and
// ring chimes. Everything is synthesised; no audio files, no network.
let ctx = null;
let muted = false;
let musicNodes = null;
let engineNodes = null;

export function isMuted() { return muted; }

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    startMusic();
    startEngine();
  } catch (e) { ctx = null; }
}

function startMusic() {
  if (!ctx || musicNodes) return;
  const master = ctx.createGain();
  master.gain.value = 0.05;
  master.connect(ctx.destination);
  // slow dawn pad: two detuned triangle voices over a soft bass
  const voices = [];
  const freqs = [220, 277.18, 329.63];
  freqs.forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = i * 4 - 4;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07 + i * 0.03;
    const lg = ctx.createGain();
    lg.gain.value = 0.22;
    lfo.connect(lg); lg.connect(g.gain);
    o.connect(g); g.connect(master);
    o.start(); lfo.start();
    voices.push(o, lfo);
  });
  const bass = ctx.createOscillator();
  bass.type = 'sine';
  bass.frequency.value = 110;
  const bg = ctx.createGain();
  bg.gain.value = 0.6;
  bass.connect(bg); bg.connect(master);
  bass.start();
  musicNodes = { master, voices: voices.concat([bass]) };
}

function startEngine() {
  if (!ctx || engineNodes) return;
  const master = ctx.createGain();
  master.gain.value = 0.035;
  master.connect(ctx.destination);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = 62;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 320;
  o.connect(lp); lp.connect(master);
  o.start();
  engineNodes = { master, osc: o, filter: lp };
}

export function setThrottleSound(throttle) {
  if (!engineNodes || !ctx) return;
  const t = ctx.currentTime;
  engineNodes.osc.frequency.setTargetAtTime(52 + throttle * 0.9, t, 0.2);
  engineNodes.master.gain.setTargetAtTime(0.02 + throttle * 0.00045, t, 0.2);
}

export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  const g = m ? 0 : 1;
  if (musicNodes) musicNodes.master.gain.value = m ? 0 : 0.05;
  if (engineNodes) engineNodes.master.gain.value = m ? 0 : 0.035;
}

export function playChime() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  [880, 1174.66, 1567.98].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.22, t + i * 0.07 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.9);
    o.connect(g); g.connect(ctx.destination);
    o.start(t + i * 0.07);
    o.stop(t + i * 0.07 + 1);
  });
}

export function playThud() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.4, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g); g.connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.45);
}
