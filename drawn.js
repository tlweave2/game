// Drawn scenes: stand-ins for clips that have not been rendered yet.
//
// Each scene is a short animation painted on a canvas from the canon art
// (corridor plate, hero cutouts, Desmond's monitor) plus props drawn in code
// with the same ink outlines and palette. A drawn scene behaves like a <video>
// to the engine (play, pause, currentTime, onended), so a scene can switch to
// a real clip later by adding "clip" to it in scenes.json. docs/shot-list.md
// lists every drawn scene with the clip it stands in for.

import * as sfx from './sfx.js?v=17';

const W = 1280, H = 720;
const VPX = 640, VPY = 354;           // corridor vanishing point (see docs/prompt-bible.md)
const SLOPE = 1.62;                   // floor half-width per pixel below the horizon
const INK = '#3b2a20';
const C = {
  beige: '#d9c7a5', tan: '#b89968', paper: '#f2ebdd', gray: '#7d7f83', red: '#c8322b',
  manila: '#e2c48a', manilaDark: '#c9a465', steel: '#a9aaae', steelDark: '#86888d', coffee: '#6b3e1f',
};

// ------------------------------------------------------------------ assets
const SRC = {
  corridor: 'art/drawn/corridor.jpg',
  tv: 'art/drawn/desmond_tv.jpg',
  back: 'art/drawn/hero_back.png',
  front: 'art/drawn/hero_front.png',
  shock: 'art/drawn/hero_shock.png',
};
const IMG = {};
let loading = null;
export function loadAssets() {
  if (!loading) {
    loading = Promise.all(Object.entries(SRC).map(([k, src]) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[k] = im; res(); };
      im.onerror = () => { console.warn('drawn asset missing', src); res(); };
      im.src = src;
    })));
  }
  return loading;
}

// ------------------------------------------------------------------ maths
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const k = (t, a, b) => clamp((t - a) / (b - a));           // 0..1 progress through [a, b]
const ease = (u) => u * u * (3 - 2 * u);
const easeIn = (u) => u * u;
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const lerp = (a, b, u) => a + (b - a) * u;
const rnd = (i) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const heroH = (fy) => (fy - VPY) / 0.65;                    // chest sits on the horizon
const laneX = (lane, fy) => VPX + lane * (fy - VPY) * SLOPE * 0.95;
const wallX = (side, fy) => VPX + side * (fy - VPY) * SLOPE; // where floor meets wall
let boilSeed = 0;
const jit = (i, amt = 1.1) => (rnd(boilSeed * 31 + i) - 0.5) * amt; // hand-drawn line boil

// ------------------------------------------------------------------ drawing kit
function ink(x, lw = 3) { x.lineWidth = lw; x.strokeStyle = INK; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(); }
function shape(x, fill, lw, build) { x.beginPath(); build(); if (fill) { x.fillStyle = fill; x.fill(); } if (lw) ink(x, lw); }
function rect(x, fill, lw, rx, ry, w, h) { shape(x, fill, lw, () => x.rect(rx + jit(1), ry + jit(2), w, h)); }
function poly(x, fill, lw, pts) { shape(x, fill, lw, () => { pts.forEach(([px, py], i) => x[i ? 'lineTo' : 'moveTo'](px + jit(i), py + jit(i + 7))); x.closePath(); }); }
function text(x, str, px, py, size, color = INK, align = 'center', weight = 900) {
  x.font = `${weight} ${size}px "Libre Franklin", "Arial Black", Arial, sans-serif`;
  x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color;
  x.fillText(str, px, py);
}

function plate(x, img, zoom = 1, fx = VPX, fy = VPY, dx = 0, dy = 0) {
  if (!img) { x.fillStyle = C.beige; x.fillRect(0, 0, W, H); return; }
  x.save();
  x.translate(fx + dx, fy + dy); x.scale(zoom, zoom); x.translate(-fx, -fy);
  x.drawImage(img, 0, 0, W, H);
  x.restore();
}

function tint(x, color, a) {
  x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, W, H); x.restore();
}

function shake(x, amt, t) { if (amt > 0) x.translate(Math.sin(t * 91) * amt, Math.cos(t * 77) * amt); }

// Sprite with its feet at (px, fy), height h, rotated around the feet. Returns a
// mapper from sprite fractions to canvas points (for the face overlay).
function sprite(x, img, px, fy, h, o = {}) {
  if (!img) return () => [px, fy];
  const sq = o.squash || 1;
  const hh = h * sq, ww = (h * img.width / img.height) / Math.sqrt(sq) * (o.flip ? -1 : 1);
  const rot = o.rot || 0;
  x.save();
  x.globalAlpha = o.alpha == null ? 1 : o.alpha;
  x.translate(px, fy); x.rotate(rot);
  x.drawImage(img, -ww / 2, -hh, ww, hh);
  if (o.white) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = o.white; }
  x.restore();
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return (fx, fyFrac) => {
    const lx = -ww / 2 + fx * ww, ly = -hh + fyFrac * hh;
    return [px + lx * cos - ly * sin, fy + lx * sin + ly * cos];
  };
}

// Hero seen from behind, walking down a corridor.
function heroBack(x, o) {
  const fy = o.fy, h = heroH(fy) * (o.scale || 1);
  const walk = o.walk || 0;
  const bob = walk ? -Math.abs(Math.sin(walk * Math.PI * 2 * 1.7)) * h * 0.018 : 0;
  const sway = walk ? Math.sin(walk * Math.PI * 2 * 0.85) * 0.025 : 0;
  const lift = (o.jump || 0) * h;
  if (lift > 0 || o.shadow) {
    x.save(); x.globalAlpha = 0.25; x.fillStyle = '#000';
    x.beginPath(); x.ellipse(laneX(o.lane || 0, fy), fy, h * 0.16, h * 0.03, 0, 0, Math.PI * 2); x.fill(); x.restore();
  }
  sprite(x, IMG.back, laneX(o.lane || 0, fy) + (o.dx || 0), fy + bob - lift, h, { rot: sway + (o.rot || 0), squash: o.squash, alpha: o.alpha });
}

// Hero facing the camera. Returns the face pose for the badge-photo overlay.
const FRONT_FACE = { cx: 0.52, cy: 0.146, w: 0.27, h: 0.127 };
function heroFront(x, px, fy, h, o = {}) {
  const map = sprite(x, IMG.front, px, fy - (o.lift || 0), h, { rot: o.rot || 0, squash: o.squash, alpha: o.alpha });
  if (!IMG.front) return null;
  const [cx, cy] = map(FRONT_FACE.cx, FRONT_FACE.cy);
  const w = IMG.front.width / IMG.front.height * h / Math.sqrt(o.squash || 1);
  return { cx: cx / W, cy: cy / H, w: FRONT_FACE.w * w / W, h: FRONT_FACE.h * h * (o.squash || 1) / H, a: o.alpha == null ? 1 : o.alpha, wob: o.rot || 0 };
}

