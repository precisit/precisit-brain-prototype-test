// The sound itself, sample by sample. Plain classes: the same code runs in the audio thread (worklet.js) and, faster than real time, in tools/sound-render.mjs.
// Nothing here is a loop. Snow is made of tiny pieces of real recordings picked at random, of ridges, grains and struck metal; wind and air are made from noise.
import { SOUND, P, IX } from './tuning.js'; import { RECIPES } from './recipes.js'; import { TAU, N, clamp, lerp, ease, dB, seed, W, R, white, block, rest, twice, colour, between, pressure, SVF, Drift, Grains, Struck, Hits } from './parts.js'; import { CHORDS, ROOT, PLAYERS, leadTone } from './tune.js'; import { Guests } from './guests.js';
const { sin, cos, tanh, exp, pow, abs, min, max, PI } = Math;
const SKI = [[318, .030, .50], [705, .024, .55], [1190, .020, .62], [1835, .017, .7], [2640, .014, .62], [3720, .011, .5], [5150, .008, .34]];

// room to work in, shared by all voices: nothing in here outlives one block
const w1 = block(), w2 = block(), T1 = block(), T2 = block(), C = block(), XX = block(), RE = block(), CE = block(), CH = block(), RA = block(), GV = block(), FL = block();
const NAMES = ['gl','ca','sk','ic','body','air','zip','low','root','flut','tear','pow','dust','metal','pan','rasp','chat'];

