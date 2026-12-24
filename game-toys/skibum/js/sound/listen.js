// Listens to the ride and says what the audio thread should do. No sound is made here and nothing is asked of the browser, so the test tools use the same file.
import { SOUND, P, IX } from './tuning.js';
const { sin, cos, atan2, abs, sign, min, max, hypot, exp, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => atan2(sin(a), cos(a)), n0 = v => Number.isFinite(v) ? v : 0;

export class Listener {
  constructor() { this.p = new Float32Array(P.length); this.out = []; this.reset(); }
  reset() { Object.assign(this, { t:0, air:0, soft:1, effort:0, phase:.55, inhale:true, lim:0, haste:0, now:0, total:0, arcs:[], arc:null, puff:0, seen:-9, horn:9 + Math.random() * 25, mast:4, puffs:3, light:0, held:0, lumpT:0, roll:0, tum:0, caw:14 + Math.random() * 14, woods:0, still:0, done:false, breathAt:0, peak:0, poleT:0, ups:0 }); this.p.fill(0); }
  // Things the ride tells on the bus. They wait here for the next picture.
  hear(name, e = {}) {
    const o = this.out, v = n0(this.v); if (o.length > 40) return;
    if (name === 'edge') { if (!this.done) { if (this.arc) this.arc.b = this.now; this.arcs.push(this.arc = { a:this.now, side:e.side || 1, peak:1, clean:1, v }); if (this.arcs.length > 600) this.arcs.shift(); } o.push(['edge', e.side || 1, clamp(n0(e.speed) / 18, 0, 1)]); const since = this.t - this.poleT; if (e.speed > 3 && e.speed < 21 && since > .75 && this.p[IX.air] < .1 && Math.random() < .7) o.push(['pole', .55 * e.side, .38 * (1 - e.speed / 27)]); this.poleT = this.t; this.puffs -= this.peak > 1.9 ? 1 + this.effort : .4; if (this.puffs < 0 && this.effort > .15) { this.puffs = 2 + Math.random() * 3; this.breathe(false, .06 + .09 * this.effort); } this.peak = 0; }
    else if (name === 'bite') o.push(['bite', e.side || 1, clamp(.30 + .45 * ((e.load || 1.4) - 1.1), .2, 1) * clamp(v / 14, .25, 1)]);
    else if (name === 'slip') o.push(['slip', clamp(n0(e.amount), 0, 1), e.side || sign(n0(this.edge)) || 1]);
    else if (name === 'save') o.push(['bite', e.side || sign(n0(this.edge)) || 1, .55 + .4 * clamp(n0(e.power), 0, 1)]);
    else if (name === 'pop') o.push(['pop', clamp(n0(e.power), 0, 1), !!e.jump]);
    else if (name === 'takeoff') o.push(['takeoff', n0(e.speed)]);
    else if (name === 'land') o.push(['land', clamp(n0(e.power), 0, 1), e.clean !== false, n0(e.air)]);
    else if (name === 'crash') { this.roll = 0; o.push(['crash', /tree|spruce|birch|rock/.test(e.kind || ''), n0(e.speed)]); this.effort = 1; }
    else if (name === 'up') { o.push(['up']); this.phase = 0; }
    else if (name === 'brush') { const dx = n0(e.x) - n0(this.x), dz = n0(e.z) - n0(this.z), c = n0(this.cam), pan = clamp((-cos(c) * dx + sin(c) * dz) / 1.4, -1, 1); o.push(['brush', !/marker|pole|flag|gate|sign|rock/.test(e.kind || ''), clamp(n0(e.power), .1, 1), pan]); }
    else if (name === 'finish') { this.done = true; this.total = n0(e.t) || this.now; if (this.arc) this.arc.b = this.now; }
    else if (name === 'home') { o.push(['sigh']); this.horn = max(this.horn, 26); this.caw = max(this.caw, 22); const T = max(10, this.total || this.now), W = SOUND.replayWait, F = SOUND.replayFor, list = []; for (const a of this.arcs) { const m = (a.a + (a.b ?? T)) / 2; if ((a.b ?? T) - a.a > .3 && a.v > 3 && m < T) list.push([W + F * m / T, m / T, a.side, clamp((a.peak - 1) / 1.6, 0, 1), a.clean > .72]); } list.sort((x, y) => x[0] - y[0]); list.push([W + F + .15, 1, 1, 1, true, true]); o.push(['replay', list.slice(-400)]); }
    else if (name === 'breath') { this.seen = this.t; this.breathe(false, .05 + .10 * n0(e.much)); }
    else if (name === 'start') { this.reset(); o.length = 0; o.push(['start']); }
  }
  // view: { yaw (camera), woods 0..1, low 0..1, ridge (direction of the corduroy), passes [[pan, near 0..1, big 0..1]] }
  frame(dt, s, view = {}) {
    const ground = s.crash || n0(s.air) > 0 ? 0 : 1, p = this.p, set = (k, v) => { p[IX[k]] = n0(v); }, v = max(0, n0(s.speed)), vn = v / 30, w = s.snow || {}, cam = n0(view.yaw ?? s.yaw); this.t += dt; this.v = v; this.x = s.x; this.z = s.z; this.cam = cam; this.edge = s.edge;
    const slide = v * abs(sin(n0(s.slip))), skid = s.crash ? 0 : n0(s.skid), load = n0(s.load), limit = n0(s.limit), chat = n0(s.chatter), air = n0(s.air); this.peak = max(this.peak, load); this.now = n0(s.t); if (this.arc && !this.done) { const a = this.arc; a.peak = max(a.peak, load); a.v = max(a.v, v); if (load > .7) a.clean += (clamp(n0(s.carve), 0, 1) * (1 - n0(s.skid)) - a.clean) * min(1, dt * 2.2); }
    const G = clamp(n0(w.groom), 0, 1), I = clamp(n0(w.ice), 0, 1), D = clamp(n0(w.powder), 0, 1), C = clamp(n0(w.chop), 0, 1); set('speed', v); set('groom', G); set('ice', I); set('powder', D); set('chop', C); set('slide', slide);
    let sum = 0; for (let i = 0; i < 2; i++) {
      const k = s.skis[i], on = k.on && !s.crash ? 1 : 0, e = clamp(abs(n0(k.edge)) / .95, 0, 1), l = clamp(n0(k.load) / SOUND.loudestTurn, 0, 1.35), m = clamp(vn, 0, 1.25); set('on' + i, on); set('edge' + i, e); set('load' + i, l); sum += on * l;
      set('glide' + i, on * m ** .58 * (.05 + .72 * l ** .8) * (1 - .35 * e) * .34);
      set('carve' + i, on * clamp(n0(k.carve), 0, 1) ** 1.3 * e ** .75 * min(1.5, l) ** 1.35 * m ** .44 * .77);
      set('skid' + i, on * skid ** .5 * clamp(slide / 11, 0, 1.3) ** .72 * (.38 + .75 * l) * .82);
      set('pan' + i, clamp((i ? .36 : -.36) - .22 * sin(n0(s.lean)), -.9, .9));
    }
    const dir = v > 1 ? atan2(s.vx, s.vz) : n0(s.yaw); set('hz', v * abs(sin(dir - n0(view.ridge))) / SOUND.ridge); set('sink', s.skis[0].sink);
    this.haste += (clamp((limit - this.lim) / max(dt, .004), 0, 3) - this.haste) * min(1, dt * 14); this.lim = limit; // a limit that rushes nearer is heard earlier
    set('limit', ground * ease(SOUND.warnFrom - .1 * I, 1.03, limit + min(.28, this.haste * SOUND.foresight)) * ease(5, 12, v)); set('chatter', ground * chat); set('clean', clamp(n0(s.carve), 0, 1) ** 2 * (1 - .8 * chat)); set('flow', n0(s.flow)); set('spray', ground * clamp(skid * slide / 10 * (.4 + sum) + D * .4 * vn * sum, 0, 1.3));
    // wind: over the ear that is turned into it; quieter in a tuck; for a moment gone when you leave the ground
    const beta = v > 2 ? wrap(dir - cam) : 0, side = clamp(sin(beta) * .8 - .22 * sin(n0(s.lean)), -.5, .5), up = 2.4 * (1 - n0(view.low)); set('windR', max(0, v * (1 + .30 * side) + up * .5)); set('windL', max(0, v * (1 - .30 * side) + up * .5));
    const tuck = (s.press === undefined ? ease(.38, .66, n0(s.crouch)) : s.press * (1 - n0(s.smear))) * (1 - ease(.12, .5, abs(n0(s.edge)))); this.tuck = (this.tuck || 0) + (tuck - (this.tuck || 0)) * min(1, dt * 5); set('tuck', this.tuck);
    this.air = air > .05 ? min(1, this.air + dt * 9) : max(0, this.air - dt * 12); set('air', this.air); this.tilt = max(abs(n0(s.edge)), (this.tilt || 0) * exp(-dt / .5)); this.light += ((ground && v > 5 ? (1 - ease(.25, .95, load)) * ease(.3, .7, this.tilt) : 0) - this.light) * min(1, dt * 16); set('hush', max(this.air * SOUND.airHush * exp(-max(0, air - .1) / .55), this.light * SOUND.lightHush));
    // the longer the arc is held under load, the fuller it sounds
    this.held += ((ground ? ease(1.2, 2.6, load) * clamp(n0(s.carve), 0, 1) : 0) - this.held) * min(1, dt * (load > 1.2 ? 1.7 : 9)); set('grow', this.held);
    this.woods += (n0(view.woods) - this.woods) * min(1, dt * 2.5); set('woods', this.woods); set('low', n0(view.low)); set('airs', SOUND.airs[view.light] ?? 1); set('open', .55 + .45 * (1 - this.woods)); set('tumble', s.crash ? clamp(v / 9, 0, 1) : 0);
    // lumps under the ski: when the load jumps and no turn explains it
    this.soft += (load - this.soft) * min(1, dt * 9); const jump = load - this.soft; if (ground && v > 5 && jump > .42 - .2 * C && this.t - this.lumpT > .09 && D < .7) { this.lumpT = this.t; this.out.push(['lump', clamp((jump - .15) * .75, .1, 1), Math.random() < .5 ? 0 : 1]); }
    // rolling over and over
    if (s.crash) { this.roll += v * dt; if (this.roll > 1.5) { this.roll -= 1.2 + Math.random() * 1.3; this.out.push(['tumble', clamp(v / 14, .2, 1) * (.6 + .4 * Math.random())]); } }
    for (const q of view.passes || []) this.out.push(['pass', q[0], v, q[1], q[2]]);
    // breath: slow at the top, quick after hard turns, and out with the push of the legs
    this.effort = clamp(this.effort + dt * ((s.crash ? .05 : ease(1.25, 2.4, load) * .10 + ease(.45, .8, n0(s.crouch)) * .02) - (.018 + .05 * this.effort)), 0, 1); const calm = 1 - this.effort, len = 1.05 + 2.3 * calm * calm;
    // standing: at the pace of the breath you see (skier.js), unless it tells us itself (event `breath`)
    this.puff = clamp(this.puff + (v > 8 ? dt * .03 * max(0, load - .8) : -dt * .055), 0, 1); if (v < 2.2 && !s.crash) this.phase += dt * 2 * (.30 + .44 * this.puff) * (this.inhale ? .86 : 1.2); else this.phase += dt / len;
    if (this.phase > 1 && !s.crash && air < .05 && (this.t - this.seen > 4 || !this.inhale)) { this.breathe(!this.inhale, (.035 + .12 * this.effort + (v < 2 ? .035 : 0)) * (1 - .5 * ease(8, 18, v))); }
    // the only other soul up here
    this.caw -= dt * (v < 12 ? 1 : .4); if (this.caw < 0 && view.light !== 'aurora') { this.caw = 28 + Math.random() * 45; const pan = Math.random() * 1.8 - .9, n = 2 + (Math.random() * 2 | 0), g = .05 + .06 * Math.random(); for (let i = 0; i < n; i++) this.out.push(['caw', Math.random() * 6 | 0, pan, g, i * (.75 + .5 * Math.random())]); }
    if ((this.horn -= dt * (v < 9 ? 1 : .25)) < 0) { this.horn = 110 + Math.random() * 160; this.out.push(['horn', (.011 + .006 * Math.random()), -.5 + Math.random() * .5]); }
    const cable = n0(view.cable); set('cable', cable); set('people', (view.light === 'aurora' ? .5 : 1) * ease(.955, .995, n0(view.low)) * (1 - ease(5, 14, v) * .7)); if (cable > .08 && (this.mast -= dt) < 0) { this.mast = 5 + Math.random() * 9; this.out.push(['mast', .10 * cable, n0(view.cableSide) * .8]); }
    const out = this.out; this.out = []; return out;
  }
  breathe(inn, g) { this.inhale = inn; this.phase = this.v < 2.2 ? 0 : inn ? .45 : 0; this.out.push(['breath', inn ? 'in' : 'out', Math.random() * 6 | 0, g * (.7 + .5 * Math.random()) * (inn ? .55 : 1), .92 + .12 * Math.random() + .08 * this.effort]); }
}