// The shocked close-up every death cuts to: hero on a sunburst, shaking.
const SHOCK_FACE = { cx: 0.497, cy: 0.41, w: 0.229, h: 0.367 };
function shockShot(x, t, color = C.red) {
  x.save();
  x.fillStyle = C.beige; x.fillRect(0, 0, W, H);
  x.translate(W / 2, H * 0.45); x.rotate(t * 0.6);
  for (let i = 0; i < 18; i++) {
    x.beginPath(); x.moveTo(0, 0);
    x.arc(0, 0, 1400, (i / 18) * Math.PI * 2, ((i + 0.5) / 18) * Math.PI * 2);
    x.fillStyle = i % 2 ? color : C.tan; x.globalAlpha = 0.55; x.fill();
  }
  x.restore();
  if (!IMG.shock) return null;
  const s = 1.0 + Math.min(0.06, t * 0.12);
  const h = H * s, w = h * IMG.shock.width / IMG.shock.height;
  const dx = Math.sin(t * 70) * 6, dy = Math.cos(t * 53) * 4;
  const left = W / 2 - w / 2 + dx, top = H - h + 30 + dy;
  x.drawImage(IMG.shock, left, top, w, h);
  return { cx: (left + SHOCK_FACE.cx * w) / W, cy: (top + SHOCK_FACE.cy * h) / H, w: SHOCK_FACE.w * w / W, h: SHOCK_FACE.h * h / H, a: 1, wob: Math.sin(t * 40) * 0.05 };
}

// The signature gag: what is left of a new hire is a stack of manila folders.
function folders(x, px, fy, h, o = {}) {
  const n = 13, fh = h / n, fw = h * 0.36;
  const wob = o.wobble || 0;
  for (let i = 0; i < n; i++) {
    const y = fy - (i + 1) * fh;
    const off = (rnd(i + 3) - 0.5) * fw * 0.14 + Math.sin(i * 0.8 + wob * 9) * wob * fw * 0.08 * (i / n);
    const col = o.wet ? (i % 2 ? '#a27a4d' : '#8e6a42') : (i % 2 ? C.manila : C.manilaDark);
    rect(x, col, Math.max(1.5, h * 0.006), px - fw / 2 + off, y, fw, fh);
    if (i % 3 === 0) rect(x, col, Math.max(1.5, h * 0.005), px - fw / 2 + off + fw * 0.12, y - fh * 0.35, fw * 0.22, fh * 0.4);
  }
  const top = fy - h;
  if (!o.noTie) {
    // tie draped over the top
    poly(x, C.red, 2.5, [[px - fw * 0.05, top - 2], [px + fw * 0.12, top - 4], [px + fw * 0.3, top + h * 0.14], [px + fw * 0.2, top + h * 0.17]]);
    // lanyard and badge
    shape(x, null, 0, () => {});
    x.beginPath(); x.moveTo(px - fw * 0.3, top); x.quadraticCurveTo(px - fw * 0.55, top + h * 0.08, px - fw * 0.42, top + h * 0.2);
    x.lineWidth = Math.max(2, h * 0.012); x.strokeStyle = '#3e4045'; x.stroke();
    rect(x, '#fbf7ee', 2, px - fw * 0.5, top + h * 0.19, fw * 0.17, fw * 0.22);
  }
  if (o.label) { rect(x, '#d8b13a', 2, px - fw * 0.42, fy - h * 0.5, fw * 0.84, h * 0.08); text(x, o.label, px, fy - h * 0.46, Math.max(9, h * 0.04), INK); }
  if (o.clipboard !== false) {
    poly(x, '#8a5a35', 2.5, [[px + fw * 0.55, fy], [px + fw * 1.25, fy], [px + fw * 1.12, fy - h * 0.06], [px + fw * 0.62, fy - h * 0.06]]);
    rect(x, '#c4c6c9', 2, px + fw * 0.82, fy - h * 0.065, fw * 0.16, h * 0.02);
  }
}

function steam(x, px, py, s, t, n = 3, color = 'rgba(250,246,236,0.75)') {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.7 + i / n) % 1;
    x.beginPath();
    x.ellipse(px + Math.sin(u * 6 + i) * s * 0.4, py - u * s * 3, s * (0.4 + u * 0.6), s * (0.3 + u * 0.4), 0, 0, Math.PI * 2);
    x.fillStyle = color; x.globalAlpha = 1 - u; x.fill(); x.globalAlpha = 1;
  }
}

function dust(x, px, py, s, u) {
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI - Math.PI;
    const r = s * (0.3 + u * 1.2);
    x.beginPath();
    x.ellipse(px + Math.cos(a) * r * 1.6, py + Math.sin(a) * r * 0.5, s * 0.35 * (1 - u * 0.5), s * 0.25 * (1 - u * 0.5), 0, 0, Math.PI * 2);
    x.fillStyle = `rgba(242,235,221,${0.9 * (1 - u)})`; x.fill();
    x.lineWidth = 2; x.strokeStyle = `rgba(59,42,32,${0.6 * (1 - u)})`; x.stroke();
  }
}

function flash(x, a, color = '#fffaf0') { if (a > 0) { x.save(); x.globalAlpha = clamp(a); x.fillStyle = color; x.fillRect(0, 0, W, H); x.restore(); } }

function speedLines(x, a) {
  if (a <= 0) return;
  x.save(); x.globalAlpha = a; x.strokeStyle = INK; x.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const ang = rnd(i + boilSeed) * Math.PI * 2, r0 = 380 + rnd(i * 3) * 120;
    x.beginPath(); x.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0);
    x.lineTo(W / 2 + Math.cos(ang) * 900, H / 2 + Math.sin(ang) * 900); x.stroke();
  }
  x.restore();
}

// Lower-third room title, shown as a room starts.
function roomTitle(x, t, num, name) {
  const a = Math.min(k(t, 0.1, 0.4), 1 - k(t, 2.2, 2.6));
  if (a <= 0) return;
  x.save(); x.globalAlpha = a;
  x.fillStyle = 'rgba(27,22,19,0.86)'; x.fillRect(48, 52, 420, 74);
  x.fillStyle = C.red; x.fillRect(48, 52, 8, 74);
  text(x, `ROOM ${num}`, 76, 74, 16, C.tan, 'left', 500);
  text(x, name, 76, 104, 30, C.paper, 'left', 900);
  x.restore();
}

// Plaque above the far door.
function doorSign(x, label) {
  rect(x, '#3e3a36', 2, 584, 256, 112, 24);
  text(x, label, 640, 268.5, 13, C.paper);
}

