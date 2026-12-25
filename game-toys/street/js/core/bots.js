// Simulated hands, weak and good. They get the same few numbers a controller gives and see only what a player could see: what is near, where lamps burn, where walls are.
import { cellAt } from './ground.js';
import { clamp, turn, atan2, cos, sin, TAU } from './num.js';

const I = () => ({ mx: 0, my: 0, turn: 0, look: 0, tilt: 0, pour: 0, dash: false });
// where they are thickest around you: 16 directions, how many within r, how near
function around(g, r = 13) { const y = g.you, n = new Float32Array(16), d = new Float32Array(16).fill(99), w = new Float32Array(16); g.tide.around(y.x, y.z, r, (i, dx, dz, q) => { const s = ((atan2(dz, dx) / TAU + 1) * 16 | 0) % 16, l = Math.sqrt(q); n[s] += 1; w[s] += g.tide.b.rime[i]; if (l < d[s]) d[s] = l; }); return { n, d, w }; }
const steer = (o, y, a, gain = 2.6) => { o.turn = clamp(turn(a - y.gaze) * gain, -1, 1); }, go = (o, y, a, k = 1) => { const r = turn(a - y.gaze); o.my = cos(r) * k; o.mx = sin(r) * k; }, dirOf = s => (s + 0.5) / 16 * TAU;
const roomIn = (g, a, m) => g.ground.ray(g.you.x, g.you.z, cos(a), sin(a), m);
function thickest(g, r) { const A = around(g, r); let b = -1, bn = 0; for (let s = 0; s < 16; s++) { const v = (A.n[s] + 0.5 * (A.n[(s + 1) % 16] + A.n[(s + 15) % 16])) / (2 + Math.min(A.d[s], 20)); if (v > bn) { bn = v; b = s; } } return { A, s: b, v: bn }; }
function wayOut(g, A) { let best = 0, bv = -1e9; for (let s = 0; s < 16; s++) { const a = dirOf(s), v = roomIn(g, a, 12) * 1.2 - A.n[s] * 1.0 - 0.5 * (A.n[(s + 1) % 16] + A.n[(s + 15) % 16]); if (v > bv) { bv = v; best = a; } } return best; }
const lampNear = (g, lit, r) => { let b = null, bd = r * r; for (const l of g.lamps) if (l.fuel > 0 === lit) { const d = (l.x - g.you.x) ** 2 + (l.z - g.you.z) ** 2; if (d < bd && g.ground.sees(g.you.x, g.you.z, l.x, l.z)) { bd = d; b = l; } } return b; };
export const BOTS = {
  still: () => () => I(),
  spin: () => () => ({ ...I(), turn: 0.45 }),
  // walks backwards and shines: the tactic that must not work everywhere
  backer: g => () => { const o = I(), y = g.you, t = thickest(g, 16); if (t.s >= 0) { const a = dirOf(t.s); steer(o, y, a); o.pour = Math.abs(turn(a - y.gaze)) < 0.4 ? 1 : 0; if (t.A.d[t.s] < 7) { o.my = -1; } } return o; },
  // stands and shines at whatever is thickest
  stander: g => () => { const o = I(), y = g.you, t = thickest(g, 20); if (t.s >= 0) { steer(o, y, dirOf(t.s)); o.pour = 1; } return o; },
  // sweeps to and fro as fast as it can
  sweeper: g => { let k = 0; return () => { const o = I(), y = g.you, t = thickest(g, 16); k++; if (t.s >= 0) { const off = Math.sin(k / 60 * 5) * 0.9; steer(o, y, dirOf(t.s) + off, 5); } return o; }; },
  dasher: g => { let k = 0; return () => { const o = I(), y = g.you, t = thickest(g, 9); k++; if (t.s >= 0) { const a = dirOf(t.s); steer(o, y, a); go(o, y, a); if (k % 24 === 0) o.dash = true; } return o; }; },
  runner: g => () => { const o = I(), y = g.you, A = around(g, 9), a = wayOut(g, A); steer(o, y, a, 1.5); go(o, y, a); return o; },
  // shuts the street with a line from wall to wall, waits until they are packed white behind it, sets them off, shuts it again
  fencer: g => { let k = 0, fire = 0; return () => { const o = I(), y = g.you, t = thickest(g, 20), K = g.lines.K; k++; if (t.s < 0) return o; const a = dirOf(t.s), d = t.A.d[t.s]; let shut = 0, weakest = 9; for (let i = 0; i < K.n; i++) if (K.on[i] && K.held[i]) { const dx = K.x[i] - y.x, dz = K.z[i] - y.z; if (dx * dx + dz * dz < 144 && dx * cos(a) + dz * sin(a) > 0) { shut++; weakest = Math.min(weakest, K.life[i]); } }
    steer(o, y, a, 3); let white = 0; for (let s = 0; s < 16; s++) white += t.A.w[s]; if (white > 70 || weakest < 0.25) fire = 50; if (fire > 0) { fire--; o.pour = 1; }
    if (shut > 4) { let near = 9; for (let i = 0; i < K.n; i++) if (K.on[i]) { const dx = K.x[i] - y.x, dz = K.z[i] - y.z; near = Math.min(near, Math.sqrt(dx * dx + dz * dz)); } o.my = near < 4 ? -1 : near > 6 ? 0.6 : 0; return o; }
    if (d < 11 && y.charges >= 1 && k % 6 === 0) { const l = roomIn(g, a + TAU / 4, 12), r = roomIn(g, a - TAU / 4, 12); go(o, y, a + (l > r ? TAU / 4 : -TAU / 4)); o.dash = true; return o; } if (d < 6) { o.my = -1; o.pour = 1; } return o; }; },
  // looks for a wall that sends the light round the corner to where they are, and shines at the wall
  bouncer: g => { let k = 0, aim = null; return () => { const o = I(), y = g.you, t = thickest(g, 18), d = t.s >= 0 ? t.A.d[t.s] : 99; k++; if (d < 6) { steer(o, y, dirOf(t.s), 3); o.pour = 1; o.my = d < 4 ? -0.8 : 0; return o; }
    if (k % 20 === 1) { let bv = 0; aim = null; for (let s = 0; s < 48; s++) { const a = s / 48 * TAU; let x = y.x, z = y.z, dx = cos(a), dz = sin(a), v = 0, e = 1; for (let b = 0; b < 3; b++) { const L = g.ground.ray(x, z, dx, dz, 30); for (let q = 1; q < L; q += 1.2) { const c = cellAt(x + dx * q, z + dz * q); v += g.tide.rho[c] * e; e *= 0.95; } if (L >= 30) break; x += dx * (L - 0.15); z += dz * (L - 0.15); const n = g.ground.normal(x, z), m = dx * n[0] + dz * n[1]; dx -= 2 * m * n[0]; dz -= 2 * m * n[1]; e *= 0.68; } if (v > bv) { bv = v; aim = a; } } }
    if (aim !== null) { steer(o, y, aim, 3); o.pour = 1; } return o; }; },
  // in the open: never stands still, lets them come close, then cuts through where it can see the other side, turns and burns what followed
  cutter: g => { let k = 0, side = 1, face = 0; return () => { const o = I(), y = g.you, t = thickest(g, 13); k++; if (t.s < 0) return o; const a = dirOf(t.s), d = t.A.d[t.s]; let close = 0; for (let s = 0; s < 16; s++) if (t.A.d[s] < 3.2) close++;
    if (y.charges >= 1 && (y.press > 0.55 || close >= 6) && k % 4 === 0) { let bv = -1e9, ba = a; for (let s = 0; s < 32; s++) { const b = s / 32 * TAU, L = 7.6 + y.press * 3, room = roomIn(g, b, L + 3); if (room < L) continue; let way = 0, end = 0; g.tide.around(y.x + cos(b) * L * 0.5, y.z + sin(b) * L * 0.5, L * 0.5, (i, dx, dz) => { if (Math.abs(-dx * sin(b) + dz * cos(b)) < 1.4) way++; }); g.tide.around(y.x + cos(b) * (L + 1), y.z + sin(b) * (L + 1), 2.6, () => { end++; }); const v = Math.min(way, 40) - end * 3 + room; if (v > bv) { bv = v; ba = b; } } go(o, y, ba); o.dash = true; face = ba; return o; }
    steer(o, y, a, 3); if (Math.abs(turn(a - y.gaze)) < 0.4) o.pour = d < 9 ? 1 : 0; if (roomIn(g, a + side * TAU / 4, 6) < 3) side = -side; go(o, y, a + side * TAU * (d < 4.5 ? 0.36 : 0.24)); if (d < 3.5) o.pour = 0; return o; }; },
  // a beginner: late, looks at the nearest, presses now and then
  weak: g => { let k = 0, a = null, late = 0; return () => { const o = I(), y = g.you; k++; if (k % 24 === 1) { const t = thickest(g, 12); late = t.s >= 0 ? dirOf(t.s) + (g.dice2 ?? 0) : null; a = late; } if (a !== null) { steer(o, y, a, 1.1); if (Math.abs(turn(a - y.gaze)) < 0.5) o.pour = k % 100 < 60 ? 0.8 : 0; const A = around(g, 4); if (A.n.reduce((p, c) => p + c, 0) > 12) { o.my = -1; if (k % 70 === 0) o.dash = true; } } else { const l = lampNear(g, false, 40); if (l) { const b = atan2(l.z - y.z, l.x - y.x); steer(o, y, b, 1); o.my = 0.7; } } return o; }; },
  // plays as it is meant: reads the street. Narrow: shuts it, lets them pack, sets them off. Open: never stands still, cuts through and comes out behind. Quiet: lights lamps
  good: g => { const F = BOTS.fencer(g), C = BOTS.cutter(g); let k = 0; return () => { k++; const o = I(), y = g.you, t = thickest(g, 22), d = t.s >= 0 ? t.A.d[t.s] : 99, a = t.s >= 0 ? dirOf(t.s) : null;
    if (a !== null && (d < 13 || t.v > 0.8)) { const wide = roomIn(g, a + TAU / 4, 12) + roomIn(g, a - TAU / 4, 12); if (y.press > 0.7 && y.charges >= 1 && k % 5 === 0) { const out = wayOut(g, around(g, 9)); go(o, y, out); steer(o, y, a); o.dash = true; return o; } return wide < 8.5 ? F() : C(); }
    const l = lampNear(g, false, 30); if (l) { const b = atan2(l.z - y.z, l.x - y.x), e = Math.sqrt((l.x - y.x) ** 2 + (l.z - y.z) ** 2); steer(o, y, b, 3); go(o, y, b, e > 7 ? 1 : 0); o.pour = e < 14 ? 1 : 0; return o; }
    if (a !== null) { steer(o, y, a, 2); go(o, y, a, d > 14 ? 0.8 : 0); return o; } o.turn = 0.3; return o; }; },
};
