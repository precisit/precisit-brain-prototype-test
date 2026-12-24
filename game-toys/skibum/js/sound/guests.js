// Friends, heard from where they are. Each has one voice for both skis (nobody hears two feet at five metres), made of the same snow as your own, and it travels to you:
// quieter and duller with the distance, later by the speed of sound, and so a little higher when they come and lower when they go. The nearest are heard in every detail, the others simpler.
import { SOUND, P, IX, GEO, GX, MATES } from './tuning.js'; import { RECIPES } from './recipes.js'; import { TAU, N, clamp, lerp, ease, W, R, white, block, SVF, Drift, Grains, Hits } from './parts.js';
const { sin, cos, exp, pow, abs, min, max, PI } = Math, AIR = 343, LINE = 1 << 15, NIL = () => {}; // LINE: room for 0.68 s, over 200 m
const X = block(), T1 = block(), w1 = block(), ON = RECIPES(IX, R), HEARD = new Set(['edge', 'bite', 'slip', 'pop', 'takeoff', 'land', 'lump', 'crash', 'tumble', 'up', 'brush', 'pole', 'sign']);

class Guest {
  constructor(sr, bank, i, all) {
    this.sr = sr; this.i = i; this.all = all; this.p = new Float32Array(P.length); this.t = new Float32Array(P.length); this.g = new Float32Array(GEO.length); this.h = new Float32Array(GEO.length); const S = () => new SVF();
    this.ca = new Grains(sr, bank, 'carve', .24); this.sk = new Grains(sr, bank, 'skid', .26); this.ic = new Grains(sr, bank, 'ice', .22); this.gl = new Grains(sr, bank, 'glide', .30);
    this.f = { body:S(), zip:S(), pow:S(), bite:S(), tear:S(), air:S(), low:S() }; this.a = { ca:0, sk:0, ic:0, gl:0, zip:0, pow:0, low:0, tear:0, rush:0 }; this.u = { ...this.a }; this.q = { ...this.a }; this.grit = new Drift(sr, 8); this.gv = 0; this.puff = new Drift(sr, 4);
    this.line = new Float32Array(LINE); this.w = 0; this.d = 0; this.ph = 0; this.re = 0; this.bi = 0; this.bt = 9; this.la = this.lb = this.lc = this.ld = 0; this.here = 0; this.want = 0; this.full = 0; this.gl_ = this.gr_ = 0; this.heard = 0; this.asleep = true; this.cut = true; this.itd = 0;
    // what the recipes of recipes.js expect of a skier: their hits go through the air first, the rest is not for others' ears
    this.skis = [0, 1].map(() => ({ hit:0, newEdge:q => { this.bi = max(this.bi, q * (1 - .85 * this.p[IX.powder])); this.bt = 0; } })); this.song = { turn:NIL }; this.cloth = { move:0 }; this.duck = 0; this.place = { horns:{ push:NIL } }; this.hits = { add:o => this.far(o) };
  }
  get m() { return this.all.m; }
  come() { if (!this.want) { this.want = 1; this.cut = true; } } go() { this.want = 0; }
  // a single sound of theirs, as it reaches you. carry > 1: meant to be heard far away
  far(o, carry = 1) {
    const g = this.h, d = g[GX.dist], at = SOUND.friendsAt * 1.5 * carry, a = min(.85, at / (at * .6 + d)) * (this.all.level || 1), wide = 1.2 / (1.2 + d * .4), pan = clamp(g[GX.pan] + (o.pan || 0) * wide * .6, -1, 1), dull = 17000 / (1 + d / (26 * carry)) * (1 - .5 * g[GX.rear]); if ((o.gain ?? 1) * a < 6e-4) return;
    this.all.hits.add({ ...o, at:(o.at || 0) + d / AIR, gain:(o.gain ?? 1) * a, pan, pan1:o.pan1 === undefined ? pan : clamp(g[GX.pan] + o.pan1 * wide * .6, -1, 1), send:min(1.6, (o.send ?? .15) * (1 + d / 18)), lp:dull > 14000 ? o.lp || 0 : min(o.lp || 1e9, dull) });
  }
  lump(a) { this.far({ send:.25, gain:a * this.m.chop * (.35 + .65 * min(1, this.p[IX.speed] / 16)), tones:[[118 + 40 * R(), 58, .05, .42], [265 + 60 * R(), 150, .024, .26]], noise:[620 + 700 * R(), .6, .034, .55, .003] }); }
  // floor: what your own ride drowns anyway is not made
  tick(L, Rr, send, floor) {
    const sr = this.sr, p = this.p, t = this.t, g = this.g, h = this.h, u = this.u, a = this.a, f = this.f, m = this.m;
    // somebody who leaps from place to place (again from the top) is faded out first, moved, and faded in there
    if (this.cut) { if (this.here < .003) { this.cut = false; p.set(t); g.set(h); this.d = clamp(h[GX.dist] / AIR * sr, 0, LINE - 900); this.line.fill(0); this.bi = 0; this.la = this.lb = this.lc = this.ld = 0; } }
    const goal = this.cut ? 0 : this.want, k = 1 - exp(-N / (sr * .014)), kg = 1 - exp(-N / (sr * .030)); for (let i = 0; i < p.length; i++) p[i] += (t[i] - p[i]) * k; for (let i = 0; i < g.length; i++) g[i] += (h[i] - g[i]) * kg;
    const h0 = this.here; this.here += (goal - h0) * (1 - exp(-N / (sr * (this.cut ? .006 : goal > h0 ? .12 : .09)))); if (this.here < 1e-4 && !goal) { this.here = 0; if (!this.cut) return; }
    this.full += (h[GX.full] - this.full) * (1 - exp(-N / (sr * .15))); const full = this.full < .004 ? 0 : this.full;
    const v = p[IX.speed], vn = v / 30, ice = p[IX.ice], soft = p[IX.powder], chop = p[IX.chop], groom = p[IX.groom], firm = 1 - soft, on = max(p[IX.on0], p[IX.on1]), ca = p[IX.carve0] + p[IX.carve1], sk = p[IX.skid0] + p[IX.skid1], gl = p[IX.glide0] + p[IX.glide1], edge = max(p[IX.edge0], p[IX.edge1]), load = max(p[IX.load0], p[IX.load1]), lim = p[IX.limit], dist = g[GX.dist], rear = g[GX.rear], gr = this.grit.step(N, .6 + vn), pf = this.puff.step(N, .6 + vn), lev = m.friends * g[GX.gain];
    u.ca = ca * (1.0 * groom + .62 * chop + .22 * ice + .07 * soft) * m.carve * (1 + .10 * gr); u.sk = (sk * (1.0 * groom + chop + .5 * ice + .22 * soft) + p[IX.spray] * .30 * firm) * m.skid * (1 + .20 * gr); u.ic = (sk * .62 + ca * .85) * 2.0 * ice * m.ice * (1 + .3 * gr); u.pow = on * soft * (ca + sk + gl) * 1.5 * m.powder * (1 + .45 * pf); u.low = sk * firm * m.skid;
    u.gl = full * gl * 2.6 * (.62 * groom + .5 * chop + .2 * ice + .1 * soft) * m.glide; u.zip = full * ca * groom * m.zip * .62 * ease(40, 130, p[IX.hz]) * p[IX.clean]; u.tear = full * lim * lim * (ca + .05) * on * firm * m.limit * 2.2; u.rush = m.rushBy * (g[GX.near] * g[GX.near] * pow(g[GX.rush] / 12, 1.4) * .55 + g[GX.near] * pow(v / 28, 2) * .10);
    const loudest = (u.ca + u.sk + u.ic + u.gl + u.pow + u.zip + u.low + u.tear + u.rush + a.ca + a.sk + a.ic + a.gl + a.pow + a.zip + a.low + a.tear + a.rush + this.bi) * lev; const S = 1e-5, heard0 = this.heard; this.heard += ((loudest > floor * (heard0 > .5 ? .7 : 1) ? 1 : 0) - heard0) * .012; if (this.heard < .004 && heard0 >= this.heard) { this.heard = 0; if (!this.asleep) { this.asleep = true; this.line.fill(0); this.la = this.lb = this.lc = this.ld = 0; } Object.assign(a, u); this.d = clamp(dist / AIR * sr, 0, LINE - 900); this.itd = 0; this.gl_ = this.gr_ = 0; return; } this.asleep = false; const sound = true;
    // through the air
    const target = clamp(dist / AIR * sr, 0, LINE - 900), d0 = this.d; this.d += clamp((target - d0) * (1 - exp(-N / (sr * .05))), -.14 * N, .14 * N); const it0 = this.itd; this.itd = g[GX.pan] * 17 * full;
    const pan = clamp(g[GX.pan], -1, 1), l1 = lev * (pan > 0 ? 1 - .74 * pan : 1) * (1 - .22 * rear), r1 = lev * (pan < 0 ? 1 + .74 * pan : 1) * (1 - .22 * rear), l0 = this.gl_, r0 = this.gr_; this.gl_ = l1; this.gr_ = r1; const dl = (l1 - l0) / N, dr = (r1 - r0) / N;
    const cut = c => 1 - exp(-TAU * min(c, 19000) / sr), dull = 21000 / (1 + dist / 24) * (1 - .62 * rear), kl = cut(dull * (pan > 0 ? 1 - .72 * pan * full : 1)), kr = cut(dull * (pan < 0 ? 1 + .72 * pan * full : 1)), line = this.line, w = this.w, M = LINE - 1;
    const rate = .80 + .36 * min(1.3, vn), rate2 = .66 + .025 * p[IX.slide]; const q = this.q; q.ca = (u.ca - a.ca) / N; q.sk = (u.sk - a.sk) / N; q.ic = (u.ic - a.ic) / N; q.gl = (u.gl - a.gl) / N; q.zip = (u.zip - a.zip) / N; q.pow = (u.pow - a.pow) / N; q.low = (u.low - a.low) / N; q.tear = (u.tear - a.tear) / N; q.rush = (u.rush - a.rush) / N; const useCa = u.ca + a.ca > S, useSk = u.sk + a.sk > S, useIc = u.ic + a.ic > S, useGl = u.gl + a.gl > S, useZip = u.zip + a.zip > S, usePow = u.pow + a.pow > S, useLow = u.low + a.low > S, useTear = u.tear + a.tear > S, useRush = u.rush + a.rush > S;
    if (sound) { f.body.set(350 + 170 * vn + 90 * load, .75, sr); if (usePow) f.pow.set(160 + 330 * vn + 70 * pf, .85, sr); if (useLow) f.low.set(150 + 9 * p[IX.slide], .9, sr); if (useZip) f.zip.set(2300 + 3600 * vn + 900 * edge, .8, sr); if (useTear) f.tear.set(1650 + 2500 * lim * lim + 500 * ice, 3.2, sr); if (useRush) f.air.set(330 + 26 * g[GX.rush] + 9 * v, .5, sr); }
    const here0 = h0, dh = (this.here - h0) / N, dhe = (this.heard - heard0) / N; X.fill(0); if (sound) {
      const bo = (.30 + .85 * load) * .75, hz = p[IX.hz] / sr, rk = exp(-1 / (sr * min(.0011, .30 / max(60, p[IX.hz])))), g1 = exp((.18 + .16 * min(1, sk * 3) + .24 * ice) * firm * 1.9 * W()) - 1; white(w1);
      if (useCa) this.ca.add(X, rate, a.ca, q.ca);
      if (useZip) { f.zip.mix(w1, T1, 0, 1, .25); let { ph, re } = this, z = a.zip, c = a.ca; for (let n = 0; n < 32; n++) { z += q.zip; c += q.ca; ph += hz; if (ph >= 1) { ph -= 1; re += .55 + .9 * R(); } re *= rk; const zz = re * z; X[n] = X[n] * (1 + 2.4 * zz / (.12 + c + z)) + T1[n] * zz * .55; } this.ph = ph; this.re = re; }
      if (this.bi > 1e-4) { f.bite.set(1700 + 4700 * min(1, this.bt / .075) + 500 * edge, .9, sr).band(w1, T1); const bd = exp(-1 / (sr * .08)), k = m.bite * (.25 + .95 * min(1, vn * 1.3)) * .55; let b = this.bi, bt = this.bt; for (let n = 0; n < 32; n++) { bt += 1 / sr; X[n] += T1[n] * b * min(1, bt / .012) * k; b *= bd; } this.bi = b; this.bt = bt; }
      if (useGl) this.gl.add(X, rate, a.gl, q.gl); if (useSk) this.sk.add(X, rate2, a.sk, q.sk); if (useIc) this.ic.add(X, rate2 * 1.22, a.ic, q.ic); { let v = this.gv; const d = (g1 - v) / N; for (let n = 0; n < 32; n++) { v += d; X[n] *= 1 + v; } this.gv = v; } f.body.band(X, T1); for (let n = 0; n < 32; n++) X[n] = X[n] * .95 + T1[n] * bo;
      if (useLow) { f.low.band(w1, T1); let g = a.low; for (let n = 0; n < 32; n++) { g += q.low; X[n] += T1[n] * g * .288; } } if (useTear) { f.tear.band(w1, T1); let g = a.tear; for (let n = 0; n < 32; n++) { g += q.tear; X[n] += T1[n] * g * .34; } } if (usePow) { for (let n = 0; n < 32; n++) T1[n] = w1[n] * 1.3; f.pow.mix(T1, T1, .85, .55, 0); let g = a.pow; for (let n = 0; n < 32; n++) { g += q.pow; X[n] += T1[n] * g; } }
      if (useRush) { f.air.mix(w1, T1, .8, 1, 0); let g = a.rush; for (let n = 0; n < 32; n++) { g += q.rush; X[n] += T1[n] * g; } } }
    // written into the line, read again where the sound has got to by now: once for each ear
    for (let n = 0; n < 32; n++) line[(w + n) & M] = X[n]; const back = LINE - 1, rl = d0 + (it0 > 0 ? it0 : 0), rl1 = this.d + (this.itd > 0 ? this.itd : 0), rr = d0 - (it0 < 0 ? it0 : 0), rr1 = this.d - (this.itd < 0 ? this.itd : 0); let { la, lb, lc, ld } = this;
    if (!full && !it0) { // the simple ones come out of one point: one reading does for both ears
      for (let n = 0; n < 32; n++) { const pl = w + n - rl - (rl1 - rl) * (n + 1) / N + back, il = pl | 0, fl = pl - il, xl = line[il & M] * (1 - fl) + line[(il + 1) & M] * fl; la += (xl - la) * kl; lb += (la - lb) * kl; const y = lb * (here0 + dh * (n + 1)) * (heard0 + dhe * (n + 1)), yl = y * (l0 + dl * (n + 1)), yr = y * (r0 + dr * (n + 1)); L[n] += yl; Rr[n] += yr; send[n] += (yl + yr) * .7; } lc = la; ld = lb;
    } else for (let n = 0; n < 32; n++) { const u = (n + 1) / N, pl = w + n - rl - (rl1 - rl) * u + back, pr = w + n - rr - (rr1 - rr) * u + back, il = pl | 0, ir = pr | 0, fl = pl - il, fr = pr - ir, xl = line[il & M] * (1 - fl) + line[(il + 1) & M] * fl, xr = line[ir & M] * (1 - fr) + line[(ir + 1) & M] * fr;
      la += (xl - la) * kl; lb += (la - lb) * kl; lc += (xr - lc) * kr; ld += (lc - ld) * kr; const e = (here0 + dh * (n + 1)) * (heard0 + dhe * (n + 1)), yl = lb * (l0 + dl * (n + 1)) * e, yr = ld * (r0 + dr * (n + 1)) * e; L[n] += yl; Rr[n] += yr; send[n] += (yl + yr) * .7; }
    this.la = la; this.lb = lb; this.lc = lc; this.ld = ld; this.w = (w + N) & M; a.ca = u.ca; a.sk = u.sk; a.ic = u.ic; a.gl = u.gl; a.zip = u.zip; a.pow = u.pow; a.low = u.low; a.tear = u.tear; a.rush = u.rush;
  }
}

