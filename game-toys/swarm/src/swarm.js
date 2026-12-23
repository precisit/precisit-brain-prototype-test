// The tide. A few thousand bodies on the CPU: a 3D crowd that pushes, piles, climbs, holds back, strikes and panics.
// Runs at a fixed 60 steps per second; the renderer interpolates between steps (so slow motion stays smooth).
import { TUNE } from './tune.js';
import { clamp, lerp, noise2, rnd, TAU } from './math.js';

export const MAX = 6000;
export const FREE = 0, LIT = 1, LEAP = 2, DOWN = 3, SLOT = 4, STRUNG = 5, FLUNG = 6, DEAD = 7;
export const MITE = 0, BRUTE = 1;

const f32 = () => new Float32Array(MAX);
export const px = f32(), py = f32(), pz = f32(), ox = f32(), oy = f32(), oz = f32();
export const vx = f32(), vy = f32(), vz = f32();
export const fx = f32(), fy = f32(), fz = f32(), ux = f32(), uy = f32(), uz = f32();
export const size = f32(), seed = f32(), phase = f32(), lit = f32(), gold = f32(), fear = f32(), timer = f32(), flash = f32();
export const hp = f32(), sa = f32(), sb = f32(), sc = f32(), spin = f32(), blocked = f32();
export const state = new Uint8Array(MAX), type = new Uint8Array(MAX), group = new Int16Array(MAX);
const FIELDS = [px,py,pz,ox,oy,oz,vx,vy,vz,fx,fy,fz,ux,uy,uz,size,seed,phase,lit,gold,fear,timer,flash,hp,sa,sb,sc,spin,blocked,state,type,group];
const slotN = new Float32Array(MAX * 3);
const nx = f32(), ny = f32(), nz = f32(), cn = f32(), wx = f32(), wz = f32(), rad = f32(), mass = f32();      // scratch: contact normals, wish velocity

export const sw = {
  n: 0, alive: 0, litCount: 0, nearCount: 0, ringTight: 0, time: 0, panic: 0, sea: 44, brutes: 0,
};
export const listeners = { land: null, leap: null, lit: null, hitPlayer: null };

// ------------------------------------------------------------------ grid
const CELL = 0.9, G = 124, HALF = G * CELL / 2, GG = G * G;
const cellStart = new Int32Array(GG + 1), cellOf = new Int32Array(MAX), order = new Int32Array(MAX);
const colH = new Float32Array(GG), colN = new Float32Array(GG), colL = new Float32Array(GG), colG = new Float32Array(GG);
export const field = new Uint8Array(GG * 4);           // r density, g column height, b glow, a fear -> a texture for shading
export const FIELD = { G, HALF, CELL };
let gridN = 0;
const cellIndex = (x, z) => {
  let cx = ((x + HALF) / CELL) | 0, cz = ((z + HALF) / CELL) | 0;
  if (cx < 0) cx = 0; else if (cx >= G) cx = G - 1; if (cz < 0) cz = 0; else if (cz >= G) cz = G - 1;
  return cz * G + cx;
};
function buildGrid() {
  cellStart.fill(0);
  const n = sw.n;
  for (let i = 0; i < n; i++) { const c = cellIndex(px[i], pz[i]); cellOf[i] = c; cellStart[c + 1]++; }
  for (let c = 0; c < GG; c++) cellStart[c + 1] += cellStart[c];
  for (let i = n - 1; i >= 0; i--) order[--cellStart[cellOf[i] + 1 - 0]] = i;       // fills back to front
  gridN = n;
}
// After the loop above cellStart[c+1] points at the start of cell c. start(c) = cellStart[c+1], end(c) = cellStart[c+2] or n.
const cs = c => cellStart[c + 1], ce = c => (c + 2 <= GG ? cellStart[c + 2] : gridN);

export function near(x, z, r, fn) {
  let x0 = ((x - r + HALF) / CELL) | 0, x1 = ((x + r + HALF) / CELL) | 0, z0 = ((z - r + HALF) / CELL) | 0, z1 = ((z + r + HALF) / CELL) | 0;
  if (x0 < 0) x0 = 0; if (z0 < 0) z0 = 0; if (x1 >= G) x1 = G - 1; if (z1 >= G) z1 = G - 1;
  const r2 = r * r;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const c = cz * G + cx, e = ce(c);
    for (let k = cs(c); k < e; k++) {
      const i = order[k]; if (state[i] === DEAD) continue;
      const dx = px[i] - x, dz = pz[i] - z, d2 = dx * dx + dz * dz;
      if (d2 < r2) fn(i, dx, dz, d2);
    }
  }
}