class Ski {
  constructor(sr, bank, i) {
    this.i = i; this.sr = sr; this.gl = new Grains(sr, bank, 'glide', .30); this.ca = new Grains(sr, bank, 'carve', .24); this.sk = new Grains(sr, bank, 'skid', .26); this.ic = new Grains(sr, bank, 'ice', .22);
    this.metal = new Struck(sr, SKI.map(([f, t, g]) => [f * (i ? 1.043 : 1), t * .5, g])); const S = () => new SVF(); this.f = { body:S(), air:S(), lp:S(), hp:S(), zip:S(), low:S(), root:S(), tear:S(), crk:S(), pow:S(), pow2:S(), bite:S() };
    this.g = Object.fromEntries(NAMES.map(k => [k, 0])); this.t = { ...this.g }; this.d = { ...this.g };
    this.ph = R(); this.re = 0; this.rs = 1; this.cp = R(); this.ce = 0; this.rp = R(); this.hit = 0; this.bite = 0; this.bt = 9; this.bk = 0; this.ba = 0; this.puff = new Drift(sr, 5); this.grit = new Drift(sr, 11); this.wob = new Drift(sr, 3); this.rr = 0; this.slap = 0; this.gn = 0; this.gv = 0; this.gd = 0; this.dl = new Float32Array(64); this.di = 0; this.live = 0; this.burst = 0; this.pb = 0;
  }
  // power 0..1, snow = the four shares
  newEdge(power, p) { this.bite = power * (1 - .85 * p[IX.powder]); this.bt = 0; this.ba = 0; this.bk = power * .9 * (1 - .5 * p[IX.powder]); if (p[IX.ice] > .2) this.metal.hit(power * p[IX.ice] * .5); }
  // What shakes the edge, as curves over this block. Only what is heard is worked out.
  ridges(hz, rk) { let { ph, re, rs } = this; for (let n = 0; n < 32; n++) { ph += hz * rs; if (ph >= 1) { ph -= 1; re += .55 + .9 * R(); rs = .88 + .24 * R(); } re *= rk; RE[n] = re; } this.ph = ph; this.re = re; this.rs = rs; } // corduroy: every ridge the edge meets is a tiny burst, each a little different
  // chatter: the edge skips, some seventeen times a second, bites and skips again. CE = the skip, CH = what it does to the level, FL = flat skis slapping
  skips(chat, dc, flut, df) { const cz = 17.2 / this.sr; let { cp, ce, slap } = this; for (let n = 0; n < 32; n++) { chat += dc; flut += df; cp += cz * (1 + .05 * w1[n]); if (cp >= 1) { cp -= 1; ce = 1; slap = R() * R() * 1.7; this.hit += chat * .5 * R(); } ce *= .9988; CE[n] = ce; CH[n] = 1 - chat * (1 - 1.5 * ce); FL[n] = flut * ce * slap; } this.cp = cp; this.ce = ce; this.slap = slap; }
  rasps(hz, rasp, dr) { let { rp, rr } = this; for (let n = 0; n < 32; n++) { rasp += dr; rp += hz * (1 + .5 * rr); if (rp >= 1) { rp -= 1; rr = W(); } RA[n] = 1 + rasp * (1 - 2 * rp) * (1 + .5 * rr); } this.rp = rp; this.rr = rr * .98; } // a scraping edge sticks and slips
  grits(grd, grh) { let { gn, gv, gd } = this; for (let n = 0; n < 32; n++) { gn += grh; if (gn >= 1) { gn -= 1; gd = (exp(grd * 1.9 * (W() + W() * .6)) - 1 - gv) * grh; } gv += gd; GV[n] = gv; } this.gn = gn; this.gv = gv; this.gd = gd; } // no snow is even: small random steps, thirty to fifty a second
  tick(p, L, Rr, send) {
    const sr = this.sr, i = this.i, f = this.f, t = this.t, g = this.g, d = this.d, v = p[IX.speed], vn = v / 30, on = p[IX.on0 + i], edge = p[IX.edge0 + i], load = p[IX.load0 + i], ice = p[IX.ice], pow_ = p[IX.powder], chop = p[IX.chop], groom = p[IX.groom], lim = p[IX.limit], chat = p[IX.chatter];
    const firm = 1 - pow_, m = this.mix, slide = p[IX.slide], wob = this.wob.step(N), puff = this.puff.step(N, .6 + vn * 1.4), grit = this.grit.step(N, .5 + vn), sk = p[IX.skid0 + i], ca = p[IX.carve0 + i], glide = p[IX.glide0 + i];
    t.gl = glide * 2.7 * (.62 * groom + .5 * chop + .22 * ice + .10 * pow_) * m.glide * (1 + .16 * wob);
    t.ca = ca * (1.0 * groom + .62 * chop + .22 * ice + .07 * pow_) * m.carve * (1 + .10 * grit);
    t.sk = sk * (1.0 * groom + 1.0 * chop + .55 * ice + .22 * pow_) * m.skid * (1 + .20 * grit);
    t.ic = (sk * .62 + ca * .85 * (.55 + .6 * lim)) * 2.2 * ice * m.ice * (1 + .30 * grit);
    const grow = p[IX.grow]; t.body = (.30 + .85 * load + 1.15 * grow) * (1 - .3 * ice) * (1 - .5 * lim); t.root = ca * grow * firm * m.carve * .55 * (1 - .8 * lim); t.air = (.25 + 1.35 * edge) * firm;
    t.zip = ca * groom * m.zip * .58 * ease(40, 130, p[IX.hz]) * (1 - .55 * ease(420, 900, p[IX.hz])) * p[IX.clean];
    t.low = (sk * (.9 * groom + 1.1 * chop + .5 * pow_ + .25 * ice)) * m.skid; t.rasp = .30 + .25 * ice + .1 * chop;
    t.tear = lim * lim * (ca + .05) * on * firm * m.limit * (3.1 + .4 * ice); t.chat = clamp(chat * 1.05, 0, .92) * firm;
    const flow = glide + ca + sk; t.pow = on * pow_ * flow * 1.65 * m.powder * (1 + .45 * puff); t.dust = on * (pow_ * .5 + .2 * chop) * flow * m.powder * (1 + .5 * grit);
    t.flut = on * firm * ease(20, 33, v) * (1 - min(1, edge * 2.2)) * min(1, load * 2.4) * (1 - .35 * p[IX.tuck]); t.metal = ice * m.ice * (.10 + 1.0 * ca + .8 * sk); t.pan = p[IX.pan0 + i] * SOUND.width;
    this.burst = this.burst > 0 ? this.burst - N / sr : R() < (2.2 + 7 * lim) * N / sr ? .05 + .12 * R() : 0;
    const S = 1e-5, useIce = ice > .01 && (t.metal + t.ic + g.ic > S), useGl = t.gl + g.gl > S, useCa = t.ca + g.ca > S, useSk = t.sk + g.sk + t.low + g.low > S, useZip = t.zip + g.zip > S, useTear = t.tear + g.tear > S, usePow = t.pow + g.pow + t.dust + g.dust > S, useBite = this.bite > 1e-4;
    if (!useIce) this.hit = 0; if (!(useIce || useGl || useCa || useSk || useTear || useZip || t.flut > S || usePow || this.bite > 1e-3 || this.live > 1e-6)) { Object.assign(g, t); return; } d.gl = (t.gl - g.gl) / N; d.ca = (t.ca - g.ca) / N; d.sk = (t.sk - g.sk) / N; d.ic = (t.ic - g.ic) / N; d.body = (t.body - g.body) / N; d.air = (t.air - g.air) / N; d.zip = (t.zip - g.zip) / N; d.low = (t.low - g.low) / N; d.root = (t.root - g.root) / N; d.flut = (t.flut - g.flut) / N; d.tear = (t.tear - g.tear) / N; d.pow = (t.pow - g.pow) / N; d.dust = (t.dust - g.dust) / N; d.pan = (t.pan - g.pan) / N; d.rasp = (t.rasp - g.rasp) / N; d.chat = (t.chat - g.chat) / N;
    // tones: faster is brighter, deeper is darker
    const bright = lerp(3000 + 16500 * pow(min(1, vn), .5), 900 + 900 * vn, pow_ * min(1, p[IX.sink] * 6 + .25)); f.lp.set(bright, .62, sr); f.hp.set(lerp(190, 95, min(1, load * .5)) + 90 * ice, .6, sr); f.body.set(330 + 170 * vn + 90 * load + (i ? 26 : 0), .75, sr); f.air.set(5600 + 2600 * vn + 1000 * lim + (i ? 230 : 0), .62, sr); f.crk.set(1500 + 1500 * vn + 900 * ice + 300 * grit, .55, sr);
    const hz = p[IX.hz] * (1 + .012 * wob) * (i ? 1.011 : 1) / sr, rk = exp(-1 / (sr * min(.0011, .30 / max(60, p[IX.hz])))), rate = (.80 + .36 * min(1.3, vn)) * (1 + .03 * wob), rate2 = .66 + .05 * slide * .5, crack = firm * (30 + 330 * min(1.2, vn)) * N / sr, rattle = ice * on * (2 + 1.2 * v + (this.burst > 0 ? 30 + 3 * v : 0)) * N / sr;
    white(w1); const still = t.chat + g.chat + t.flut + g.flut < 1e-4 && !useTear; if (useZip) this.ridges(hz, rk); if (!still) this.skips(g.chat, d.chat, g.flut, d.flut); if (useSk) { if (still) CH.fill(1); this.rasps((24 + 1.9 * slide + 9 * grit) / sr, g.rasp, d.rasp); } else if (still && useIce) CH.fill(1); this.grits((.16 + .16 * min(1, sk * 3) + .26 * ice + .05 * chop) * firm, (30 + 20 * vn) / sr);
    // the edge that holds, with its ridges, and the bite of a new one
    C.fill(0); if (useCa) this.ca.add(C, rate, g.ca, d.ca);
    if (useZip) { f.zip.set(2300 + 3600 * vn + 900 * edge, .8, sr); f.zip.mix(w1, T1, 0, 1, .25); let z = g.zip, c = g.ca; for (let n = 0; n < 32; n++) { z += d.zip; c += d.ca; const zz = RE[n] * z; C[n] = C[n] * (1 + 2.4 * zz / (.12 + c + z)) + T1[n] * zz * .55; } }
    if (useBite) { f.bite.set(1700 + 4700 * min(1, this.bt / .075) * (1 - .3 * ice) + 500 * edge, .9, sr).band(w1, T1); const bd = exp(-1 / (sr * (.085 - .03 * ice))), k = m.bite * (.25 + .95 * min(1, vn * 1.3)) * .55; let b = this.bite, bt = this.bt; for (let n = 0; n < 32; n++) { bt += 1 / sr; C[n] += T1[n] * b * min(1, bt / .012) * k; b *= bd; } this.bite = b; this.bt = bt; }
    T2.fill(0); if (useGl) this.gl.add(T2, rate, g.gl, d.gl); if (still) for (let n = 0; n < 32; n++) XX[n] = T2[n] + C[n]; else { let q = g.flut; for (let n = 0; n < 32; n++) { q += d.flut; XX[n] = T2[n] * (1 + 2.6 * FL[n] - .5 * q) + C[n] * CH[n]; } }
    // snow crystals breaking
    const cr = R() < crack; if (cr || !rest(f.crk)) { T1.fill(0); if (cr) { const h = R(); T1[R() * N | 0] = (R() < .5 ? -1 : 1) * h * h * 2.6 * (g.ca + g.sk * .8); } f.crk.band(T1, T1); for (let n = 0; n < 32; n++) XX[n] = XX[n] * (1 + GV[n]) + T1[n]; } else for (let n = 0; n < 32; n++) XX[n] *= 1 + GV[n];
    if (g.root + g.flut + t.root + t.flut > S) { f.root.set(165 + 55 * vn + 26 * grit, 1.1, sr).band(white(w2), T1); let q = g.root; for (let n = 0; n < 32; n++) { q += d.root; XX[n] += T1[n] * (q * (1 + 1.6 * GV[n]) + (still ? 0 : FL[n] * .22)); } }
    colour(f.body, f.air, XX, .62, g.body * .75, d.body * .75, g.air * .62, d.air * .62);
    if (useTear) { f.tear.set(1650 + 2500 * lim * lim + 260 * wob + (i ? 120 : 0) + 500 * ice, 3.2 + 6 * ice, sr).band(w1, T1); let q = g.tear; for (let n = 0; n < 32; n++) { q += d.tear; XX[n] += T1[n] * (.8 + 1.6 * CE[n]) * q * .34; } }
    if (useSk) { f.low.set(150 + 9 * slide + 40 * wob, .9, sr).band(w1, T1); T2.fill(0); this.sk.add(T2, rate2, g.sk, d.sk); let q = g.low; for (let n = 0; n < 32; n++) { q += d.low; XX[n] += (T2[n] + T1[n] * q * .288) * RA[n] * CH[n] * (1 + 1.3 * GV[n]); } }
    if (useIce) { if (R() < rattle) { const h = R(); this.metal.hit((.08 + .92 * h * h * h) * (R() < .5 ? -.7 : .7)); } if (this.hit > .01) { this.metal.hit(this.hit * .5); this.hit = 0; } T1.fill(0); this.ic.add(T1, rate2 * 1.22, g.ic, d.ic); for (let n = 0; n < 32; n++) XX[n] += T1[n] * CH[n] * (1 + 1.4 * GV[n]); this.metal.add(XX, t.metal * .5); }
    between(f.hp, f.lp, XX);
    if (usePow) { f.pow.set(150 + 330 * vn + 70 * puff + (i ? 18 : 0), .85, sr); let q = this.pb; for (let n = 0; n < 32; n++) T1[n] = w1[n] * 1.3 + q * .1; f.pow.mix(T1, T1, .85, .55, 0); this.pb = T1[N - 1]; f.pow2.set(1500 + 1900 * vn, .55, sr).band(w1, T2); q = g.pow; let u = g.dust; for (let n = 0; n < 32; n++) { q += d.pow; u += d.dust; XX[n] += T1[n] * q + T2[n] * u * .085; } } else this.pb = 0;
    if (this.bk > 1e-4) { const kd = exp(-1 / (sr * .016)), k = .22 * m.bite * min(1, vn * 2); let b = this.bk, a = this.ba; for (let n = 0; n < 32; n++) { b *= kd; a += TAU * 170 / sr; XX[n] += b * sin(a) * k; } this.bk = b; this.ba = a; }
    // where it is: louder on its side, a hair later on the other
    const dl = this.dl, pan = g.pan + d.pan * N * .5, a = (pan + 1) * PI / 4, l = cos(a) * 1.25, r = sin(a) * 1.25, late = abs(pan) * 15 | 0; let di = this.di, live = 0; for (let n = 0; n < 32; n++) { const x = XX[n]; dl[di & 63] = x; live += x * x; const y = dl[(di - late) & 63]; di++; if (pan < 0) { L[n] += x * l; Rr[n] += y * r; } else { L[n] += y * l; Rr[n] += x * r; } send[n] += x; }
    this.di = di & 63; this.live = live; g.gl = t.gl; g.ca = t.ca; g.sk = t.sk; g.ic = t.ic; g.body = t.body; g.air = t.air; g.zip = t.zip; g.low = t.low; g.root = t.root; g.flut = t.flut; g.tear = t.tear; g.pow = t.pow; g.dust = t.dust; g.metal = t.metal; g.pan = t.pan; g.rasp = t.rasp; g.chat = t.chat;
  }
}