// Whistles: through the fingers, over the whole mountain. [s after the last one, from Hz, to Hz, seconds, level], times the pitch each friend has for their own.
const PITCH = [1760, 1976, 1480, 2349, 1319, 2637, 1175, 1568].map(f => f / 1760), CALL = {
  text:[[0, 1660, 1760, .11, .5]],                                        // somebody says something: one soft note
  wow:[[.16, 1500, 2300, .13, .8], [.02, 2300, 2640, .24, .9]],           // up, and up again; and poles clapped together over the head
  follow:[[0, 1320, 1400, .12, .8], [.05, 1760, 1980, .30, 1]],           // low, high: come
  wait:[[0, 1980, 1900, .24, .9], [0, 1900, 1180, .42, .8]],              // long, and falling
  race:[[.62, 2640, 2700, .13, 1]],                                       // three taps with the pole, then off
};
class Whistle {
  constructor(sr) { this.sr = sr; this.on = false; this.f = new SVF(); this.lp = new SVF(); }
  play(notes, k, level, pan, lp, send, at) { let t = at; this.notes = notes.map(([wait, a, b, len, g]) => { const n = { t:t + wait, a:a * k, b:b * k, len, g }; t += wait + len; return n; }); this.end = t + .1; Object.assign(this, { on:true, t:0, ph:0, vib:0, e:0, level, l:pan > 0 ? 1 - .7 * pan : 1, r:pan < 0 ? 1 + .7 * pan : 1, send, hz:notes[0][1] * k }); this.f.a = this.f.b = this.lp.a = this.lp.b = 0; this.lp.set(min(12000, lp), .6, this.sr); }
  tick(L, Rr, send) { const sr = this.sr, up = 1 - pow(1 - .0022, N), off = pow(.9990, N), sw = 1 - pow(.99, N); this.t += N / sr; let q = null; for (const x of this.notes) if (this.t >= x.t && this.t < x.t + x.len) q = x;
    const e0 = this.e, h0 = this.hz; if (q) { const u = (this.t - q.t) / q.len, f = q.a + (q.b - q.a) * u * u * (3 - 2 * u); this.hz += (f - h0) * sw; this.e += (q.g - e0) * up; } else this.e *= off; this.vib += TAU * 5.6 * N / sr; const k = TAU * (1 + .004 * sin(this.vib)) / sr; this.f.set(this.hz, 7, sr).band(white(w1), T1);
    let ph = this.ph; for (let n = 0; n < 32; n++) { const u = (n + 1) / N; ph += k * (h0 + (this.hz - h0) * u); X[n] = (sin(ph) + .06 * sin(ph * 2) + T1[n] * .55) * (e0 + (this.e - e0) * u) * this.level; } this.ph = ph % TAU; this.lp.low(X, X); const { l, r, send:s } = this; for (let n = 0; n < 32; n++) { L[n] += X[n] * l; Rr[n] += X[n] * r; send[n] += X[n] * s; } if (this.t > this.end + .1) this.on = false; }
}

