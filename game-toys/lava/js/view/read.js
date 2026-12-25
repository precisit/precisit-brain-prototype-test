// The one place where the picture reads what flows. It turns the truth in ../sim (whole grains, docs/CONTRACT-2.md) into what the picture needs, and never writes to it.
// Lava that has become ground keeps its body here: the simulation says "this is rock now, and part of the hill", but for the eye it is the same skin that lay there a moment ago. So we remember how thick it froze.
import { N, G } from '../sim/earth.js'; import { LN, LM, LC } from '../sim/lava.js';
export { LN, LM, LC }; export const TX = LN / 16, TZ = LM / 16; const NN = LN * LM, HILL = LN * LN, q = 1 / G;
export class Reading {
  constructor(world) { this.world = world; this.cold = new Float32Array(NN); this.base = new Int32Array(HILL); this.has = new Uint8Array(NN); this.wetT = new Uint16Array(TX * TZ); this.new_ = new Set(); this.sources = []; this.reset(); }
  reset() { this.cold.fill(0); this.has.fill(0); this.wetT.fill(0); this.new_.clear(); this.last = this.world.earth.tick; this.tick = 0; this.any = false; }
  get night() { return this.world.mountain.night; } get voice() { return this.world.mountain.voice; } get bed() { return this.bed0 ||= this.world.brook.whole.slice(); } get brook() { return this.world.brook.line; } get beds() { return this.world.brook.beds; }
  // After each step of the clock. Every third step the lava is complete: look through the squares that have changed
  step() { const w = this.world; if (w.tick % 3) return; const L = w.lava, { M, K, ground, low, changed } = L, { cold, base, has, wetT: wet } = this, since = this.last; this.last = w.earth.tick; this.tick++;
    for (let t = 0; t < TX * TZ; t++) if (changed[t] > since) { const x0 = (t % TX) * 16, z0 = Math.floor(t / TX) * 16; let n = 0, touched = wet[t] > 0; for (let z = z0; z < z0 + 16; z++) for (let i = z * LN + x0, e = i + 16; i < e; i++) { const d = M[i] + K[i];
          if (i < HILL) { if (d) base[i] = L.earthAt(i); else if (has[i] === 1) { const up = L.earthAt(i) - base[i]; if (up > 0) cold[i] += up * q; } } else cold[i] = (ground[i] - low[i - HILL]) * q;
          has[i] = d ? 1 : cold[i] > .02 ? 2 : 0; if (has[i]) n++; }
        wet[t] = n; if (n || touched) { this.new_.add(t); this.any = true; } }
    // a crack that will open, or gives, has two ends
    const line = w.mountain.below.places[0]; this.crack = line ? w.mountain.below.line(line) : null; this.ends = null; if (this.crack?.length > 1) { let far = -1; for (const a of this.crack) for (const b of this.crack) { const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; if (d > far) { far = d; this.ends = [a[0], a[1], b[0], b[1]]; } } }
    this.sources = L.sources.map(s => s.kind === 'fissure' && this.ends ? { ...s, x: this.ends[0], z: this.ends[1], x2: this.ends[2], z2: this.ends[3], lift: .3 } : s); }
  // is a square of 4 m of the ground wholly under lava, cold or hot? (64 spots)
  covers(t) { const x0 = (t & 63) * 8, z0 = (t >> 6) * 8, { has } = this; for (let z = z0; z < z0 + 8; z++) for (let i = z * LN + x0, e = i + 8; i < e; i++) if (!has[i]) return false; return true; }
  // what a machine feels that stands there
  lavaAt(x, z) { if (x < 1 || z < 1 || x > 255 || z > 415) return null; const i = Math.floor(z / LC) * LN + Math.floor(x / LC), L = this.world.lava, d = L.M[i] + L.K[i]; return d < 80 ? null : [d * q, L.heat[i], (i < HILL ? L.earthAt(i) + d : L.ground[i] + d) * q]; }
  // squares of 8 m that have changed since the last asking
  touched() { const a = [...this.new_].sort((x, y) => x - y); this.new_.clear(); return a; }
  // one spot for the graphics chip. a: height of the surface, how thick, how hot, how thick its skin (1 = rock). b: speed of the skin, how much it tears, how much it bulges
  pack(i, a, b, o) { const L = this.world.lava, d = L.M[i] + L.K[i], c = this.cold[i], t = d * q + c; if (t < .004) { a[o] = 0; a[o + 1] = 0; a[o + 2] = .45; a[o + 3] = 0; b[o] = b[o + 1] = b[o + 2] = b[o + 3] = 0; return; }
    if (d) { a[o] = (i < HILL ? L.earthAt(i) + d : L.ground[i] + d) * q + (i < HILL ? 0 : .06); a[o + 2] = L.heat[i]; a[o + 3] = Math.min(.9, L.K[i] * q); const f = 1.35 * L.free[i], u = L.u, v = L.v, U = (u[i] + u[i - 1]) * .5, V = (v[i] + v[i - LN]) * .5; /* how much it is churned: speeds that differ from spot to spot. Then the skin goes with the lava itself, not calmly on top of it */ let c = (Math.abs(u[i] - u[i - 1]) + Math.abs(v[i] - v[i - LN])) * .34 + (Math.abs(v[i + 1] - v[i - 1]) + Math.abs(u[i + LN] - u[i - LN])) * .12 - .42; c = c < 0 || d < 300 ? 0 : c > 1 ? 1 : c; b[o] = L.vx[i] * f * (1 - c) + U * c; b[o + 1] = L.vz[i] * f * (1 - c) + V * c; b[o + 2] = this.world.water.M[i] > 60 ? -1 : c > .02 ? 1 + 1.6 * c : L.rip[i]; b[o + 3] = L.swell[i]; }
    else { let h; if (i < HILL) { const E = this.world.earth, p = (i >> 9) * 2 * N + (i & 511) * 2; h = L.earthAt(i) - (E.loose[p] + E.loose[p + 1] + E.loose[p + N] + E.loose[p + N + 1] >> 2); } else h = L.ground[i] + .06 * G; a[o] = h * q; a[o + 2] = .45; a[o + 3] = 1; b[o] = b[o + 1] = b[o + 2] = b[o + 3] = 0; } a[o + 1] = t; }
}