// ------------------------------------------------------------------ life cycle
export function spawn(x, z, t = MITE, y = 0) {
  if (sw.n >= MAX) return -1;
  const i = sw.n++;
  for (const f of FIELDS) f[i] = 0;
  px[i] = ox[i] = x; py[i] = oy[i] = y; pz[i] = oz[i] = z;
  seed[i] = Math.random(); phase[i] = Math.random() * TAU; type[i] = t; group[i] = -1;
  size[i] = t === BRUTE ? TUNE.brute.size : lerp(TUNE.swarm.bodyMin, TUNE.swarm.bodyMax, Math.pow(Math.random(), 1.6));
  hp[i] = t === BRUTE ? TUNE.brute.hp : 1;
  const l = Math.hypot(x, z) || 1; fx[i] = -x / l; fz[i] = -z / l; uy[i] = 1;
  return i;
}
export function reset() { formations.length = 0; sw.n = 0; sw.time = 0; repulsors.length = 0; nerve.fill(0); holdR.fill(8); gridN = 0; cellStart.fill(0); }
function sweep() {
  let n = sw.n;
  for (let i = 0; i < n;) {
    if (state[i] === DEAD) { n--; if (i !== n) for (const f of FIELDS) f[i] = f[n]; } else i++;
  }
  sw.n = n;
}

// ------------------------------------------------------------------ crowd feelings
export const SECT = 32;
export const nerve = new Float32Array(SECT), holdR = new Float32Array(SECT), sectN = new Float32Array(SECT);
const tmpS = new Float32Array(SECT);
export const sectorOf = (dx, dz) => ((Math.atan2(dz, dx) / TAU + 1) * SECT | 0) % SECT;
export function calm(sector, amount, spread = 1) {              // take courage away from one side
  for (let k = -spread; k <= spread; k++) {
    const s = (sector + k + SECT * 2) % SECT; nerve[s] = Math.max(0, nerve[s] - amount * (1 - Math.abs(k) / (spread + 1)));
  }
}
export function scare(x, z, r, amount) { near(x, z, r, (i, dx, dz, d2) => { fear[i] = Math.max(fear[i], amount * (1 - d2 / (r * r) * 0.6)); }); }

// A blast: throws bodies outward (and up); returns nothing, killing is the caller's business.
export function shove(x, z, r, power, up = 0.5, minState = 0) {
  near(x, z, r, (i, dx, dz, d2) => {
    if (type[i] === BRUTE) { vx[i] += dx * 0.4; vz[i] += dz * 0.4; return; }
    const d = Math.sqrt(d2) + 0.001, k = (1 - d / r), p = power * k * (0.7 + 0.6 * seed[i]) / size[i];
    vx[i] += dx / d * p; vz[i] += dz / d * p; vy[i] += p * up;
    if (p > 3.2 && state[i] !== SLOT) { state[i] = FLUNG; timer[i] = 0; lit[i] = 0; spin[i] = (seed[i] - 0.5) * 26 * k; }
  });
}
// Lanes and pockets that stay open for a moment, then close.
export const repulsors = [];
export function holdOpen(ax, az, bx, bz, r, life) { repulsors.push({ ax, az, bx, bz, r, life, t: 0 }); if (repulsors.length > 24) repulsors.shift(); }

// ------------------------------------------------------------------ the step
let obstacles = [];
export const setObstacles = o => {                          // each cell knows which obstacles can touch a body in it
  obstacles = o; for (let c = 0; c < GG; c++) { const x = (c % G + 0.5) * CELL - HALF, z = ((c / G | 0) + 0.5) * CELL - HALF, l = o.filter(q => Math.hypot(Math.max(0, Math.abs(q.x - x) - CELL / 2), Math.max(0, Math.abs(q.z - z) - CELL / 2)) < q.r + 1.4); obsAt[c] = l.length ? l : null; }
};
const obsAt = new Array(GG).fill(null);
// cheap angle, good to a quarter of a degree: plenty for deciding which side of you something is on
function angle(y, x) { const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, a = ax > ay ? ay / (ax + 1e-9) : ax / (ay + 1e-9), s = a * a; let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a; if (ay > ax) r = 1.57079637 - r; if (x < 0) r = 3.14159274 - r; return y < 0 ? -r : r; }
const secF = new Float32Array(MAX);
export function obstaclesNear(ax, az, bx, bz) {              // first thing a straight shot meets: [distance]
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-4, ux_ = dx / L, uz_ = dz / L; let best = 1e9;
  for (const o of obstacles) { if (o.low) continue; const qx = o.x - ax, qz = o.z - az, al = qx * ux_ + qz * uz_, pr = Math.abs(qx * uz_ - qz * ux_), r = o.r * 0.92; if (pr < r) { const h = al - Math.sqrt(r * r - pr * pr); if (h > -0.2 && h < L && h < best) best = h; } }
  return best < 1e9 ? [best] : NONE;
}
const NONE = [];

