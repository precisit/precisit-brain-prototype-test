// The body as an answer to the forces: from the numbers of the ride to a frame (place + turn) for every bone, solved anew each moment. No clips.
// Everything happens in the slope's own frame at the skier's feet: x = the skier's left, y = straight out of the snow, z = where the skis point. The same convention as tools/skier/rig.py.
import * as T from 'three';
import { BODY as K } from './tuning.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), to = (rate, dt) => 1 - Math.exp(-rate * dt);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), M = new T.Matrix4(), X = V(1,0,0), Y = V(0,1,0), Z = V(0,0,1);
const { sin, cos, abs, sign, min, max, sqrt, atan2, hypot } = Math;
export const SIDES = ['L', 'R'], OUT = [1, -1];
// spring with weight: x follows the goal, w = quickness, z = damping
// Small steps when pictures come slowly: one long step makes a stiff spring grow without end (skis into the sky below 27 pictures a second).
export class Spring { constructor(x = 0){ this.x = x; this.v = 0; } to(g, w, dt, z = 1){ const n = Math.max(1, Math.ceil(dt * w / .7)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((g - this.x) * w * w - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; } set(x){ this.x = x; this.v = 0; } }
const qx = Q(), qy = Q(), qz = Q(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V();
const turned = (out, roll, yaw, pitch) => out.copy(qz.setFromAxisAngle(Z, roll)).multiply(qy.setFromAxisAngle(Y, yaw)).multiply(qx.setFromAxisAngle(X, pitch));  // lean, then twist, then bow
function frameYX(out, y, x){ a1.copy(y).normalize(); a2.copy(x).addScaledVector(a1, -x.dot(a1)).normalize(); a3.crossVectors(a2, a1); return out.setFromRotationMatrix(M.makeBasis(a2, a1, a3)); }
function frameYZ(out, y, z){ a1.copy(y).normalize(); a3.copy(z).addScaledVector(a1, -z.dot(a1)).normalize(); a2.crossVectors(a1, a3); return out.setFromRotationMatrix(M.makeBasis(a2, a1, a3)); }
function frameZY(out, z, y){ a3.copy(z).normalize(); a1.copy(y).addScaledVector(a3, -y.dot(a3)).normalize(); a2.crossVectors(a1, a3); return out.setFromRotationMatrix(M.makeBasis(a2, a1, a3)); }

export class Poser {
  constructor(rig, world){
    this.world = world; this.rig = rig; this.off = {}; for (const k in rig.off) this.off[k] = V(...rig.off[k]); this.len = rig.len;
    this.q = {}; this.p = {}; for (const b of [...rig.main, 'skiL', 'skiR']) { this.q[b] = Q(); this.p[b] = V(); }
    this.at = V(); this.basis = Q(); this.n = V(0,1,0); this.R = V(); this.F = V();
    this.lean = new Spring(); this.leg = new Spring(.93); this.ang = new Spring(); this.pit = new Spring(); this.hip = new Spring(); this.twist = new Spring(); this.gaze = new Spring(); this.edge = [new Spring(), new Spring()];
    this.hand = [0,1].map(() => ({ x:new Spring(), y:new Spring(), z:new Spring() })); this.pole = [0,1].map(() => ({ x:new Spring(), y:new Spring(), z:new Spring() })); this.knee = [V(), V()]; this.touch = [0, 0]; this.planted = [0, 0]; this.flexSide = [0, 0]; this.kneeFlex = [0, 0]; this.tip = [V(), V()];
    this.foot = [0,1].map(() => ({ x:0, z:0, yaw:0, w:0, t:1, up:0, a:[0,0,0] })); this.soft = 0; this.swim = [0, 0]; this.grip = [V(), V()]; this.dig = [0, 0]; this.stuck = [null, null]; this.size = 1; this.me = { bow:0, wide:0, quiet:1 }; this.eyes = null; this.sayT = 99; this.sayHand = 1; this.sayUp = 0; this.fresh = true; this.time = 0; this.real = [V(), V()]; this.dirs = [V(), V()]; this.jumped = true; this.dt = 1/60; this.wasT = 0;
  }
  // turning on the spot: one ski after the other is lifted and put down where the ride has it by now, the one on the side of the turn first
  #tread(dt, s, fresh){ const calm = s.speed < .7 && !(s.air > .05) && !s.crash, f = this.foot; for (let i = 0; i < 2; i++) { const k = s.skis[i], F = f[i], o = f[1 - i]; if (fresh || (F.w < .02 && !calm)) { F.w = 0; F.t = 1; F.up = 0; F.x = k.x; F.z = k.z; F.yaw = k.yaw; continue; }
      if (F.w < .02) { F.x = k.x; F.z = k.z; F.yaw = k.yaw; } F.w += ((calm ? 1 : 0) - F.w) * to(calm ? 12 : 7, dt); const turn = wrap(k.yaw - F.yaw), way = hypot(k.x - F.x, k.z - F.z);
      if (F.t < 1) { F.t = min(1, F.t + dt / mix(.40, .26, clamp(abs(turn) * 2, 0, 1))); const u = ease(.12, .9, F.t); F.x = mix(F.a[0], k.x, u); F.z = mix(F.a[1], k.z, u); F.yaw = F.a[2] + wrap(k.yaw - F.a[2]) * u; F.up = sin(Math.PI * F.t) ** 1.3; }
      else { F.up = 0; if (calm && o.t >= 1 && (abs(turn) > .12 || way > .13) && ((turn > 0 ? 0 : 1) === i || abs(wrap(s.skis[1 - i].yaw - o.yaw)) < abs(turn) * .8 || way > .13)) { F.t = 0; F.a = [F.x, F.z, F.yaw]; } } } }
  reset(){ this.fresh = true; this.jumped = true; }
  // 120 times a second: what has weight and needs time
  step(dt, s){
    const w = this.world, fresh = this.fresh, sp = max(s.speed, .01), air = s.air > .05, snap = fresh ? 1 : 0; this.time += dt; this.s = s;
    const g = w.ground(s.x, s.z), k = snap || to(air ? 5 : 16, dt); if (fresh) { this.n.set(g.nx, g.ny, g.nz); this.quiet = s.yaw; this.phase = 0; this.side = 0; this.sinceEdge = 9; this.tuck = 0; this.fly = 0; this.push = 0; this.pushT = 0; this.save = 0; this.smear = 0; this.load = 1; this.loadSlow = 1; this.plantT = 9; this.plantSide = 0; this.rollWas = 0; this.period = 2; this.idle = 1; this.lastPlant = 0; this.home = 0; this.puffT = 0; }
    this.n.x += (g.nx - this.n.x) * k; this.n.y += (g.ny - this.n.y) * k; this.n.z += (g.nz - this.n.z) * k; this.n.normalize();
    const fx = sin(s.yaw), fz = cos(s.yaw), n = this.n; this.F.set(fx, -(n.x*fx + n.z*fz) / n.y, fz).normalize(); this.R.crossVectors(this.F, n);  // right
    this.#tread(dt, s, fresh); this.soft += (clamp(s.snow.powder + .5 * s.snow.chop, 0, 1) - this.soft) * (snap || to(9, dt));
    // the balance line, from the ride's own hips when it has them
    let lean = s.lean, leg = mix(1.0, .5, s.crouch ?? .2); if (s.com) { a4.set(s.com.x - s.x, s.com.y - s.y, s.com.z - s.z); lean = atan2(a4.dot(this.R), a4.dot(n)); leg = a4.length() / this.size; }
    if (fresh) { this.lean.set(lean); this.leg.set(leg); this.edge.forEach((e, i) => e.set(s.skis[i].edge || 0)); }
    this.lean.to(mix(lean, 0, this.home || 0), 34, dt); { const up = max(this.home || 0, this.idle * .85 * (1 - .6 * this.push) * (1 - .5 * this.puffT)); this.leg.to(mix(leg, 1.03, up), mix(24, 6, up), dt); } this.edge.forEach((e, i) => { const g = (s.skis[i].edge || 0) * (1 - .8 * (this.home || 0)), d = g - lean; e.to(lean + K.ankleGive * Math.tanh(d / K.ankleGive), 38, dt); });
    const L = this.lean.x, side = abs(L) > .05 ? sign(L) : this.side; if (side !== this.side) { this.period = mix(this.period, min(3, this.sinceEdge), .6); this.side = side; this.sinceEdge = 0; } this.sinceEdge += dt;
    // falling in first, bending against it as the pressure builds
    this.load = mix(this.load, s.load ?? 1, snap || to(20, dt)); this.loadSlow = mix(this.loadSlow, s.load ?? 1, snap || to(3, dt));
    const bent = ease(.12, .95, abs(L)) * mix(.55, 1, ease(1, 1.7, this.load)) * mix(.45, 1, ease(0, .55, this.sinceEdge)); this.ang.to(bent, 9, dt);
    this.smear += ((s.smear ?? s.skid) - this.smear) * (snap || to(9, dt)); const roll = s.roll ?? L / 1.05, straight = 1 - ease(.08, .42, abs(roll));
    this.tuck += ((s.press ?? 0) * straight * (1 - this.smear) * ease(5, 10, sp) * (air ? .5 : 1) - this.tuck) * (snap || to(4.5, dt)); this.fly += ((air ? 1 : 0) - this.fly) * (snap || to(air ? 7 : 10, dt)); this.save += (max(s.save || 0, 0) - this.save) * (snap || to(10, dt));
    this.idle += ((1 - ease(.4, 3, sp)) - this.idle) * (snap || to(3, dt)); this.push += ((s.pushing || 0) - this.push) * (snap || to(6, dt)); this.pushT += dt * mix(.75, 1.15, ease(1, 7, sp));
    // home: turn and look back up at what you did
    const H = s.home, still = H?.still || 0; this.home += ((still > .35 ? 1 : 0) - this.home) * (snap || to(2.2, dt)); this.puffT = max(0, (this.puffT || 0) + (sp > 8 ? dt * .03 * max(0, this.load - .8) : -dt * .055)); this.puffT = min(1, this.puffT);   // how much out of breath, 0..1
    let toLook = 0, upLook = 0; if (H?.look) { const dx = H.look.x - s.x, dz = H.look.z - s.z; toLook = wrap(atan2(dx, dz) - s.yaw); upLook = atan2((H.look.y ?? s.y) - s.y - 1.6, hypot(dx, dz)); }
    // somebody to look at, or something to say
    this.sayT += dt; this.sayUp = ease(0, .32, this.sayT) * (1 - ease(1.7, 2.3, this.sayT)) * (1 - this.tuck) * (1 - this.fly); const E = this.eyes, near = E ? this.idle : 0; this.with = (this.with || 0) + (near - (this.with || 0)) * (snap || to(2.6, dt)); if (E) { const dx = E.x - s.x, dz = E.z - s.z; this.toE = wrap(atan2(dx, dz) - s.yaw); this.upE = atan2(E.y - s.y - 1.62 * this.size, hypot(dx, dz)); }
    // the quiet upper body
    const go = sp > 1.5 ? atan2(s.vx, s.vz) : s.yaw, fall = atan2(n.x, n.z), steep = ease(.08, .3, hypot(n.x, n.z)) * ease(1, 5, sp), spun = air ? ease(.5, 1.6, abs(wrap(s.yaw - go))) : 0, goal = air ? s.yaw + wrap(go - s.yaw) * .5 * (1 - spun) : go + wrap(fall - go) * K.fallLine * steep * (1 - this.tuck) + clamp(wrap(fall - s.yaw), -1, 1) * K.valley * this.idle * ease(.04, .22, hypot(n.x, n.z));   // standing across the hill one looks a little to the valley
       // in the air the shoulders go round with the skis, a little late
    this.quiet += wrap(goal - this.quiet) * (snap || to(air ? 11 : K.quiet * this.me.quiet * mix(1, 2.4, this.idle), dt)); let tw = wrap(this.quiet - s.yaw); tw = K.twist * Math.tanh(tw / K.twist); tw = mix(tw, clamp(toLook, -.85, .85), this.home); tw = mix(tw, clamp((this.toE || 0) * .5, -.6, .6), this.with * (1 - this.home * .5)); if (fresh) this.twist.set(tw); this.twist.to(tw, mix(15, 3.2, this.home), dt);
    const look = wrap(go - (s.turnRate || 0) * K.look * (1 - .5 * this.tuck) - s.yaw); if (fresh) this.gaze.set(look); this.gaze.to(mix(clamp(look, -1.5, 1.5), clamp(toLook, -1.95, 1.95), this.home) + this.idle * (1 - .8 * this.home) * .35 * sin(this.time * .55) * ease(-.2, .6, sin(this.time * .23)), mix(7, 4, this.home), dt); this.nod = mix(0, -upLook * .7, this.home); { const w = this.with; if (w > .001) { this.seek = (this.seek ?? this.gaze.x) + (clamp(this.toE || 0, -1.75, 1.75) - (this.seek ?? this.gaze.x)) * (snap || to(5, dt)); this.gazeE = mix(this.gaze.x, this.seek, w); this.nod = mix(this.nod, -(this.upE || 0) * .8 - .08, w); } else { this.gazeE = this.gaze.x; this.seek = this.gaze.x; } }
    // folding and bowing
    const fold = clamp((1.02 - this.leg.x) / .56, 0, 1); this.fold = fold; const pitch = mix(mix(K.pitch[0], K.pitch[1], fold), K.tuckPitch, this.tuck) + .16 * (s.fore || 0) - .14 * this.fly - .10 * this.smear - .12 * this.idle + .10 * clamp(this.load - 1.6, 0, 1.5) * (1 - this.tuck) + this.me.bow;
    const hip = mix(mix(K.pelvisPitch[0], K.pelvisPitch[1], fold), 1.02, this.tuck) - .1 * this.fly - .08 * this.idle; if (fresh) { this.pit.set(pitch); this.hip.set(hip); } { const up = max(this.home, this.idle * .8 * (1 - .7 * this.push) * (1 - .4 * this.puffT)); this.pit.to(mix(pitch, .13, up), mix(12, 4, up), dt); this.hip.to(mix(hip, .10, up), mix(14, 5, up), dt); }
    // pole touch: when the lean is on its way out and turns are short, the new inside hand reaches
    const going = -(roll - this.rollWas) / dt * sign(this.rollWas || 1); this.rollWas = roll; this.plantT += dt;
    if (going > 1.1 && abs(roll) < .5 && abs(roll) > .1 && this.plantT > .5 && this.sinceEdge > .2 && sp > 3 && !air && this.smear < .75) { this.plantT = 0; this.plantSide = roll > 0 ? 0 : 1; this.plantK = K.plant * mix(1, .35, ease(1.1, 2.1, this.period)) * (1 - this.tuck); }
    this.#hands(dt, s, fresh, air, sp);
    if (fresh) this.fresh = false;
  }
  // Where the hands want to be, from the base of the neck, in a frame that keeps level: outwards, up, ahead
  #hands(dt, s, fresh, air, sp){
    const L = this.lean.x, turn = ease(.2, .95, abs(L)) * (1 - this.tuck), inside = L > 0 ? 1 : 0, w = sp * .02, t = this.time;
    const pt = this.plantT, reach = ease(0, .13, pt) * (1 - ease(.17, .42, pt)) * (this.plantK || 0), pass = ease(.16, .3, pt) * (1 - ease(.32, .7, pt)) * (this.plantK || 0); this.lastPlant = reach;
    for (let i = 0; i < 2; i++) { const isIn = i === inside, T0 = isIn ? K.inside_ : K.outside, h = this.hand[i], o = OUT[i]; let x = mix(K.hands[0], T0[0], turn) + this.me.wide, y = -mix(K.hands[1], T0[1], turn), z = mix(K.hands[2], T0[2], turn);
      x = mix(x, K.tuck[0], this.tuck); y = mix(y, -K.tuck[1], this.tuck); z = mix(z, K.tuck[2], this.tuck);
      const f = this.fly * (1 - this.tuck * .7); x = mix(x, K.fly[0], f); y = mix(y, -K.fly[1] + .10 * sin(t * 5 + i * 2.4) * ease(.4, 1.2, s.air), f); z = mix(z, K.fly[2] + .08 * sin(t * 4.1 + i * 3), f);
      if (i === this.plantSide) { x += -.05 * reach; y += .07 * reach - .10 * pass; z += .17 * reach - .13 * pass; }
      if (this.push > .01) { const c = (this.pushT % 1), a = c < .42 ? ease(0, .42, c) : 1 - ease(.42, 1, c), p = this.push; x = mix(x, .30 + .06 * a, p); y = mix(y, mix(-.10, -.52, a), p); z = mix(z, mix(.50, -.20, a), p); }
      const st = this.idle * (1 - this.push); x = mix(x, .35 + .02 * i, st); y = mix(y, -.50 + .006 * sin(t * 1.7), st); z = mix(z, .30 - .05 * i, st);
      if (this.home > .01) { const st_ = s.home?.still || 0, near = (this.s.home?.side || 1) > 0 ? 0 : 1, up = i === near ? ease(5.8, 6.7, st_) * (1 - ease(8.6, 9.9, st_)) : 0, h_ = this.home; x = mix(x, mix(.34, .44, up), h_); y = mix(y, mix(-.47, .34, up), h_); z = mix(z, mix(.24, .22, up), h_); this.salute = i === near ? up : this.salute; }
      const sy = i === this.sayHand ? this.sayUp : 0; if (sy > .001) { const st2 = this.idle; x = mix(x, .44 + .11 * sin(this.sayT * 9.5) * st2, sy); y = mix(y, .37 + .03 * (1 - st2), sy); z = mix(z, .16, sy); }
      if (this.save > .01) { const v = this.save; if (isIn) { x = mix(x, .52, v); y = mix(y, -.75, v); z = mix(z, .18, v); } else { x = mix(x, .66, v); y = mix(y, .28, v); z = mix(z, .02, v); } }
      const jolt = (this.load - this.loadSlow) * .05; y -= jolt; if (fresh) { h.x.set(x); h.y.set(y); h.z.set(z); } const W = K.handSpring * mix(1, .8, this.tuck); h.x.to(x, W, dt, K.handDamp); h.y.to(y, W, dt, K.handDamp); h.z.to(z, W * 1.05, dt, K.handDamp);
      // the pole: tip behind and outside, swinging a little; reaching forward for the touch
      let px = .20, py = -.62, pz = -.76; if (isIn) { px = mix(px, .10, turn); py = mix(py, -.40, turn); pz = mix(pz, -.92, turn); } else { px = mix(px, .30, turn); py = mix(py, -.52, turn); }
      px = mix(px, .10, this.tuck); py = mix(py, .02, this.tuck); pz = mix(pz, -1, this.tuck); if (f > .01) { px = mix(px, .45, f); py = mix(py, -.5, f); pz = mix(pz, -.75, f); }
      if (i === this.plantSide) { py = mix(py, -.93, reach); pz = mix(pz, .34, reach); pz = mix(pz, -1.05, pass); } if (this.push > .01) { const c = this.pushT % 1, a = c < .42 ? ease(0, .42, c) : 1 - ease(.42, 1, c); py = mix(py, mix(-.98, -.45, a), this.push); pz = mix(pz, mix(-.12, -.95, a), this.push); px = mix(px, .06, this.push); }
      px = mix(px, .30, st); py = mix(py, -.94, st); pz = mix(pz, .20 - .14 * i, st); if (this.home > .01) { const near = (this.s.home?.side || 1) > 0 ? 0 : 1, up = i === near ? (this.salute || 0) : 0, h_ = this.home; px = mix(px, mix(.12, .22, up), h_); py = mix(py, mix(-.98, .93, up), h_); pz = mix(pz, mix(.06, -.05, up), h_); }
      if (sy > .001) { px = mix(px, .24, sy); py = mix(py, .90, sy); pz = mix(pz, -.12, sy); }
      const p = this.pole[i]; if (fresh) { p.x.set(px); p.y.set(py); p.z.set(pz); } p.x.to(px, 15, dt, .55); p.y.to(py, 17, dt, .6); p.z.to(pz, 17, dt, .6); }
  }

