// Synthesised sound effects — no audio files, everything is WebAudio.
// The context is created on the first user gesture; before that sfx() is silent.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.2, filterFreq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

const SOUNDS = {
  select: () => tone(660, 0.07, 'triangle', 0.12),
  move: () => { noise(0.08, 0.06, 500); tone(180, 0.06, 'sine', 0.05, 120); },
  step: () => noise(0.05, 0.05, 420),
  sword: () => { noise(0.14, 0.22, 2600); tone(880, 0.12, 'sawtooth', 0.05, 220); },
  bow: () => { noise(0.1, 0.14, 1800); tone(1200, 0.16, 'sine', 0.06, 500); },
  fire: () => { noise(0.35, 0.24, 700); tone(140, 0.3, 'sawtooth', 0.08, 60); },
  heal: () => { tone(523, 0.18, 'sine', 0.14); tone(659, 0.2, 'sine', 0.14, null, 0.1); tone(784, 0.28, 'sine', 0.14, null, 0.2); },
  miss: () => noise(0.12, 0.1, 3200),
  death: () => { tone(220, 0.4, 'triangle', 0.18, 55); noise(0.3, 0.12, 300); },
  turn: () => { tone(392, 0.14, 'triangle', 0.14); tone(523, 0.2, 'triangle', 0.14, null, 0.12); },
  enemyTurn: () => { tone(196, 0.22, 'sawtooth', 0.1); tone(185, 0.3, 'sawtooth', 0.1, null, 0.16); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.18)),
  deny: () => tone(140, 0.12, 'square', 0.08),
};

export function sfx(name) {
  if (!ctx || muted) return;
  const fn = SOUNDS[name];
  if (fn) fn();
}

export function weaponSound(cls) {
  if (cls === 'ranger') return 'bow';
  if (cls === 'pyro' || cls === 'cultist' || cls === 'warden') return 'fire';
  return 'sword';
}