export const formations = [];       // waves and arms; each has slot(i, out) -> target, and step(dt)
const T3 = [0, 0, 0, 0, 1, 0];

export function step(dt, P, dir) {
  sweep(); buildGrid();
  sw.time += dt;
  const n = sw.n, t = sw.time, plx = P.x, plz = P.z;

  // courage per side: grows where bodies are waiting, shrinks where they die
  sectN.fill(0);
  let nearN = 0, litN = 0, brutes = 0, afraid = 0;
  for (let i = 0; i < n; i++) {
    ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
    const dx = px[i] - plx, dz = pz[i] - plz, d2 = dx * dx + dz * dz;
    let sf = angle(dz, dx) / TAU * SECT; if (sf < 0) sf += SECT; if (sf > SECT - 0.001) sf = SECT - 0.001; secF[i] = sf;
    if (d2 < 100) { sectN[sf | 0] += 1; if (d2 < 36) nearN++; }
    if (state[i] === LIT || state[i] === LEAP) litN++;
    if (type[i] === BRUTE) brutes++;
    if (fear[i] > 0.3) afraid++;
  }
  sw.nearCount = nearN; sw.litCount = litN; sw.alive = n; sw.brutes = brutes; sw.panic = n ? afraid / n : 0;
  let tight = 0;
  for (let s = 0; s < SECT; s++) {
    const crowd = clamp(sectN[s] / 7);
    nerve[s] = clamp(nerve[s] + dt * (crowd > 0.15 ? dir.courage * (0.35 + 0.65 * crowd) : -0.35));
    tmpS[s] = nerve[s];
  }
  for (let s = 0; s < SECT; s++) {
    const a = tmpS[(s + SECT - 1) % SECT], b = tmpS[(s + 1) % SECT];
    nerve[s] = tmpS[s] * 0.94 + (a + b) * 0.03;
    // tongues reach in and draw back: it probes you
    const breathe = 1 + 0.05 * Math.sin(t * 2.1 + s * 0.9) + TUNE.swarm.tongues * (noise2(Math.cos(s / SECT * TAU) * 1.7 + 9, Math.sin(s / SECT * TAU) * 1.7 + t * 0.33, 7) - 0.1);
    const target = lerp(TUNE.swarm.holdFar, TUNE.swarm.holdNear, nerve[s]) * breathe;
    holdR[s] += (target - holdR[s]) * Math.min(1, dt * 7);
    tight += clamp((3.4 - holdR[s]) / 2) * clamp(sectN[s] / 4);
  }
  sw.ringTight = tight / SECT;

  // wish + integrate
  const g = TUNE.swarm.gravity, far = TUNE.swarm.speedFar * dir.speed, close = TUNE.swarm.speedNear * dir.speed * (P.dead ? 2.4 : 1);
  for (let i = 0; i < n; i++) {
    const st = state[i], dx = plx - px[i], dz = plz - pz[i], d = Math.sqrt(dx * dx + dz * dz) + 1e-4, ix = dx / d, iz = dz / d;
    nx[i] = ny[i] = nz[i] = cn[i] = 0; wx[i] = wz[i] = 0;
    if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 11);
    if (gold[i] > 0 && st !== STRUNG) gold[i] = Math.max(0, gold[i] - dt * 3);
    if (fear[i] > 0) fear[i] = P.dead ? 0 : Math.max(0, fear[i] - dt * 0.75);

    if (st === FREE) {
      const grounded = py[i] < 0.06 || blocked[i] >= 0;                      // blocked is -1 while airborne
      let sx = 0, sz = 0, sp = 0;
      if (fear[i] > 0.32) {
        const a = (seed[i] - 0.5) * 1.6 + 0.8 * Math.sin(t * 7 + seed[i] * 40);
        const c = Math.cos(a), s = Math.sin(a); sp = TUNE.swarm.speedPanic * (0.6 + fear[i] * 0.6);
        sx = -(ix * c - iz * s) * sp; sz = -(ix * s + iz * c) * sp;
      } else {
        const sf = secF[i], s0 = sf | 0, s1 = (s0 + 1) % SECT;
        const hold = P.dead ? -1 : type[i] === BRUTE ? 0 : lerp(holdR[s0], holdR[s1], sf - s0), gap = d - hold;
        if (gap < 0) { sp = -Math.min(5.5, 1.2 - gap * 3.2); sx = ix * sp; sz = iz * sp; }
        else {
          const k = clamp((gap - 1) / 11);
          sp = lerp(close, far, k) * clamp(0.25 + gap * 0.55);
          // insects move in bursts when they prowl, and stream when they travel
          const burst = 0.5 + 0.9 * clamp(Math.sin(t * (3 + seed[i] * 5) + seed[i] * 90) * 2 + 0.7);
          sp *= lerp(burst, 1, k) * (0.85 + 0.3 * seed[i]);
          const side = seed[i] < 0.5 ? -1 : 1;
          let a = side * (0.25 + 0.75 * (seed[i] * 7 % 1)) * clamp((gap - 2) / 12) * 1.05;
          a += noise2(px[i] * 0.07 + 40, pz[i] * 0.07 + 40 + t * 0.12, 3) * 0.75;
          const c = Math.cos(a), s = Math.sin(a);
          sx = (ix * c - iz * s) * sp; sz = (ix * s + iz * c) * sp;
        }
      }
      if (fear[i] <= 0.32 && d < 17) {                                       // slide toward the thin side: this is what surrounds you
        const s0 = secF[i] | 0, gr = clamp((sectN[(s0 + 1) % SECT] - sectN[(s0 + SECT - 1) % SECT]) * 0.09 + (sectN[(s0 + 2) % SECT] - sectN[(s0 + SECT - 2) % SECT]) * 0.06, -1, 1) * TUNE.swarm.surround * clamp((17 - d) / 6);
        sx -= iz * gr; sz += ix * gr;
      }
      wx[i] = sx; wz[i] = sz;
      if (grounded) { const k = Math.min(1, dt * (fear[i] > 0.3 ? 14 : 9)); vx[i] += (sx - vx[i]) * k; vz[i] += (sz - vz[i]) * k; }
      vy[i] -= g * dt;
    } else if (st === LIT) {
      vx[i] *= 0.8; vz[i] *= 0.8; vy[i] -= g * dt; timer[i] += dt;
      const T = type[i] === BRUTE ? TUNE.brute.telegraph : TUNE.strike.telegraph;
      lit[i] = clamp(timer[i] / T) * 0.75 + 0.25;
      if (timer[i] >= T) { state[i] = LEAP; timer[i] = 0; launch(i, P, dx, dz, d); }
    } else if (st === LEAP) {
      timer[i] += dt; lit[i] = 1;
      if (type[i] === BRUTE) { if (timer[i] > TUNE.brute.chargeTime) { state[i] = DOWN; timer[i] = -0.9; lit[i] = 0; } }
      else { vy[i] -= g * dt; if (timer[i] > 0.12 && py[i] <= 0.05 || timer[i] > 0.8) { state[i] = DOWN; timer[i] = 0; listeners.land && listeners.land(i); } }
    } else if (st === DOWN) {
      lit[i] *= 0.86; vx[i] *= 0.88; vz[i] *= 0.88; vy[i] -= g * dt; timer[i] += dt;
      if (timer[i] > TUNE.strike.recover) { state[i] = FREE; timer[i] = 0; lit[i] = 0; }
    } else if (st === FLUNG) {
      vy[i] -= g * 0.85 * dt; vx[i] *= 0.995; vz[i] *= 0.995; timer[i] += dt; lit[i] *= 0.9;
      if (py[i] < 0.05 && vy[i] <= 0.5 && timer[i] > 0.15) { state[i] = DOWN; timer[i] = TUNE.strike.recover - 0.25 - seed[i] * 0.5; }
    } else if (st === STRUNG) {
      vx[i] *= 0.7; vz[i] *= 0.7; vy[i] = vy[i] * 0.8 - g * 0.15 * dt; gold[i] = Math.min(1, gold[i] + dt * 7); lit[i] *= 0.8; timer[i] += dt;
      if (timer[i] > 1.4) { state[i] = FREE; timer[i] = 0; }
    } else if (st === SLOT) {
      const f = formations[group[i]];
      if (!f || f.dead || f.gone) { state[i] = FLUNG; timer[i] = 0; group[i] = -1; }
      else {
        f.slot(i, T3, dt);
        slotN[i * 3] = T3[3]; slotN[i * 3 + 1] = T3[4]; slotN[i * 3 + 2] = T3[5];
        const k = f.grip, ex = T3[0] - px[i], ey = T3[1] - py[i], ez = T3[2] - pz[i];
        const m = f.maxSpeed, e = Math.hypot(ex, ey, ez) + 1e-4, s = Math.min(m, e * k) / e;
        vx[i] += (ex * s - vx[i]) * 0.35; vy[i] += (ey * s - vy[i]) * 0.35; vz[i] += (ez * s - vz[i]) * 0.35;
      }
    }
    px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
  }

  for (let r = repulsors.length - 1; r >= 0; r--) {
    const R = repulsors[r]; R.t += dt; if (R.t > R.life) { repulsors.splice(r, 1); continue; }
    const k = 1 - Math.pow(R.t / R.life, 2.2), rad = R.r * k, mx = (R.ax + R.bx) / 2, mz = (R.az + R.bz) / 2, ex = R.bx - R.ax, ez = R.bz - R.az, l2 = ex * ex + ez * ez + 1e-4;
    near(mx, mz, Math.sqrt(l2) / 2 + rad, i => {
      if (state[i] !== FREE || type[i] === BRUTE) return;
      const q = clamp(((px[i] - R.ax) * ex + (pz[i] - R.az) * ez) / l2), qx = px[i] - (R.ax + ex * q), qz = pz[i] - (R.az + ez * q), d = Math.sqrt(qx * qx + qz * qz) + 1e-3;
      if (d < rad) { const p = Math.min(0.14, (rad - d) * 0.25); px[i] += qx / d * p; pz[i] += qz / d * p; vx[i] += qx / d * p * 18; vz[i] += qz / d * p * 18; }
    });
  }

  pairs();

  // ground, obstacles, player, orientation, density
  colH.fill(0); colN.fill(0); colL.fill(0); colG.fill(0);
  const seaR = sw.sea + 6;
  for (let i = 0; i < n; i++) {
    const st = state[i]; if (st === DEAD) continue;
    if (!(px[i] * 0 + py[i] * 0 + pz[i] * 0 === 0)) { state[i] = DEAD; continue; }      // a broken number never spreads
    const rad = 0.42 * size[i];
    if (py[i] < 0) { py[i] = 0; if (vy[i] < 0) vy[i] = st === FLUNG ? -vy[i] * 0.3 : 0; }
    if (py[i] > 16) py[i] = 16;
    const near_ = st === SLOT ? null : obsAt[cellIndex(px[i], pz[i])];
    if (near_) for (let o = 0; o < near_.length; o++) {
      const O = near_[o], dx = px[i] - O.x, dz = pz[i] - O.z, R = O.r + rad;
      if (dx > R || dx < -R || dz > R || dz < -R) continue;
      const dy = O.dome ? py[i] * O.ky : 0, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < R * R) { const d = Math.sqrt(d2) + 1e-4, p = (R - d) / d; px[i] += dx * p; pz[i] += dz * p; if (O.dome) { py[i] += (dy * p + (R - d) * 0.8) / O.ky; if (vy[i] < 1) vy[i] = 1; blocked[i] = Math.max(blocked[i], 0); ny[i] += dy / d + 0.4; nx[i] += dx / d; nz[i] += dz / d; cn[i]++; } }
    }
    const dx = px[i] - plx, dz = pz[i] - plz, d2 = dx * dx + dz * dz;
    if (st === LEAP || st === SLOT) { /* formations and leaps decide for themselves */ }
    else if (d2 < 1.0 && py[i] < 1.8 && st !== STRUNG && !P.dead) {
      const R = 0.5 + rad, d = Math.sqrt(d2) + 1e-4;
      if (d < R) { const p = (R - d) / d; px[i] += dx * p; pz[i] += dz * p; if (P.dashing) { vx[i] += dx / d * 9; vz[i] += dz / d * 9; vy[i] += 3 * seed[i]; } }
    }
    const l = Math.sqrt(px[i] * px[i] + pz[i] * pz[i]); if (l > seaR) { px[i] *= seaR / l; pz[i] *= seaR / l; }

    // supported by something? moving where it wants to?
    const sup = py[i] < 0.06 || ny[i] > 0.25;
    if (st === FREE) {
      const wl = Math.sqrt(wx[i] * wx[i] + wz[i] * wz[i]);
      const got = wl > 1 ? ((px[i] - ox[i]) * wx[i] + (pz[i] - oz[i]) * wz[i]) / (wl * wl * dt) : 1;
      const b = clamp(1 - got);
      if (sup || cn[i] > 0) {
        const prev = blocked[i] < 0 ? 0 : blocked[i]; blocked[i] = prev + (b - prev) * 0.25;
        // blocked by the ones in front: climb them
        const c0 = cellIndex(px[i], pz[i]), inn = c0 > G && c0 < GG - G, gx = inn ? tmpH[c0 + 1] - tmpH[c0 - 1] : 0, gz = inn ? tmpH[c0 + G] - tmpH[c0 - G] : 0, slope = gx * gx + gz * gz;
        if (inn) { const pn = TUNE.swarm.pressure * dt, ax = clamp(tmpN[c0 + 1] - tmpN[c0 - 1], -3, 3), az = clamp(tmpN[c0 + G] - tmpN[c0 - G], -3, 3); vx[i] -= ax * pn; vz[i] -= az * pn; }
        if (py[i] > 0.2) { const q = TUNE.swarm.slide * dt; vx[i] -= gx * q; vz[i] -= gz * q; px[i] -= clamp(gx, -1.5, 1.5) * 0.010; pz[i] -= clamp(gz, -1.5, 1.5) * 0.010; }   // heaps slump into ridges
        if (blocked[i] > 0.35 && cn[i] > 2 && slope < 2.2 && py[i] < TUNE.swarm.pileMax) vy[i] = Math.max(vy[i], TUNE.swarm.climb * blocked[i] * (0.6 + 0.8 * seed[i]));
        else if (sup && vy[i] < 0) vy[i] *= 0.4;
      } else blocked[i] = -1;
    }
    orient(i, st, dt, dx, dz);
    const c = cellIndex(px[i], pz[i]); colN[c] += size[i] > 2 ? 4 : 1; const h = py[i] + 0.55 * size[i]; if (h > colH[c]) colH[c] = h;
    if (lit[i] > 0.05) colL[c] += lit[i] * (type[i] === BRUTE ? 1.3 : 1); if (gold[i] > 0.05) colG[c] += gold[i];
  }
  writeField();
}