// Air over helmet and ears. Two ears, each with its own turbulence; pressure below, rush in the middle, a thin whistle on top.
class Wind {
  constructor(sr) { this.sr = sr; this.e = [0, 1].map(() => ({ slow:new Drift(sr, .55), mid:new Drift(sr, 2.6), fast:new Drift(sr, 9), low:new SVF(), thump:new SVF(), rush:new SVF(), hiss:new SVF(), whis:new SVF(), dark:new SVF(), br:0, o1:0, a:0, b:0, c:0, w:0, v:0 })); this.both = new Drift(sr, .35); this.wd = new Drift(sr, .8); }
  tick(p, L, Rr, gain) {
    const sr = this.sr, both = this.both.step(N), tuck = p[IX.tuck], air = p[IX.air], woods = p[IX.woods], wd = this.wd.step(N); if (gain < 1e-4) return;
    for (let k = 0; k < 2; k++) {
      const e = this.e[k], v = max(0, p[k ? IX.windR : IX.windL]); e.v += (v - e.v) * .02; const u = e.v / SOUND.windFull, s = e.slow.step(N, .6 + u), md = e.mid.step(N, .5 + u), fa = e.fast.step(N, .35 + u * 1.1), wild = 1 - .5 * tuck, force = pow(u, SOUND.windGrowth) * gain * .135 * (1 - .35 * woods) * (1 - SOUND.tuckHush * .5 * tuck);
      const gust = exp((.20 * both + .16 * s + .20 * md) * wild), slam = exp((.80 * fa + .32 * md) * wild);
      const ta = force * gust * slam * .95, tb = force * gust * exp((.60 * fa + .32 * md) * wild) * (1 + .25 * air) * .74, tc = force * min(1.6, .25 + u) * gust * exp(.5 * fa * wild) * .085 * (1 - .4 * woods), tw = pow(max(0, u - .42), 1.6) * gain * .30 * ease(-.2, .8, wd + .3 * s + .5 * tuck + .6 * air) * .055, o = k ? Rr : L;
      if (ta + tb + e.a + e.b < 2e-6) { e.a = ta; e.b = tb; e.c = tc; e.w = tw; continue; }
      const oc = 1 - exp(-TAU * (170 + 260 * u + 60 * s + 90 * fa + 70 * tuck) / sr), da = (ta - e.a) / N, db = (tb - e.b) / N, dc = (tc - e.c) / N, dw = (tw - e.w) / N; white(w1); white(w2);
      { let b = e.br, q = e.o1; for (let n = 0; n < 32; n++) { const w = w1[n]; b = b * .992 + w * .125; T1[n] = b; q += (w - q) * oc; T2[n] = q; } e.br = b; e.o1 = q; }
      e.low.set(62 + 95 * u + 12 * md, .75, sr); e.thump.set(170 + 150 * u, .8, sr); pressure(e.low, e.thump, T1, C, e.a, da, .62, .42); // the ear hears pressure through its overtones, and so does a laptop
      e.rush.set(2100 + 4200 * u + 400 * s, .6, sr).low(T2, T2); e.hiss.set(1500 + 2300 * u, .5, sr).band(w2, w2); const wh = tw + e.w > 1e-6; if (wh) e.whis.set(720 + 420 * u + 60 * wd + 35 * md + (k ? 23 : 0), 22, sr).band(w1, w1);
      { let b = e.b, c = e.c, w = e.w; for (let n = 0; n < 32; n++) { b += db; c += dc; w += dw; XX[n] = C[n] + T2[n] * 5.2 * b + w2[n] * c + (wh ? w1[n] * 3.2 * w : 0); } } e.dark.set(2600 + 9500 * min(1, u) * (1 - .6 * woods), .6, sr).low(XX, XX); for (let n = 0; n < 32; n++) o[n] += XX[n]; e.a = ta; e.b = tb; e.c = tc; e.w = tw;
    }
  }
}