// Words painted on the floor, squashed into perspective.
function floorDecal(x, str, px, py, size, color = '#e9d27a', rot = 0) {
  x.save(); x.translate(px, py); x.scale(1, 0.32); x.rotate(rot);
  x.font = `900 ${size}px "Libre Franklin", "Arial Black", Arial, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 4; x.strokeStyle = 'rgba(59,42,32,0.55)'; x.strokeText(str, 0, 0);
  x.fillStyle = color; x.fillText(str, 0, 0);
  x.restore();
}

function floorArrow(x, px, py, s, dir, color = '#e9d27a') {
  x.save(); x.translate(px, py); x.scale(1, 0.32);
  x.beginPath();
  x.moveTo(dir * s, 0); x.lineTo(dir * s * 0.2, -s * 0.6); x.lineTo(dir * s * 0.2, -s * 0.25); x.lineTo(-dir * s, -s * 0.25);
  x.lineTo(-dir * s, s * 0.25); x.lineTo(dir * s * 0.2, s * 0.25); x.lineTo(dir * s * 0.2, s * 0.6); x.closePath();
  x.fillStyle = color; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(59,42,32,0.55)'; x.stroke();
  x.restore();
}

// Wall plaque in perspective on the left (-1) or right (+1) wall.
function wallSign(x, side, fy, lines, o = {}) {
  const h = heroH(fy);
  const wx = wallX(side, fy) - side * 6;
  const w = h * (o.w || 0.42), hh = h * (o.h || 0.24);
  const y = fy - h * (o.up || 0.62);
  x.save(); x.translate(wx, y); x.transform(1, side * -0.32, 0, 1, 0, 0);
  rect(x, o.bg || C.paper, 2.5, side > 0 ? -w : 0, -hh / 2, w, hh);
  lines.forEach((l, i) => text(x, l, side > 0 ? -w / 2 : w / 2, -hh / 2 + (i + 0.75) * hh / (lines.length + 0.5), hh * (o.size || 0.2), o.color || INK));
  x.restore();
}

// ------------------------------------------------------------------ props
function vending(x, px, fy, h, ang, o = {}) {
  const w = h * 0.5;
  x.save();
  x.translate(px - w / 2, fy); x.rotate(-ang); // pivot on the bottom-left corner
  rect(x, '#8f9196', 3, 0, -h, w, h);
  rect(x, '#6e7075', 2.5, w * 0.06, -h * 0.97, w * 0.88, h * 0.1);
  text(x, 'SNAX-O-MATIC', w * 0.5, -h * 0.92, h * 0.045, C.paper);
  rect(x, '#e8f0ee', 2.5, w * 0.08, -h * 0.84, w * 0.6, h * 0.62);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      const cols = [C.red, '#e1b94a', '#5d8a5a', '#d8813a'];
      rect(x, cols[(r + c) % 4], 1.5, w * (0.12 + c * 0.14), -h * (0.8 - r * 0.115), w * 0.1, h * 0.07);
    }
  }
  rect(x, '#6e7075', 2, w * 0.74, -h * 0.8, w * 0.18, h * 0.3);
  for (let i = 0; i < 6; i++) rect(x, i === 2 ? C.red : '#d6d2c8', 1.5, w * (0.77 + (i % 2) * 0.07), -h * (0.76 - Math.floor(i / 2) * 0.07), w * 0.05, h * 0.04);
  rect(x, '#3e4045', 2.5, w * 0.1, -h * 0.17, w * 0.58, h * 0.09);
  if (o.eyes) { // it is alive, and it is cross
    shape(x, C.paper, 2, () => { x.ellipse(w * 0.28, -h * 0.55, w * 0.07, h * 0.035, 0, 0, Math.PI * 2); });
    shape(x, C.paper, 2, () => { x.ellipse(w * 0.5, -h * 0.55, w * 0.07, h * 0.035, 0, 0, Math.PI * 2); });
    shape(x, INK, 0, () => { x.arc(w * 0.27, -h * 0.55, w * 0.025, 0, Math.PI * 2); x.arc(w * 0.49, -h * 0.55, w * 0.025, 0, Math.PI * 2); });
    x.beginPath(); x.moveTo(w * 0.2, -h * 0.6); x.lineTo(w * 0.34, -h * 0.58); x.moveTo(w * 0.58, -h * 0.6); x.lineTo(w * 0.44, -h * 0.58); ink(x, 3);
  }
  x.restore();
}

function snacks(x, px, fy, s, u, seed = 0) {
  if (u <= 0) return;
  const cols = [C.red, '#e1b94a', '#5d8a5a', '#d8813a'];
  for (let i = 0; i < 14; i++) {
    const vx = (rnd(i + seed) - 0.6) * s * 4, vy = -(0.6 + rnd(i * 7 + seed)) * s * 3;
    const tt = Math.min(u, 0.9);
    const yy = Math.min(0, vy * tt + 9 * s * tt * tt);
    rect(x, cols[i % 4], 1.5, px + vx * tt, fy + yy - s * 0.3 + rnd(i) * s * 0.4, s * 0.35, s * 0.22);
  }
}

function counter(x, cx, fy, w, h) {
  rect(x, '#9c7a52', 3, cx - w / 2, fy - h, w, h);
  rect(x, C.tan, 3, cx - w / 2 - 6, fy - h - 8, w + 12, 10);
}

function coffeeMachine(x, cx, fy, h, t, angry) {
  const w = h * 0.7;
  const sh = angry ? Math.sin(t * 60) * 2 : 0;
  rect(x, '#4a4a4e', 3, cx - w / 2 + sh, fy - h, w, h);
  rect(x, '#2e2e31', 2.5, cx - w * 0.3 + sh, fy - h * 0.55, w * 0.6, h * 0.42);
  rect(x, angry ? C.red : '#e1b94a', 2, cx - w * 0.36 + sh, fy - h * 0.9, w * 0.72, h * 0.16);
  text(x, 'BREW-TRON', cx + sh, fy - h * 0.82, h * 0.1, INK);
  shape(x, '#f2ebdd', 2, () => x.rect(cx - w * 0.12 + sh, fy - h * 0.25, w * 0.24, h * 0.22));
}

function coffeeWave(x, front, back, t) {
  if (front <= back) return;
  const pts = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const xL = wallX(-1, front), xR = wallX(1, front);
    pts.push([lerp(xL, xR, u), front + Math.sin(u * 14 + t * 9) * (front - VPY) * 0.025]);
  }
  pts.push([wallX(1, back), back], [wallX(-1, back), back]);
  poly(x, C.coffee, 3, pts);
  // foam crest
  x.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const xx = lerp(wallX(-1, front), wallX(1, front), u);
    const yy = front + Math.sin(u * 14 + t * 9) * (front - VPY) * 0.025;
    x[i ? 'lineTo' : 'moveTo'](xx, yy - (front - VPY) * 0.03);
  }
  x.lineWidth = (front - VPY) * 0.05; x.strokeStyle = '#c79b6a'; x.lineCap = 'round'; x.stroke();
}

function copier(x, t, aim, rumble) {
  const cx = 640 + Math.sin(t * 50) * rumble * 3, fy = 432;
  rect(x, '#b9b6ae', 3, cx - 150, fy - 150, 300, 150);
  rect(x, '#8f8c85', 3, cx - 160, fy - 172, 320, 26);
  rect(x, '#2e3a33', 2.5, cx - 120, fy - 128, 110, 54);
  // the display says where the next volley goes
  const blink = Math.floor(t * 4) % 2;
  if (aim) text(x, aim < 0 ? '◀ OUTPUT' : 'OUTPUT ▶', cx - 65, fy - 101, 15, blink ? '#9ef0b0' : '#5fbf78');
  else text(x, 'READY', cx - 65, fy - 101, 15, '#5fbf78');
  rect(x, C.red, 2, cx + 20, fy - 120, 26, 26);
  rect(x, '#e1b94a', 2, cx + 56, fy - 120, 26, 26);
  rect(x, '#5d5a54', 3, cx - 110, fy - 60, 220, 22);
  text(x, 'DUPLICATRON 9000', cx, fy - 22, 15, INK);
}

// Sheets fired from the copier toward the lane it aims at.
function paperStream(x, t, t0, t1, laneAt, rate = 26) {
  const life = 0.85;
  for (let i = 0; i < (t1 - t0) * rate; i++) {
    const born = t0 + i / rate;
    const age = t - born;
    if (age < 0 || age > life) continue;
    const u = age / life;
    const lane = laneAt(born) + (rnd(i) - 0.5) * 0.35;
    const fy = lerp(440, 760, easeIn(u));
    const px = lerp(640, laneX(lane, fy), u);
    const hgt = heroH(fy) * (0.3 + rnd(i * 5) * 0.5);
    const s = (fy - VPY) * 0.22;
    x.save(); x.translate(px, fy - hgt); x.rotate(age * 9 + i);
    rect(x, '#fbf8f1', 1.5, -s / 2, -s * 0.65, s, s * 1.3);
    x.restore();
  }
}

function paperPile(x, px, fy, h, n = 40) {
  for (let i = 0; i < n; i++) {
    const s = h * 0.18;
    const yy = fy - (rnd(i * 3) * h * 0.8) * (1 - Math.abs(rnd(i * 5) - 0.5));
    x.save(); x.translate(px + (rnd(i) - 0.5) * h * 0.9, yy); x.rotate((rnd(i * 7) - 0.5) * 1.6);
    rect(x, '#fbf8f1', 1.5, -s / 2, -s * 0.65, s, s * 1.3);
    x.restore();
  }
}

function conveyor(x, t, speed) {
  // stripes across the floor sliding toward the far wall
  const n = 12;
  for (let i = 0; i < n; i++) {
    const u = ((i / n) + t * speed) % 1;
    const fy = lerp(720, 412, Math.sqrt(u));
    x.beginPath(); x.moveTo(wallX(-1, fy), fy); x.lineTo(wallX(1, fy), fy);
    x.lineWidth = Math.max(1, (fy - VPY) * 0.05); x.strokeStyle = 'rgba(40,40,44,0.45)'; x.stroke();
  }
}

function shredder(x, t, chomp) {
  rect(x, '#4a4a4e', 3, 568, 262, 144, 148);
  rect(x, '#1b1613', 2.5, 588, 300, 104, 60);
  const off = Math.sin(t * 14) * chomp * 6;
  for (let i = 0; i < 7; i++) {
    poly(x, '#cfd1d4', 1.5, [[590 + i * 15, 300 + off], [604 + i * 15, 300 + off], [597 + i * 15, 322 + off]]);
    poly(x, '#cfd1d4', 1.5, [[590 + i * 15, 360 - off], [604 + i * 15, 360 - off], [597 + i * 15, 338 - off]]);
  }
  rect(x, C.red, 2, 584, 270, 112, 20);
  text(x, 'SHRED-O-MATIC', 640, 280.5, 11, C.paper);
  // chute down to the floor
  poly(x, '#5d5a54', 3, [[574, 410], [706, 410], [696, 362], [584, 362]]);
}

function bigButton(x, fy, pressed, t) {
  const h = heroH(fy), px = wallX(-1, fy) + 10, py = fy - h * 0.6;
  x.save(); x.translate(px, py); x.transform(1, 0.32, 0, 1, 0, 0);
  rect(x, '#e1b94a', 3, 0, -h * 0.16, h * 0.3, h * 0.32);
  for (let i = 0; i < 5; i++) poly(x, INK, 0, [[i * h * 0.07, -h * 0.16], [i * h * 0.07 + h * 0.035, -h * 0.16], [i * h * 0.07 - h * 0.02, -h * 0.1], [i * h * 0.07 - h * 0.055, -h * 0.1]]);
  const glow = pressed ? 0.6 : 0.5 + Math.sin(t * 10) * 0.5;
  shape(x, `rgba(200,50,43,${0.6 + glow * 0.4})`, 3, () => x.ellipse(h * 0.15, h * 0.03, h * 0.09, h * (pressed ? 0.05 : 0.08), 0, 0, Math.PI * 2));
  text(x, 'EMERGENCY', h * 0.15, h * 0.13, h * 0.035, INK);
  x.restore();
}

// Elevator car, seen from the doors.
function elevator(x, t, floorStr, dark, sparks) {
  x.fillStyle = '#8d8f93'; x.fillRect(0, 0, W, H);
  poly(x, '#b3b5b9', 3, [[300, 90], [980, 90], [980, 640], [300, 640]]);          // back wall
  poly(x, '#9a9ca0', 3, [[0, 0], [300, 90], [300, 640], [0, 720]]);              // left wall
  poly(x, '#9a9ca0', 3, [[1280, 0], [980, 90], [980, 640], [1280, 720]]);        // right wall
  poly(x, '#d7d2c4', 3, [[0, 0], [1280, 0], [980, 90], [300, 90]]);              // ceiling
  poly(x, '#6e6a63', 3, [[0, 720], [300, 640], [980, 640], [1280, 720]]);        // floor
  for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(300 + i * 170, 92); x.lineTo(300 + i * 170, 638); ink(x, 2); }
  rect(x, '#fff6d8', 3, 470, 22, 340, 40);                                        // ceiling light
  rect(x, '#c4c6c9', 3, 300, 420, 680, 16);                                       // handrail
  // control panel, right wall
  poly(x, '#d6d2c8', 2.5, [[1060, 250], [1150, 230], [1150, 470], [1060, 460]]);
  for (let i = 0; i < 8; i++) shape(x, i === 7 ? C.red : '#f2ebdd', 2, () => x.ellipse(1092 + (i % 2) * 34, 272 + Math.floor(i / 2) * 46, 11, 13, 0, 0, Math.PI * 2));
  // floor indicator
  rect(x, '#1b1613', 3, 560, 104, 160, 58);
  text(x, floorStr, 640, 134, 40, '#ff5a4a', 'center', 900);
  // policy plaque, left wall
  x.save(); x.translate(60, 300); x.transform(1, 0.3, 0, 1, 0, 0);
  rect(x, C.paper, 2.5, 0, 0, 190, 118);
  text(x, 'IN CASE OF', 95, 22, 16); text(x, 'FREEFALL:', 95, 44, 16);
  text(x, 'JUMP', 95, 74, 30, C.red); text(x, 'Policy 4.2', 95, 102, 12, INK, 'center', 500);
  x.restore();
  if (sparks) {
    for (let i = 0; i < 12; i++) {
      const a = rnd(i + boilSeed) * Math.PI, r = 30 + rnd(i * 9 + boilSeed) * 70;
      x.beginPath(); x.moveTo(640, 20); x.lineTo(640 + Math.cos(a) * r * 2, 20 + Math.sin(a) * r);
      x.lineWidth = 3; x.strokeStyle = i % 2 ? '#ffd35a' : '#fff6d8'; x.stroke();
    }
  }
  if (dark) { x.save(); x.globalAlpha = dark; x.fillStyle = '#120e0b'; x.fillRect(0, 0, W, H); x.restore(); }
}

// Desmond's monitor, with his mouth moving while he talks.
function desmond(x, t, o = {}) {
  const z = o.zoom || 1;
  plate(x, IMG.tv, z, 648, 300, o.dx || 0, o.dy || 0);
  const map = (px, py) => [648 + (px - 648) * z + (o.dx || 0), 300 + (py - 300) * z + (o.dy || 0)];
  if (o.talk) {
    const open = o.laugh ? 0.6 + Math.abs(Math.sin(t * 16)) * 0.6 : Math.abs(Math.sin(t * 13)) * (0.5 + 0.5 * Math.abs(Math.sin(t * 3.1)));
    // open mouth hangs from the line of his smile
    const hh = (1.5 + open * 6) * z;
    const [mx, my] = map(649, 322);
    shape(x, '#4a2420', 1.5 * z, () => x.ellipse(mx, my + hh, 15 * z, hh, 0, 0, Math.PI));
  }
  if (o.shock) {
    const [mx, my] = map(649, 330);
    shape(x, '#4a2420', 2 * z, () => x.ellipse(mx, my, 8 * z, 10 * z, 0, 0, Math.PI * 2));
  }
  // scan lines and flicker on the screen
  const [sx, sy] = map(418, 140), [ex, ey] = map(882, 548);
  x.save();
  x.beginPath(); x.rect(sx, sy, ex - sx, ey - sy); x.clip();
  x.globalAlpha = 0.08 + (Math.floor(t * 12) % 5 === 0 ? 0.05 : 0);
  x.fillStyle = '#0d1a1f';
  const off = (t * 40) % 6;
  for (let y = sy + off; y < ey; y += 6 * z) x.fillRect(sx, y, ex - sx, 2 * z);
  x.restore();
}

function exitSign(x, side = -1, lit = 1) {
  x.save(); x.translate(side < 0 ? 70 : 1210, 230); x.transform(1, side * -0.3, 0, 1, 0, 0);
  rect(x, '#2a1d18', 3, side < 0 ? 0 : -150, -36, 150, 72);
  x.shadowColor = C.red; x.shadowBlur = 20 * lit;
  text(x, side < 0 ? '◀ EXIT' : 'EXIT ▶', side < 0 ? 75 : -75, 0, 34, `rgba(255,${80 + lit * 30},${70 + lit * 20},1)`);
  x.restore();
}

function contract(x, u, signU = 0) {
  if (u <= 0) return;
  const y = lerp(760, 520, easeOut(u));
  x.save(); x.translate(640, y); x.rotate(-0.04);
  rect(x, '#fbf8f1', 3, -170, 0, 340, 240);
  text(x, 'PROMOTION AGREEMENT', 0, 26, 18);
  for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(-140, 56 + i * 16); x.lineTo(140 - (i === 4 ? 120 : 0), 56 + i * 16); x.lineWidth = 2; x.strokeStyle = '#b3a88f'; x.stroke(); }
  text(x, 'Position: Senior Folder', -140, 150, 14, INK, 'left', 500);
  x.beginPath(); x.moveTo(-140, 196); x.lineTo(80, 196); ink(x, 2);
  rect(x, C.red, 2, 90, 182, 70, 26); text(x, 'SIGN', 125, 195, 13, C.paper);
  if (signU > 0) {
    x.beginPath();
    for (let i = 0; i <= 40 * signU; i++) { const xx = -130 + i * 5; x[i ? 'lineTo' : 'moveTo'](xx, 188 + Math.sin(i * 1.3) * 9 - (i % 7) * 1.5); }
    x.lineWidth = 3; x.strokeStyle = '#1f3a8a'; x.stroke();
  }
  x.restore();
}

function lightning(x, x0, y0, x1, y1, seed) {
  x.beginPath(); x.moveTo(x0, y0);
  for (let i = 1; i <= 8; i++) {
    const u = i / 8;
    x.lineTo(lerp(x0, x1, u) + (rnd(seed + i) - 0.5) * 60, lerp(y0, y1, u) + (rnd(seed * 3 + i) - 0.5) * 40);
  }
  x.lineWidth = 5; x.strokeStyle = '#e6f6ff'; x.shadowColor = '#7fd0ff'; x.shadowBlur = 18; x.stroke(); x.shadowBlur = 0;
}

// Desmond's monitor standing in the corridor, for the wide shots of his office.
function tvInCorridor(x, t, o = {}) {
  if (!IMG.tv) return;
  const fy = 470, w = 330, h = w * 585 / 720;
  x.save();
  x.beginPath(); x.roundRect ? x.roundRect(640 - w / 2, fy - h, w, h, 26) : x.rect(640 - w / 2, fy - h, w, h); x.clip();
  x.drawImage(IMG.tv, 280, 70, 720, 585, 640 - w / 2, fy - h, w, h);
  x.restore();
  if (o.shock) shape(x, '#3a1d18', 2, () => x.ellipse(641, fy - h + (330 - 70) * h / 585, 5, 6, 0, 0, Math.PI * 2));
}

function exitDoor(x, open, glow) {
  const a = 495, b = 575;
  const P = (fy, up) => [wallX(-1, fy) + 2, fy - heroH(fy) * up];
  const quad = [P(a, 0), P(b, 0), P(b, 1.25), P(a, 1.25)];
  poly(x, '#8a6a48', 3, quad);
  if (open > 0) {
    poly(x, `rgba(255,246,210,${0.85 + glow * 0.15})`, 3, quad);
    x.save(); x.globalAlpha = 0.35 * glow; x.fillStyle = '#fff6d2';
    x.beginPath(); x.moveTo(...quad[0]); x.lineTo(...quad[3]); x.lineTo(700, 300); x.lineTo(900, 720); x.lineTo(...quad[1]); x.closePath(); x.fill(); x.restore();
    // door leaf swinging into the corridor
    const [bx, by] = quad[1], [tx, ty] = quad[2];
    const sw = lerp(0, 120, open);
    poly(x, '#9c7a52', 3, [quad[1], [bx + sw, by + sw * 0.25], [tx + sw, ty - sw * 0.1], quad[2]]);
  }
  const [sx, sy] = P((a + b) / 2, 1.42);
  rect(x, '#2a1d18', 2.5, sx - 34, sy - 14, 68, 28);
  x.shadowColor = C.red; x.shadowBlur = 14; text(x, 'EXIT', sx, sy + 1, 18, '#ff6a5a'); x.shadowBlur = 0;
}

// ------------------------------------------------------------------ the rooms
const breakRoom = (x) => { plate(x, IMG.corridor); tint(x, '#ffe2b0', 0.35); doorSign(x, 'BREAK ROOM');
  // mandatory fun banner
  poly(x, C.red, 2.5, [[520, 205], [760, 205], [748, 232], [532, 232]]);
  text(x, 'MANDATORY FUN', 640, 219, 15, C.paper);
  counter(x, 470, 445, 70, 34); coffeeMachine(x, 470, 411, 46, 0, false); };

const SCENES = {};

SCENES.desmond_hello = {
  dur: 8.6,
  cues: [[0.05, 'tv']],
  draw(x, t) {
    desmond(x, t, { zoom: 1 + t * 0.012, talk: t > 0.3 && t < 3.6 });
  },
};

SCENES.break_intro = {
  dur: 5.6,
  cues: [[3.0, 'rattle'], [4.0, 'creak']],
  draw(x, t) {
    breakRoom(x);
    floorArrow(x, 400, 560, 60, -1); floorDecal(x, 'KEEP LEFT', 400, 600, 46);
    const fy = lerp(700, 560, ease(k(t, 0, 3.2)));
    const ang = t < 3 ? 0 : (t < 3.9 ? Math.sin(t * 50) * 0.02 : easeIn(k(t, 3.9, 5.6)) * 0.42);
    heroBack(x, { fy, walk: t < 3.2 ? t : 0 });
    vending(x, 950, 560, 365, ang, { eyes: t > 3.2 });
    roomTitle(x, t, 2, 'THE BREAK ROOM');
  },
};

SCENES.break_dodge = {
  dur: 3.4,
  cues: [[0.05, 'whoosh'], [0.62, 'thud']],
  draw(x, t) {
    const hit = k(t, 0.62, 1.3);
    x.save(); shake(x, hit > 0 && hit < 1 ? (1 - hit) * 10 : 0, t);
    breakRoom(x);
    floorArrow(x, 400, 560, 60, -1); floorDecal(x, 'KEEP LEFT', 400, 600, 46);
    const lane = lerp(0, -0.78, easeOut(k(t, 0, 0.35)));
    heroBack(x, { fy: 560, lane, walk: t < 0.35 ? t * 3 : 0 });
    vending(x, 950, 560, 365, lerp(0.42, Math.PI / 2, easeIn(k(t, 0, 0.62))), { eyes: true });
    dust(x, 700, 560, 60, hit);
    snacks(x, 700, 565, 26, k(t, 0.62, 1.6));
    x.restore();
  },
};

function fallenMachine(x, t) {
  vending(x, 950, 560, 365, Math.PI / 2, {});
  snacks(x, 700, 565, 26, 0.9);
}

SCENES.coffee_intro = {
  dur: 4.6,
  cues: [[2.0, 'gurgle'], [2.6, 'splash']],
  draw(x, t) {
    plate(x, IMG.corridor); tint(x, '#ffe2b0', 0.35); doorSign(x, 'BREAK ROOM');
    poly(x, C.red, 2.5, [[520, 205], [760, 205], [748, 232], [532, 232]]); text(x, 'MANDATORY FUN', 640, 219, 15, C.paper);
    counter(x, 470, 445, 70, 34);
    const angry = t > 2.0;
    const zoomIn = 1;
    coffeeMachine(x, 470, 411, 46, t, angry);
    if (angry) steam(x, 470, 370, 14, t, 4);
    const front = t < 2.6 ? 0 : lerp(446, 610, easeIn(k(t, 2.6, 4.6)));
    if (front) coffeeWave(x, front, 445, t);
    const fy = lerp(560, 540, ease(k(t, 0, 1.6)));
    heroBack(x, { fy, lane: -0.78, walk: t < 1.6 ? t : 0 });
    if (front > fy - 4) coffeeWave(x, Math.min(front, 720), fy - 2, t);
    void zoomIn;
  },
};

SCENES.coffee_jump = {
  dur: 3.4,
  cues: [[0.05, 'boing'], [0.95, 'land']],
  draw(x, t) {
    plate(x, IMG.corridor); tint(x, '#ffe2b0', 0.35); doorSign(x, 'BREAK ROOM');
    counter(x, 470, 445, 70, 34); coffeeMachine(x, 470, 411, 46, t + 3, false);
    const front = lerp(600, 900, k(t, 0, 1.2));
    const back = lerp(445, 720, easeIn(k(t, 0.3, 1.6)));
    coffeeWave(x, Math.min(front, 760), back, t);
    const u = k(t, 0, 0.95);
    const jump = Math.sin(u * Math.PI) * 0.45;
    const land = k(t, 0.95, 1.2);
    heroBack(x, { fy: 540, lane: -0.78, jump, squash: land > 0 && land < 1 ? 1 - Math.sin(land * Math.PI) * 0.12 : 1, shadow: true });
    steam(x, 520, 600, 18, t, 3);
  },
};

const copyRoom = (x) => { plate(x, IMG.corridor); tint(x, '#d8f0d8', 0.28); };

SCENES.copy_intro = {
  dur: 4.6,
  cues: [[2.4, 'rumble'], [3.0, 'flutter']],
  draw(x, t) {
    copyRoom(x);
    floorDecal(x, 'STAND HERE', 880, 585, 38); floorDecal(x, 'DURING PRINTING', 880, 612, 28);
    const aim = t > 2.4 ? -1 : 0;
    copier(x, t, aim, t > 2.4 ? 1 : 0);
    paperStream(x, t, 3.0, 4.6, (b) => lerp(-0.75, -0.05, k(b, 3.0, 4.6)));
    const fy = lerp(700, 610, ease(k(t, 0, 2.2)));
    heroBack(x, { fy, walk: t < 2.2 ? t : 0 });
    paperStream(x, t, 3.0, 4.6, (b) => lerp(-0.75, -0.05, k(b, 3.0, 4.6)), 0); // keeps draw order stable
    roomTitle(x, t, 3, 'THE COPY ROOM');
  },
};

SCENES.copy_dodge = {
  dur: 3.6,
  cues: [[0.05, 'whoosh'], [0.4, 'flutter']],
  draw(x, t) {
    copyRoom(x);
    floorDecal(x, 'STAND HERE', 880, 585, 38); floorDecal(x, 'DURING PRINTING', 880, 612, 28);
    copier(x, t, t < 2.2 ? -1 : 0, t < 2.2 ? 1 : 0);
    paperPile(x, 420, 640, lerp(40, 260, k(t, 0.2, 2.2)), Math.round(lerp(6, 46, k(t, 0.2, 2.2))));
    paperStream(x, t, 0, 2.2, (b) => lerp(-0.05, -0.55, k(b, 0, 2.2)));
    const lane = lerp(0, 0.62, easeOut(k(t, 0, 0.35)));
    heroBack(x, { fy: 610, lane, walk: t < 0.35 ? t * 3 : 0 });
  },
};

function shredRoom(x, t, speed, chomp) {
  copyRoom(x);
  conveyor(x, t, speed);
  shredder(x, t, chomp);
  floorArrow(x, 640, 520, 46, 0.001);
  paperPile(x, 420, 640, 200, 34);
}

SCENES.shred_intro = {
  dur: 4.0,
  cues: [[0.2, 'clunk'], [1.0, 'grind']],
  draw(x, t) {
    const on = k(t, 0.9, 1.4);
    shredRoom(x, t, on * 0.35, on);
    bigButton(x, 520, false, t);
    wallSign(x, -1, 560, ['IN CASE OF', 'SHREDDING'], { up: 0.95, w: 0.38, h: 0.18 });
    const fy = t < 1 ? 610 : lerp(610, 500, easeIn(k(t, 1, 4.0)));
    heroBack(x, { fy, lane: 0.62, rot: t > 1 ? -0.08 : 0, walk: t > 1 ? t * 0.6 : 0 });
  },
};

SCENES.shred_stop = {
  dur: 3.6,
  cues: [[0.25, 'clunk'], [0.5, 'powerdown'], [1.2, 'pop']],
  draw(x, t) {
    const on = 1 - k(t, 0.3, 0.9);
    shredRoom(x, t, on * 0.35, on);
    bigButton(x, 520, t > 0.25, t);
    wallSign(x, -1, 560, ['IN CASE OF', 'SHREDDING'], { up: 0.95, w: 0.38, h: 0.18 });
    const u = easeOut(k(t, 0, 0.3));
    heroBack(x, { fy: lerp(505, 528, u), lane: lerp(0.62, -0.82, u), rot: lerp(0, -0.35, u) * (1 - k(t, 0.8, 1.2)) });
    // the shredder coughs out a little confetti
    const c = k(t, 1.2, 2.6);
    for (let i = 0; c > 0 && c < 1 && i < 20; i++) {
      rect(x, ['#e1b94a', C.red, '#fbf8f1'][i % 3], 0, 640 + (rnd(i) - 0.5) * 140 * c, 330 + c * 90 * rnd(i * 4) + c * c * 60, 5, 8);
    }
  },
};

SCENES.elevator_intro = {
  dur: 5.6,
  cues: [[0.1, 'ding'], [2.8, 'snap'], [3.0, 'fall']],
  draw(x, t) {
    const falling = t > 2.8;
    const fl = t < 2.6 ? Math.round(lerp(1, 66, k(t, 0.3, 2.6))) : Math.max(1, Math.round(lerp(66, 2, easeIn(k(t, 2.9, 5.6)))));
    x.save();
    shake(x, falling ? 3 + k(t, 2.9, 5.6) * 8 : Math.sin(t * 3) * 0.6, t);
    const flicker = falling && Math.floor(t * 9) % 3 === 0 ? 0.35 : 0;
    elevator(x, t, String(fl), flicker, t > 2.75 && t < 3.3);
    const face = heroFront(x, 640, 690 + (falling ? -k(t, 2.8, 3.2) * 18 : 0), 560, { rot: falling ? Math.sin(t * 30) * 0.03 : 0 });
    speedLines(x, falling ? k(t, 3.0, 4.0) * 0.5 : 0);
    x.restore();
    return face;
  },
};

SCENES.elevator_jump = {
  dur: 4.2,
  cues: [[0.05, 'boing'], [0.45, 'crash'], [1.4, 'land'], [2.0, 'ding']],
  draw(x, t) {
    const crash = k(t, 0.45, 1.1);
    x.save(); shake(x, crash > 0 && crash < 1 ? (1 - crash) * 18 : 0, t);
    elevator(x, t, t < 0.45 ? '2' : 'B13', crash > 0 && crash < 0.4 ? 0.5 : 0.1, false);
    const u = k(t, 0, 1.4);
    const lift = Math.sin(u * Math.PI) * 170;
    const land = k(t, 1.4, 1.7);
    const face = heroFront(x, 640, 690, 560, { lift, squash: land > 0 && land < 1 ? 1 - Math.sin(land * Math.PI) * 0.1 : 1 });
    x.restore();
    flash(x, crash > 0 ? 1 - k(t, 0.45, 0.8) : 0);
    return face;
  },
};

SCENES.final_choice = {
  dur: 9.2,
  cues: [[0.05, 'tv'], [2.6, 'paper']],
  draw(x, t) {
    desmond(x, t, { zoom: 1.02 + t * 0.006, talk: (t > 0.3 && t < 2.5) || (t > 2.9 && t < 4.4) });
    exitSign(x, -1, 0.6 + Math.abs(Math.sin(t * 3)) * 0.4);
    contract(x, k(t, 2.6, 3.2));
    // a pen rolls into view, eager
    if (t > 3.0) { x.save(); x.translate(lerp(900, 820, k(t, 3.0, 3.6)), 660); x.rotate(-0.5); rect(x, '#1f3a8a', 2.5, -6, -70, 12, 80); poly(x, '#d6d2c8', 2, [[-6, 10], [6, 10], [0, 26]]); x.restore(); }
  },
};

SCENES.final_leave = {
  dur: 6.2,
  cues: [[0.1, 'creak'], [4.2, 'door']],
  draw(x, t) {
    plate(x, IMG.corridor); tint(x, '#d9d3e6', 0.2);
    tvInCorridor(x, t, { shock: t > 0.4 });
    exitDoor(x, k(t, 0.2, 1.0), 0.6 + Math.sin(t * 4) * 0.2);
    const u = ease(k(t, 0.3, 4.4));
    const fy = lerp(640, 545, u), lane = lerp(0, -0.92, u);
    heroBack(x, { fy, lane, walk: t > 0.3 && t < 4.4 ? t : 0, alpha: 1 - k(t, 4.2, 4.9) });
    flash(x, k(t, 4.4, 5.4) * 0.7, '#fff6d2');
  },
};

// ------------------------------------------------------------------ deaths
// Each death: the hazard lands (to ~1.2 s), the shocked close-up with the
// player's face, then what is left of the hire while Cheryl reads the report.
function deathScene(dur, hitAt, shockAt, aftermathAt, hazard, aftermath, cues) {
  return {
    dur,
    cues: [[hitAt, 'thud'], [shockAt, 'sting'], [aftermathAt, 'paper'], ...(cues || [])],
    draw(x, t) {
      if (t < shockAt) { hazard(x, t); return null; }
      if (t < aftermathAt) return shockShot(x, t - shockAt);
      aftermath(x, t - aftermathAt);
      return null;
    },
  };
}

SCENES.break_death_right = deathScene(4.2, 0.55, 0.9, 1.9,
  (x, t) => {
    breakRoom(x); floorArrow(x, 400, 560, 60, -1); floorDecal(x, 'KEEP LEFT', 400, 600, 46);
    heroBack(x, { fy: 560, lane: lerp(0, 0.35, easeOut(k(t, 0, 0.3))) });
    vending(x, 950, 560, 365, lerp(0.42, 1.2, easeIn(k(t, 0, 0.55))), { eyes: true });
  },
  (x, t) => {
    breakRoom(x);
    folders(x, 780, 600, 150, { wobble: Math.max(0, 0.6 - t) });
    vending(x, 950, 560, 365, Math.PI / 2, {});
    snacks(x, 700, 565, 26, 0.9, 4);
  });

SCENES.break_death_stop = deathScene(4.2, 0.6, 0.95, 1.95,
  (x, t) => {
    breakRoom(x); floorArrow(x, 400, 560, 60, -1); floorDecal(x, 'KEEP LEFT', 400, 600, 46);
    heroBack(x, { fy: 560 });
    vending(x, 950, 560, 365, lerp(0.42, Math.PI / 2, easeIn(k(t, 0, 0.6))), { eyes: true });
    dust(x, 640, 560, 60, k(t, 0.6, 0.95));
  },
  (x, t) => {
    breakRoom(x);
    vending(x, 950, 560, 365, Math.PI / 2, {});
    folders(x, 640, 560, 52, { noTie: true, wobble: 0 });
    // tie and badge sticking out from under the machine
    poly(x, C.red, 2.5, [[600, 560], [612, 560], [590, 600 + Math.sin(t * 3) * 2], [578, 598]]);
    rect(x, '#fbf7ee', 2, 680, 566, 22, 28);
  });

SCENES.coffee_death = deathScene(4.4, 0.6, 1.0, 2.0,
  (x, t) => {
    plate(x, IMG.corridor); tint(x, '#ffe2b0', 0.35); doorSign(x, 'BREAK ROOM');
    counter(x, 470, 445, 70, 34); coffeeMachine(x, 470, 411, 46, t, true);
    heroBack(x, { fy: 540, lane: -0.78, rot: k(t, 0.5, 1) * 0.4 });
    coffeeWave(x, lerp(600, 760, k(t, 0, 0.8)), 445, t);
    steam(x, laneX(-0.78, 540), 480, 22, t, 4);
  },
  (x, t) => {
    plate(x, IMG.corridor); tint(x, '#ffe2b0', 0.35); doorSign(x, 'BREAK ROOM');
    counter(x, 470, 445, 70, 34); coffeeMachine(x, 470, 411, 46, t, false);
    poly(x, '#7a4a26', 2, [[300, 560], [760, 548], [820, 610], [260, 640]]);
    folders(x, laneX(-0.78, 560), 575, 170, { wet: true });
    steam(x, laneX(-0.78, 560), 400, 16, t, 4);
    // a mug on top, as a treat
    rect(x, '#fbf8f1', 2.5, laneX(-0.78, 560) - 14, 380, 28, 26);
  });

const copyHazard = (jumping) => (x, t) => {
  copyRoom(x); copier(x, t, -1, 1);
  paperStream(x, t, -1, 1.2, () => -0.3, 40);
  const lane = jumping ? 0 : lerp(0, -0.5, easeOut(k(t, 0, 0.3)));
  heroBack(x, { fy: 610, lane, jump: jumping ? Math.sin(k(t, 0, 0.8) * Math.PI) * 0.3 : 0, rot: k(t, 0.5, 0.9) * 0.3 });
  paperPile(x, laneX(lane, 610), 640, lerp(0, 380, k(t, 0.4, 1.0)), Math.round(lerp(0, 60, k(t, 0.4, 1.0))));
};
const copyAfter = (x, t) => {
  copyRoom(x); copier(x, t, 0, 0);
  paperPile(x, 560, 650, 420, 90);
  // clipboard planted on top like a flag
  x.save(); x.translate(560, 300); x.rotate(0.2 + Math.sin(t * 2) * 0.03);
  rect(x, '#8a5a35', 3, -30, -44, 60, 80); rect(x, '#c4c6c9', 2, -12, -52, 24, 12); x.restore();
};
SCENES.copy_death_left = deathScene(4.2, 0.5, 1.1, 2.1, copyHazard(false), copyAfter, [[0.1, 'flutter']]);
SCENES.copy_death_jump = deathScene(4.2, 0.5, 1.1, 2.1, copyHazard(true), copyAfter, [[0.05, 'boing'], [0.2, 'flutter']]);

const shredAfter = (x, t) => {
  shredRoom(x, t, 0, 0.2);
  for (let i = 0; i < 60; i++) {
    const fall = ((t * 0.4 + rnd(i)) % 1);
    rect(x, ['#e2c48a', C.red, '#fbf8f1', '#7d7f83'][i % 4], 0, 420 + rnd(i * 3) * 440, fall * 720, 6, 10);
  }
  // the lanyard caught in the teeth
  x.beginPath(); x.moveTo(632, 360); x.quadraticCurveTo(628, 380 + Math.sin(t * 3) * 4, 636, 395); x.lineWidth = 3; x.strokeStyle = '#3e4045'; x.stroke();
  rect(x, '#fbf7ee', 2, 628, 392, 16, 20);
};
SCENES.shred_death = deathScene(4.2, 0.9, 1.15, 2.15,
  (x, t) => {
    shredRoom(x, t, 0.6, 1);
    bigButton(x, 520, false, t);
    const fy = lerp(500, 412, easeIn(k(t, 0, 0.9)));
    heroBack(x, { fy, lane: lerp(0.62, 0, k(t, 0, 0.9)), rot: -0.1, alpha: 1 - k(t, 0.8, 0.95) });
  },
  shredAfter, [[0.1, 'grind'], [0.9, 'shred']]);
SCENES.shred_death_jump = deathScene(4.2, 0.9, 1.15, 2.15,
  (x, t) => {
    shredRoom(x, t, 0.6, 1);
    bigButton(x, 520, false, t);
    const u = k(t, 0, 0.9);
    heroBack(x, { fy: lerp(500, 420, u), lane: lerp(0.62, 0, u), jump: Math.sin(u * Math.PI) * 0.6, alpha: 1 - k(t, 0.8, 0.95) });
  },
  shredAfter, [[0.05, 'boing'], [0.9, 'shred']]);

SCENES.elevator_death = deathScene(4.6, 0.4, 1.0, 2.0,
  (x, t) => {
    const c = k(t, 0.4, 1.0);
    x.save(); shake(x, c > 0 ? (1 - c) * 24 : 6, t);
    elevator(x, t, t < 0.4 ? '1' : 'B13', 0.1, false);
    heroFront(x, 640, 690, 560, { squash: c > 0 ? 1 - c * 0.3 : 1 });
    x.restore();
    flash(x, c > 0 ? 1 - c : 0);
  },
  (x, t) => {
    elevator(x, t, 'B13', 0.45, false);
    folders(x, 640, 690, 300);
    // the light swings
    x.save(); x.globalAlpha = 0.25; x.fillStyle = '#fff6d8'; x.beginPath();
    const sw = Math.sin(t * 2.4) * 120; x.moveTo(640, 60); x.lineTo(460 + sw, 720); x.lineTo(820 + sw, 720); x.closePath(); x.fill(); x.restore();
  }, [[0.05, 'fall'], [0.4, 'crash']]);

SCENES.final_death_sign = deathScene(4.8, 1.2, 1.5, 2.5,
  (x, t) => {
    desmond(x, t, { zoom: 1.08, talk: true, laugh: true });
    exitSign(x, -1, 0.5);
    contract(x, 1, k(t, 0, 1.1));
  },
  (x, t) => {
    plate(x, IMG.corridor); tint(x, '#d9d3e6', 0.2);
    tvInCorridor(x, t);
    folders(x, 640, 640, 250, { label: 'SENIOR FOLDER' });
  }, [[0.1, 'scribble'], [1.2, 'laugh']]);

SCENES.final_death_jump = deathScene(4.6, 0.7, 1.2, 2.2,
  (x, t) => {
    const u = easeIn(k(t, 0, 0.7));
    desmond(x, t, { zoom: 1.02 + u * 0.7, dy: u * 60, talk: false, shock: t > 0.3 });
    if (t > 0.6) { x.save(); for (let i = 0; i < 5; i++) lightning(x, 640, 340, rnd(i + Math.floor(t * 20)) * W, H, i * 11 + Math.floor(t * 20)); x.restore(); }
    flash(x, t > 0.7 ? 1 - k(t, 0.7, 1.1) : 0, '#e6f6ff');
  },
  (x, t) => {
    plate(x, IMG.corridor); tint(x, '#d9d3e6', 0.2);
    tvInCorridor(x, t);
    folders(x, 640, 640, 250);
    steam(x, 640, 380, 22, t, 4, 'rgba(90,90,96,0.6)');
  }, [[0.6, 'zap']]);

// ------------------------------------------------------------------ the <video> stand-in
export function has(name) { return !!SCENES[name]; }
export function names() { return Object.keys(SCENES); }

export class DrawnClip {
  constructor(name) {
    this.name = name;
    this.scene = SCENES[name];
    this.drawn = true;
    this.el = document.createElement('canvas');
    this.el.className = 'clip drawn';
    this.el.width = W; this.el.height = H;
    this.ctx = this.el.getContext('2d');
    this.duration = this.scene ? this.scene.dur : 1;
    this._t = 0; this._t0 = 0;
    this.paused = true;
    this.ended = false;
    this.onended = null;
    this.muted = false;
    this.facePose = null;
    this.readyState = 0;
    this.fired = new Set();
    this.raf = 0;
    this.ready = loadAssets().then(() => { this.readyState = 4; this.render(0); });
  }
  get classList() { return this.el.classList; }
  get style() { return this.el.style; }
  get dataset() { return this.el.dataset; }
  get currentTime() { return this.paused ? this._t : Math.min(this.duration, (performance.now() - this._t0) / 1000); }
  set currentTime(v) { this._t = v; this._t0 = performance.now() - v * 1000; this.ended = false; this.fired = new Set(); }
  play() {
    if (this.paused) {
      this._t0 = performance.now() - this._t * 1000;
      this.paused = false;
      this.tick();
    }
    return Promise.resolve();
  }
  pause() {
    if (this.paused) return;
    this._t = this.currentTime;
    this.paused = true;
    cancelAnimationFrame(this.raf);
  }
  tick() {
    cancelAnimationFrame(this.raf);
    const step = () => {
      if (this.paused) return;
      const t = this.currentTime;
      (this.scene ? this.scene.cues || [] : []).forEach(([at, name], i) => {
        if (!this.fired.has(i) && t >= at) { this.fired.add(i); sfx.play(name); }
      });
      this.render(t);
      if (t >= this.duration && !this.ended) {
        this.ended = true;
        if (this.onended) this.onended();
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  render(t) {
    const x = this.ctx;
    boilSeed = Math.floor(performance.now() / 125);
    x.save();
    x.clearRect(0, 0, W, H);
    try {
      this.facePose = this.scene ? this.scene.draw(x, t) || null : null;
    } catch (e) {
      console.error('drawn scene failed', this.name, e);
      this.facePose = null;
    }
    x.restore();
  }
  destroy() { this.pause(); this.onended = null; this.el.remove(); }
}
