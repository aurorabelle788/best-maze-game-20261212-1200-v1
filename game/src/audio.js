// audio.js — every sound is synthesized with WebAudio; no audio files.
// The context is created on the first user gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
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

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.18, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain(); gain.gain.value = vol || 0.12;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.045, 700); },
  splash() { noiseBurst(0.16, 0.10, 1400); tone(320, 0.14, 'sine', 0.05, 140); },
  gem() { tone(1320, 0.12, 'triangle', 0.16); tone(1980, 0.18, 'triangle', 0.12, null, 0.06); },
  key() { tone(880, 0.1, 'square', 0.07); tone(1174, 0.14, 'square', 0.07, null, 0.09); tone(1568, 0.2, 'triangle', 0.12, null, 0.18); },
  gate() { noiseBurst(0.5, 0.16, 420); tone(98, 0.55, 'sawtooth', 0.10, 65); tone(196, 0.4, 'triangle', 0.10, 130, 0.08); },
  locked() { tone(160, 0.12, 'square', 0.10, 120); tone(160, 0.12, 'square', 0.10, 110, 0.15); },
  flare() { noiseBurst(0.35, 0.14, 2600); tone(520, 0.4, 'sine', 0.10, 1560); },
  hurt() { tone(392, 0.22, 'sawtooth', 0.16, 98); noiseBurst(0.2, 0.14, 900); },
  dash() { noiseBurst(0.18, 0.08, 2200); },
  click() { tone(660, 0.06, 'triangle', 0.10); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.18)); },
  tideWarn() { tone(1046, 0.16, 'sine', 0.12); tone(1046, 0.16, 'sine', 0.12, null, 0.22); },
};