// Jacket and trousers beating in the wind.
class Cloth {
  constructor(sr, bank) { this.sr = sr; this.g = new Grains(sr, bank, 'cloth', .11); this.f = new SVF(); this.s = [0, 1].map(() => ({ ph:R(), e:0, a:1, q:1, t:0, on:0 })); this.dr = new Drift(sr, 1.1); this.move = 0; }
  tick(p, L, Rr, gain) {
    const v = p[IX.speed], tuck = p[IX.tuck], d = this.dr.step(N), sr = this.sr, t = gain * pow(max(0, v - 5) / 25, 1.5) * (1 - .75 * tuck * (.4 + SOUND.tuckHush)) * (1 + .5 * d) * .55 + gain * (p[IX.tumble] * .5 + this.move * .22), hz = (3.4 + .42 * v) / sr, k = exp(-1 / (sr * .021)); this.move *= .985; if (t < 1e-5 && this.s[0].on < 1e-5) { this.s[0].on = this.s[1].on = t; return; }
    T1.fill(0); this.g.add(T1, .55, 1, 0); this.f.set(420 + 22 * v, .6, sr).low(T1, T1);
    for (let i = 0; i < 2; i++) { const s = this.s[i], o = i ? Rr : L, q = i ? L : Rr, ds = (t - s.on) / N; let { ph, e, on } = s; for (let n = 0; n < 32; n++) { on += ds; ph += hz * s.q; if (ph >= 1) { ph -= 1; s.q = .7 + .6 * R(); s.a = .25 + 1.05 * R() * R(); s.t = 1; } if (s.t > 0) { e += (s.a - e) * .006; if (e > s.a * .9) s.t = 0; } else e *= k; const x = T1[n] * 1.5 * on * (.22 + e); o[n] += x; q[n] += x * .35; } s.ph = ph; s.e = e; s.on = t; }
  }
}