  // only where it is, for pictures in which somebody far away keeps their pose
  place(){ const s = this.s; a1.copy(this.R).negate(); this.basis.setFromRotationMatrix(M.makeBasis(a1, this.n, this.F)); this.at.set(s.x, s.y, s.z); }
  say(){ this.sayT = 0; this.sayHand = this.idle > .5 ? 1 : this.lean.x > 0 ? 0 : 1; }
  // once a picture: the frames
  solve(){
    this.dt = clamp(this.time - this.wasT, 0, .05); if (this.dt === 0 && !this.jumped) this.dt = 1e-6; this.wasT = this.time;
    const { s, q, p, off, len, n, R, F, world } = this, L = this.lean.x, A = abs(L), sd = sign(L) || 1, t = this.time, turn = ease(.1, .9, A); a1.copy(R).negate(); this.basis.setFromRotationMatrix(M.makeBasis(a1, n, F)); this.at.set(s.x, s.y, s.z);
    const local = (x, y, z, out) => { a4.set(x - s.x, y - s.y, z - s.z); return out.set(-a4.dot(R), a4.dot(n), a4.dot(F)).multiplyScalar(1 / this.size); };
    const buzz = s.chatter || 0, shake = buzz * sin(t * 107), shake2 = buzz * sin(t * 91 + 1.3);
    // --- skis and boots
    let cuts = 0; const foot = [0, 1].map(i => { const T_ = this.foot[i], k_ = s.skis[i], k = T_.w > .02 ? { ...k_, x:mix(k_.x, T_.x, T_.w), z:mix(k_.z, T_.z, T_.w), yaw:k_.yaw + wrap(T_.yaw - k_.yaw) * T_.w } : k_; if (k !== k_) k.y = k_.y + world.ground(k.x, k.z).y - world.ground(k_.x, k_.z).y; const f = 'foot' + SIDES[i], ski = 'ski' + SIDES[i], fx = sin(k.yaw), fz = cos(k.yaw), r = .6, e = this.edge[i].x * (1 + .0) + shake * K.chatter[1] * (i ? -1 : 1);
      const hA = world.ground(k.x + fx*r, k.z + fz*r).y, hB = world.ground(k.x - fx*r, k.z - fz*r).y, inAir = this.fly; local(k.x, k.y, k.z, a5); const lift = T_.up * T_.w * .055;
      const w_ = s.snow, soft = this.soft * (1 - inAir), swim = soft * ease(1.5, 9, s.speed) * (K.swim[0] + K.swim[1] * (k.sink || 0)) * mix(1, .45, this.smear); this.swim[i] = swim; const cut = (1 - inAir) * (1 - soft) * mix(1, .35, w_.ice) * (K.cut[0] + K.cut[1] * sin(min(1.2, abs(e))) * clamp(k.load ?? 1, .3, 1.6)); cuts += cut / 2;      // at speed the skis plane: tips up, tails deep
      const dy = mix((hA - hB) / (2*r) + swim + lift * 1.1, this.F.y / hypot(this.F.x, this.F.z) + .10 * inAir * ease(.1, .5, s.air), inAir); a2.set(fx, dy, fz).normalize(); const fwd = V(-a2.dot(R), a2.dot(n), a2.dot(F)); // in the slope's frame
      const up = V(-sin(e), cos(e), 0); up.addScaledVector(fwd, -up.dot(fwd)).normalize(); const c = p[ski]; c.copy(a5); const ground = (hA + hB) / 2 - world.ground(k.x, k.z).y; c.y += max(0, ground) * .5 * (1 - inAir) + K.skiWaist * sin(abs(e)) - cut + lift;     // the lower edge is the deepest: so far it cuts in c.x += shake2 * K.chatter[0];
      frameZY(q[ski], fwd, up); q[f].copy(q[ski]); p[f].copy(c).addScaledVector(up, K.stack + this.rig.ankle); return { up, fwd, c }; });
    // --- hips: over the feet along the balance line, further back the deeper the knees
    const mid = a5.addVectors(p.footL, p.footR).multiplyScalar(.5), H = max(.36, this.leg.x), fold = this.fold, alpha = mix(K.ankle[0], K.ankle[1], fold) + .10 * (s.fore || 0) + .10 * this.tuck, up = cos(L), hipAt = V(), D = max(.3, H - .165);
    const rise = clamp((D - len.shin * cos(alpha)) / len.thigh, .05, 1), back = len.shin * sin(alpha) - len.thigh * sqrt(1 - rise * rise); this.alpha = alpha;
    hipAt.set(-sin(L) * H - sd * K.inside * turn * this.ang.x, up * H, back * .92 + .015 + .05 * (s.fore || 0)); hipAt.y -= cuts; hipAt.y += K.breath * (.3 + .5 * this.puffT) * sin(t * mix(1.9, 4.6, this.puffT)) * this.idle; hipAt.x += (.012 * sin(t * .8) - K.lower * clamp((n.x * R.x + n.z * R.z) * 3, -1, 1) - .045 * (this.foot[0].up * this.foot[0].w - this.foot[1].up * this.foot[1].w)) * this.idle;          // the weight is on the lower ski, and on the one that stands
    // --- pelvis and chest
    const roll = L * mix(K.hips[0], K.hips[1], this.ang.x), chestRoll = L * mix(K.chest[0], K.chest[1], this.ang.x) + this.save * clamp(L / .15, -1, 1) * .35, tw = this.twist.x, pq = q.pelvis; turned(pq, roll, tw * K.hipTwist, this.hip.x);
    turned(q.chest, chestRoll, tw, this.pit.x + (.012 + .020 * this.puffT) * sin(t * mix(1.9, 4.6, this.puffT)) * this.idle + (this.push > .01 ? this.push * .3 * (this.pushT % 1 < .42 ? ease(0, .42, this.pushT % 1) : 1 - ease(.42, 1, this.pushT % 1)) : 0));
    // the legs decide how far the hips may go: the outside leg long but never stretched, the inside one deeply bent but never crushed
    const far = (len.thigh + len.shin) * .978, close = .335, hj = [V(), V()];
    for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) { const i = k & 1 ? 1 - j : j; hj[i].copy(off['thigh' + SIDES[i]]).applyQuaternion(pq).add(hipAt); a4.subVectors(hj[i], p['foot' + SIDES[i]]); const d = a4.length(); if (d > far) hipAt.addScaledVector(a4, -(d - far) / d); else if (d < close) hipAt.addScaledVector(a4, (close - d) / d * .7); }
    p.pelvis.copy(hipAt);
    for (let i = 0; i < 2; i++) { const S = SIDES[i], f = foot[i], hip = hj[i].copy(off['thigh' + S]).applyQuaternion(pq).add(hipAt), ank = p['foot' + S]; p['thigh' + S].copy(hip);
      // the knee: where the boot would have it, as near as the length of the thigh allows
      const flex = clamp(alpha + (i === (L > 0 ? 1 : 0) ? .20 * turn : -.04 * turn), .1, .72); const want = a4.copy(f.up).multiplyScalar(cos(flex)).addScaledVector(f.fwd, sin(flex)); want.x += -sd * K.kneeIn * turn * .5; want.normalize();
      a2.subVectors(hip, ank); const d = clamp(a2.length(), .2, len.thigh + len.shin - .001), u = a3.copy(a2).normalize(), along = (d*d + len.shin*len.shin - len.thigh*len.thigh) / (2*d), h = sqrt(max(0, len.shin*len.shin - along*along)); const ahead = V().copy(f.fwd).addScaledVector(u, -f.fwd.dot(u)).normalize(), across = V().crossVectors(u, ahead), swing = clamp(want.dot(across) / max(want.dot(ahead), .22), -.62, .62); want.copy(ahead).addScaledVector(across, swing).normalize();   // a knee folds ahead, and only a little to the side
      const knee = p['shin' + S].copy(ank).addScaledVector(u, along).addScaledVector(want, h); a1.crossVectors(a5.subVectors(knee, ank), a2.subVectors(hip, knee)); const left = V().crossVectors(f.up, f.fwd).lerp(a5.copy(X).applyQuaternion(pq), .4).normalize(), hinge = V().copy(a1).normalize(); if (hinge.dot(left) < 0) hinge.negate(); hinge.lerp(left, .25 + .75 * (1 - ease(.0, .04, h)));
      const y1 = V().subVectors(hip, knee), y2 = V().subVectors(knee, ank); frameYX(q['thigh' + S], y1, hinge); frameYX(q['shin' + S], y2, hinge); this.kneeFlex[i] = Math.acos(clamp(y1.normalize().dot(y2.normalize()), -1, 1)); this.flexSide[i] = Math.asin(clamp(y2.dot(a1.crossVectors(f.up, f.fwd)), -1, 1)); }
    // --- spine, neck, head
    const child = (c, par) => p[c].copy(off[c]).applyQuaternion(q[par]).add(p[par]); q.spine1.copy(pq).slerp(q.chest, .3); q.spine2.copy(pq).slerp(q.chest, .68); child('spine1', 'pelvis'); child('spine2', 'spine1'); child('chest', 'spine2'); child('neck', 'chest');
    const gz = clamp(wrap(this.gazeE ?? this.gaze.x), tw - 1.15, tw + 1.15); turned(q.head, L * K.head + chestRoll * .12, gz, .10 + .10 * this.fold - .02 * this.tuck - .04 * this.idle + (this.nod || 0)); q.neck.copy(q.chest).slerp(q.head, .5); child('head', 'neck');
    // --- arms
    const level = turned(Q(), L * mix(.45, .12, this.ang.x), tw * K.handTwist, 0), base = p.neck; const wet = this.soft, c_ = this.pushT % 1, inside = L > 0 ? 1 : 0, low = ease(K.touch[0], K.touch[1], A) * ease(.9, 1.5, this.load) * (1 - this.tuck);
    for (let i = 0; i < 2; i++) { const S = SIDES[i], o = OUT[i], h = this.hand[i], hand = V(h.x.x * o, h.y.x, h.z.x).applyQuaternion(level).add(base); const reach = i === inside ? max(low, this.save) : 0;
      if (reach > 0) { a4.set(p['foot' + S].x * .2 + hipAt.x + o * .30, 0, .34 + .1 * this.save); const g0 = this.#snow(a4.x, a4.z); a4.y = g0 + mix(.085, .05, reach); hand.lerp(a4, reach * .92); }
      // a pole that carries something stands in the snow up to its basket: the hand goes there where that is so
      const P0 = this.pole[i], busy = (1 - this.sayUp * (i === this.sayHand ? 1 : 0)) * (1 - (this.home > .01 && this.salute ? this.salute * (i === ((s.home?.side || 1) > 0 ? 0 : 1) ? 1 : 0) : 0)) * (1 - this.fly) * (1 - this.save), stand = this.idle * (1 - this.push) * busy, dig = max(stand, this.push * busy * (c_ < .40 ? ease(0, .06, c_) : 1 - ease(.40, .5, c_)), i === this.plantSide ? ease(.45, .8, this.lastPlant) * busy : 0), deep_ = mix(K.pole[0], K.pole[1], wet) * dig; this.dig[i] = dig;
      if (stand > .01) { const d0 = a5.set(P0.x.x * o, P0.y.x, P0.z.x).applyQuaternion(level).normalize(), L0 = this.rig.pole, g0 = this.grip[i], gap = this.#snow(hand.x + g0.x + d0.x * L0, hand.z + g0.z + d0.z * L0) - deep_ - (hand.y + g0.y + d0.y * L0); hand.y += clamp(gap, -.46, .30) * stand; if (gap < -.12) { P0.x.x += (.10 - P0.x.x) * min(1, -gap - .12) * stand; } }
      const floor = this.#snow(hand.x, hand.z) + .075; if (hand.y < floor + .06) { const d = hand.y - floor; hand.y = floor + (d < -.06 ? 0 : (d + .06) * (d + .06) / .24); } { const H = this.real[i]; if (this.jumped) H.copy(hand); else { a5.subVectors(hand, H); const d = a5.length(), most = (.9 + 2.2 * this.save + 14 * d) * this.dt; if (d > most) hand.copy(H).addScaledVector(a5, most / d); H.copy(hand); } } this.touch[i] = ease(.12, .0, hand.y - floor);
      // shoulder blade gives a little towards the hand
      const cl = 'clav' + S, qc = q[cl].copy(q.chest); child(cl, 'chest'); const sh = p['arm' + S]; child('arm' + S, cl); a4.subVectors(hand, sh).applyQuaternion(Q().copy(q.chest).invert()); const len1 = len.arm + len.fore; qc.multiply(qy.setFromAxisAngle(Y, -o * clamp(a4.z * .35, -.1, .28))).multiply(qz.setFromAxisAngle(Z, o * clamp((a4.y + .28) * .5, -.06, .30))); child('arm' + S, cl);
      a2.subVectors(hand, sh); let d = a2.length(); const mx = len1 * .985; if (d > mx) { hand.copy(sh).addScaledVector(a2, mx / d); a2.subVectors(hand, sh); d = mx; } d = max(d, .12); const u = V().copy(a2).normalize(), along = (d*d + len.arm*len.arm - len.fore*len.fore) / (2*d), hh = sqrt(max(0, len.arm*len.arm - along*along));
      const hint = V(o * mix(.80, .35, this.tuck), mix(-.62, -.9, this.tuck), -.30 + .2 * this.tuck).applyQuaternion(level); hint.addScaledVector(u, -hint.dot(u)).normalize(); const el = p['fore' + S].copy(sh).addScaledVector(u, along).addScaledVector(hint, hh); p['hand' + S].copy(hand);
      const y1 = V().subVectors(sh, el), y2 = V().subVectors(el, hand), hinge = V().crossVectors(a4.copy(y1).negate(), a5.copy(y2).negate()); if (hinge.lengthSq() < 1e-7) hinge.copy(X); if (hinge.dot(a4.copy(X).applyQuaternion(q.chest)) < 0) hinge.negate(); frameYX(q['arm' + S], y1, hinge); frameYX(q['fore' + S], y2, hinge);
      // the fist holds the pole across; the wrist gives, but not more than a wrist can
      const P = this.pole[i], dir = V(P.x.x * o, P.y.x, P.z.x).applyQuaternion(level).normalize(); y2.normalize(); const c = dir.dot(y2), lim = .62; if (abs(c) > lim) { dir.addScaledVector(y2, sign(c) * lim - c).normalize(); }
      // nobody puts the pole on their own ski
      if (stand > .01) { const need = .20 - o * (hand.x + this.grip[i].x + dir.x * this.rig.pole - p['foot' + S].x); if (need > 0) { dir.x += o * need / this.rig.pole * stand; dir.normalize(); } }
      const Lp = this.rig.pole, G = this.grip[i], hold = () => { a1.copy(y2).addScaledVector(dir, -y2.dot(dir)).normalize(); a2.crossVectors(dir, a1); return G.copy(a1).multiplyScalar(-.088).addScaledVector(a2, -.0408 * o); };          // the shaft runs through the palm, not through the wrist
      hold(); const base2 = V().copy(hand).add(G), tipY = base2.y + dir.y * Lp, gy = this.#snow(base2.x + dir.x * Lp, base2.z + dir.z * Lp) + .02 * (1 - dig) - deep_;
      // put down while moving: the tip stays where it is, the hand goes on past it
      if (dig > .5 && s.speed > .4 && !this.jumped) { let A = this.stuck[i]; if (!A && tipY < gy + .06) { A = this.stuck[i] = this.toWorld(a5.copy(base2).addScaledVector(dir, Lp), V()); } if (A) { local(A.x, A.y, A.z, a5).sub(base2); const l = a5.length(); if (l > Lp * 1.10 || l < .5 || a5.y > -.2) this.stuck[i] = null; else dir.lerp(a5.divideScalar(l), .85).normalize(); } } else this.stuck[i] = null;
      if (base2.y + dir.y * Lp < gy) { const need = clamp((gy - base2.y) / Lp, -.98, .6), f = sqrt((1 - need*need) / max(1e-4, 1 - dir.y*dir.y)); dir.set(dir.x * f, need, dir.z * f); }
      { const D = this.dirs[i]; if (this.jumped) D.copy(dir); else { const an = D.angleTo(dir), most = 13 * this.dt; if (an > most) dir.copy(D).applyAxisAngle(a5.crossVectors(D, dir).normalize(), most); } for (let n = 0; n < 2; n++) { const c2 = dir.dot(y2); if (abs(c2) > .78) dir.addScaledVector(y2, sign(c2) * .78 - c2).normalize(); } D.copy(dir); }
       frameZY(q['hand' + S], a4.copy(dir).negate(), y2); hold(); this.tip[i].copy(hand).add(G).addScaledVector(dir, Lp); this.planted[i] = ease(.10, .0, this.tip[i].y - gy); }
    this.jumped = false;
    // the ride's hips are a promise; the body may be a little elsewhere
    return this;
  }
  // height of the snow over the slope's plane at a point of the slope's frame
  #snow(x, z){ const { s, R, n, F, size } = this; x *= size; z *= size; const wx = s.x - R.x*x + F.x*z, wz = s.z - R.z*x + F.z*z, y = this.world.ground(wx, wz).y; return (y - s.y - (-R.y*x + F.y*z)) * n.y / size; }
  toWorld(v, out){ return out.copy(v).multiplyScalar(this.size).applyQuaternion(this.basis).add(this.at); }
}
