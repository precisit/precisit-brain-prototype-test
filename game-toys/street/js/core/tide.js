// The tide: thousands of bodies that move as water does. They run downhill towards light, press on each other, pile up, spill over, find another way when one is shut, and freeze white where they are packed.
import { TUNE } from './tune.js';
import { G, GG, CELL, HALF, SG, SC } from './ground.js';
import { clamp, step as smooth, sin, cos, TAU, ease } from './num.js';
export const RUN = 0, COIL = 1, LEAP = 2, FLUNG = 3, CRACK = 4, GONE = 5;
const NF = 9;                                     // numbers per cell that a body feels: flow x z, slope x z, company x z, crowd, light, open
export function makeTide(ground, dice, emit) {
  const T = TUNE.tide, S = TUNE.shatter, MAX = T.max, { wall, normal, open, cells } = ground;
  const f = () => new Float32Array(MAX), names = ['x', 'y', 'z', 'px', 'py', 'pz', 'vx', 'vy', 'vz', 'fx', 'fz', 'heat', 'rime', 'size', 'seed', 'top', 'timer', 'gait', 'nerve', 'lit'];
  const b = { n: 0, state: new Uint8Array(MAX), white: 0, shattered: 0, near: 0, press: 0, touching: 0, slammed: 0, MAX }, spare = {}; for (const k of names) { b[k] = f(); spare[k] = f(); } spare.state = new Uint8Array(MAX);
  const start = new Int32Array(GG + 2), cellOf = new Int32Array(MAX), fill = new Int32Array(GG + 2), count = new Float32Array(GG), F = new Float32Array(GG * NF);
  const rho = new Float32Array(GG), mvx = new Float32Array(GG), mvz = new Float32Array(GG), U = new Int32Array(GG).fill(1 << 28), flowX = new Float32Array(GG), flowZ = new Float32Array(GG), lineCost = new Uint8Array(GG), high = new Float32Array(GG);
  // ---- which way is down. Costs in tenths of a cell; a street that is crowded, lit or closed by a line costs more, so the water finds another
  const HEAD = 512, head = new Int32Array(HEAD), nx = new Int32Array(GG * 6), node = new Int32Array(GG * 6), dirs = [1, -1, G, -G, G + 1, G - 1, -G + 1, -G - 1], dlen = [10, 10, 10, 10, 14, 14, 14, 14], DXS = [1, -1, 0, 0, .7071, -.7071, .7071, -.7071], DZS = [0, 0, 1, -1, .7071, .7071, -.7071, -.7071];
  const cost = new Uint8Array(GG), roomy = new Float32Array(GG); for (const c of cells) roomy[c] = clamp((wall((c % G + 0.5) * CELL - HALF, (((c / G) | 0) + 0.5) * CELL - HALF) - 1.6) / 1.4);
  function findWay(goals, light) {
    const m = cells.length; for (let q = 0; q < m; q++) { const c = cells[q]; U[c] = 1 << 28; const r = rho[c]; let k = 8 + Math.min(14, Math.max(0, r - 1.2) * T.crowdCost * 2.4) + Math.min(20, light[c] * T.lightCost) + lineCost[c]; cost[c] = Math.min(250, k); }
    head.fill(-1); let free = 0, left = 0; const push = (c, u) => { if (free >= node.length) return; node[free] = c; nx[free] = head[u & 511]; head[u & 511] = free++; left++; };
    for (const g of goals) { const c = g.c; if (U[c] > g.u) { U[c] = g.u; push(c, g.u); } }
    for (let u = 0; left > 0 && u < 60000; u++) { const h = u & 511; while (head[h] >= 0) { const e = head[h]; head[h] = nx[e]; left--; const c = node[e]; if (U[c] !== u) continue;
      for (let d = 0; d < 8; d++) { const o = c + dirs[d]; if (!open[o]) continue; if (d > 3 && !(open[c + (DXS[d] > 0 ? 1 : -1)] && open[c + (DZS[d] > 0 ? G : -G)])) continue; const v = u + ((cost[o] * dlen[d]) >> 3); if (v < U[o]) { U[o] = v; push(o, v); } } } }
    for (let q = 0; q < m; q++) { const c = cells[q], u = U[c]; let ax = 0, az = 0; for (let d = 0; d < 8; d++) { const o = c + dirs[d]; if (!open[o] || U[o] >= 1 << 28) continue; const k = (u - U[o]) / dlen[d]; if (k > 0) { ax += DXS[d] * k; az += DZS[d] * k; } } const l = Math.sqrt(ax * ax + az * az); if (l > 1e-4) { flowX[c] = ax / l; flowZ[c] = az / l; } else { flowX[c] = flowZ[c] = 0; } }
  }
  // ---- in order of where they stand, so that neighbours lie side by side in memory
  function sort() {
    let n = 0; start.fill(0); const N = b.n, { x, z, state } = b;
    for (let i = 0; i < N; i++) { if (state[i] === GONE) { cellOf[i] = -1; continue; } let a = ((x[i] + HALF) / CELL) | 0, d = ((z[i] + HALF) / CELL) | 0; if (a < 1) a = 1; else if (a > G - 2) a = G - 2; if (d < 1) d = 1; else if (d > G - 2) d = G - 2; const c = d * G + a; cellOf[i] = c; start[c + 1]++; n++; }
    for (let c = 0; c <= GG; c++) start[c + 1] += start[c]; fill.set(start);
    const to = order; for (let i = 0; i < N; i++) { const c = cellOf[i]; to[i] = c < 0 ? -1 : fill[c]++; }
    for (const k of names) { const s = b[k], d = spare[k]; for (let i = 0; i < N; i++) { const j = to[i]; if (j >= 0) d[j] = s[i]; } b[k] = d; spare[k] = s; }
    { const s = b.state, d = spare.state; for (let i = 0; i < N; i++) { const j = to[i]; if (j >= 0) d[j] = s[i]; } b.state = d; spare.state = s; }
    b.n = n;
  }
  const order = new Int32Array(MAX), IA = 1 / (CELL * CELL);
  function crowd(light) {
    const m = cells.length, { vx, vz, state } = b, tmp = count;
    for (let q = 0; q < m; q++) { const c = cells[q], s = start[c], e = start[c + 1]; let a = 0, d = 0, k = 0; for (let i = s; i < e; i++) if (state[i] !== FLUNG && state[i] !== LEAP) { a += vx[i]; d += vz[i]; k++; } tmp[c] = k; mvx[c] = a; mvz[c] = d; }
    for (let q = 0; q < m; q++) { const c = cells[q]; let r = tmp[c] * 4, w = 4, a = mvx[c] * 4, d = mvz[c] * 4;
      if (open[c - 1]) { r += tmp[c - 1] * 2; w += 2; a += mvx[c - 1]; d += mvz[c - 1]; } if (open[c + 1]) { r += tmp[c + 1] * 2; w += 2; a += mvx[c + 1]; d += mvz[c + 1]; } if (open[c - G]) { r += tmp[c - G] * 2; w += 2; a += mvx[c - G]; d += mvz[c - G]; } if (open[c + G]) { r += tmp[c + G] * 2; w += 2; a += mvx[c + G]; d += mvz[c + G]; }
      if (open[c - G - 1]) { r += tmp[c - G - 1]; w++; } if (open[c - G + 1]) { r += tmp[c - G + 1]; w++; } if (open[c + G - 1]) { r += tmp[c + G - 1]; w++; } if (open[c + G + 1]) { r += tmp[c + G + 1]; w++; }
      rho[c] = r / w * IA; const k = c * NF, one = tmp[c] * 4 + (open[c - 1] ? tmp[c - 1] : 0) + (open[c + 1] ? tmp[c + 1] : 0) + (open[c - G] ? tmp[c - G] : 0) + (open[c + G] ? tmp[c + G] : 0); F[k + 4] = one ? a / one : 0; F[k + 5] = one ? d / one : 0; }
    for (let q = 0; q < m; q++) { const c = cells[q], k = c * NF, r = rho[c]; const l = open[c - 1] ? rho[c - 1] : r, h = open[c + 1] ? rho[c + 1] : r, u = open[c - G] ? rho[c - G] : r, d = open[c + G] ? rho[c + G] : r;
      F[k] = flowX[c]; F[k + 1] = flowZ[c]; F[k + 2] = (h - l) / (2 * CELL); F[k + 3] = (d - u) / (2 * CELL); F[k + 6] = r; F[k + 7] = light.E[c]; F[k + 8] = 1; high[c] = Math.min(T.heap, Math.max(0, r - T.full) * T.layer); }
  }
  function move(dt, tick, you, light, beamTurn) {
    const N = b.n, { x, y, z, px, py, pz, vx, vy, vz, fx, fz, heat, rime, size, seed, top, timer, gait, nerve, lit, state } = b, E = light.E, A = light.A, LX = light.DX, LZ = light.DZ;
    const B = TUNE.beam, L = TUNE.light, P = TUNE.leap, spin = Math.abs(beamTurn), hard = spin > B.throwFrom, sgn = beamTurn > 0 ? 1 : -1, now = tick * dt, inX = you.x, inZ = you.z, glow = L.glow * (0.35 + 0.65 * you.light) * (you.out > 0 ? 0 : 1);
    const whiteTakes = T.takes[2] + (T.takes[1] - T.takes[2]) * you.open, kDrive = T.drive * dt, kThick = T.thick * dt, cool = T.cool * dt; let white = 0, near = 0, touching = 0, press = 0; const pr2 = TUNE.press.reach * TUNE.press.reach;
    for (let i = 0; i < N; i++) {
      px[i] = x[i]; py[i] = y[i]; pz[i] = z[i]; let st = state[i]; timer[i] += dt;
      let u = (x[i] + HALF) / CELL - 0.5, v = (z[i] + HALF) / CELL - 0.5; const a = u | 0, d = v | 0; u -= a; v -= d;
      const c00 = d * G + a, k0 = c00 * NF, k1 = k0 + NF, k2 = k0 + G * NF, k3 = k2 + NF, W0 = (1 - u) * (1 - v) * F[k0 + 8], W1 = u * (1 - v) * F[k1 + 8], W2 = (1 - u) * v * F[k2 + 8], W3 = u * v * F[k3 + 8], ws = 1 / (W0 + W1 + W2 + W3 + 1e-6), w0 = W0 * ws, w1 = W1 * ws, w2 = W2 * ws, w3 = W3 * ws;
      const r = (F[k0 + 6] * w0 + F[k1 + 6] * w1 + F[k2 + 6] * w2 + F[k3 + 6] * w3), li = (F[k0 + 7] * w0 + F[k1 + 7] * w1 + F[k2 + 7] * w2 + F[k3 + 7] * w3), cell = cellOf2(x[i], z[i]), dx = inX - x[i], dz = inZ - z[i], d2 = dx * dx + dz * dz;
      if (d2 < pr2) { press++; if (d2 < 36) near++; }
      // heat: light that lands in this cell is shared by those who stand there
      const nc = start[cell + 1] - start[cell]; if (A[cell] > 0) heat[i] += A[cell] / nc * dt * (T.takes[0] + (whiteTakes - T.takes[0]) * rime[i]); if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - cool); lit[i] += ((li > 0.6 ? 1 : li / 0.6) - lit[i]) * 0.3;
      if (heat[i] >= 1 && st !== CRACK) { state[i] = CRACK; timer[i] = 0; continue; }
      const h = Math.min(T.heap, Math.max(0, r - T.full) * T.layer) * top[i];
      if (st === RUN) {
        let gx = (F[k0] * w0 + F[k1] * w1 + F[k2] * w2 + F[k3] * w3), gz = (F[k0 + 1] * w0 + F[k1 + 1] * w1 + F[k2 + 1] * w2 + F[k3 + 1] * w3); const gl = Math.sqrt(gx * gx + gz * gz); if (gl > 0.05) { gx /= gl; gz /= gl; }
        let sp = T.speed * (0.84 + 0.3 * seed[i]) * (1 + T.top * top[i] * Math.min(1, h * 1.5)), sx, sz, drive = kDrive;
        const slope2 = (F[k0 + 2] * w0 + F[k1 + 2] * w1 + F[k2 + 2] * w2 + F[k3 + 2] * w3), slope3 = (F[k0 + 3] * w0 + F[k1 + 3] * w1 + F[k2 + 3] * w2 + F[k3 + 3] * w3);
        if (d2 > 20 && d2 < 520 && roomy[cell] > 0) {                          // in the open they fan out and come round you; between walls they can't
          const l = Math.sqrt(d2), al = (gx * dx + gz * dz) / l; if (al > 0.6) { const q = (seed[i] * 7.3 % 1 - 0.5) * T.flank * roomy[cell] * Math.min(1, (l - 4) / 9), c = 1 - q * q * 0.5, s = q * (1 - q * q / 6), m = gx; gx = gx * c - gz * s; gz = gz * c + m * s; }
        }
        if (d2 < 64 && you.out <= 0) {                                        // close: straight at you, but shy of your light until enough of them are there
          const l = Math.sqrt(d2) + 1e-4, k = d2 < 30 ? 1 : (64 - d2) / 34; gx += (dx / l - gx) * k; gz += (dz / l - gz) * k; const ring = glow * (1.15 - nerve[i]); nerve[i] = Math.min(1, nerve[i] + dt * L.nerve * (0.6 + 0.8 * seed[i]));
          sp = T.near + (sp - T.near) * (1 - k); if (l < ring) { sp = -(ring - l) * 4; drive *= 1.6; } else sp *= Math.min(1, 0.2 + (l - ring) * 0.7);
        } else if (nerve[i] > 0) nerve[i] = Math.max(0, nerve[i] - dt * 0.25);
        if (r > T.brim) { const up = slope2 * gx + slope3 * gz; if (up > -0.6) sp *= Math.max(0.05, 1 - (r - T.brim) / 5); }
        const w = sin(now * (1.7 + seed[i] * 2.1) + seed[i] * 40) * 0.42; sx = (gx - gz * w) * sp; sz = (gz + gx * w) * sp;
        if (li > 0.25) {                                                       // in the beam: away from it, to whichever side is nearer to them
          const lx = LX[cell], lz = LZ[cell], ll = Math.sqrt(lx * lx + lz * lz) + 1e-5, ux = lx / ll, uz = lz / ll, side = seed[i] < 0.5 ? -1 : 1, q = Math.min(1, li * 0.8) * (0.55 + 0.45 * Math.min(1, heat[i] * 2)) * (0.75 + 0.5 * seed[i]);
          sx += (ux * T.flee * 0.75 - uz * side * T.flee * 0.8 - sx) * q; sz += (uz * T.flee * 0.75 + ux * side * T.flee * 0.8 - sz) * q; drive *= 1 + q;
          const p = Math.min(2.2, li) * B.push * dt; vx[i] += ux * p; vz[i] += uz * p;
          if (hard && li > 0.35 && timer[i] > 0.35) { const J = (spin - B.throwFrom + 0.8) * B.throw * Math.min(1, li) * (0.6 + 0.8 * seed[i]); if (J > 3.2) { vx[i] += (ux * 0.75 - uz * sgn * 0.7) * J; vz[i] += (uz * 0.75 + ux * sgn * 0.7) * J; vy[i] = J * B.throwUp * (0.55 + 0.5 * seed[i]); state[i] = FLUNG; timer[i] = 0; continue; } }
        }
        vx[i] += (sx - vx[i]) * drive - slope2 * T.weight * dt; vz[i] += (sz - vz[i]) * drive - slope3 * T.weight * dt;
        const q = r > 0.8 ? kThick : 0; vx[i] += ((F[k0 + 4] * w0 + F[k1 + 4] * w1 + F[k2 + 4] * w2 + F[k3 + 4] * w3) - vx[i]) * q; vz[i] += ((F[k0 + 5] * w0 + F[k1 + 5] * w1 + F[k2 + 5] * w2 + F[k3 + 5] * w3) - vz[i]) * q;
        // up onto the others, down when there is nothing below
        const gap = h - y[i]; if (gap > 0) { const t = Math.min(4.2, gap * 9); if (vy[i] < t) vy[i] += (t - vy[i]) * 0.35; } else vy[i] -= 20 * dt; y[i] += vy[i] * dt; if (y[i] <= h && vy[i] < 0 && gap > -0.12) { y[i] = Math.max(h - 0.1, y[i]); vy[i] = 0; } if (y[i] < 0) { y[i] = 0; vy[i] = 0; }
        const fast = vx[i] * gx + vz[i] * gz, ahead = -(slope2 * gx + slope3 * gz); if (ahead > 0.8 && (fast > 0.6 || slope2 * slope2 + slope3 * slope3 > 5)) top[i] = Math.max(0, top[i] - dt * T.spill); else top[i] = Math.min(1, top[i] + dt * (0.10 + 0.22 * seed[i]));
        const v2 = vx[i] * vx[i] + vz[i] * vz[i]; if (r > T.pack[0] && v2 < T.packSpeed * T.packSpeed) { if (li < 0.8) rime[i] = Math.min(1, rime[i] + dt / T.packTime * smooth(T.pack[0], T.pack[1], r)); } else if (r < T.pack[0] * 0.7) rime[i] = Math.max(0, rime[i] - dt / T.unpackTime); if (rime[i] > 0.5) white++;
      } else if (st === COIL) {
        vx[i] *= 0.8; vz[i] *= 0.8; nerve[i] = 1; if (y[i] > h) y[i] = Math.max(h, y[i] - 4 * dt);
        if (timer[i] > P.coil) { const tx = inX + you.vx * P.time * 0.5 - x[i], tz = inZ + you.vz * P.time * 0.5 - z[i]; vx[i] = tx / P.time; vz[i] = tz / P.time; const sp = Math.sqrt(vx[i] * vx[i] + vz[i] * vz[i]), m = sp > 13 ? 13 / sp : 1; vx[i] *= m; vz[i] *= m; vy[i] = 20 * P.time * 0.5 + 0.9 / P.time * 0.5; state[i] = LEAP; timer[i] = 0; emit('leap', x[i], z[i], 0, 0); }
      } else if (st === LEAP) {
        vy[i] -= 20 * dt; y[i] += vy[i] * dt; if (y[i] <= 0) { y[i] = 0; vy[i] = 0; vx[i] *= 0.3; vz[i] *= 0.3; state[i] = RUN; nerve[i] = 0.2; timer[i] = 0; }
        else if (d2 < 0.55 && y[i] < 1.7 && you.out <= 0 && !you.dashing) { you.steal(P.steal); state[i] = CRACK; heat[i] = 1; timer[i] = S.delay; emit('bite', x[i], z[i], vx[i], vz[i]); }
      } else if (st === FLUNG) {
        vy[i] -= 19 * dt; y[i] += vy[i] * dt; if (y[i] <= h) { y[i] = h; if (vy[i] < -3.5) { vy[i] *= -0.32; vx[i] *= 0.6; vz[i] *= 0.6; } else { vy[i] = 0; vx[i] *= 0.4; vz[i] *= 0.4; state[i] = RUN; timer[i] = 0; } } rime[i] = Math.max(0, rime[i] - dt * 2);
      } else { vx[i] *= 0.86; vz[i] *= 0.86; }
      x[i] += vx[i] * dt; z[i] += vz[i] * dt;
      // the way it faces turns after the way it moves
      const v2 = vx[i] * vx[i] + vz[i] * vz[i]; if (st === COIL || st === RUN && d2 < 20 && v2 < 4) { const l = Math.sqrt(d2) + 1e-4; fx[i] += (dx / l - fx[i]) * 0.16; fz[i] += (dz / l - fz[i]) * 0.16; } else if (v2 > 0.3 && st !== FLUNG) { const l = 1 / Math.sqrt(v2), k = 0.2; fx[i] += (vx[i] * l - fx[i]) * k; fz[i] += (vz[i] * l - fz[i]) * k; }
      const fl = fx[i] * fx[i] + fz[i] * fz[i]; if (fl > 1e-4) { const q = 1 / Math.sqrt(fl); fx[i] *= q; fz[i] *= q; } else { fx[i] = 1; fz[i] = 0; }
      gait[i] += (Math.sqrt(v2) * 0.62 + (st === FLUNG ? 3 : 0.25)) * dt; if (gait[i] > 64) gait[i] -= 64;
      if (d2 < L.reach * L.reach * 1.6 && y[i] < 1.5 && st === RUN) touching++;
    }
    b.white = white; b.near = near; b.touching = touching; b.press = press;
  }
  const cellOf2 = (x, z) => { let a = ((x + HALF) / CELL) | 0, d = ((z + HALF) / CELL) | 0; if (a < 1) a = 1; else if (a > G - 2) a = G - 2; if (d < 1) d = 1; else if (d > G - 2) d = G - 2; return d * G + a; };
  function touch(dt, tick, you) {                                                              // bodies don't stand in each other
    const { x, y, z, vx, vz, state, size, n } = b, R0 = T.radius * 2, soft = 0.46, m = cells.length, odd = tick & 1, hx = you.x, hz = you.z;
    for (let q = 0; q < m; q++) { const c = cells[q], s = start[c], e = start[c + 1]; if (s === e) continue; if ((c + (c >> 8) & 1) === odd) { const dx = (c & 255) * CELL - HALF - hx, dz = (c >> 8) * CELL - HALF - hz; if (dx * dx + dz * dz > 2025) continue; } const e1 = start[c + 2], s2 = start[c + G - 1], e2 = start[c + G + 2];
      for (let i = s; i < e; i++) { let xi = x[i], zi = z[i], vxi = vx[i], vzi = vz[i]; const yi = y[i], ri = size[i] * 0.5, hi = state[i] === CRACK ? 0.2 : 1;
        for (let part = 0; part < 2; part++) for (let j = part ? s2 : i + 1, k = part ? e2 : e1; j < k; j++) {
          const dx = x[j] - xi; if (dx > 0.82 || dx < -0.82) continue; const dz = z[j] - zi; if (dz > 0.82 || dz < -0.82) continue; const dy = y[j] - yi; if (dy > 0.5 || dy < -0.5) continue;
          const R = R0 * (ri + size[j] * 0.5) * (1 - (dy < 0 ? -dy : dy) * 0.9), d2 = dx * dx + dz * dz; if (d2 >= R * R || d2 < 1e-9) continue; const d = Math.sqrt(d2), p = (R - d) * soft * 0.5 / d, X = dx * p, Z = dz * p; xi -= X; zi -= Z; x[j] += X; z[j] += Z;
          vxi -= X * 6; vzi -= Z * 6; vx[j] += X * 6; vz[j] += Z * 6; }
        x[i] = xi; z[i] = zi; vx[i] = vxi; vz[i] = vzi; } }
  }
  function walls(you) {
    const N = b.n, { x, y, z, vx, vy, vz, state, timer, size, heat } = b, sdf = ground.sdf, reach = ground.reach + 7, yr = TUNE.you.radius;
    for (let i = 0; i < N; i++) {
      if (!(x[i] * 0 + z[i] * 0 + y[i] * 0 === 0)) { state[i] = GONE; x[i] = z[i] = y[i] = 0; continue; }
      const r = T.radius * size[i], u = (x[i] + HALF) / SC - 0.5, v = (z[i] + HALF) / SC - 0.5, a = u | 0, d = v | 0;
      if (a < 1 || d < 1 || a > SG - 3 || d > SG - 3) { state[i] = GONE; continue; }
      const p = u - a, q = v - d, k = d * SG + a, s0 = sdf[k], s1 = sdf[k + 1], s2 = sdf[k + SG], s3 = sdf[k + SG + 1], w = (s0 * (1 - p) + s1 * p) * (1 - q) + (s2 * (1 - p) + s3 * p) * q;
      if (w < r) { let nx = (s1 - s0) * (1 - q) + (s3 - s2) * q, nz = (s2 - s0) * (1 - p) + (s3 - s1) * p; const l = Math.sqrt(nx * nx + nz * nz); if (l < 1e-5) { const n = normal(x[i], z[i]); nx = n[0]; nz = n[1]; } else { nx /= l; nz /= l; }
        const m = Math.min(0.5, r - w); x[i] += nx * m; z[i] += nz * m; const into = -(vx[i] * nx + vz[i] * nz); if (into > 0) { if (state[i] === FLUNG && into > S.wallSpeed) { state[i] = CRACK; heat[i] = 1; timer[i] = S.delay; b.slammed++; emit('slam', x[i], z[i], nx, nz, y[i]); } vx[i] += nx * into * 1.05; vz[i] += nz * into * 1.05; if (into > 2 && state[i] === RUN) vy[i] = Math.max(vy[i], into * T.splash * (0.6 + b.seed[i])); } }
      const dx = x[i] - you.x, dz = z[i] - you.z, d2 = dx * dx + dz * dz, R = yr + r * 0.8; if (d2 < R * R && y[i] < 1.6 && state[i] !== LEAP) { const l = Math.sqrt(d2) + 1e-5, m = (R - l) * 0.7 / l; x[i] += dx * m; z[i] += dz * m; vx[i] += dx * m * 9; vz[i] += dz * m * 9; }
      const e = x[i] * x[i] + z[i] * z[i]; if (e > reach * reach) { const m = reach / Math.sqrt(e); x[i] *= m; z[i] *= m; }
    }
  }
  const around = (cx, cz, r, fn) => { const c0 = cellOf2(cx - r, cz - r), c1 = cellOf2(cx + r, cz + r), a0 = c0 % G, a1 = c1 % G, d0 = (c0 / G) | 0, d1 = (c1 / G) | 0, { x, z, state } = b, r2 = r * r; for (let d = d0; d <= d1; d++) for (let i = start[d * G + a0], e = start[d * G + a1 + 1]; i < e; i++) { if (state[i] === GONE) continue; const dx = x[i] - cx, dz = z[i] - cz, q = dx * dx + dz * dz; if (q < r2) fn(i, dx, dz, q); } };
  function burst(dt) {                                                               // burnt through: it goes to pieces and passes its heat on. In black water that dies out; in packed white ice it runs
    const N = b.n, { x, y, z, vx, vy, vz, state, timer, heat, rime } = b; let gone = 0;
    for (let i = 0; i < N; i++) if (state[i] === CRACK && timer[i] >= S.delay) {
      state[i] = GONE; gone++; const xi = x[i], zi = z[i], w = rime[i]; emit('burst', xi, zi, vx[i], vz[i], y[i], w);
      const yi = y[i]; let near = 0; around(xi, zi, S.reach, j => { if (state[j] !== CRACK && y[j] - yi < 0.8 && yi - y[j] < 0.8) near++; }); const f = near > S.share ? S.share / near : 1;
      around(xi, zi, S.reach, (j, dx, dz, d2) => { if (state[j] === CRACK || j === i || y[j] - yi >= 0.8 || yi - y[j] >= 0.8) return; heat[j] += (S.black + (S.white - S.black) * rime[j] * (0.1 + 0.9 * w)) * f; const l = Math.sqrt(d2) + 0.05, k = S.kick * (1 - 0.6 * rime[j]) * (1 - l / (S.reach + 0.1)); vx[j] += dx / l * k; vz[j] += dz / l * k; vy[j] += k * 0.5; });
    }
    b.shattered += gone;
  }
  function add(cx, cz, vx, vz) { if (b.n >= MAX) return -1; const i = b.n++; b.x[i] = b.px[i] = cx; b.z[i] = b.pz[i] = cz; b.y[i] = b.py[i] = 0; b.vx[i] = vx; b.vz[i] = vz; b.vy[i] = 0; const l = Math.sqrt(vx * vx + vz * vz) || 1; b.fx[i] = vx / l; b.fz[i] = vz / l; b.heat[i] = b.rime[i] = b.timer[i] = b.nerve[i] = b.lit[i] = 0; const s = dice.next(); b.seed[i] = s; b.size[i] = T.size[0] + (T.size[1] - T.size[0]) * dice.next(); b.top[i] = dice.next(); b.gait[i] = dice.next() * 8; b.state[i] = RUN; return i; }
  const blast = (cx, cz, r, kick, heatIn, up = 0.5) => around(cx, cz, r, (i, dx, dz, d2) => { const l = Math.sqrt(d2) + 0.05, k = (1 - l / r) * 0.75 + 0.25, p = kick * k * (0.7 + 0.6 * b.seed[i]) * (1 - 0.8 * b.rime[i]); if (b.state[i] === CRACK) return; b.vx[i] += dx / l * p; b.vz[i] += dz / l * p; b.vy[i] += p * up; b.heat[i] += heatIn * k * (0.5 + 1.6 * b.rime[i]); b.nerve[i] = 0; if (p > 3) { b.state[i] = FLUNG; b.timer[i] = 0; } });
  return { b, start, count, rho, high, U, flowX, flowZ, lineCost, findWay, sort, crowd, move, touch, walls, burst, add, around, blast, names };
}
