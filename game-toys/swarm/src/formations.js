// When the tide acts as one: the Wave that climbs over itself and rolls, and the Arm that stands up and slams.
// A formation owns bodies in state SLOT and tells each of them where to be. Kill the bodies and the shape has holes.
import { TUNE } from './tune.js';
import * as S from './swarm.js';
import * as fx from './fx.js';
import { P } from './player.js';
import { G, hurt, popup, heal, needleBonus } from './combat.js';
import { shake, punch, dolly, cam } from './camera.js';
import { flats, R } from './render.js';
import { clamp, lerp, rnd, TAU, angDiff, smooth, hypot2, noise1 } from './math.js';
import { audio } from './audio.js';
import { rumble } from './input.js';

const free = i => S.state[i] === S.FREE && S.type[i] === S.MITE;
function join(i, id, a, b, c) { S.state[i] = S.SLOT; S.group[i] = id; S.sa[i] = a; S.sb[i] = b; S.sc[i] = c; S.timer[i] = 0; S.fear[i] = 0; }
function slotId() { for (let k = 0; k < S.formations.length; k++) if (S.formations[k].gone) return k; S.formations.push({ gone: true }); return S.formations.length - 1; }
export const activeCount = k => { let n = 0; for (const f of S.formations) if (!f.gone && f.kind === k) n++; return n; };
export function clearFormations() { S.formations.length = 0; }

