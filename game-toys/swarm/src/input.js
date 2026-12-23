// Controller, keyboard and mouse. The last one touched is in charge; nothing to choose.
import { clamp } from './math.js';

export const I = {
  device: 'mouse',           // 'pad' or 'mouse'
  mx: 0, mz: 0, move: 0,     // wish to move, world axes
  ax: 0, az: 0, aim: 0,      // stick aim (pad only)
  cx: 0.5, cy: 0.4,          // mouse on screen, 0..1
  fire: false, roar: false, dash: false, any: false, restart: false, pause: false,   // dash/roar/any are true for one frame
  locked: false, moved: 0, padSeen: false, mouseMoved: 0, tRaw: 0,
};
const keys = new Set(); const edge = { roar: false, dash: false, any: false, restart: false, pause: false };
let lostAt = -1e9, lmb = false, canvas = null, mouseX = 0, mouseY = 0, prev = [], rumbleOK = true; const seen = {};
export const listeners = { gesture: null, lost: null };

const K = { left: ['KeyA','ArrowLeft'], right: ['KeyD','ArrowRight'], up: ['KeyW','ArrowUp'], down: ['KeyS','ArrowDown'], dash: ['Space','ShiftLeft','ShiftRight'], roar: ['KeyE','KeyQ','KeyF'] };
const has = l => l.some(k => keys.has(k));

export function initInput(c) {
  canvas = c; mouseX = innerWidth / 2; mouseY = innerHeight * 0.35;
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code); I.device = 'mouse'; I.tRaw = performance.now(); listeners.gesture && listeners.gesture();
    if (K.dash.includes(e.code)) edge.dash = true; if (K.roar.includes(e.code)) edge.roar = true; if (e.code === 'KeyR') edge.restart = true; if (e.code === 'KeyP' || e.code === 'Escape') { if (performance.now() - lostAt > 400) edge.pause = true; } else edge.any = true;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); lmb = false; listeners.lost && listeners.lost(); });
  addEventListener('mousemove', e => {
    if (I.locked) { mouseX = clamp(mouseX + e.movementX, 0, innerWidth); mouseY = clamp(mouseY + e.movementY, 0, innerHeight); } else { mouseX = e.clientX; mouseY = e.clientY; }
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) { I.device = 'mouse'; I.mouseMoved = performance.now(); }
  });
  addEventListener('mousedown', e => { e.preventDefault(); I.device = 'mouse'; I.tRaw = performance.now(); listeners.gesture && listeners.gesture(); if (e.button === 0) lmb = true; if (e.button === 2) edge.roar = true; if (e.button === 1) edge.dash = true; edge.any = true; lock(); });
  addEventListener('mouseup', e => { if (e.button === 0) lmb = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = document.pointerLockElement === canvas; if (was && !I.locked) { lmb = false; lostAt = performance.now(); listeners.lost && listeners.lost(); } });
}
function lock() { if (I.locked || !canvas.requestPointerLock || I.noLock) return; try { const p = canvas.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (e) { } }

const dz = (x, y, inner, outer) => { const m = Math.hypot(x, y); if (m < inner) return [0, 0, 0]; const k = clamp((m - inner) / (outer - inner)); return [x / m, y / m, k]; };

export function poll() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let pad = null;
  for (const p of pads) if (p && p.connected && p.axes.length >= 4 && (!pad || p.timestamp > pad.timestamp)) pad = p;
  I.pad = pad; let pf = false;
  I.ax = I.az = I.aim = 0; let mx = 0, mz = 0, mm = 0;
  if (pad) {
    I.padSeen = true;
    const b = pad.buttons.map(q => q.pressed || q.value > 0.25), hit = k => b[k] && !prev[k]; let rx = pad.axes[2], ry = pad.axes[3];
    if (pad.mapping !== 'standard' && pad.axes.length >= 6) { rx = pad.axes[3]; ry = pad.axes[4]; const T = k => { const v = pad.axes[k]; if (v !== 0) seen[k] = 1; return seen[k] && v > -0.4; }; b[6] = T(2); b[7] = T(5); }       // browsers that hand over the raw controller
    const l = dz(pad.axes[0], pad.axes[1], 0.16, 0.90), r = dz(rx, ry, 0.18, 0.92);
    if (l[2] > 0.12 || r[2] > 0.12 || b.some(q => q)) { if (I.device !== 'pad') I.device = 'pad'; }
    if (I.device === 'pad') {
      // a gentle curve keeps small corrections small, full tilt is full speed
      mx = l[0]; mz = l[1]; mm = Math.pow(l[2], 1.25); I.ax = r[0]; I.az = r[1]; I.aim = r[2];
      pf = r[2] > 0.55 || b[2] && false;
      if (hit(6) || hit(4) || hit(5) || hit(0)) { edge.dash = true; I.tRaw = performance.now(); } if (hit(7) || hit(2)) { edge.roar = true; I.tRaw = performance.now(); }
      if (b.some((q, k) => q && !prev[k])) { edge.any = true; listeners.gesture && listeners.gesture(); } if (hit(9)) edge.pause = true; if (hit(8) || hit(3)) edge.restart = true;
    }
    prev = b;
  }
  if (I.device === 'mouse') {
    mx = (has(K.right) ? 1 : 0) - (has(K.left) ? 1 : 0); mz = (has(K.down) ? 1 : 0) - (has(K.up) ? 1 : 0); mm = Math.hypot(mx, mz); if (mm) { mx /= mm; mz /= mm; mm = 1; }
    I.cx = mouseX / innerWidth; I.cy = mouseY / innerHeight;
  }
  I.mx = mx; I.mz = mz; I.move = mm; I.fire = I.device === 'pad' ? pf : lmb;
  I.dash = edge.dash; I.roar = edge.roar; I.any = edge.any; I.restart = edge.restart; I.pause = edge.pause; edge.dash = edge.roar = edge.any = edge.restart = edge.pause = false;
}

// ------------------------------------------------------------------ rumble: many small voices, one motor pair
const vib = []; let vibClock = 0;
export function rumble(strong, weak, time, trigger = 0) { vib.push({ s: strong, w: weak, t: 0, T: time, r: trigger }); if (vib.length > 24) vib.shift(); }
export const rumbleState = { s: 0, w: 0, r: 0, bed: 0 };
export function updateRumble(dt) {
  let s = 0, w = rumbleState.bed, r = 0;
  for (let i = vib.length - 1; i >= 0; i--) { const v = vib[i]; v.t += dt; if (v.t > v.T) { vib.splice(i, 1); continue; } const k = 1 - v.t / v.T; s = Math.max(s, v.s * k); w = Math.max(w, v.w * k); r = Math.max(r, v.r * k); }
  rumbleState.s = s; rumbleState.w = w; rumbleState.r = r;
  vibClock -= dt; if (vibClock > 0 || !I.pad || I.device !== 'pad' || !rumbleOK) return; vibClock = 0.045;
  const a = I.pad.vibrationActuator; if (!a || (s + w + r) < 0.02) return;
  try {
    const q = { duration: 80, strongMagnitude: clamp(s), weakMagnitude: clamp(w), leftTrigger: 0, rightTrigger: clamp(r) };
    const kind = r > 0.02 && a.effects && a.effects.includes('trigger-rumble') ? 'trigger-rumble' : 'dual-rumble'; const p = a.playEffect(kind, q); p && p.catch && p.catch(() => {});
  } catch (e) { rumbleOK = false; }
}
