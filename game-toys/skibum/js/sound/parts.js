// Small parts that every voice is built from: chance, filters, grains, struck metal, single sounds.
// Everything works on blocks of N samples with plain local numbers inside the loops: that is what makes it cheap enough for eight people on a laptop.
const { sin, cos, tan, exp, pow, min, max, PI } = Math; export const TAU = PI * 2, N = 32; // N = samples between two looks at the controls. The loops say 32: a plain number is quicker than a name from another file
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, dB = v => pow(10, v / 20), block = () => new Float32Array(N);
let z = 22222; export const seed = s => { z = (s | 0) || 1; }, W = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return z * 4.656612873e-10; }, R = () => W() * .5 + .5; // white -1..1, chance 0..1
export function white(o) { let s = z; for (let n = 0; n < 32; n++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; o[n] = s * 4.656612873e-10; } z = s; return o; }

export class SVF { constructor() { this.a = this.b = 0; this.g = this.k = this.d = .1; }                                    // one filter, three outputs. bp is 1 at its peak
  set(f, q, sr) { const g = this.g = tan(PI * min(f, sr * .45) / sr), k = this.k = 1 / q; this.d = 1 / (1 + g * (g + k)); return this; }
  low(x, o) { const { g, k, d } = this, gk = g + k; let a = this.a, b = this.b; for (let n = 0; n < 32; n++) { const h = (x[n] - gk * a - b) * d, v = g * h, bp = v + a, w = g * bp, lp = w + b; a = bp + v; b = lp + w; o[n] = lp; } this.a = a; this.b = b; return o; }
  band(x, o) { const { g, k, d } = this, gk = g + k; let a = this.a, b = this.b; for (let n = 0; n < 32; n++) { const h = (x[n] - gk * a - b) * d, v = g * h, bp = v + a, w = g * bp, lp = w + b; a = bp + v; b = lp + w; o[n] = bp * k; } this.a = a; this.b = b; return o; }
  high(x, o) { const { g, k, d } = this, gk = g + k; let a = this.a, b = this.b; for (let n = 0; n < 32; n++) { const h = (x[n] - gk * a - b) * d, v = g * h, bp = v + a, w = g * bp, lp = w + b; a = bp + v; b = lp + w; o[n] = h; } this.a = a; this.b = b; return o; }
  mix(x, o, l, m, h_) { const { g, k, d } = this, gk = g + k; let a = this.a, b = this.b; m *= k; for (let n = 0; n < 32; n++) { const h = (x[n] - gk * a - b) * d, v = g * h, bp = v + a, w = g * bp, lp = w + b; a = bp + v; b = lp + w; o[n] = lp * l + bp * m + h * h_; } this.a = a; this.b = b; return o; } }
// several filters in one go, for the places where it counts
export const rest = f => { const e = f.a * f.a + f.b * f.b; if (e < 1e-13) { f.a = f.b = 0; return true; } return false; };
// o += two bands after each other, level from g by dg
export function twice(f1, f2, x, o, g, dg) { const g1 = f1.g, d1 = f1.d, q1 = g1 + f1.k, k1 = f1.k, g2 = f2.g, d2 = f2.d, q2 = g2 + f2.k, k2 = f2.k; let a = f1.a, b = f1.b, c = f2.a, e = f2.b; for (let n = 0; n < 32; n++) { const h = (x[n] - q1 * a - b) * d1, v = g1 * h, y = v + a, w = g1 * y; a = y + v; b += w + w; const h2 = (y * k1 - q2 * c - e) * d2, v2 = g2 * h2, y2 = v2 + c, w2 = g2 * y2; c = y2 + v2; e += w2 + w2; g += dg; o[n] += y2 * k2 * g; } f1.a = a; f1.b = b; f2.a = c; f2.b = e; }
// x = x * dry + band 1 * g + band 2 * m, both hearing the same x
export function colour(f1, f2, x, dry, g, dg, m, dm) { const g1 = f1.g, d1 = f1.d, q1 = g1 + f1.k, k1 = f1.k, g2 = f2.g, d2 = f2.d, q2 = g2 + f2.k, k2 = f2.k; let a = f1.a, b = f1.b, c = f2.a, e = f2.b; for (let n = 0; n < 32; n++) { const s = x[n], v = g1 * (s - q1 * a - b) * d1, y = v + a, w = g1 * y, v2 = g2 * (s - q2 * c - e) * d2, y2 = v2 + c, w2 = g2 * y2; a = y + v; b += w + w; c = y2 + v2; e += w2 + w2; g += dg; m += dm; x[n] = s * dry + y * k1 * g + y2 * k2 * m; } f1.a = a; f1.b = b; f2.a = c; f2.b = e; }
// high-pass, then low-pass
export function between(f1, f2, x) { const g1 = f1.g, d1 = f1.d, q1 = g1 + f1.k, g2 = f2.g, d2 = f2.d, q2 = g2 + f2.k; let a = f1.a, b = f1.b, c = f2.a, e = f2.b; for (let n = 0; n < 32; n++) { const h = (x[n] - q1 * a - b) * d1, v = g1 * h, y = v + a, w = g1 * y; a = y + v; b += w + w; const v2 = g2 * (h - q2 * c - e) * d2, y2 = v2 + c, w2 = g2 * y2, lp = w2 + e; c = y2 + v2; e = lp + w2; x[n] = lp; } f1.a = a; f1.b = b; f2.a = c; f2.b = e; }
// pressure at the ear: a low band, its overtones through a second one. x -> o = low * p + overtones * q
export function pressure(f1, f2, x, o, g, dg, p, q) { const g1 = f1.g, d1 = f1.d, q1 = g1 + f1.k, k1 = f1.k * 1.9, g2 = f2.g, d2 = f2.d, q2 = g2 + f2.k, k2 = f2.k * q; let a = f1.a, b = f1.b, c = f2.a, e = f2.b; for (let n = 0; n < 32; n++) { const v = g1 * (x[n] - q1 * a - b) * d1, y = v + a, w = g1 * y; a = y + v; b += w + w; g += dg; const lo = y * k1 * g; let t = lo * 2.4; t = t > 3 ? 3 : t < -3 ? -3 : t; const s = t * t; t = t * (27 + s) / (27 + 9 * s); const v2 = g2 * (t - q2 * c - e) * d2, y2 = v2 + c, w2 = g2 * y2; c = y2 + v2; e += w2 + w2; o[n] = lo * p + y2 * k2; } f1.a = a; f1.b = b; f2.a = c; f2.b = e; }
export class Drift { constructor(sr, hz) { this.v = this.t = 0; this.hz = hz; this.sr = sr; }                                     // a slow wandering number, about -1..1
  step(n, rate = 1) { const h = this.hz * rate * n / this.sr; if (R() < h) this.t = W() * 1.3; this.v += (this.t - this.v) * min(1, h * 2.2); return this.v; } }