// The room: woods answer at once, close and dull; the open mountain answers late, once or twice, from far away.
class Space {
  constructor(sr) { this.sr = sr; const D = ms => ({ b:new Float32Array(sr * ms / 1000 | 0), i:0, l:0 }); this.near = [23.1, 31.7, 41.3, 53.9].map(D); this.far = [612, 947].map(D); this.pre = new SVF().set(1500, .6, sr); this.hp = new SVF().set(170, .6, sr); this.w = 0; this.o = 0; }
  tick(p, send, L, Rr) {
    const w = p[IX.woods], op = p[IX.open], dw = (w - this.w) / N, dp = (op - this.o) / N, [a, b, c, d] = this.near, [f, g] = this.far; this.hp.high(send, T1); this.pre.low(T1, T2);
    { const A = a.b, B = b.b, D = c.b, E = d.b, nA = A.length, nB = B.length, nD = D.length, nE = E.length; let ia = a.i, ib = b.i, ic = c.i, id = d.i, la = a.l, lb = b.l, lc = c.l, ld = d.l, q = this.w;
      for (let n = 0; n < 32; n++) { q += dw; la += (A[ia] - la) * .30; lb += (B[ib] - lb) * .28; lc += (D[ic] - lc) * .26; ld += (E[id] - ld) * .24; const h = (la + lb + lc + ld) * .5, in_ = T1[n] * (.10 + .42 * q), k = -(.22 + .22 * q) * 1.6; A[ia] = in_ + (la - h) * k; B[ib] = in_ + (lb - h) * k; D[ic] = in_ * .8 + (lc - h) * k; E[id] = in_ * .8 + (ld - h) * k; if (++ia >= nA) ia = 0; if (++ib >= nB) ib = 0; if (++ic >= nD) ic = 0; if (++id >= nE) id = 0; L[n] += la * .8 + lc * .55; Rr[n] += lb * .8 + ld * .55; } a.i = ia; b.i = ib; c.i = ic; d.i = id; a.l = la; b.l = lb; c.l = lc; d.l = ld; }
    { const F = f.b, G = g.b, nF = F.length, nG = G.length; let i = f.i, j = g.i, lf = f.l, lg = g.l, q = this.w, o = this.o; for (let n = 0; n < 32; n++) { q += dw; o += dp; const e = T2[n] * .26 * o * (1 - .8 * q); lf += (F[i] - lf) * .09; lg += (G[j] - lg) * .07; F[i] = e + lg * .30; G[j] = e * .8 + lf * .34; if (++i >= nF) i = 0; if (++j >= nG) j = 0; L[n] += lf; Rr[n] += lg; } f.i = i; g.i = j; f.l = lf; g.l = lg; } this.w = w; this.o = op;
  }
}

// The mountain when you stop: air moving over a ridge a long way off, in slow breaths.
const HORN = [[73.42, .5], [146.6, .9], [147.2, .6], [220.4, .55], [293.9, .30], [440.6, .12]];
class Place {
  constructor(sr, bank) { this.sr = sr; this.folk = [0, 1].map(() => ({ g:new Grains(sr, bank, 'people', 2.6), f:new SVF().set(1500, .6, sr) })); this.pp = 0; this.cg = 0; this.ph = 0; this.cf = new SVF(); this.horns = []; this.e = [0, 1].map(() => ({ a:new SVF(), b:new SVF(), c:new SVF(), g:0, h:0 })); this.s1 = new Drift(sr, .13); this.s2 = new Drift(sr, .09); this.s3 = new Drift(sr, .4); }
  tick(p, L, Rr, gain) {
    if (gain < 1e-4) return; const fast = 1 - ease(15, 19, p[IX.speed]); if (!fast && !this.fast && this.pp < 1e-4 && this.cg < 1e-5 && !this.horns.length) return; const a = this.s1.step(N), b = this.s2.step(N), c = this.s3.step(N), low = p[IX.low], w = p[IX.woods], sr = this.sr, K = 1 - pow(1 - 2e-4, N);
    for (let k = 0; k < 2; k++) { const e = this.e[k], o = k ? Rr : L, s = k ? -b : b, t = fast * gain * p[IX.airs] * (.030 * exp((1.35 - .5 * low) * a + .5 * c * s) * (1 - .45 * low)), th = fast * gain * .011 * exp(.7 * s + .4 * a) * (.5 + .8 * w), dg = (t - e.g) / N, dh = (th - e.h) / N; white(w1);
      e.a.set(250 + 95 * a + 45 * s, 2.2, sr).band(w1, T1); e.b.set(560 + 260 * a + 80 * s + (k ? 30 : 0), 5, sr).band(w1, T2); e.c.set(2300 + 500 * s, .6, sr).band(w1, C); let g = e.g, h = e.h; for (let n = 0; n < 32; n++) { g += dg; h += dh; o[n] += T1[n] * g * 1.4 + T2[n] * g * .9 + C[n] * h; } e.g = t; e.h = th; } this.fast = fast;
    const pp = p[IX.people] * gain * .16; if (pp > 1e-4 || this.pp > 1e-4) { const g0 = this.pp; this.pp += (pp - g0) * K; const d = (this.pp - g0) / N; for (let k = 0; k < 2; k++) { const q = this.folk[k], o = k ? Rr : L; T1.fill(0); q.g.add(T1, 1, g0, d); q.f.low(T1, T1); for (let n = 0; n < 32; n++) o[n] += T1[n]; } }
    const cg = p[IX.cable] * gain * .012; if (cg > 1e-5 || this.cg > 1e-5) { this.cg += (cg - this.cg) * K; this.cf.set(330 + 60 * c, .8, sr).band(white(w1), T1); for (let n = 0; n < 32; n++) { this.ph += 97 / sr; if (this.ph >= 97) this.ph -= 97; const q = this.ph * TAU, x = ((sin(q) * .5 + sin(q * 2.003) * .8 + sin(q * 3.01) * .35 + sin(q * 5.98) * .14) * .5 + T1[n] * 1.6) * this.cg; L[n] += x; Rr[n] += x * .92; } }
    for (let i = this.horns.length - 1; i >= 0; i--) { const h = this.horns[i]; for (let n = 0; n < 32; n++) { h.t += 1 / sr; if (h.t < 0) continue; const e = min(1, h.t / .7) * min(1, max(0, (h.len - h.t) / .9)); if (e <= 0) continue; const w = h.t * (1 - .012 * exp(-h.t * 4)) * TAU; let x = 0; for (let j = 0; j < 6; j++) x += sin(w * HORN[j][0]) * HORN[j][1]; x *= e * h.g * (1 + .10 * c); h.l += (x - h.l) * h.k; L[n] += h.l * h.pl; Rr[n] += h.l * h.pr; } if (h.t > h.len + .1) this.horns.splice(i, 1); }
  }
}