function pairs() {
  const n = gridN, soft = TUNE.swarm.softness, YS = 1.55;
  for (let i = 0; i < n; i++) { const st = state[i]; rad[i] = 0.42 * size[i]; mass[i] = st === DEAD || st === LEAP ? -1 : st === SLOT ? 6 : size[i] * size[i] * size[i]; }
  for (let cz = 0; cz < G; cz++) for (let cx = 0; cx < G; cx++) {
    const c = cz * G + cx, s = cs(c), e = ce(c); if (s === e) continue;
    for (let q = 0; q < 5; q++) {
      let s2, e2;
      if (q === 0) { s2 = s; e2 = e; }
      else {
        const ax = cx + (q === 1 ? 1 : q - 3), az = cz + (q === 1 ? 0 : 1);
        if (ax < 0 || ax >= G || az >= G) continue;
        const c2 = az * G + ax; s2 = cs(c2); e2 = ce(c2);
      }
      for (let a = s; a < e; a++) {
        const i = order[a], mi = mass[i]; if (mi < 0) continue;
        const ri = rad[i], fi0 = fear[i]; let xi = px[i], yi = py[i], zi = pz[i], vxi = vx[i], vzi = vz[i], nxi = 0, nyi = 0, nzi = 0, c = 0, fi = fi0;
        for (let b = q === 0 ? a + 1 : s2; b < e2; b++) {
          const j = order[b], R = ri + rad[j], dx = px[j] - xi; if (dx > R || dx < -R) continue;
          const dz = pz[j] - zi; if (dz > R || dz < -R) continue;
          const dy = (py[j] - yi) * YS, d2 = dx * dx + dy * dy + dz * dz, mj = mass[j];
          if (d2 >= R * R || d2 < 1e-8 || mj < 0) continue;
          const d = Math.sqrt(d2), di = 1 / d, pen = (R - d) * soft * di, im = mj / (mi + mj), jm = 1 - im;       // heavier bodies (and formations) move less
          const X = dx * pen, Y = dy * pen / YS, Z = dz * pen, ux_ = dx * di, uy_ = dy * di, uz_ = dz * di;
          xi -= X * im; yi -= Y * im; zi -= Z * im; px[j] += X * jm; py[j] += Y * jm; pz[j] += Z * jm;
          nxi -= ux_; nyi -= uy_; nzi -= uz_; nx[j] += ux_; ny[j] += uy_; nz[j] += uz_; c++; cn[j]++;
          // neighbours follow each other, and fear jumps between them
          const vxj = vx[j], vzj = vz[j], ax = (vxj - vxi) * 0.035, az = (vzj - vzi) * 0.035; vxi += ax - X * im * 9; vzi += az - Z * im * 9; vx[j] = vxj - ax + X * jm * 9; vz[j] = vzj - az + Z * jm * 9;
          const df = fear[j] - fi; if (df > 0.05) fi += df * 0.085; else if (df < -0.05) fear[j] -= df * 0.085;
        }
        if (c) { px[i] = xi; py[i] = yi; pz[i] = zi; vx[i] = vxi; vz[i] = vzi; nx[i] += nxi; ny[i] += nyi; nz[i] += nzi; cn[i] += c; if (fi !== fi0) fear[i] = fi; }
      }
    }
  }
  // big ones plough through a wider circle
  if (sw.brutes) for (let b = 0; b < sw.n; b++) if (type[b] === BRUTE && state[b] !== DEAD) {
    const R0 = 0.36 * size[b], fast = state[b] === LEAP;
    near(px[b], pz[b], R0 + 0.6, (i, dx, dz, d2) => {
      if (i === b || state[i] === LEAP || state[i] === SLOT) return;
      const R = R0 + 0.35 * size[i], d = Math.sqrt(d2) + 1e-3;
      if (d < R) { const p = (R - d) / d * 0.8; px[i] += dx * p; pz[i] += dz * p; if (fast && state[i] !== FLUNG) { state[i] = FLUNG; timer[i] = 0; vx[i] = dx / d * 7 + vx[b] * 0.4; vz[i] = dz / d * 7 + vz[b] * 0.4; vy[i] = 5 + 5 * seed[i]; spin[i] = (seed[i] - 0.5) * 24; } }
    });
  }
}