let NOTHING = null;
// Plays a texture in small overlapping pieces from random places, so that it never comes round again.
export class Grains {
  constructor(sr, bank, name, len) { this.bank = bank; this.name = name; this.len = len; this.sr = sr; this.a = { x:null, p:0, u:0, d:1 }; this.b = { x:null, p:0, u:.5, d:1 }; this.rate = 48000 / sr; this.pick(this.a); this.pick(this.b); this.b.u = .5; this.b.d = this.a.d; }
  // a recording that hasn't arrived yet is silence; the next piece picked after it has come plays it, so nothing jumps
  pick(v) { const x = v.x = this.bank[this.name] || (NOTHING ||= new Float32Array(480000)); v.p = R() * (x.length - 3 * 48000 * this.len - 8); if (v.d === 1) v.d = 1 / (this.sr * this.len * (.8 + .4 * R())); v.u = 0; }
  // o += the texture at speed r, its level going from g by dg a sample
  add(o, r, g, dg) { r *= this.rate; this.one(this.a, o, r, g, dg); this.one(this.b, o, r, g, dg); }
  one(v, o, r, g, dg) {
    if (v.u + v.d * N >= 1) { this.pick(v); v.u = 0; } const x = v.x, p = v.p, u = v.u, e = u + v.d * N, w = u * (1 - u) * 4, q = e * (1 - e) * 4, a1 = q * (1.09 - .09 * q) * (g + dg * N); let a = w * (1.09 - .09 * w) * g; const da = (a1 - a) / N;
    for (let n = 0; n < 32; n++) { const t = p + r * n, i = t | 0, s = x[i]; o[n] += (s + (x[i + 1] - s) * (t - i)) * a; a += da; } v.p = p + r * N; v.u = e; }
}

// The metal and wood of a ski: a handful of tones that ring for a few hundredths of a second when struck.
export class Struck {
  constructor(sr, tones) { this.m = tones.map(([f, t, g]) => { const r = exp(-1 / (sr * t)), w = TAU * f / sr; return { r, w, b:2 * r * cos(w), c:-r * r, g0:g, g:g * sin(w), y:0, z:0 }; }); this.live = 0; }
  hit(x) { for (const m of this.m) { const r = R(), w = m.w * (1 + .11 * W()); m.b = 2 * m.r * cos(w); m.g = m.g0 * sin(w); m.y += x * (1.9 * r * r + .08); } this.live = 1; }
  add(o, k) { if (!this.live) return; let e = 0; for (const m of this.m) { const b = m.b, c = m.c, g = m.g * k; let y1 = m.y, y2 = m.z; for (let n = 0; n < 32; n++) { const y = b * y1 + c * y2; y2 = y1; y1 = y; o[n] += y * g; } m.y = y1; m.z = y2; e += y1 * y1 + y2 * y2; } if (e < 1e-12) { this.live = 0; for (const m of this.m) m.y = m.z = 0; } } }

