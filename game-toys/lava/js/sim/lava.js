// Lava. Runny while hot; a skin grows on it, carries, wrinkles, tears and thickens; it goes on underneath. All of it stands on the ground the player shapes.
// Whole grains, as the earth: what the mountain gives = what is molten + what is skin + what has become rock + what has left the hill. Grains are only ever handed over.
// The net has spots of half a metre and is longer than the hill: its first 512 rows are the hill (256 m), the rest is the country below with the town and the sea.
// What pictures and sounds may read is listed in docs/CONTRACT-2.md. How it works in words: docs/FLOW-2.md
import { TUNE } from './tuning.js'; import { clamp, smooth, hash, vn } from './num.js'; import { N, C, G, TN } from './earth.js'; import { gully, height } from './land.js'; import { LN, LM, LC, LT, LTN, LTM, TT, NN, HILL } from './fluid.js'; import { Liquid } from './liquid.js';
export { LN, LM, LC, LT, LTN, LTM }; export const HOT = 1000;
const L = TUNE.lava, S = TUNE.skin, TICK = 1 / 60;
export const DT = L.every / 60;

// Where the skin is weak: borders of plates, 0 = a border, 255 = the middle of a plate. It is looked up by where the skin was BORN, so the weak lines travel with it.
// 256 x 256 numbers, .25 m apart, repeating every 64 m
export const WEAK = new Uint8Array(65536);
export function makeWeak(size = S.plate) { const n = Math.max(4, Math.round(64 / size)), cell = 256 / n, X = new Float64Array(n * n), Z = new Float64Array(n * n); for (let k = 0; k < n * n; k++) { X[k] = (k % n + .12 + .76 * hash(k, 1, 7) / 4294967296) * cell; Z[k] = (Math.floor(k / n) + .12 + .76 * hash(k, 2, 7) / 4294967296) * cell; }
  for (let z = 0; z < 256; z++) for (let x = 0; x < 256; x++) { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); let a = 1e9, b = 1e9; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = (cz + v + n) % n * n + (cx + u + n) % n; let dx = Math.abs(X[i] - x), dz = Math.abs(Z[i] - z); if (dx > 128) dx = 256 - dx; if (dz > 128) dz = 256 - dz; const d = Math.sqrt(dx * dx + dz * dz); if (d < a) { b = a; a = d; } else if (d < b) b = d; } WEAK[z * 256 + x] = clamp((b - a) / cell * 420, 0, 255); } }
makeWeak();

// The ground below the hill, the same for everybody
let LOWER = null; const lower = () => { if (LOWER) return LOWER; LOWER = new Int32Array(NN - HILL); const w = 257, h = (LM - LN) / 2 + 2, a = new Float32Array(w * h); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) a[z * w + x] = height(x, z + 256.01); for (let z = LN; z < LM; z++) for (let x = 0; x < LN; x++) { const u = (x + .5) / 2, v = (z - LN + .5) / 2, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, k = j * w + i; LOWER[(z - LN) * LN + x] = Math.round(((a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + w] * (1 - p) + a[k + w + 1] * p) * q) * G); } return LOWER; };

