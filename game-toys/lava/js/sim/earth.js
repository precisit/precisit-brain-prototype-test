// The earth. A field of columns, .25 m apart. Each column holds whole grains (4096 to a metre): rock that nobody moves, firm ground as it has always lain, and loose earth on top.
// Grains are only ever handed from one column to another, as whole numbers, so the amount is the same to the last grain.
import { TUNE } from './tuning.js'; import { clamp, rnd, hash } from './num.js'; import { fill } from './land.js';
export const N = 1024, C = .25, G = 4096, TS = 16, TN = N / TS;
const T = TUNE.earth, NN = N * N;
export class Earth {
  constructor(H) { this.H = H || new Int32Array(NN); // the heights may lie in memory that others share (fluid.js)
    for (const k of ['rock', 'firm', 'loose', 'H0', 'pale', 'red', 'turned']) this[k] = new Int32Array(NN);   // pale, red: how many of the loose grains are pumice and deep red earth; the rest is black ash
    this.pack = new Uint8Array(NN); this.mov = new Uint8Array(NN); this.rough = new Uint8Array(NN);                  // packed by tracks; still sliding; how rough the ground stands here
    this.a1 = new Uint16Array(NN); this.a2 = new Uint16Array(NN); this.b1 = new Uint16Array(NN);                    // where the pale layer begins and ends, and a thin second one, below the first surface
    this.wall = new Uint8Array(NN); this.wallLow = new Int32Array(NN); this.wallTop = 0; this.wallCells = []; // the blade, as a wall that grains don't cross
    this.fx = new Float32Array(NN); this.fz = new Float32Array(NN);                                                  // how the surface moves (m/s): for the eye only
    this.awake = new Uint8Array(TN * TN); this.changed = new Int32Array(TN * TN).fill(1); this.list = []; this.tick = 1; this.air = 0; this.frozen = this.lockedPale = this.lockedRed = 0;
    this.events = []; this.slid = 0; }
  build() { fill(N, C, (i, x, z, y, deep, a, b, c) => { const h = Math.round(y * G), d = Math.round(Math.max(0, deep) * G); this.H[i] = this.H0[i] = h; this.firm[i] = d; this.rock[i] = h - d; this.rough[i] = Math.floor(rnd(x >> 2, z >> 2, 71) * 110 + rnd(x, z, 73) * 145); this.a1[i] = a * G; this.a2[i] = b * G; this.b1[i] = c * G; });
    this.start = { rock: this.rock.slice(), firm: this.firm.slice(), H0: this.H0.slice() }; return this; }
  // As it was before anybody came
  reset() { this.tick = 1; const s = this.start; this.rock.set(s.rock); this.firm.set(s.firm); this.H0.set(s.H0); this.H.set(s.H0); for (const k of ['loose', 'pale', 'red', 'turned', 'pack', 'mov', 'wall', 'fx', 'fz', 'awake']) this[k].fill(0); this.wallCells.length = 0; this.changed.fill(this.tick); this.air = 0; this.frozen = this.lockedPale = this.lockedRed = 0; this.events.length = 0; }
  // All grains of earth (without what flies through the air just now, and without rock that came as lava)
  amount() { let s = -this.frozen, p = this.lockedPale, r = this.lockedRed; for (let i = 0; i < NN; i++) { s += this.rock[i] + this.firm[i] + this.loose[i]; p += this.pale[i]; r += this.red[i]; } return { all: s, pale: p, red: r }; }
  // Height at a place in metres, evenly between the columns
  at(x, z) { x = clamp(x / C, 0, N - 1.001); z = clamp(z / C, 0, N - 1.001); const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = j * N + i, H = this.H; return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v) / G; }
  // The ground a blade can rest on: earth lying loose on top doesn't count, unless tracks have packed it
  floor(x, z) { const i = clamp(Math.round(z / C), 1, N - 2) * N + clamp(Math.round(x / C), 1, N - 2); return (this.H[i] - (this.pack[i] > 60 ? 0 : this.loose[i])) / G; }
  wake(i) { const x = i & (N - 1), z = i >> 10, t = (z >> 4) * TN + (x >> 4); this.awake[t] = 40; this.changed[t] = this.tick; const a = x & 15, b = z & 15; if (a === 0 && x) this.awake[t - 1] ||= 40; else if (a === 15 && x < N - 1) this.awake[t + 1] ||= 40; if (b === 0 && z) this.awake[t - TN] ||= 40; else if (b === 15 && z < N - 1) this.awake[t + TN] ||= 40; }
  // Firm ground becomes loose: its grains get the colour of the layer they lay in
  loosen(i, n) { if (n > this.firm[i]) n = this.firm[i]; if (n <= 0) return 0; const top = this.H0[i] - (this.rock[i] + this.firm[i]), low = top + n, over = (a, b) => Math.max(0, Math.min(low, b) - Math.max(top, a)), a2 = this.a2[i], b1 = this.b1[i], b2 = b1 + 900;
    this.pale[i] += over(this.a1[i], a2) + over(b1, b2); this.red[i] += over(a2, b1) + over(b2, 1e9); this.firm[i] -= n; this.loose[i] += n; this.pack[i] = 0; this.turned[i] = this.tick; return n; }
  // Hands n loose grains from column i to column j, colours in proportion
  give(i, j, n) { const L = this.loose[i]; if (n >= L) n = L; if (n <= 0) return 0; const p = Math.round(this.pale[i] * n / L), r = Math.min(n - p, Math.round(this.red[i] * n / L)); const r2 = Math.min(r, this.red[i]);
    this.loose[i] = L - n; this.loose[j] += n; this.H[i] -= n; this.H[j] += n; this.pale[i] -= p; this.pale[j] += p; this.red[i] -= r2; this.red[j] += r2; if (n > 60) { this.pack[i] = 0; this.pack[j] = 0; this.turned[j] = this.tick; } return n; }
  // Loose earth runs down until it lies at rest. One step; the direction of reading changes so that nothing leans one way.
  // near: only the pieces of ground round the blade, where much is moved at once and needs more steps to find its rest
  relax(pass, near) { const { H, loose, firm, mov, wall, wallLow, pack, rough, awake, fx, fz } = this, sx = pass & 1 ? -1 : 1, sz = pass & 2 ? -1 : 1, stand = T.standsAt * C * G, rest = T.restsAt * C * G, packed = T.packedStandsAt * C * G, cliff = T.cliff * G, most = T.slideDepth * G, part = T.slideAmount, flood = 2.2 * G, DX = [1, 0, -1, 0, 1, -1, -1, 1], DZ = [0, 1, 0, -1, 1, 1, -1, -1], ex = new Float64Array(8), R2 = 1.4142135623730951; let slid = 0;
    const tiles = []; if (near) { const cx = Math.floor(near.x / C / TS), cz = Math.floor(near.z / C / TS); for (let z = Math.max(0, cz - 2); z <= Math.min(TN - 1, cz + 2); z++) for (let x = Math.max(0, cx - 2); x <= Math.min(TN - 1, cx + 2); x++) if (awake[z * TN + x] > 30) tiles.push(z * TN + x); } else for (let t = 0; t < TN * TN; t++) if (awake[t]) tiles.push(t); if (sz < 0) tiles.reverse();
    for (const t of tiles) { let any = 0; const tx = (t % TN) * TS, tz = Math.floor(t / TN) * TS, x0 = Math.max(1, tx), x1 = Math.min(N - 2, tx + 15), z0 = Math.max(1, tz), z1 = Math.min(N - 2, tz + 15);
      for (let zz = z0; zz <= z1; zz++) { const z = sz > 0 ? zz : z1 + z0 - zz; for (let xx = x0; xx <= x1; xx++) { const x = sx > 0 ? xx : x1 + x0 - xx, i = z * N + x, h = H[i], L = loose[i];
          // the lowest neighbour says whether anything can happen at all
          const low = Math.min(H[i + 1], H[i - 1], H[i + N], H[i - N], H[i + N + 1], H[i + N - 1], H[i - N + 1], H[i - N - 1]); const m = mov[i];
          if (L > 0) { if (h - low <= rest * .9) { if (m) mov[i] = m - 1; continue; } }
          else { if (firm[i] <= 0 || h - low < cliff * .8) { if (m) mov[i] = m - 1; continue; } }
          const ro = rough[i] / 255;
          if (L < 200 && firm[i] > 0) { const d = h - Math.min(H[i + 1], H[i - 1], H[i + N], H[i - N]), limit = cliff * (.72 + ro * .75) * (m ? .72 : 1); if (d > limit && !wall[i]) { const n = this.loosen(i, Math.floor((d - limit * .35) * .55)); if (n > 0) { this.wake(i); any = 1; mov[i] = 14; for (let k = 0; k < 4; k++) { const j = i + DX[k] + DZ[k] * N; if (mov[j] < 10) mov[j] = 10; } if (n > G * .16) this.events.push(1, x * C, h / G, z * C, n / G); } } if (loose[i] <= 0) continue; }
          const slope = pack[i] > 60 ? packed : (m ? rest : stand) * (.93 + .14 * ro); let sum = 0, top = 0; const w = wall[i];
          for (let k = 0; k < 8; k++) { const j = i + DX[k] + DZ[k] * N; let a = h, b = H[j]; if (w + wall[j] === 3) { const lo = w === 2 ? wallLow[i] : wallLow[j]; if (a > this.wallTop) b = Math.max(b, this.wallTop); else a = Math.min(a, lo); }
            let e = a - b - (k < 4 ? slope : slope * R2); if (e <= 0) { ex[k] = 0; continue; } if (k > 3) e *= .7; ex[k] = e; sum += e; if (e > top) top = e; }
          if (top < 6) { if (m) mov[i] = m - 1; continue; }
          const total = Math.min(loose[i], top * (top > G * .5 ? .46 : part) + 2, most + top * top / flood) / sum; let vx = 0, vz = 0;
          for (let k = 0; k < 8; k++) if (ex[k] > 0) { const n = Math.floor(ex[k] * total); if (n <= 0) continue; const j = i + DX[k] + DZ[k] * N; this.give(i, j, n); slid += n; vx += DX[k] * n; vz += DZ[k] * n; mov[j] = 8; this.wake(j); }
          mov[i] = 8; any = 1; const v = 5 / most; fx[i] += (vx * v - fx[i]) * .3; fz[i] += (vz * v - fz[i]) * .3; } }
      if (any) { awake[t] = 40; this.changed[t] = this.tick; } else if (!near) awake[t]--; }
    this.slid += slid / (G * 16); return slid; }
  // After a slide has stopped its surface stops too (eye only)
  calm() { const { awake, fx, fz } = this; for (let t = 0; t < TN * TN; t++) if (awake[t]) { const tx = (t % TN) * TS, tz = Math.floor(t / TN) * TS; for (let z = tz; z < tz + TS; z++) for (let i = z * N + tx, e = i + TS; i < e; i++) { fx[i] *= .86; fz[i] *= .86; } if (awake[t] > 1) this.changed[t] = this.tick; } }
  // A fingerprint of everything that counts
  print() { let h = 2166136261; for (const k of ['rock', 'firm', 'loose', 'pale', 'red', 'mov']) { const a = this[k]; for (let i = 0; i < NN; i++) h = Math.imul(h ^ a[i], 16777619); } return h >>> 0; }
}
// Takes n loose grains from a column and sends them through the air as one lump: they are counted on the way and lie where they fall (see World.fly)
export function toss(E, packets, i, n, vx, vy, vz) { const L = E.loose[i]; if (n > L) n = L; if (n <= 0) return; const p = Math.round(E.pale[i] * n / L), r = Math.min(n - p, E.red[i], Math.round(E.red[i] * n / L)), y = E.H[i] / G; E.loose[i] -= n; E.H[i] -= n; E.pale[i] -= p; E.red[i] -= r; E.mov[i] = 10; E.turned[i] = E.tick; E.wake(i); packets.push({ x: (i & (N - 1)) * C, y, z: (i >> 10) * C, vx, vy, vz, n, p, r, id: hash(E.tick, i, packets.length) & 65535, t: 0 }); }