// Single sounds. A small stock of players, never more, so an hour sounds like the first minute.
const X = block(), E = block();
export class Hits {
  constructor(sr, bank, many = 36) { this.sr = sr; this.bank = bank; this.v = Array.from({ length:many }, () => ({ on:false, tones:[{}, {}, {}].map(() => ({ w:0, w1:0, s:0, c:1, i:0, k:0, g:0, kn:0 })), n:{ on:false, f0:0, f1:0, q:1, k:0, g:0, a:0, d:0, low:false }, f:new SVF(), f2:new SVF() })); }
  free(level) { let best = this.v[0]; for (const v of this.v) { if (!v.on) return v; if (v.level * (1 - v.t / v.dur) < best.level * (1 - best.t / best.dur)) best = v; } return best.level * (1 - best.t / best.dur) < level ? best : null; }
  // tones: [from Hz, to Hz, seconds, level] · noise: [Hz, sharpness, seconds, level, attack, Hz at the end, low?] · clip: a recording by name, played at `rate`
  add({ at = 0, pan = 0, pan1 = pan, send = .15, tones = [], noise = null, clip = null, rate = 1, gain = 1, lp = 0, dur = 0 }) {
    const v = this.free(gain); if (!v) return; const sr = this.sr; v.on = true; v.t = -at; v.pan = clamp(pan, -1, 1); v.pan1 = clamp(pan1, -1, 1); v.send = send; v.level = gain; v.nt = tones.length; let long = 0;
    tones.forEach(([f0, f1, d, g], i) => { const o = v.tones[i]; o.w = TAU * f0 / sr; o.w1 = TAU * f1 / sr; o.kn = 1 - exp(-N / (sr * d * .35)); o.k = exp(-1 / (sr * d)); o.g = g * gain; o.c = 1; o.i = 0; long = max(long, d * 7); });
    const q = v.n; q.on = !!noise; if (noise) { q.f0 = noise[0]; q.q = noise[1]; q.d = noise[2]; q.k = exp(-1 / (sr * noise[2])); q.g = noise[3] * gain; q.a = 1 / (sr * max(.0006, noise[4] || .001)); q.f1 = noise[5] || noise[0]; q.low = !!noise[6]; long = max(long, noise[2] * 7 + (noise[4] || 0)); } v.e = 0; v.up = true; v.f.a = v.f.b = v.f2.a = v.f2.b = 0; v.lp = lp;
    v.x = clip && this.bank[clip] || null; v.p = 0; v.r = rate * 48000 / sr; v.cg = gain; if (lp) v.f2.set(lp, .6, sr); v.dur = dur || max(long, v.x ? v.x.length / 48000 / rate : 0);
  }
  tick(L, Rr, send) { for (const v of this.v) if (v.on) this.play(v, L, Rr, send); }
  play(v, L, Rr, send) {
    const sr = this.sr; if (v.t + N / sr < 0) { v.t += N / sr; return; } const from = v.t < 0 ? min(N, Math.ceil(-v.t * sr)) : 0; X.fill(0);
    for (let i = 0; i < v.nt; i++) { const o = v.tones[i]; o.w += (o.w1 - o.w) * o.kn; const cw = cos(o.w), sw = sin(o.w), k = o.k; let c = o.c, s = o.i, g = o.g; for (let n = from; n < 32; n++) { const q = c * cw - s * sw; s = s * cw + c * sw; c = q; g *= k; X[n] += s * g; } const fix = 1.5 - .5 * (c * c + s * s); o.c = c * fix; o.i = s * fix; o.g = g; }
    const q = v.n; if (q.on) { v.f.set(lerp(q.f0, q.f1, min(1, max(0, v.t) / (q.d * 2.5))), q.q, sr); white(E); q.low ? v.f.low(E, E) : v.f.band(E, E); let e = v.e, up = v.up; const { a, k, g } = q; for (let n = from; n < 32; n++) { if (up) { e += a; if (e >= 1) { e = 1; up = false; } } else e *= k; X[n] += E[n] * e * g; } v.e = e; v.up = up; }
    if (v.x) { const x = v.x, end = x.length - 2, r = v.r, g = v.cg; let p = v.p; for (let n = from; n < 32 && p < end; n++) { const i = p | 0; X[n] += (x[i] + (x[i + 1] - x[i]) * (p - i)) * g; p += r; } v.p = p; }
    if (v.lp) v.f2.low(X, X); const u = clamp(v.t / v.dur, 0, 1), a = (lerp(v.pan, v.pan1, u) + 1) * PI / 4, l = cos(a) * 1.25, r = sin(a) * 1.25, sd = v.send; for (let n = 0; n < 32; n++) { const x = X[n]; L[n] += x * l; Rr[n] += x * r; send[n] += x * sd; }
    v.t += N / sr; if (v.t > v.dur) v.on = false;
  }
}