export class Lava extends Liquid {
  constructor(E, vessel) { super(E, vessel, L); const I = () => new Int32Array(NN), F = () => new Float32Array(NN);
    // The truth, in grains (4096 to a metre of height; a spot covers four columns of earth), lies where the compiled steps can reach it: M molten, K skin, W warmth of the molten part (grains x 0..1000),
    // ground, top (its surface), u, v (speeds over the borders, m/s), nu (friction), go (what is left of the push when the stiffness has taken its part, 0..1), hole (here the skin has been opened: steps until it may close)
    this.free = F();                                      // how freely the skin moves (0 = stands still, 1 = floats along)
    // what others read (docs/CONTRACT-2.md)
    this.deep = F(); this.heat = F(); this.crust = F(); this.age = F(); this.vx = F(); this.vz = F(); this.rip = F(); this.swell = F(); this.px = F(); this.pz = F();
    this.q = I(); this.e = I();                           // for the first picture (round one): whole depth, and depth x how hot it looks
    this.tileSum = new Float64Array(TT); this.tileWet = new Int32Array(TT); this.edges = []; this.low = lower(); this.reset(); }
  reset() { this.empty(); for (const a of [this.free, this.deep, this.heat, this.crust, this.age, this.vx, this.vz, this.rip, this.swell, this.px, this.pz, this.q, this.e, this.tileSum, this.tileWet]) a.fill(0); this.ground.set(this.low, HILL); this.changed.fill(this.E.tick); this.frozenLow = this.amount = this.front = this.wet = 0; this.near = 999; this.edges.length = 0; this.stepNo = 0; this.frontCells = []; this.sources = []; this.moments = []; this.awake = false; this.power = 0; this.chill = 1; this.left = [0, 0, 0]; this.sea = this.boil = 0; }
  say(what, x, z, strength) { if (this.moments.length < 200) this.moments.push({ what, x, z, strength }); }
  // metres of lava, skin included, at a place on the hill
  depth(x, z) { const i = Math.floor(z / LC) * LN + Math.floor(x / LC); return i >= 0 && i < NN ? (this.M[i] + this.K[i]) / G : 0; }
  // height of whatever is on top, in grains
  surface(i) { return i < HILL ? this.earthAt(i) + this.M[i] + this.K[i] : this.ground[i] + this.M[i] + this.K[i]; }
  earthAt(i) { if (i >= HILL) return this.ground[i]; const H = this.E.H, a = (i >> 9) * 2 * N + (i & 511) * 2; return (H[a] + H[a + 1] + H[a + N] + H[a + N + 1]) >> 2; }
  // New lava at a spot: n grains, straight from the mountain
  pour(i, n, warmth = HOT) { if (!this.M[i] && !this.K[i]) this.fresh(i); this.M[i] += n; this.W[i] += n * warmth; this.given += n; const t = (i >> 13) * LTN + ((i & 511) >> 4); this.on[t] = 1; this.calm[t] = 0; }
  // A spot that lava reaches for the first time. It takes over what its neighbour is like
  fresh(j, from = -1) { const { M, K, top } = this; if (from < 0) { let best = -1e9; for (const o of [j + 1, j - 1, j + LN, j - LN]) if ((this.nu[o] > 0) && M[o] && top[o] > best) { best = top[o]; from = o; } } const own = from < 0; this.px[j] = (j & 511) * LC; this.pz[j] = (j >> 9) * LC; this.age[j] = 0; this.rip[j] = 0; this.hole[j] = own ? 0 : this.hole[from] >> 1; this.nu[j] = own ? L.thick : this.nu[from]; this.go[j] = own ? 1 : this.go[from]; this.free[j] = 1; }
  // Every step of the clock: the liquid runs. m: the machine, which pushes it
  flow(m) { const V = this.vessel; if (this.stepNo++ % 3 === 0 || this.relist) this.lists(); const n = this.send(); V.run.level(this.at, n, LN, 0); V.run.speedLava(this.at, n, TICK, LC, L.drawsAlong, L.fastest, L.bed, S.holds, S.sleeps); const f = m ? this.shove(m, TICK) : null; this.closed(); this.settle(n, V.run.moveLava(this.at, n, TICK, LC)); this.count(); if (this.lumps.length) this.fly(TICK); return f; }
  // Is this dry spot the top of a wall (or the lip of a hollow), seen from where the lava stands? Over a crest it never just runs: it swells above it, held by its skin, and has to break (breaks.js). fluid.c asks the same question
  crest(o, d) { const f = o + 2 * d, b = o - 5 * d; if (f < 0 || f >= NN || b < 0 || b >= NN) return false; const g = this.earthAt(o); return this.earthAt(f) < g - .12 * G && this.earthAt(b) < g - .5 * G; }
  // how much leaves the hill by each of the three roads, in cubic metres: [west, town, east]
  count() { const { u2, v2 } = this, r = (LN - 1) * LN, n = new Int32Array(v2.buffer, v2.byteOffset, NN), any = this.was; for (let t = 31 * LTN; t < 32 * LTN; t++) if (any[t]) for (let x = (t & 31) * 16, e = x + 16; x < e; x++) if (n[r + x] > 0) this.left[x < 180 ? 0 : x < 362 ? 1 : 2] += n[r + x] * LC * LC / G; }
  // Every third step: the skin rides along on what runs under it, a little faster than the middle, unless it stands still
  ride() { this.over(this.u, 1); this.over(this.v, LN); }
  over(U, d) { const { M, K, W, free, px, pz, age, run } = this, by = DT / LC * 1.2; for (const t of run) { const x0 = Math.max(1, (t % LTN) * LT), x1 = Math.min(LN - 2, (t % LTN) * LT + 15), z0 = Math.max(1, Math.floor(t / LTN) * LT), z1 = Math.min(LM - 2, Math.floor(t / LTN) * LT + 15);
      for (let z = z0; z <= z1; z++) for (let i = z * LN + x0, e = z * LN + x1; i <= e; i++) { const f = U[i]; if (f < .004 && f > -.004) continue; const s = f > 0 ? i : i + d, o = f > 0 ? i + d : i; if (!M[s] || !M[o]) continue; let a = (f > 0 ? f : -f) * by * free[s]; if (a < .002) continue; if (a > .6) a = .6; const k = K[s] * a | 0; if (k) { K[s] -= k; if (K[o] > 80 + 1.5 * K[s]) { M[o] += k; W[o] += k * 700; } else K[o] += k; } a *= free[o]; px[o] += (px[s] - px[o]) * a; pz[o] += (pz[s] - pz[o]) * a; age[o] += (age[s] - age[o]) * a; } } }
  // 3. The skin: heat leaves, it thickens, stops, tears, sinks, and what is cold through and through becomes ground
  third(m, night) { const { M, K, W, E, u: U, v: V, nu, go, free, top, hole, deep, heat, crust, age, vx, vz, rip, px, pz, q, e: old, ground, on, calm, changed, list, swell } = this, tick = E.tick, no = Math.floor(this.stepNo / 3), edges = this.edges, fr = this.frontCells;
    const mx = m.x + m.fx * 6, mz = m.z + m.fz * 6, covers = S.covers * G, grow0 = S.grows * S.grows * G * G / 2, drags = S.drags / G, tears = S.tearsAt, warmth = L.warmth * HOT, holeDown = 1, chill = this.chill, stiff = 1 + (chill - 1) * .8; let near = 1e9, front = 0, sum = 0, wet = 0, sea = 0, seaX = 0, seaZ = 0, ripped = no % 5 ? 1 : 0; edges.length = 0; if (no % 8 === 0) fr.length = 0;
    for (const t of list) { if (!on[t]) continue; const c = t % LTN, r = Math.floor(t / LTN), full = calm[t] < 24 ? ((c + r + no) & 1) === 0 : ((c + r * 5 + no) & 7) === 0, dt = (calm[t] < 24 ? 2 : 8) * DT; if (calm[t] < 200) calm[t]++; if (!full && this.tileSum[t]) { sum += this.tileSum[t]; wet += this.tileWet[t]; const b = Math.min(LM, r * LT + 15); if (b * LC > front) front = b * LC; const dx = c * 8 + 4 - mx, dz = r * 8 + 4 - mz, d = dx * dx + dz * dz; if (d < near) near = d; continue; }
      const x0 = Math.max(1, c * LT), x1 = Math.min(LN - 2, c * LT + 15), z0 = Math.max(1, r * LT), z1 = Math.min(LM - 2, r * LT + 15); let any = 0, tsum = 0; const before = wet;
      for (let z = z0; z <= z1; z++) for (let i = z * LN + x0, x = x0; x <= x1; x++, i++) { let n = M[i], k = K[i]; if (!n && !k) { if (q[i]) this.gone(i); continue; }
          if (x < 3 || x > LN - 4 || z > LM - 4) { this.lost += n + k; M[i] = K[i] = W[i] = 0; this.gone(i); continue; }
          if (i >= HILL && ground[i] < -300) { const y = Math.min(n + k, 700 - ground[i]); sea += y; seaX += x * y; seaZ += z * y; if (y >= n + k) { M[i] = K[i] = W[i] = 0; this.gone(i); this.freeze(i, x, z, y); changed[t] = tick; continue; } const a = Math.min(n, y); n -= a; k -= y - a; W[i] = n ? Math.floor(W[i] * (n / (n + a))) : 0; M[i] = n; K[i] = k; this.freeze(i, x, z, y); } // the sea turns it to land
          if (full) {
            const u = (U[i] + U[i - 1]) * .5, v = (V[i] + V[i - LN]) * .5, sp = Math.sqrt(u * u + v * v); vx[i] += (u - vx[i]) * .6; vz[i] += (v - vz[i]) * .6; age[i] += dt; let w = W[i];
            // heat
            const cover = k < covers ? k / covers : 1; w -= (L.openCools * (1 - cover) + L.underCools * cover) * chill * dt * G * HOT; if (w < 0) w = 0; let h = n ? w / n : 0;
            if (h < warmth && n > 0) for (let b = 0; b < 4; b++) { const j = b === 0 ? i + 1 : b === 1 ? i - 1 : b === 2 ? i + LN : i - LN, o = M[j]; if (o > 1200) { const d = W[j] / o - h; if (d > 30) { const y = Math.floor((n < o ? n : o) * d * .16); W[j] -= y; w += y; h = w / n; } } }
            // does the skin tear? It does where it is pulled apart faster than it can bear, first along its weak lines
            const weak = WEAK[(Math.floor(pz[i] * 4) & 255) << 8 | Math.floor(px[i] * 4) & 255]; let ri = rip[i] * .90;
            if (sp > .03 && M[i + 1] && M[i - 1] && M[i + LN] && M[i - LN]) { const a = vx[i + 1] - vx[i - 1], b = vz[i + LN] - vz[i - LN], s = vx[i + LN] - vx[i - LN] + vz[i + 1] - vz[i - 1], rate = Math.sqrt(a * a + b * b + .5 * s * s) + (a + b > 0 ? a + b : 0), bear = tears * (.35 + weak * .0065) * (1 + k / covers * .8);
              if (rate > bear) { const y = Math.min(1, (rate / bear - 1) * .8 + .25); if (y > ri) ri = y; if (!ripped && y > .7 && age[i] > 3) { ripped = 1; this.say('rip', x * LC, z * LC, y); } const back = Math.floor(k * y * .30); if (back > 0) { k -= back; n += back; w += back * (h < 800 ? h : 800) | 0; } if (age[i] > 2.5 && y > .45) { px[i] = x * LC; pz[i] = z * LC; age[i] = 0; } } }
            if (hole[i]) { ri = Math.max(ri, Math.min(1, hole[i] * .02)); hole[i] = hole[i] > holeDown ? hole[i] - holeDown : 0; } rip[i] = ri;
            // it thickens with the root of time, taking from the molten part
            if (n > 0) { const slow = hole[i] ? .15 : 1, want = grow0 * chill / (k + 12) * dt * (.45 + weak * .0033) * slow * (1.35 - h * .00045), y = Math.min(n, want + (Math.imul(i ^ no * 7919, 1274126177) >>> 24) / 256 | 0); if (y) { w -= Math.floor(w * (y / n)); n -= y; k += y; } }
            // does it stand still, or float along?
            const hold = k * drags + .02, a = clamp((sp / hold - .45) * 1.8, 0, 1); free[i] += (a - free[i]) * .35; const still = 1 - free[i];
            h = n ? w / n : 0; const cold = 1 - smooth(L.stiffAt, L.stiffAt + .28, h / HOT); nu[i] = L.thick * stiff * (1 + cold * L.coldThick) * (1 + S.slows * still * cover); { const y = top[i], a = y - Math.min(top[i + 1], top[i - 1]), b = y - Math.min(top[i + LN], top[i - LN]), sl = Math.sqrt((a > 0 ? a * a : 0) + (b > 0 ? b * b : 0)), hold = (L.stand + cold * L.coldStand) * LC * G * G / (n > 500 ? n : 500); go[i] = sl > hold ? 1 - hold / sl : 0; }
            M[i] = n; K[i] = k; W[i] = w;
            if (n < 40 || h < L.rockAt * HOT || (k > n * 2.2 && sp < .01)) { if (this.rock(i, x, z)) any = 1; /* what crumbled may lie in a spot already passed */ if (!M[i]) continue; n = M[i]; k = K[i]; h = W[i] / n; }
            if (sp > 1.4 && n > 900 && (i + no) % 7 === 0) { const o = i + (Math.abs(u) > Math.abs(v) ? (u > 0 ? 1 : -1) : v > 0 ? LN : -LN); if (top[i] - top[o] > .9 * G) this.throw(i, n >> 3, (x + .5) * LC, top[i] / G, (z + .5) * LC, u * 1.1, 1.2 + (WEAK[i & 65535] & 63) / 40, v * 1.1); n = M[i]; } // it splashes where it falls over an edge
            heat[i] = h / HOT; crust[i] = k / G; swell[i] *= .9; if (((i + (i >> 9) * 3 + no) & 7) < 2) { const f = n + k; if (!M[i + 1] || !M[i - 1] || !M[i + LN] || !M[i - LN]) { edges.push(i); if (sp > .05 || k < covers) fr.push(i); } }
          }
          deep[i] = n / G; q[i] = n + k; old[i] = (n + k) * (HOT * heat[i] * (1 - .42 * Math.min(1, k / covers)) + 260 * rip[i]) | 0; any = 1; tsum += n + k; wet++; if (z > front * 2) front = z * LC; if (n + k > 200) { const dx = x * LC - mx, dz = z * LC - mz, d = dx * dx + dz * dz; if (d < near) near = d; } }
      this.tileSum[t] = tsum; this.tileWet[t] = wet - before; on[t] = any; changed[t] = tick; sum += tsum; }
    this.sea += sea * LC * LC / G; this.boil += sea * LC * LC / G; if (sea && no % 6 === 0) { this.say('sea', seaX / sea * LC, seaZ / sea * LC, Math.min(1, this.boil / 6)); this.boil = 0; }
    this.amount = sum * LC * LC / G; this.near = Math.sqrt(near); this.front = front; this.wet = wet; }
  gone(i) { this.deep[i] = this.heat[i] = this.crust[i] = this.age[i] = this.vx[i] = this.vz[i] = this.swell[i] = this.rip[i] = 0; this.q[i] = this.e[i] = this.hole[i] = 0; this.free[i] = 1; }
  // Cold through and through: skin and all become ground, together with the earth under them. At an edge some of it crumbles outwards first, so that no wall of glass is left
  rock(i, x, z) { const { M, K, W, ground, on, calm } = this; let n = M[i] + K[i], spilt = false; for (let b = 0; b < 4; b++) { const j = b === 0 ? i + 1 : b === 1 ? i - 1 : b === 2 ? i + LN : i - LN, drop = ground[i] + n - this.surface(j) - L.rubble * G; if (drop > 0 && n > 400) { const s = Math.floor(Math.min(drop * .4, n * .4)); n -= s; if (!M[j] && !K[j]) this.fresh(j, i); M[j] += s; W[j] += Math.floor(s * HOT * (L.rockAt + .03)); const t = (j >> 13) * LTN + ((j & 511) >> 4); on[t] = 1; calm[t] = 0; spilt = true; } }
    M[i] = K[i] = W[i] = 0; this.gone(i); this.freeze(i, x, z, n); return spilt; }
  freeze(i, x, z, n) { if (n <= 0) return; if (i >= HILL) { this.ground[i] += n; this.frozenLow += n; return; } const E = this.E, a = z * 2 * N + x * 2; for (const j of [a, a + 1, a + N, a + N + 1]) { E.lockedPale += E.pale[j]; E.lockedRed += E.red[j]; E.rock[j] += E.firm[j] + E.loose[j] + n; E.firm[j] = E.loose[j] = E.pale[j] = E.red[j] = 0; E.H[j] += n; E.pack[j] = 0; E.mov[j] = 0; E.turned[j] = E.tick; E.fx[j] = E.fz[j] = 0; E.frozen += n; } const t = (z >> 3) * TN + (x >> 3); E.changed[t] = E.tick; if (E.awake[t] < 5) E.awake[t] = 5; }
  // Everything that has not become ground or left, in grains
  liquid() { let s = this.flying(); for (let i = 0; i < NN; i++) s += this.M[i] + this.K[i]; return s; }
  balance() { return (this.given - this.liquid() - this.lost - this.frozenLow) * 4 - this.E.frozen; } // must be 0
  print(h) { for (const a of [this.M, this.K, this.W]) for (let i = 0; i < NN; i++) h = Math.imul(h ^ a[i], 16777619); return h; }
}