function launch(i, P, dx, dz, d) {
  if (type[i] === BRUTE) {
    const lead = clamp(d / TUNE.brute.chargeSpeed, 0, 0.6), tx = dx + P.vx * lead * 0.6, tz = dz + P.vz * lead * 0.6, l = Math.hypot(tx, tz) || 1;
    vx[i] = tx / l * TUNE.brute.chargeSpeed; vz[i] = tz / l * TUNE.brute.chargeSpeed;
  } else {
    const sp = TUNE.strike.speed, T = clamp(d / sp, 0.16, 0.5), tx = dx + P.vx * T * TUNE.strike.lead, tz = dz + P.vz * T * TUNE.strike.lead, l = Math.hypot(tx, tz) || 1, reach = Math.min(l + 0.8, 7.5);
    vx[i] = tx / l * reach / T; vz[i] = tz / l * reach / T; vy[i] = TUNE.swarm.gravity * T * 0.5 + 0.5;
  }
  listeners.leap && listeners.leap(i, d);
}

function orient(i, st, dt, dx, dz) {
  let tx, ty, tz, rate = 11;
  const sx = vx[i], sy = vy[i], sz = vz[i], sp = Math.sqrt(sx * sx + sz * sz);
  if (st === FLUNG) {                                       // tumble about the axis across the direction of travel
    const w = spin[i] * dt, ax = sz / (sp + 0.01), az = -sx / (sp + 0.01), c = Math.cos(w), s = Math.sin(w);
    rot(i, ax, az, c, s); return;
  }
  if (st === LIT || (sp < 0.7 && st !== SLOT)) { const d = Math.sqrt(dx * dx + dz * dz) + 1e-3; tx = -dx / d; ty = 0; tz = -dz / d; rate = st === LIT ? 16 : 6; }
  else { const l = Math.sqrt(sx * sx + sz * sz + sy * sy * 0.7) + 1e-3; tx = sx / l; ty = sy * (st === SLOT ? 0.9 : 0.42) / l; tz = sz / l; if (st === LEAP) rate = 40; }
  let k = Math.min(1, dt * rate); fx[i] += (tx - fx[i]) * k; fy[i] += (ty - fy[i]) * k; fz[i] += (tz - fz[i]) * k;
  let l = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i] + fz[i] * fz[i]); if (l < 0.05) { fx[i] = tx + 0.01; fz[i] = tz; l = 1; } fx[i] /= l; fy[i] /= l; fz[i] /= l;
  let ax = nx[i] * 0.5, ay = 1.1 + Math.max(0, ny[i]), az = nz[i] * 0.5; if (py[i] < 0.1) { ax *= 0.3; az *= 0.3; }
  if (st === SLOT) { ax = slotN[i * 3] + nx[i] * 0.1; ay = slotN[i * 3 + 1] + 0.05; az = slotN[i * 3 + 2] + nz[i] * 0.1; }
  l = Math.sqrt(ax * ax + ay * ay + az * az); k = Math.min(1, dt * 9);
  ux[i] += (ax / l - ux[i]) * k; uy[i] += (ay / l - uy[i]) * k; uz[i] += (az / l - uz[i]) * k;
  phase[i] += (sp + Math.abs(sy) * 0.6) * dt * 4.6 / size[i] + (st === LIT ? dt * 30 : fear[i] > 0.3 ? dt * 14 : 0);
}
function rot(i, ax, az, c, s) {                              // rotate fwd and up around horizontal axis (ax,0,az)
  for (const [X, Y, Z] of ROTS) {
    const x = X[i], y = Y[i], z = Z[i], dot = (ax * x + az * z) * (1 - c);
    X[i] = x * c + (-az * y) * s + ax * dot; Y[i] = y * c + (az * x - ax * z) * s; Z[i] = z * c + (ax * y) * s + az * dot;
  }
}
const ROTS = [[fx, fy, fz], [ux, uy, uz]];