// The tone inside a clean arc. No instrument plays it: it is the snow's own hiss, heard through a few narrow windows that stand in a chord. Skid, and it falls apart.
class Song {
  constructor(sr) { this.sr = sr; this.v = Array.from({ length:10 }, (_, i) => ({ f:new SVF(), f2:new SVF(), g:0, hz:200, i })); this.chord = 0; this.turns = 0; this.lift = 0; this.x = new Float32Array(N); this.y = new Float32Array(N); this.d = [43.7, 56.3, 67.9, 81.1].map(ms => ({ b:new Float32Array(sr * ms / 1000 | 0), i:0, l:0 })); this.live = 0; this.here = 1; this.stay = 12; this.near = 0; this.notes = []; this.pl = Array.from({ length:28 }, () => ({ on:false })); this.now = 0; }
  // The run once more. Every turn you made is one note at its own moment: high up on the mountain high, right turns above, left turns below, strong ones strong; a clean arc rings, a scraped one is only a dull tap.
  replay(list, level) { this.notes = list.map(n => [...n]); this.now = 0; this.level = level; this.last = -1; this.n = 0; }
  pluck(u, side, power, clean, end, gap = .4) {
    const f = leadTone(u, side, this.n++, end), v = this.pl.find(q => !q.on) || this.pl[0], sr = this.sr;
    Object.assign(v, { on:true, t:0, w:TAU * f / sr, p:0, e:0, a:1 / (sr * .004), up:true, k:exp(-1 / (sr * (end ? 1.6 : clean ? clamp(gap * 2.2, .15, .7) : .06))), b:end ? .1 : .2 * min(1, 700 / f), bk:exp(-1 / (sr * (clean ? .10 : .03))), g:(end ? .03 : clean ? .034 : .022) * (.35 + .65 * power) * this.level * pow(500 / f, .35), pan:side > 0 ? .3 : -.3 }); }
  // friends' turns, already set in tune.js: [s, Hz, level, player, pan, ring]
  others(list, level) { this.more = list.slice(); this.clock = 0; this.players ||= Array.from({ length:30 }, () => ({ on:false, w:[0, 0, 0, 0], g:[0, 0, 0, 0], k:[0, 0, 0, 0], ph:0 })); this.mlevel = level; }
  chorus(X, Y) {
    const sr = this.sr; this.clock += N / sr; let some = false; while (this.more.length && this.more[0][0] <= this.clock) { const [, f, lev, c, pan, ring] = this.more.shift(), pl = PLAYERS[c]; let v = this.players[0]; for (const q of this.players) { if (!q.on) { v = q; break; } if (q.e * q.lev < v.e * v.lev) v = q; }
      const lift = .034 * lev * this.mlevel * pow(500 / f, .35); if (v.on) continue; v.on = true; v.e = 0; v.up = true; v.a = 1 / (sr * pl.a); v.lev = lift; v.n = pl.p.length; v.l = pan > 0 ? 1 - .7 * pan : 1; v.r = pan < 0 ? 1 + .7 * pan : 1; v.ke = exp(-1 / (sr * ring)); for (let i = 0; i < v.n; i++) { const [m, g, d] = pl.p[i], f1 = f * m; v.w[i] = TAU * f1 / sr; v.g[i] = f1 < 9000 ? g * lift : 0; v.k[i] = exp(-1 / (sr * ring * d)); } v.ph = 0; v.q = v.g.slice(); }
    for (const v of this.players) if (v.on) { some = true; const { w, k, q, l, r } = v; for (let n = 0; n < 32; n++) { if (v.up) { v.e += v.a; if (v.e >= 1) { v.e = 1; v.up = false; } } v.ph++; let y = 0; for (let i = 0; i < v.n; i++) { if (!v.up) q[i] *= k[i]; y += sin(v.ph * w[i]) * q[i]; } y *= v.e; X[n] += y * l; Y[n] += y * r; } if (!v.up && q[0] < 2e-5) v.on = false; }
    if (!some && !this.more.length) this.more = null;
  }
  // arriving: the whole chord opens once and dies away
  arrive() { this.home = 1; }
  turn() { if (++this.turns % 4 === 0) this.chord = (this.chord + 1) % CHORDS.length; if (--this.stay < 0) { this.here = this.here ? 0 : 1; this.stay = (this.here ? 10 : 7) + R() * 9 | 0; } } // it comes for a dozen turns and leaves again: never a carpet
  tick(p, x0, x1, L, Rr, gain) {
    this.home = (this.home || 0) * exp(-N / (this.sr * 2.6)); const sr = this.sr, C = CHORDS[this.home > .01 ? 0 : this.chord], tgt = gain * p[IX.clean] * ease(.45, 1, p[IX.flow]) * this.near + gain * this.home; this.near += (this.here - this.near) * .0004; this.lift += (tgt - this.lift) * (tgt > this.lift ? .003 : .0016); if (this.home < .01) this.home = 0; if (this.lift < 1e-4 && this.live < 1e-8 && !this.notes.length && !this.more) return; const X = this.x, Y = this.y; X.fill(0); Y.fill(0);
    if (this.notes.length) { this.now += N / sr; while (this.notes.length && this.notes[0][0] <= this.now) { const n = this.notes.shift(); if (n[0] - this.last > .055 || n[5]) { this.last = n[0]; if (n[5]) { this.arrive(); this.pluck(1, 1, 1, true, true); this.pluck(1, -1, 1, true, true); } else this.pluck(n[1], n[2], n[3], n[4], false, this.notes.length ? this.notes[0][0] - n[0] : .4); } } }
    for (const v of this.pl) if (v.on) { const l = 1 - max(0, v.pan), r = 1 + min(0, v.pan); for (let n = 0; n < 32; n++) { if (v.up) { v.e += v.a; if (v.e >= 1) { v.e = 1; v.up = false; } } else v.e *= v.k; v.b *= v.bk; v.p += v.w; const y = (sin(v.p) + sin(v.p * 2.004) * v.b + sin(v.p * 5.41) * v.b * .22) * v.e * v.g; X[n] += y * l; Y[n] += y * r; } if (!v.up && v.e < 2e-4) v.on = false; }
    if (this.more) this.chorus(X, Y);
    if (this.lift > 1e-4) for (const v of this.v) { const k = v.i % 5, s = v.i < 5 ? 0 : 1, want = ROOT * pow(2, (C[k] + 12) / 12) * (s ? 1.0022 : .9985), t = ((s ? p[IX.carve1] : p[IX.carve0]) + .5 * min(1, this.home * 3)) * [1, .8, .7, .55, .4][k] * (k < 2 ? 1 : ease(.15 + .16 * k, .5 + .16 * k, p[IX.flow])) * this.lift, d = (t - v.g) / N * .12; v.hz += (want - v.hz) * .02; const other = s ? p[IX.carve0] : p[IX.carve1], mine = s ? p[IX.carve1] : p[IX.carve0]; if (v.g < 2.5e-3 && (t < 2.5e-3 || mine < other * .3 && !this.home)) { v.g = min(v.g + max(0, d) * N, t, 2.4e-3); continue; } v.f.set(v.hz, 46, sr); v.f2.set(v.hz, 24, sr); const x = s ? x1 : x0, O = s ? Y : X, hm = .20 * min(1, this.home * 3); if (hm > 1e-4) { white(w1); for (let n = 0; n < 32; n++) w1[n] = x[n] + w1[n] * hm; }
      twice(v.f, v.f2, hm > 1e-4 ? w1 : x, O, v.g * 3.8, d * 3.8); v.g += d * N; }
    // and it hangs in the air a moment longer than the turn: that is where you hear it, in the light silence before the next edge
    const [a, b, c, d] = this.d, A = a.b, B = b.b, D = c.b, E = d.b, nA = A.length, nB = B.length, nD = D.length, nE = E.length, hang = SOUND.songHang, k = .925; let e = 0, ia = a.i, ib = b.i, ic = c.i, id = d.i, la = a.l, lb = b.l, lc = c.l, ld = d.l;
    for (let n = 0; n < 32; n++) { const ya = A[ia], yb = B[ib], yc = D[ic], yd = E[id], h = (ya + yb + yc + yd) * .5; la += (ya - h - la) * .55; lb += (yb - h - lb) * .5; lc += (yc - h - lc) * .5; ld += (yd - h - ld) * .45; const x = X[n], y = Y[n]; A[ia] = x * .5 - la * k; B[ib] = y * .5 - lb * k; D[ic] = x * .35 + y * .15 - lc * k; E[id] = y * .35 + x * .15 - ld * k; if (++ia >= nA) ia = 0; if (++ib >= nB) ib = 0; if (++ic >= nD) ic = 0; if (++id >= nE) id = 0;
      const l = x * .8 + y * .25 + (ya + yc) * hang, r = y * .8 + x * .25 + (yb + yd) * hang; L[n] += l; Rr[n] += r; e += l * l; } a.i = ia; b.i = ib; c.i = ic; d.i = id; a.l = la; b.l = lb; c.l = lc; d.l = ld; this.live = e;
  }
}

