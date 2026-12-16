// Small synthesized sound effects for the drawn scenes. No files to load.
// Each name maps to a short WebAudio recipe. Muted along with the music.

import * as music from './music.js?v=17';

let ctx = null;
function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function unlock() { ac(); }

let noiseBuf = null;
function noise(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(); s.buffer = noiseBuf; return s;
}

function env(a, node, t0, peak, attack, decay) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  node.connect(g); g.connect(a.destination);
  return g;
}

function tone(a, type, f0, f1, t0, dur, peak = 0.2, attack = 0.005) {
  const o = a.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  env(a, o, t0, peak, attack, dur);
  o.start(t0); o.stop(t0 + attack + dur + 0.05);
}

function hiss(a, t0, dur, freq, q, peak = 0.2, type = 'bandpass', attack = 0.01) {
  const n = noise(a);
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  n.connect(f);
  env(a, f, t0, peak, attack, dur);
  n.start(t0, Math.random()); n.stop(t0 + attack + dur + 0.05);
  return f;
}

const R = {
  thud: (a, t) => { tone(a, 'sine', 140, 40, t, 0.35, 0.5); hiss(a, t, 0.15, 400, 1, 0.25, 'lowpass'); },
  crash: (a, t) => { tone(a, 'sine', 90, 30, t, 0.6, 0.6); hiss(a, t, 0.7, 1800, 0.6, 0.35); hiss(a, t + 0.05, 0.9, 5000, 1, 0.12, 'highpass'); },
  land: (a, t) => { tone(a, 'sine', 120, 60, t, 0.15, 0.3); },
  whoosh: (a, t) => { const f = hiss(a, t, 0.35, 600, 2, 0.25, 'bandpass', 0.12); f.frequency.exponentialRampToValueAtTime(2400, t + 0.4); },
  boing: (a, t) => { tone(a, 'triangle', 180, 520, t, 0.3, 0.18); },
  rattle: (a, t) => { for (let i = 0; i < 8; i++) hiss(a, t + i * 0.07, 0.04, 900 + i * 40, 4, 0.15); },
  creak: (a, t) => { tone(a, 'sawtooth', 70, 110, t, 0.8, 0.05, 0.2); },
  gurgle: (a, t) => { for (let i = 0; i < 6; i++) tone(a, 'sine', 200 + Math.random() * 200, 120, t + i * 0.09, 0.08, 0.12); },
  splash: (a, t) => { hiss(a, t, 0.9, 900, 0.5, 0.35, 'lowpass', 0.04); hiss(a, t + 0.1, 0.6, 3000, 1, 0.1, 'highpass'); },
  rumble: (a, t) => { tone(a, 'sawtooth', 48, 52, t, 1.4, 0.12, 0.2); hiss(a, t, 1.4, 200, 1, 0.15, 'lowpass', 0.2); },
  flutter: (a, t) => { for (let i = 0; i < 14; i++) hiss(a, t + i * 0.05, 0.05, 2500 + Math.random() * 1500, 3, 0.1); },
  clunk: (a, t) => { tone(a, 'square', 160, 80, t, 0.12, 0.15); hiss(a, t, 0.08, 1200, 2, 0.15); },
  grind: (a, t) => { tone(a, 'sawtooth', 55, 75, t, 2.4, 0.08, 0.3); hiss(a, t, 2.4, 700, 3, 0.07, 'bandpass', 0.3); },
  shred: (a, t) => { for (let i = 0; i < 12; i++) hiss(a, t + i * 0.04, 0.05, 1500 + (i % 3) * 600, 2, 0.2); tone(a, 'sawtooth', 90, 60, t, 0.6, 0.12); },
  powerdown: (a, t) => { tone(a, 'sawtooth', 300, 40, t, 1.0, 0.1); },
  pop: (a, t) => { tone(a, 'sine', 600, 1200, t, 0.06, 0.2); hiss(a, t, 0.05, 3000, 2, 0.1); },
  ding: (a, t) => { tone(a, 'sine', 1318, 1318, t, 1.2, 0.18); tone(a, 'sine', 1046, 1046, t + 0.25, 1.4, 0.15); },
  snap: (a, t) => { hiss(a, t, 0.08, 4000, 1, 0.5, 'highpass', 0.002); tone(a, 'square', 400, 60, t, 0.2, 0.15); },
  fall: (a, t) => { tone(a, 'sine', 900, 120, t, 2.2, 0.08, 0.1); hiss(a, t, 2.4, 800, 0.6, 0.12, 'bandpass', 0.5); },
  tv: (a, t) => { hiss(a, t, 0.25, 6000, 1, 0.08, 'highpass'); tone(a, 'sine', 15700, 15700, t, 0.4, 0.02); },
  paper: (a, t) => { hiss(a, t, 0.18, 3500, 2, 0.15, 'bandpass', 0.03); },
  scribble: (a, t) => { for (let i = 0; i < 10; i++) hiss(a, t + i * 0.1, 0.07, 2500 + (i % 2) * 900, 5, 0.12); },
  laugh: (a, t) => { for (let i = 0; i < 5; i++) tone(a, 'sawtooth', 160 - i * 6, 120 - i * 6, t + i * 0.17, 0.12, 0.08, 0.02); },
  zap: (a, t) => { for (let i = 0; i < 6; i++) tone(a, 'square', 2000 - i * 250, 200, t + i * 0.05, 0.08, 0.08); hiss(a, t, 0.5, 5000, 1, 0.15, 'highpass'); },
  door: (a, t) => { tone(a, 'sine', 100, 70, t, 0.3, 0.3); hiss(a, t, 0.2, 600, 1, 0.2, 'lowpass'); },
  sting: () => {},  // the engine already plays music.sting() on each death
};

export function play(name) {
  if (music.isMuted && music.isMuted()) return;
  const r = R[name]; if (!r) return;
  const a = ac(); if (!a) return;
  try { r(a, a.currentTime + 0.01); } catch (e) { /* never let a sound break a scene */ }
}