const tmpN = new Float32Array(GG), tmpH = new Float32Array(GG), tmpL = new Float32Array(GG), tmpG = new Float32Array(GG);
function blurInto(a, b) { for (let c = G; c < GG - G; c++) b[c] = a[c] * 0.4 + (a[c - 1] + a[c + 1] + a[c - G] + a[c + G]) * 0.11 + (a[c - G - 1] + a[c - G + 1] + a[c + G - 1] + a[c + G + 1]) * 0.05; }
function writeField() {
  for (let z = 1; z < G - 1; z++) for (let x = 1, c = z * G + 1; x < G - 1; x++, c++) {
    tmpN[c] = colN[c] * 0.44 + (colN[c - 1] + colN[c + 1] + colN[c - G] + colN[c + G]) * 0.20;
    const h = Math.max(colH[c - 1], colH[c + 1], colH[c - G], colH[c + G]); tmpH[c] = colH[c] * 0.6 + h * 0.4;
  }
  blurInto(colL, tmpL); blurInto(colG, tmpG);
  for (let c = 0, o = 0; c < GG; c++, o += 4) {
    const d = tmpN[c] * 90, h = tmpH[c] * 28, l = tmpL[c] * 150, g = tmpG[c] * 110;
    field[o] = d > 255 ? 255 : d; field[o + 1] = h > 255 ? 255 : h; field[o + 2] = l > 255 ? 255 : l; field[o + 3] = g > 255 ? 255 : g;
  }
}