const ON = RECIPES(IX, R);
export class Mountain {
  constructor(sr, bank, s = 7) {
    seed(s * 7919 + 13); this.sr = sr; this.bank = bank; this.guests = null; this.p = new Float32Array(P.length); this.t = new Float32Array(P.length); this.skis = [0, 1].map(i => new Ski(sr, bank, i)); this.wind = new Wind(sr); this.cloth = new Cloth(sr, bank); this.hits = new Hits(sr, bank); this.space = new Space(sr); this.place = new Place(sr, bank); this.song = new Song(sr);
    const B = () => new Float32Array(N); this.b = { L:B(), R:B(), sl:B(), sr:B(), send:B(), a:B(), b:B(), wl:B(), wr:B() }; this.vol = 0; this.volT = 1; this.sprayE = 0; this.sf = [new SVF(), new SVF()]; this.sgr = [new Grains(sr, bank, 'skid', .2), new Grains(sr, bank, 'glide', .2)]; this.duck = 0; this.quiet = 0; this.left = 0;
    this.la = max(32, sr * .002 | 0); this.dL = new Float32Array(this.la); this.dR = new Float32Array(this.la); this.gq = new Float32Array(this.la).fill(1); this.gs = this.la; this.li = 0; this.pk = 0; this.hold = 0; this.hpL = new SVF().set(28, .7, sr); this.hpR = new SVF().set(28, .7, sr); this.mix(); this.peak = 0; this.n = N;
  }
  mix() { const m = {}; for (const k of ['volume','glide','carve','zip','bite','skid','spray','ice','powder','chop','limit','wind','cloth','pass','breath','body','place','song','replay','friends','rushBy','signs']) m[k] = dB(SOUND[k]); this.m = m; if (this.guests) this.guests.m = m; for (const s of this.skis) s.mix = m; }
  set(p) { this.t.set(p); this.left = this.sr * .5; }                     // half a second without news (a hung page) and it fades
  calm() { this.guests?.cut(); for (const v of this.hits.v) v.on = false; for (const s of this.skis) { s.bite = s.bk = s.hit = 0; } this.sprayE = 0; this.duck = 0; this.place.horns.length = 0; this.p.set(this.t); this.p[IX.speed] = 0; this.song.lift = 0; for (const d of this.song.d) { d.b.fill(0); d.l = 0; } this.song.live = 0; this.song.here = 1; this.song.stay = 14; this.song.notes = []; this.song.more = null; if (this.song.players) for (const v of this.song.players) v.on = false; for (const v of this.song.pl) v.on = false; }
  tell(e) { if (e[0] === 'start' && !this.wipe && !this.fresh) { this.wipe = true; this.later = [e]; this.fresh = true; return; } if (this.wipe) { if (this.later.length < 20) this.later.push(e); return; } this.fresh = false; ON[e[0]]?.apply(this, e.slice(1)); }
  tick() {
    const { L, R: Rr, send, a, b, wl, wr } = this.b, p = this.p, t = this.t, m = this.m, sr = this.sr; for (const k in this.b) this.b[k].fill(0);
    const k = 1 - exp(-N / (sr * .011)); for (let i = 0; i < p.length; i++) p[i] += (t[i] - p[i]) * k;
    // skis into their own buffers: the song listens to them
    this.skis[0].tick(p, a, b, send); for (let n = 0; n < 32; n++) { L[n] += a[n]; Rr[n] += b[n]; } const x0 = this.b.sl; x0.set(a); a.fill(0); b.fill(0); this.skis[1].tick(p, a, b, send); for (let n = 0; n < 32; n++) { L[n] += a[n]; Rr[n] += b[n]; }
    this.song.tick(p, x0, b, L, Rr, m.song);
    // lumps in cut-up snow: thuds as close as the speed brings them
    const ch = p[IX.chop] * max(p[IX.on0], p[IX.on1]); if (ch > .02 && this.R() < ch * p[IX.speed] / 1.5 * N / sr) this.lump((.25 + .75 * this.R() * this.R()) * min(1, ch * 1.7), this.R() < .5 ? 0 : 1);
    // thrown snow: up at once, down slowly
    const sp = p[IX.spray], up = sp > this.sprayE; this.sprayE += (sp - this.sprayE) * (1 - exp(-N / (sr * (up ? .03 : .42)))); const g0 = this.sg || 0, g1 = this.sprayE * m.spray * .56 * (1 - .55 * p[IX.powder]) * (1 - .4 * p[IX.ice]), pn = clamp((p[IX.pan0] * p[IX.skid0] + p[IX.pan1] * p[IX.skid1]) / (.05 + p[IX.skid0] + p[IX.skid1]) * 1.5, -1, 1); this.sg = g1;
    if (g1 > 1e-4 || g0 > 1e-4) { const f = this.sf; f[0].set(3000 + 2600 * sp, .55, sr); f[1].set(3300 + 2500 * sp, .55, sr); for (let k = 0; k < 2; k++) { white(w1); for (let n = 0; n < 32; n++) w1[n] *= .05; this.sgr[k].add(w1, k ? 1.4 : 1.5, 1, 0); f[k].band(w1, w1); const o = k ? Rr : L, q = 1.5 * (k ? 1 + .4 * pn : 1 - .4 * pn); for (let n = 0; n < 32; n++) o[n] += w1[n] * lerp(g0, g1, n / N) * q; } }
    if (this.guests) this.guests.tick(L, Rr, send, 4e-4 + .010 * min(1, (p[IX.speed] / 20) ** 2)); // made when the first friend comes, not before
    this.hits.tick(L, Rr, send); this.cloth.tick(p, L, Rr, m.cloth);
    // wind steps aside for a moment when something hits, and at take-off
    this.duck *= exp(-N / (sr * .16)); this.wind.tick(p, wl, wr, m.wind); this.place.tick(p, wl, wr, m.place); const du = (1 - .55 * min(1, this.duck)) * (1 - p[IX.hush]), d0 = this.du ?? du; this.du = du; for (let n = 0; n < 32; n++) { const g = lerp(d0, du, n / N); L[n] += wl[n] * g; Rr[n] += wr[n] * g; }
    this.space.tick(p, send, L, Rr); this.n = 0;
  }
  company(f, e) { this.guests ||= new Guests(this.sr, this.bank, this.m); if (f) this.guests.set(f); if (e) for (const x of e) this.guests.tell(x); }
  R() { return R(); }
  process(oL, oR, count) {
    const { L, R: Rr } = this.b, la = this.la; if (this.wipe) { if (this.vol < .004) { this.wipe = false; this.calm(); for (const e of this.later.splice(0)) this.tell(e); } } const v = !this.wipe && (this.left -= count) > 0 ? this.volT : 0, vk = 1 - exp(-1 / (this.sr * (this.wipe ? .005 : v > this.vol ? .05 : .03))), mv = this.m.volume * .75; let pk = 0;
    const dL = this.dL, dR = this.dR, gq = this.gq; let i = 0; while (i < count) { if (this.n >= N) { this.tick(); this.hpL.high(L, L); this.hpR.high(Rr, Rr); } const end = min(count, i + N - this.n); let { vol, pk: top, hold, gs, li } = this, q = this.n;
      for (; i < end; i++, q++) { vol += (v - vol) * vk; const l = L[q] * vol * mv, r = Rr[q] * vol * mv, z = max(abs(l), abs(r)); if (z >= top) { top = z; hold = la * 2; } else if (hold > 0) hold--; else top *= .99985; const g = top > .84 ? .84 / top : 1; gs += g - gq[li]; gq[li] = g; const gg = gs / la, a = dL[li] * gg, b = dR[li] * gg; dL[li] = l; dR[li] = r; // a limiter that looks two milliseconds ahead: never a click, never above the ceiling
        if (++li >= la) { li = 0; gs = 0; for (let j = 0; j < la; j++) gs += gq[j]; } oL[i] = clamp(a, -.98, .98); oR[i] = clamp(b, -.98, .98); const m = max(abs(a), abs(b)); if (m > pk) pk = m; } this.vol = vol; this.pk = top; this.hold = hold; this.gs = gs; this.li = li; this.n = q;
    } this.peak = pk;
  }
  lump(a, i) { const pan = this.p[IX.pan0 + i] * .8, g = a * this.m.chop * (.35 + .65 * min(1, this.p[IX.speed] / 16)); this.hits.add({ pan, send:.25, gain:g, tones:[[118 + 40 * R(), 58, .045 + .02 * R(), .42], [265 + 60 * R(), 150, .024, .26]], noise:[620 + 700 * R(), .6, .034, .55, .003] }); }
}