// ------------------------------------------------------------------ the wave
const BIN = 0.7;
export class Wave {
  constructor(angle, dist, width) {
    const T = TUNE.wave; this.kind = 'wave'; this.dead = false; this.gone = false; this.t = 0; this.phase = 0; this.W = width; this.H = 0; this.curl = 0; this.grip = 5; this.maxSpeed = 13; this.hit = false; this.passed = false; this.run = 0; this.speed = 0; this.prevU = 99;
    this.a = angle + Math.PI; this.x = P.x + Math.cos(angle) * dist; this.z = P.z + Math.sin(angle) * dist; const l = hypot2(this.x, this.z), m = R.sea - 3; if (l > m) { this.x *= m / l; this.z *= m / l; } this.face();
    this.bins = new Float32Array(Math.ceil(width / BIN) + 2); this.dens = new Float32Array(this.bins.length); this.id = slotId(); S.formations[this.id] = this; this.want = Math.round(width * T.perMetre); this.n0 = 0; this.recruit(); audio.play('waveup', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) });
  }
  face() { this.fx = Math.cos(this.a); this.fz = Math.sin(this.a); this.rx = -this.fz; this.rz = this.fx; }
  recruit() {
    let n = 0; const add = i => { if (n >= this.want || !free(i)) return; const dx = S.px[i] - this.x, dz = S.pz[i] - this.z, s = dx * this.rx + dz * this.rz; if (Math.abs(s) > this.W * 0.75) return; join(i, this.id, clamp(s, -this.W / 2, this.W / 2) * 0.96 + rnd(-0.4, 0.4), Math.random(), Math.random() < 0.6 ? 0 : 1); n++; };
    S.near(this.x, this.z, this.W * 0.75, add); while (n < this.want) { const s = rnd(-0.5, 0.5) * this.W, b = -rnd(1, 6), i = S.spawn(this.x + this.rx * s + this.fx * b, this.z + this.rz * s + this.fz * b, S.MITE, -rnd(0.2, 1)); if (i < 0) break; join(i, this.id, s, Math.random(), Math.random() < 0.6 ? 0 : 1); n++; } this.n0 = n;
  }
  slot(i, o, dt) {
    const rate = this.phase === 2 ? this.speed / 11.5 : 0.35; let q = S.sb[i] + dt * rate * (0.85 + 0.3 * S.seed[i]); if (q >= 1) q -= 1; S.sb[i] = q; const H = this.H, c = this.curl; let u, y, nu, ny;
    if (q < 0.45) { const t = q / 0.45; u = lerp(-3.6, -0.3, t); y = H * Math.pow(t, 1.5); nu = -0.6; ny = 0.8; }
    else if (q < 0.62) { const t = (q - 0.45) / 0.17; u = lerp(-0.3, 1.7 * c + 0.2, t); y = H * (1 + 0.06 * Math.sin(t * Math.PI) - 0.13 * t * t); nu = 0.2; ny = 1; }
    else if (q < 0.95) { const t = (q - 0.62) / 0.33, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t; u = a * (1.7 * c + 0.2) + b * -0.5 + d * 1.0; y = a * H * 0.87 + b * H * 0.42; nu = 0.9; ny = 0.35; }
    else { const t = (q - 0.95) / 0.05; u = lerp(1.0, -3.6, t); y = 0; nu = 0; ny = 1; }
    const e = S.sc[i] * 0.42 + (S.seed[i] - 0.5) * 0.35; u -= nu * e; y -= ny * e; const wob = noise1(this.t * 1.6 + S.sa[i] * 0.35, 4) * 0.8, sag = 1 - 0.35 * Math.pow(Math.abs(S.sa[i]) / (this.W / 2), 3); y *= sag; u += wob - 1.1 * Math.pow(S.sa[i] / (this.W / 2), 2);
    // drift along the front into whatever hole there is: this is the closing gap
    const b = (S.sa[i] + this.W / 2) / BIN, b0 = clamp(b | 0, 1, this.dens.length - 2), gr = this.dens[b0 + 1] - this.dens[b0 - 1]; S.sa[i] = clamp(S.sa[i] - clamp(gr * 0.22, -1, 1) * TUNE.wave.close * dt, -this.W / 2, this.W / 2);
    o[0] = this.x + this.fx * u + this.rx * S.sa[i]; o[1] = Math.max(0, y); o[2] = this.z + this.fz * u + this.rz * S.sa[i]; o[3] = this.fx * nu; o[4] = ny; o[5] = this.fz * nu;
    const crest = q > 0.42 && q < 0.68 ? 0.42 + 0.3 * Math.sin(S.sa[i] * 2.1 + this.t * 7) * Math.sin(S.sa[i] * 0.9 - this.t * 5) : q >= 0.68 ? 0.12 : 0; S.lit[i] += (crest * this.glow - S.lit[i]) * Math.min(1, dt * 9);
  }
  step(dt) {
    const T = TUNE.wave; this.t += dt; this.bins.fill(0); let n = 0; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id) { n++; this.bins[clamp(((S.sa[i] + this.W / 2) / BIN) | 0, 0, this.bins.length - 1)]++; } this.n = n; for (let b = 0; b < this.dens.length; b++) this.dens[b] = this.bins[b] * 0.5 + ((this.bins[b - 1] || 0) + (this.bins[b + 1] || 0)) * 0.25;
    const dx = P.x - this.x, dz = P.z - this.z, u = dx * this.fx + dz * this.fz, s = dx * this.rx + dz * this.rz; this.u = u; this.s = s; this.glow = 0;
    if (this.phase < 2) {
      const k = clamp(this.t / T.rise); this.H = T.height * smooth(0, 1, k); this.curl = smooth(0.55, 1, k); this.glow = smooth(0.35, 0.9, k) * (0.55 + 0.25 * Math.sin(this.t * 14)); this.a += clamp(angDiff(this.a, Math.atan2(dz, dx)), -1, 1) * dt * 1.6; this.face();
      const draw = dt * 1.6 * (u < T.dist + 2 ? -1 : 0); this.x += this.fx * draw; this.z += this.fz * draw; if (this.t > T.rise + T.hang) { this.phase = 2; this.speed = 3; this.grip = 14; this.maxSpeed = 26; audio.play('wavego', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) }); }
      if (Math.random() < dt * 30) fx.emit(fx.DUST, this.x + this.rx * rnd(-0.5, 0.5) * this.W + this.fx * 1.4, 0.2, this.z + this.rz * rnd(-0.5, 0.5) * this.W + this.fz * 1.4, rnd(-1, 1), 0.5, rnd(-1, 1), 0.8, 0.9, 0.8, 0.74, 0.68, 0.3); cam.trauma = Math.max(cam.trauma, 0.16 * k);
    } else {
      this.speed = Math.min(T.speed, this.speed + dt * 26); this.glow = 1; if (u > 3) { this.a += clamp(angDiff(this.a, Math.atan2(dz, dx)), -0.5, 0.5) * dt * 0.9; this.face(); } const m = this.speed * dt; this.x += this.fx * m; this.z += this.fz * m; this.run += m; cam.trauma = Math.max(cam.trauma, 0.30 * clamp(1 - Math.abs(u) / 12)); rumble(0.25 * clamp(1 - Math.abs(u) / 10), 0.1, 0.05);
      for (let q = 0; q < 2; q++) fx.emit(fx.DUST, this.x + this.rx * rnd(-0.5, 0.5) * this.W + this.fx * 1.7, 0.2, this.z + this.rz * rnd(-0.5, 0.5) * this.W + this.fz * 1.7, this.fx * 7, rnd(0.5, 3), this.fz * 7, 0.7, rnd(0.4, 0.9), 0.82, 0.76, 0.7, 0.28);
      if (!this.hit && Math.abs(s) < this.W / 2 - 0.3 && u < 1.7 && u > -1.6) { const bin = clamp(((s + this.W / 2) / BIN) | 0, 0, this.dens.length - 1), thick = this.dens[bin]; if (thick > T.perMetre * BIN * 0.33) { if (hurt(1, this.x - this.fx * 3 + this.rx * s, this.z - this.fz * 3 + this.rz * s, true)) this.hit = true; } }
      if (!this.passed && u < -1.6 && this.prevU >= -1.6) { this.passed = true; if (!this.hit && Math.abs(s) < this.W / 2 && !P.dead) needleBonus(); }
      if (u < -T.past || this.run > T.dist + T.past + 9 || n < this.n0 * 0.16 || hypot2(this.x, this.z) > R.sea + 3) this.crash();
    }
    this.prevU = u; if (n < 12) this.crash();
  }
  threat(p) { return this.phase === 2 && Math.abs(this.s) < this.W / 2 && this.u > -0.5 ? Math.max(0, this.u - 1.2) / Math.max(4, this.speed) * 0.8 : 9; }
  crash() {
    if (this.dead) return; this.dead = this.gone = true; const v = this.speed; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id) { S.state[i] = S.FLUNG; S.timer[i] = 0; S.lit[i] = 0; S.group[i] = -1; const up = S.py[i]; S.vx[i] = this.fx * v * rnd(0.4, 1.1) + rnd(-2, 2); S.vz[i] = this.fz * v * rnd(0.4, 1.1) + rnd(-2, 2); S.vy[i] = rnd(0, 4); S.spin[i] = rnd(-12, 12); S.fear[i] = 0.45; }
    for (let k = -4; k <= 4; k++) fx.dustPuff(this.x + this.rx * k * this.W / 9 + this.fx * 2, this.z + this.rz * k * this.W / 9 + this.fz * 2, 5, 5, 1.0, 0.32, this.fx * 5, this.fz * 5); shake(0.32); audio.play('wavecrash', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) });
  }
  draw() { if (this.phase < 2 || this.u > 0) { const k = this.phase < 2 ? clamp(this.t / TUNE.wave.rise) : 1; flats.push(this.x + this.fx * 1.2, 0.07, this.z + this.fz * 1.2, this.W * 0.52, this.a, 5, this.phase < 2 ? 4 + 8 * k : 7, this.t, 0.10, 1.2, 1.6, 0.6 * k); } }
}