// ------------------------------------------------------------------ striking
let strikeWait = 0;
export function chooseStrikers(dt, P, dir) {
  strikeWait -= dt; if (strikeWait > 0 || sw.litCount >= dir.tokens || P.safe > 0) return;
  strikeWait = dir.strikeEvery * rnd(0.6, 1.4);
  let best = -1, bs = -1;
  for (let k = 0; k < 40; k++) {
    const i = (Math.random() * sw.n) | 0; if (state[i] !== FREE || fear[i] > 0.2 || type[i] !== MITE || py[i] > 2.2) continue;
    const dx = px[i] - P.x, dz = pz[i] - P.z, d = Math.hypot(dx, dz); if (d > 6.2 || d < 0.8 || sw.time < 4) continue;
    const s = sectorOf(dx, dz), front = 1 - clamp((d - holdR[s]) / 3), score = front * 2 + nerve[s] + Math.random() * 0.6; if (score > bs) { bs = score; best = i; }
  }
  if (best < 0) return;
  const pack = Math.random() < dir.packs ? 2 + (Math.random() * dir.packSize | 0) : 1;
  let c = 0; ignite(best); c++;
  if (pack > 1) near(px[best], pz[best], 2.4, i => { if (c < pack && i !== best && state[i] === FREE && type[i] === MITE && fear[i] < 0.2 && py[i] < 2) { ignite(i); timer[i] = -0.06 * c; c++; } });
  listeners.lit && listeners.lit(best, c);
}
export function ignite(i) { state[i] = LIT; timer[i] = 0; lit[i] = 0.3; }