export class Guests {
  constructor(sr, bank, m) { this.sr = sr; this.bank = bank; this.v = []; this.hits = new Hits(sr, bank, 26); this.m = m; this.level = 1; this.w = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new Whistle(sr)); }
  // f: for every friend their slot, geometry and numbers, one after the other
  set(f) { const n = GEO.length + P.length; for (let o = 0; o + n <= f.length; o += n) { const v = this.v[f[o]]; if (!v) continue; v.h.set(f.subarray(o, o + GEO.length)); v.t.set(f.subarray(o + GEO.length, o + n)); } }
  tell(e) {
    const [i, name, ...a] = e; if (i < 0) return this.own(name, a); if (!(i < MATES)) return; const v = this.v[i] ||= new Guest(this.sr, this.bank, i, this); this.level = this.m.friends;
    if (name === 'come') v.come(); else if (name === 'go') v.go(); else if (name === 'cut') v.cut = true; else if (name === 'sign') this.sign(v, ...a); else if (HEARD.has(name) && v.want && !v.cut) ON[name]?.apply(v, a);
  }
  // somebody comes, goes or calls: heard from where they are, but made to carry
  sign(v, kind, colour = 0) { const d = v.h[GX.dist], m = this.m, add = (o, carry = 5) => v.far({ ...o, gain:(o.gain ?? 1) * m.signs }, carry), rr = (a, b) => a + (b - a) * R();
    if (kind === 'came') { this.note(add, 0, colour, [0, 2], .05); return; }
    if (kind === 'come') { add({ pan:-.4, pan1:.2, send:.3, gain:.17, noise:[3000, .55, .15, .8, .12, 1100] }); add({ at:.05, pan:.3, send:.3, gain:.10, noise:[520, .6, .12, .8, .08, 300] }); this.tap(add, .44, -.3, .13); this.tap(add, .60, .3, .16); this.note(add, .50, colour, [0, 2], .06); return; }
    if (kind === 'go') { for (let i = 0; i < 4; i++) add({ at:.42 * i, pan:i % 2 ? .4 : -.4, send:.3 + .15 * i, gain:.20 * .62 ** i, noise:[2300 - 350 * i, .55, .11, .8, .10, 1000], lp:9000 / (1 + i) }); this.note(add, .30, colour, [2, 0], .06); return; }
    if (kind === 'race') for (let i = 0; i < 3; i++) this.tap(add, .02 + .19 * i, .2, .30); if (kind === 'wow') for (let i = 0; i < 4; i++) this.clap(add, .02 + .115 * i, i % 2 ? .25 : -.25, .26);
    const at = SOUND.friendsAt * 9, near = min(.6, at / (at * .8 + d)); this.whistle(kind, colour, near, v.h[GX.pan], 15000 / (1 + d / 160) * (1 - .3 * v.h[GX.rear]), d / 343, 1 + d / 60); }
  // your own call: the same, from your own mouth and hands
  own(name, [kind]) { if (name !== 'sign') return; const add = o => this.hits.add({ ...o, gain:(o.gain ?? 1) * this.m.signs }); if (kind === 'race') for (let i = 0; i < 3; i++) this.tap(add, .02 + .19 * i, .2, .20); if (kind === 'wow') for (let i = 0; i < 4; i++) this.clap(add, .02 + .115 * i, i % 2 ? .25 : -.25, .17); this.whistle(kind, 0, kind === 'text' ? .3 : .55, 0, 12000, 0, 1); }
  whistle(kind, colour, level, pan, lp, wait, send) { const n = CALL[kind] || CALL.text, k = PITCH[colour & 7], go = (l, pan, lp, at) => { const w = this.w.find(x => !x.on); if (w) w.play(n, k, l * .075 * this.m.signs, clamp(pan, -1, 1), lp, min(1.6, send), at); }; go(level, pan, lp, wait);
    if (kind !== 'text') { go(level * .20, -.7 - .2 * pan, 3000, wait + .74); go(level * .10, .8 - .2 * pan, 2100, wait + 1.42); } } // and the mountain answers, twice
  tap(add, at, pan, g) { add({ at, pan, send:.35, gain:g, tones:[[2150, 2050, .010, .30], [930, 900, .018, .26], [410, 380, .030, .22]], noise:[2600, .7, .012, .5, .0008] }); }
  clap(add, at, pan, g) { const k = .95 + .12 * R(); add({ at, pan, send:.6, gain:g, tones:[[2310 * k, 2300 * k, .060, .30], [3490 * k, 3480 * k, .040, .18], [5230 * k, 5220 * k, .022, .09]], noise:[4200, .8, .005, .3, .0008] }); }
  note(add, at, colour, steps, g) { const f = [587.3, 659.3, 880]; steps.forEach((s, i) => { const w = f[s] * (PITCH[colour & 7] > 1.2 ? 2 : 1); add({ at:at + .16 * i, pan:0, send:.8, gain:g, tones:[[w, w, .34, 1], [w * 2.004, w * 2.004, .10, .18]], dur:1.6 }); }); }
  cut() { for (const w of this.w) w.on = false; for (const v of this.v) if (v) v.cut = true; for (const v of this.hits.v) v.on = false; }
  tick(L, Rr, send, floor = 4e-4) { for (const v of this.v) if (v && (v.want || v.here > 0)) v.tick(L, Rr, send, floor); this.hits.tick(L, Rr, send); for (const w of this.w) if (w.on) w.tick(L, Rr, send); }
}