// ------------------------------------------------------------------ the arm
const J = 26;
export class Arm {
  constructor(angle, dist) {
    const T = TUNE.arm; this.kind = 'arm'; this.dead = false; this.gone = false; this.t = 0; this.pt = 0; this.phase = 'rise'; this.L = T.length; this.up = 0; this.grip = 9; this.maxSpeed = 42; this.x = P.x + Math.cos(angle) * dist; this.z = P.z + Math.sin(angle) * dist; const l = hypot2(this.x, this.z), m = R.sea - 4; if (l > m) { this.x *= m / l; this.z *= m / l; }
    this.yaw = Math.atan2(P.z - this.z, P.x - this.x); this.j = new Float32Array(J * 6); this.p = [0.2, 0.1, 0.2]; this.cut = this.L; this.slams = 0; this.id = slotId(); S.formations[this.id] = this; this.glow = 0; this.want = T.bodies; let n = 0; const add = i => { if (n < this.want && free(i)) { join(i, this.id, 0, rnd(TAU), Math.random() < 0.62 ? 0 : 1); n++; } }; S.near(this.x, this.z, 10, add);
    while (n < this.want) { const a = rnd(TAU), r = rnd(0.5, 6), i = S.spawn(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r, S.MITE, -rnd(0.2, 1.5)); if (i < 0) break; join(i, this.id, 0, rnd(TAU), Math.random() < 0.62 ? 0 : 1); n++; }
    let k = 0; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id) S.sa[i] = this.L * Math.pow((k++ + Math.random()) / n, 1.05); this.n0 = n; this.n = n; audio.play('armup', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) }); this.joints();
  }
  radius(l) { const t = l / this.L; return (1.35 * Math.pow(1 - t, 0.55) + 0.42 + (t > 0.86 ? Math.sin((t - 0.86) / 0.14 * Math.PI) * 0.65 : 0)) * (l < 1.5 ? 1.5 - l * 0.33 : 1); }
  joints() {       // bend the spine: angle from vertical along its length
    const [a0, a1, a2] = this.p, ds = this.L / (J - 1); let h = 0, y = 0.2; const cx = Math.cos(this.yaw), cz = Math.sin(this.yaw); for (let k = 0; k < J; k++) { const t = k / (J - 1), th = clamp(a0 + a1 * t + a2 * t * t + 0.10 * Math.sin(this.t * 2.6 - t * 5) * (this.phase === 'down' ? 0 : 1), -1.2, 2.6), sway = 0.55 * Math.sin(this.t * 1.7 - t * 3.5) * t * (this.phase === 'down' || this.phase === 'slam' ? 0.2 : 1), o = k * 6, J_ = this.j; J_[o] = this.x + cx * h - cz * sway; J_[o + 1] = Math.max(y, 0.5) * this.up; J_[o + 2] = this.z + cz * h + cx * sway; J_[o + 3] = Math.sin(th); J_[o + 4] = Math.cos(th); h += Math.sin(th) * ds; y += Math.cos(th) * ds; }
  }
  slot(i, o, dt) {
    let l = S.sa[i] + dt * (1.1 + S.seed[i]); if (l > this.L) l -= this.L; S.sa[i] = l; S.sb[i] += dt * (S.seed[i] - 0.4) * 0.8; const f = l / this.L * (J - 1), k = Math.min(J - 2, f | 0), t = f - k, a = k * 6, b = a + 6, j = this.j, r = this.radius(l) - S.sc[i] * 0.42 + (S.seed[i] - 0.5) * 0.2, c = Math.cos(S.sb[i]), s = Math.sin(S.sb[i]), cx = Math.cos(this.yaw), cz = Math.sin(this.yaw), st = j[a + 3], ct = j[a + 4];
    // ring: side axis (-cz,0,cx) and the normal in the bending plane (ct*cx, -st, ct*cz)
    const nx = -cz * c + ct * cx * s, ny = -st * s, nz = cx * c + ct * cz * s; o[0] = lerp(j[a], j[b], t) + nx * r; o[1] = Math.max(0.05, lerp(j[a + 1], j[b + 1], t) + ny * r); o[2] = lerp(j[a + 2], j[b + 2], t) + nz * r; o[3] = nx; o[4] = ny; o[5] = nz;
    const w = 0.5 + 0.5 * Math.sin(l * 1.1 - this.t * 9), g = this.glow * (0.25 + 0.75 * w * w) * (0.4 + 0.6 * l / this.L); S.lit[i] += (g - S.lit[i]) * Math.min(1, dt * 10);
  }
  go(p) { this.phase = p; this.pt = 0; }
  step(dt) {
    const T = TUNE.arm; this.t += dt; this.pt += dt; let n = 0; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id) n++; this.n = n; const p = this.p, to = (a, b, c, tau) => { const k = 1 - Math.exp(-dt / tau); p[0] += (a - p[0]) * k; p[1] += (b - p[1]) * k; p[2] += (c - p[2]) * k; }, dx = P.x - this.x, dz = P.z - this.z, want = Math.atan2(dz, dx), d = hypot2(dx, dz); this.warn = 0;
    if (this.phase === 'rise') { this.up = smooth(0, T.rise, this.pt); to(-0.1, -0.25, 1.5, 0.4); this.yaw += angDiff(this.yaw, want) * dt * 2; this.glow = 0.15; cam.trauma = Math.max(cam.trauma, 0.25 * (1 - this.up * 0.6)); if (Math.random() < dt * 40) { const a = rnd(TAU); fx.emit(fx.DUST, this.x + Math.cos(a) * 2.5, 0.2, this.z + Math.sin(a) * 2.5, Math.cos(a) * 4, rnd(0.5, 3), Math.sin(a) * 4, rnd(0.4, 1), rnd(0.6, 1.1), 0.6, 0.55, 0.5, 0.16); } if (this.pt > T.rise) this.go('aim'); }
    else if (this.phase === 'aim') { to(-0.42, -0.35, 1.9, 0.22); this.yaw += clamp(angDiff(this.yaw, want), -1, 1) * dt * 4.2; this.glow = clamp(this.pt / T.aim); this.warn = this.glow; if (this.pt > T.aim) { this.go('lock'); audio.play('armlock', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) }); } }
    else if (this.phase === 'lock') { to(-0.62, -0.30, 1.5, 0.12); this.glow = 1; this.warn = 1; if (this.pt > T.lock) this.go('slam'); }
    else if (this.phase === 'slam') { const k = clamp(this.pt / T.slam), e = k * k; p[0] = lerp(-0.62, 1.42, e); p[1] = lerp(-0.30, 0.12, e); p[2] = lerp(1.5, 0.05, e); this.glow = 1; this.warn = 1 - k; if (k >= 1) { this.go('down'); this.impact(); } }
    else if (this.phase === 'down') { p[0] = 1.44; p[1] = 0.12; p[2] = 0.02; this.glow = Math.max(0, 0.5 - this.pt); if (this.pt > T.down) this.go('lift'); }
    else if (this.phase === 'lift') { to(-0.2, -0.3, 1.7, 0.30); this.glow = 0.1; if (this.pt > 0.95) this.go('aim'); }
    this.joints(); if (n < this.n0 * T.breakAt) this.fall();
  }
  along(px, pz) { const dx = px - this.x, dz = pz - this.z, cx = Math.cos(this.yaw), cz = Math.sin(this.yaw); return [dx * cx + dz * cz, -dx * cz + dz * cx]; }
  threat(p) { if (this.phase !== 'slam' && !(this.phase === 'lock' && this.pt > TUNE.arm.lock - 0.10)) return 9; const [l, s] = this.along(p.x, p.z); return l > 0 && l < this.L && Math.abs(s) < 1.9 ? 0.05 : 9; }
  impact() {
    const cx = Math.cos(this.yaw), cz = Math.sin(this.yaw), [l, s] = this.along(P.x, P.z); if (l > 0 && l < this.L + 0.3 && Math.abs(s) < this.radius(clamp(l, 0, this.L - 0.1)) + 0.35) hurt(1, P.x - (-cz) * Math.sign(s || 1), P.z - cx * Math.sign(s || 1), true); this.slams++;
    for (let k = 2; k < this.L; k += 1.3) { const x = this.x + cx * k, z = this.z + cz * k; fx.dustPuff(x, z, 4, 8, 1.2, 0.42); fx.splat(x, z, 1.7, 1.2, rnd(TAU), 1, 0, 0.35, 0, 0.6); if (k > 3) S.near(x, z, 2.4, (i, ax, az) => { if (free(i)) { const d = hypot2(ax, az) + 0.1; S.state[i] = S.FLUNG; S.timer[i] = 0; S.vx[i] = ax / d * 7; S.vz[i] = az / d * 7; S.vy[i] = rnd(4, 9); S.spin[i] = rnd(-12, 12); } }); }
    for (const q of [0.35, 0.62, 0.88]) fx.crack(this.x + cx * this.L * q, this.z + cz * this.L * q, 3.6, 1);
    const m = this.L * 0.55; fx.ring(this.x + cx * m, this.z + cz * m, 2, 10, 0.55, 0.2, 1.4, 1.9, 0.9, 0.2, 0.1); shake(0.7); punch(cx, cz, 0.6); dolly(0.12); audio.play('slam', { pan: clamp((this.x - cam.x) / 14, -0.9, 0.9) }); audio.duck(0.4, 0.4); rumble(1, 0.6, 0.35);
  }
  // the thread across a grounded arm takes off everything beyond it
  sever(l) {
    if (this.dead || (this.phase !== 'down' && this.phase !== 'lift')) return; let n = 0; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id && S.sa[i] >= l - 0.4) { const s = Math.random() < 0.5 ? -1 : 1; if (G.kill(i, 'loop', -Math.sin(this.yaw) * s, Math.cos(this.yaw) * s, 1)) n++; } popup(n, this.x + Math.cos(this.yaw) * l, this.z + Math.sin(this.yaw) * l, true); G.stop = Math.max(G.stop, 0.12); this.fall();
  }
  fall() {
    if (this.dead) return; this.dead = this.gone = true; for (let i = 0; i < S.sw.n; i++) if (S.state[i] === S.SLOT && S.group[i] === this.id) { S.state[i] = S.FLUNG; S.timer[i] = -0.4; S.lit[i] = 0; S.group[i] = -1; S.vx[i] = S.vx[i] * 0.3 + rnd(-4, 4); S.vz[i] = S.vz[i] * 0.3 + rnd(-4, 4); S.vy[i] = rnd(-1, 5); S.spin[i] = rnd(-14, 14); S.fear[i] = 1; }
    // word travels: the whole tide loses its nerve
    S.scare(P.x, P.z, 34, 1); S.nerve.fill(0); G.triumph = 1; G.slowT = Math.max(G.slowT, 0.55); G.roar = TUNE.roar.charges; P.charges = TUNE.dash.charges; heal(1); G.exposure = 0.3; shake(0.7); fx.ring(this.x, this.z, 1, 24, 1.1, 2.4, 1.1, 0.3, 1.2, 0.16, 0.3); fx.flashLight(this.x, 4, this.z, 34, 30, 14, 4, 0.6); audio.play('armdown'); audio.duck(0.8, 1.2); rumble(1, 1, 0.7);
  }
  draw() { if (this.warn > 0.02) { flats.push(this.x + Math.cos(this.yaw) * 1.5, 0.07, this.z + Math.sin(this.yaw) * 1.5, 2.0, this.yaw, 3, this.L * 1.02, this.t * 1.6, 0.10, 1.35, 1.8, 0.6 * this.warn); } }
  tallness() { return this.up * (this.phase === 'down' ? 0.5 : 1); }
}

export function stepFormations(dt) { for (const f of S.formations) if (!f.gone) f.step(dt); }
export function drawFormations() { let tall = 0; for (const f of S.formations) if (!f.gone) { f.draw(); tall = Math.max(tall, f.tallness ? f.tallness() : clamp(f.H / 4) * 0.45); } return tall; }
// pointing at something tall means pointing at the thing, not at the ground behind it
export function pickTall(ray) { let best = null, bd = 1.7; for (const f of S.formations) if (!f.gone && f.kind === 'arm' && f.phase !== 'down') for (let k = 3; k < J; k += 2) { const o = k * 6, d = ray(f.j[o], f.j[o + 1], f.j[o + 2]); if (d < bd) { bd = d; best = f; } } return best; }
