// A friend, a tenth of a second ago. From uneven, late, missing parcels to a skier who moves as beautifully as you do. No pictures, no network: tests/together.mjs runs it alone.
//
//  1. Every parcel carries the sender's own clock: whole steps of 1/120 s, the same steps their skis were moved with. Where they were at a step is exact, however unevenly parcels arrive.
//  2. We play that clock again, `late` behind the quickest parcel seen lately: enough that the next one is nearly always here already. It follows changes by running a few percent faster or slower, never by a leap.
//  3. Between two parcels a smooth curve goes through both places with both speeds. Skis, hips and height of the snow are worked out again on our own ground, so nobody sinks or floats.
//  4. When nothing comes we carry on along the same arc for a quarter of a second, then let them brake to a stop. When it comes again they are led back softly; when they are far off, they start afresh there.
import { FLAG } from './pack.js';
export const SMOOTH = {
  every: 6,             // steps  between parcels: 120 / 6 = 20 a second
  slow: 30,             // steps  the same while standing quite still
  least: 9, most: 42,   // steps  how late a friend is drawn, after the quickest parcel: 75 to 350 ms, by itself as small as the line allows
  spare: 1.5,           // steps  kept in hand on top of what the last seconds needed
  calm: 5,              // s      how long an uneven moment on the line is remembered
  hurry: .09,           //        the most the clock runs faster or slower to come right
  guess: 30,            // steps  go on along the same arc for so long without news ...
  brake: 5,             // m/s2   ... then slow down like this until they stand
  lead: 7,              // 1/s    how firmly they are led back to where they really are
  far: 14,              // m      further off than this they don't slide there, they start afresh
};
const { sin, cos, atan2, abs, sign, min, max, hypot, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, wrap = a => atan2(sin(a), cos(a)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, HZ = 120;
const STANCE = { min:.42, max:1.06 }; // the same legs as in ride.js

// The ground under a whole ski, as the ride feels it (ride.js, #under)
const g0 = {}, g1 = {}, g2 = {}, UP = { x:0, y:1, z:0, h:0 };
export function under(world, x, z, yaw, o = {}){ const a = .75, dx = sin(yaw) * a, dz = cos(yaw) * a, c = world.ground(x, z, g0), p = world.ground(x + dx, z + dz, g1), q = world.ground(x - dx, z - dz, g2), nx = 2 * c.nx + p.nx + q.nx, ny = 2 * c.ny + p.ny + q.ny, nz = 2 * c.nz + p.nz + q.nz, l = hypot(nx, ny, nz); o.x = nx / l; o.y = ny / l; o.z = nz / l; o.h = c.y; return o; }

// ---- the sender's side: one moment of the ride, ready to be packed. `before` = { yaw, phi, leg } one step ago, for the rates.
export function moment(world, s, before, dt, out = {}){
  const g = under(world, s.x, s.z, s.yaw, out.g ||= {}); Object.assign(out, { x:s.x, z:s.z, height:s.air ? max(0, s.height) : 0, vx:s.vx, vy:s.vy, vz:s.vz, yaw:s.yaw, phi:tilt(s, g), leg:s.leg, edge:s.edge, load:s.load, turnRate:s.turnRate, sink:s.skis[0].sink || 0, fore:s.fore, roll:s.roll, press:s.press, smear:s.smear, carve:s.carve, skid:s.skid, limit:s.limit, chatter:s.chatter, save:s.save, bend:s.bend, flow:s.flow, pushing:s.pushing, air:s.air, t:s.t, crash:s.crash, home:s.home });
  out.yawRate = before ? wrap(s.yaw - before.yaw) / dt : 0; out.phiRate = before ? (out.phi - before.phi) / dt : 0; out.legRate = before ? (s.leg - before.leg) / dt : 0; out.flags = (s.air > 0 ? FLAG.air : 0) | (s.crash ? FLAG.crash : 0) | (s.home ? FLAG.home : 0) | (s.finished ? FLAG.finished : 0); return out;
}
// Which way the skis' frame lies on snow with this normal: F along them, R to their right.
const A = { fx:0, fy:0, fz:0, rx:0, ry:0, rz:0 }; function lay(n, yaw){ const x = sin(yaw), z = cos(yaw), y = -(n.x * x + n.z * z) / n.y, l = hypot(1, y), a = A; a.fx = x / l; a.fy = y / l; a.fz = z / l; a.rx = a.fy * n.z - a.fz * n.y; a.ry = a.fz * n.x - a.fx * n.z; a.rz = a.fx * n.y - a.fy * n.x; return a; }
// How far the hips lean from straight out of the snow, + to the right.
export function tilt(s, n){ const a = lay(n, s.yaw), x = s.com.x - s.x, y = s.com.y - s.y + (s.skis[0].sink || 0) * .85, z = s.com.z - s.z; return atan2(x * a.rx + y * a.ry + z * a.rz, x * n.x + y * n.y + z * n.z); }

const LERP = ['edge', 'load', 'turnRate', 'sink', 'fore', 'roll', 'press', 'smear', 'carve', 'skid', 'limit', 'chatter', 'save', 'bend', 'flow', 'pushing'];
const PARTS = ['x', 'z', 'yaw', 'phi', 'leg'];
const curve = (p0, m0, p1, m1, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * m1; };
const newer = (a, b) => { const d = (a - b) & 65535; return d > 0 && d < 32768; }; // counting that goes round

// ---- the receiver's side
export class Mate {
  // now(): this computer's clock, in steps. place = homeOf(world): what everybody looks at from the bottom.
  constructor(world, bus, now, place = null){
    Object.assign(this, { world, bus, now, place, list:[], seen:new Set(), told:[], T:null, base:null, lows:[], needs:[], late:SMOOTH.least + 4, rate:1, seq:null, dry:0, stat:{ got:0, lost:0, old:0, dry:0, cuts:0, late:0 }, n:{ x:0, y:1, z:0, h:0 }, off:{ x:0, z:0, yaw:0, phi:0, leg:0, vx:0, vz:0, vyaw:0, vphi:0, vleg:0, on:false }, was:null, err:0, tick:0, run:0, ready:false, fresh:true });
    this.s = { t:0, x:0, y:0, z:0, vx:0, vy:0, vz:0, speed:0, yaw:0, slip:0, lean:0, edge:0, load:1, radius:1e9, carve:1, skid:0, fore:0, crouch:.2, air:0, height:0, crash:null, snow:null, chatter:0, limit:0, bend:0, press:0, roll:0, leg:.93, flow:0, smear:0, save:0, turnT:0, turnRate:0, pushing:0, finished:false, home:null, com:{ x:0, y:0, z:0 }, skis:[{}, {}] };
    this.o = {}; // the moment being shown
  }

  // A parcel, already checked by unpack(). `ahead` = sent at once for later (someone hid their window and their skier comes to a stop by itself): says nothing about the line.
  push(o, ahead = false, at = this.now()){
    const L = this.list; this.stat.got++; this.typing = !!(o.flags & FLAG.typing);
    if (!ahead) {
      if (this.seq !== null) { const d = (o.seq - this.seq) & 65535; if (d > 0 && d < 200) this.stat.lost += d - 1; else if (d > 65335) this.stat.lost = max(0, this.stat.lost - 1); } if (this.seq === null || newer(o.seq, this.seq)) this.seq = o.seq;
      const gap = at - o.w; if (this.base !== null && abs(gap - this.base) > HZ * 12) { if (at - (this.again ?? -1e9) < HZ) return; this.again = at; this.list.length = 0; this.lows.length = 0; this.needs.length = 0; this.base = null; this.T = null; } // their clock is another one now
      // the quickest parcel of the last seconds tells how the two clocks lie
      const slot = Math.floor(at / HZ), last = this.lows[this.lows.length - 1]; if (last?.slot === slot) last.v = min(last.v, gap); else { this.lows.push({ slot, v:gap }); while (this.lows.length > 12 || this.lows[0].slot < slot - 20) this.lows.shift(); } let b = 1e18; for (const l of this.lows) b = min(b, l.v); this.base = b;
      // how late would have been late enough for this one: it was needed when the one before it had been played
      const n = this.lastNew; if (n && o.w > n.w) { if (o.w - n.w <= SMOOTH.every * 4 + 2 && !(n.flags & FLAG.slow)) this.needs.push({ at, v:gap - b + (o.w - n.w) }); } if (!n || o.w > n.w) this.lastNew = o;
      if (L.length && L[L.length - 1].ahead && o.w < L[L.length - 1].w) while (L.length && L[L.length - 1].ahead) L.pop(); // back sooner than planned
    } else o.ahead = true;
    if (this.T !== null && o.w < this.T - 1 && L.length > 1 && L[L.length - 1].w > o.w) { this.stat.old++; this.#hear(o); return; }
    let i = L.length; while (i && L[i - 1].w > o.w) i--; if (i && L[i - 1].w === o.w) return; L.splice(i, 0, o); if (L.length > 240) L.shift(); this.#hear(o); this.ready = true;
  }
  #hear(o){ for (const e of o.events) { const k = e.id; if (this.seen.has(k)) continue; this.seen.add(k); if (this.seen.size > 48) this.seen.delete(this.seen.values().next().value); if (this.told.length < 32) this.told.push(e); } if (o.events.length) this.told.sort((a, b) => a.w - b.w); }

  // How late we want to be: so that all but the worst three in a hundred of the last seconds would have been in time. Those are guessed over.
  #aim(at){ const N = this.needs; while (N.length && N[0].at < at - SMOOTH.calm * HZ) N.shift(); const top = [], n = 1 + Math.floor(N.length * .03); for (const { v } of N) { let i = top.length; while (i && top[i - 1] < v) i--; if (i < n) { top.splice(i, 0, v); if (top.length > n) top.pop(); } } return clamp((top.length ? top[top.length - 1] : SMOOTH.every) + SMOOTH.spare, SMOOTH.least, SMOOTH.most); }

  // One step of 1/120 s. Fills this.s and tells what happened. Returns false until there is somebody to show.
  step(dt = 1 / HZ){
    const L = this.list; if (!L.length) return this.shown || false; const at = this.now();
    if (this.base !== null) { if (!(this.tick++ % 12)) this.want = this.#aim(at); this.late += clamp(this.want - this.late, -.022, .04); const T = at - this.base - this.late;
      if (this.T === null || abs(T - this.T) > HZ * .6) { this.T = T; this.rate = 1; this.err = 0; } else { this.err += (T - this.T - this.err) * .03; this.rate = 1 + clamp(this.err * .02, -SMOOTH.hurry, SMOOTH.hurry); this.T += dt * HZ * this.rate; } }
    else if (this.T === null) this.T = L[0].w; else this.T += dt * HZ;
    const T = this.T; while (L.length > 1 && L[1].w <= T) L.shift();
    this.stat.late = this.late / HZ; this.#show(dt, T); while (this.told.length && this.told[0].w <= T) { const e = this.told.shift(); if (T - e.w < HZ * .7) this.#tell(e); } this.shown = true; return true;
  }

  #show(dt, T){
    const L = this.list, a = L[0], b = L[1], o = this.o, s = this.s, off = this.off; let run = a.run, guess = 0; o.pace = 1; // pace = how much of the time they really skied: less than all when their computer stutters
    if (b && T >= a.w) {
      const w = b.w - a.w, real = max(0, w - ((b.lost - a.lost) << 16 >> 16)) / HZ, d = hypot(b.x - a.x, b.z - a.z), leap = b.run !== a.run || d > 4 + 1.7 * max(hypot(a.vx, a.vz), hypot(b.vx, b.vz)) * w / HZ;
      if (leap) { const from = b.run !== a.run ? max(a.w, b.w - b.t * HZ) : b.w - 1; if (T < from) this.#guess(a, (T - a.w) / HZ, o); else { this.#guess(b, (T - b.w) / HZ, o); run = b.run; if (run === a.run) run = -1; } }
      else { o.pace = real * HZ / w; const u = (T - a.w) / w, y0 = a.y ??= this.world.ground(a.x, a.z).y + a.height, y1 = b.y ??= this.world.ground(b.x, b.z).y + b.height, dyaw = wrap(b.yaw - a.yaw);
        o.x = curve(a.x, a.vx * real, b.x, b.vx * real, u); o.z = curve(a.z, a.vz * real, b.z, b.vz * real, u); o.y = a.air || b.air ? curve(y0, a.vy * real, y1, b.vy * real, u) : null; o.yaw = a.yaw + curve(0, a.yawRate * real, dyaw, b.yawRate * real, u); o.phi = curve(a.phi, a.phiRate * real, b.phi, b.phiRate * real, u); o.leg = curve(a.leg, a.legRate * real, b.leg, b.legRate * real, u);
        o.vx = mix(a.vx, b.vx, u); o.vy = mix(a.vy, b.vy, u); o.vz = mix(a.vz, b.vz, u); for (const k of LERP) o[k] = mix(a[k], b[k], u); o.t = b.t - (1 - u) * real; const near = u < .5 ? a : b; o.flags = near.flags;
        // what begins or ends between the two begins at its own moment
        const left = (b.w - T) / HZ, gone = (T - a.w) / HZ; o.air = b.air ? max(0, b.air - left) : a.air ? a.air + gone : 0; if (b.air && b.air < left) o.air = 0; o.crash = b.crash ? b.crash.t >= left ? { ...b.crash, t:b.crash.t - left } : null : a.crash ? { ...a.crash, t:a.crash.t + gone } : null; o.home = b.home ? b.home.t >= left || a.home ? b.home : null : null; o.still = b.home?.still ? max(0, b.home.still - left) : 0; }
    } else { guess = max(0, (T - a.w) / HZ); this.#guess(a, (T - a.w) / HZ, o); }
    if (guess > .02 && !a.ahead && hypot(a.vx, a.vz) > .5) { if (!this.dry) this.stat.dry++; this.dry = guess; } else this.dry = 0;
    // Whatever changed our mind about where they are (late news, a guess that was wrong): what is shown goes on without a step, and is led to the truth.
    const p = this.was, k = SMOOTH.lead, h = dt * this.rate; let new_ = this.fresh || (run !== -1 && run !== this.run) || (run === -1 && !this.jumping);
    if (p && !new_) { const ex = p.x + (p.vx + o.vx * o.pace) / 2 * h - o.x, ez = p.z + (p.vz + o.vz * o.pace) / 2 * h - o.z, ey = wrap(p.yaw - o.yaw), ep = p.phi - o.phi, el = p.leg - o.leg, d = hypot(ex, ez); if (d > SMOOTH.far) { new_ = true; this.stat.cuts++; }
      else { if (d > .03) { off.x += ex; off.z += ez; off.vx += p.vx - o.vx * o.pace; off.vz += p.vz - o.vz * o.pace; off.on = true; } if (abs(ey) > .16) { off.yaw += ey; off.on = true; } if (abs(ep) > .12) { off.phi += ep; off.on = true; } if (abs(el) > .06) { off.leg += el; off.on = true; } } }
    this.was = { x:o.x, z:o.z, vx:o.vx * o.pace, vz:o.vz * o.pace, yaw:o.yaw, phi:o.phi, leg:o.leg };
    if (new_) { this.jumping = run === -1; if (run !== -1) this.run = run; this.fresh = false; this.runs = (this.runs || 0) + 1; off.on = false; for (const c in off) if (c !== 'on') off[c] = 0; this.#fill(o, dt, true); this.bus.emit('start', { x:s.x, z:s.z }); return; }
    if (run !== -1) this.jumping = false;
    if (off.on) { let left = 0; for (const c of PARTS) { const v = 'v' + c; off[v] += (-k * k * off[c] - 2 * k * off[v]) * dt; off[c] += off[v] * dt; left += abs(off[c]) + abs(off[v]) * .1; o[c] += off[c]; } if (o.y !== null) o.y = max(o.y, this.world.ground(o.x, o.z).y); if (left < .002) { off.on = false; for (const c of PARTS) off[c] = off['v' + c] = 0; } }
    this.#fill(o, dt, false);
  }

  // Nothing newer: on along the same arc, then to a stop. Also used a little backwards, right after a start.
  #guess(a, t, o){ t = max(-.5, t);
    const V = hypot(a.vx, a.vz), wait = SMOOTH.guess / HZ, go = a.crash ? wait : min(t, wait), slow = max(0, t - go), brake = a.crash ? 9 : SMOOTH.brake, stop = V / brake, far = V * go + (slow < stop ? V * slow - brake * slow * slow / 2 : V * V / (2 * brake)), v = max(0, V - brake * slow), u = ease(0, .5, slow), dir = atan2(a.vx, a.vz), w = -clamp(a.turnRate, -1.6, 1.6), bend = w * go, half = V > .01 ? dir + bend / 2 : a.yaw; for (const k of LERP) o[k] = a[k];
    o.x = a.x + sin(half) * far; o.z = a.z + cos(half) * far; o.vx = sin(dir + bend) * v; o.vz = cos(dir + bend) * v; o.vy = V > .01 ? a.vy * v / V : 0; o.y = null; o.air = 0; if (a.air) { const y0 = a.y ??= this.world.ground(a.x, a.z).y + a.height, y = y0 + a.vy * t - 4.905 * t * t, g = this.world.ground(o.x, o.z).y; if (y > g) { o.y = y; o.air = a.air + t; o.vy = a.vy - 9.81 * t; } }
    const across = ease(.1, .9, slow) * (V > 2 ? 1 : 0), side = a.turnRate >= 0 ? 1 : -1; o.yaw = a.yaw + (V > .5 ? bend : 0) - side * across * 1.25 * (a.crash ? 0 : 1); o.phi = a.phi * (1 - u) + side * .12 * across * ease(0, 4, v); o.leg = mix(a.leg, .93, u); o.roll = a.roll * (1 - u); o.edge = a.edge * (1 - u) + side * .3 * across; o.load = mix(a.load, 1, u); o.turnRate = v ? a.turnRate * (1 - u) : 0; o.skid = max(a.skid * (1 - u), across * ease(0, 3, v)); o.smear = max(a.smear * (1 - u), across * ease(0, 3, v)); o.press = a.press * (1 - u); for (const k of ['limit', 'chatter', 'save', 'bend', 'pushing']) o[k] = a[k] * (1 - u);
    o.t = a.t + t; o.flags = a.flags; o.crash = a.crash ? { ...a.crash, t:max(0, a.crash.t + t) } : null; o.home = a.home; o.still = a.home?.still ? a.home.still + t : 0; if (t < 0) o.t = max(0, o.t);
  }

  // From the moment to everything the picture and the sound read (docs/CONTRACT.md, ride.s), on our own ground.
  #fill(o, dt, fresh){
    const s = this.s, w = this.world, n = under(w, o.x, o.z, o.yaw, this.n), a = lay(n, o.yaw), cp = cos(o.phi), sp = sin(o.phi), bx = n.x * cp + a.rx * sp, by = n.y * cp + a.ry * sp, bz = n.z * cp + a.rz * sp, air = o.air > 0 && o.y !== null && !o.crash;
    s.x = o.x; s.z = o.z; s.y = air ? max(o.y, n.h) : n.h; s.height = s.y - n.h; s.air = air ? o.air : 0; s.vx = o.vx; s.vz = o.vz; s.vy = air ? o.vy : -(o.vx * n.x + o.vz * n.z) / n.y; s.speed = hypot(s.vx, s.vy, s.vz); s.yaw = wrap(o.yaw); s.t = o.t; s.snow = w.snow(o.x, o.z);
    for (const k of LERP) s[k] = o[k]; s.leg = clamp(o.leg, STANCE.min, STANCE.max); s.crouch = clamp((STANCE.max - s.leg) / (STANCE.max - STANCE.min), 0, 1); const sink = s.sink; s.com.x = s.x + bx * s.leg; s.com.y = s.y - sink * .85 + by * s.leg; s.com.z = s.z + bz * s.leg; s.lean = atan2(-bx * cos(s.yaw) + bz * sin(s.yaw), by);
    s.slip = s.speed > .8 ? wrap(s.yaw - atan2(s.vx, s.vz)) : 0; s.radius = abs(s.turnRate) > 1e-4 ? min(1e9, s.speed / abs(s.turnRate)) : 1e9; const side = abs(s.roll) > .06 ? sign(s.roll) : this.side || 0; if (side !== this.side) { this.side = side; s.turnT = 0; } else s.turnT += dt; s.finished = !!(o.flags & FLAG.finished);
    const out = s.edge > 0 ? 0 : 1, tip = clamp(abs(s.edge) / .6, 0, 1), share = mix(.5, mix(.84, .58, s.snow.powder), tip), half = mix(.15, .19, tip), ahead = .13 * tip * sign(s.edge);
    for (let i = 0; i < 2; i++) { const k = s.skis[i], p = i ? half : -half, q = i ? ahead : -ahead, mine = i === out; k.x = s.x + a.rx * p + a.fx * q; k.z = s.z + a.rz * p + a.fz * q; k.y = w.ground(k.x, k.z, g0).y - sink + s.height; k.yaw = s.yaw; k.edge = s.edge * (mine ? 1 : .94); k.load = s.load * (mine ? share : 1 - share); k.carve = s.carve; k.sink = sink; k.on = !air && !o.crash; }
    // what can be read off the skier is told from there, so that it is never missed
    const c = o.crash, was = s.crash; if (c && !was) { s.crash = { t:c.t, kind:c.kind, speed:c.speed, side:c.side, spin:0, dur:clamp(.95 + c.speed * .035, 1.1, 2) }; if (!fresh) this.bus.emit('crash', { kind:c.kind, speed:c.speed }); } else if (c) { was.t = c.t; was.spin += was.side * s.speed * .35 * dt; } else if (was) { s.crash = null; if (!fresh) this.bus.emit('up', {}); }
    const h = o.home, wasH = s.home; if (h && !c) { const first = !wasH, still0 = wasH?.still || 0; if (first) s.home = { t:0, still:0, look:this.place?.look || { x:s.x, y:s.y + 100, z:s.z - 100 }, eye:this.place?.eye || null, side:0 }; s.home.t = h.t; s.home.side = h.side; s.home.still = max(still0, o.still || 0); if (first && !fresh) this.bus.emit('finish', { t:s.t, speed:s.speed }); if (s.home.still && !still0 && !fresh) this.bus.emit('home', { x:s.x, z:s.z }); } else if (!h) s.home = null;
  }
  #tell(e){ const s = this.s, v = s.speed; switch (e.n) {
    case 'edge': return this.bus.emit('edge', { side:e.side, speed:v, power:e.a }); case 'bite': return this.bus.emit('bite', { side:e.side, load:s.load }); case 'slip': return this.bus.emit('slip', { amount:e.a, side:e.side }); case 'pop': return this.bus.emit('pop', { power:e.a, side:e.side, ...(e.mark ? { jump:true } : {}) });
    case 'takeoff': return this.bus.emit('takeoff', { speed:v }); case 'land': return this.bus.emit('land', { power:e.a, clean:e.mark, air:e.b, speed:v }); case 'save': return this.bus.emit('save', { power:e.a });
    case 'brush': { let best = null, d = 3; for (const o of this.world.near?.(s.x, s.z, 3) || []) { const q = hypot(o.x - s.x, o.z - s.z) - max(o.r, o.soft); if (q < d) { d = q; best = o; } } if (best) this.bus.emit('brush', { x:best.x, y:s.y + .8, z:best.z, kind:best.kind, thing:best, power:e.a }); } } }
}
// What the main bus tells, small enough to send along. `w` = the step it happened.
export function note(n, e, w, id){ const o = { n, id, w, side:e.side || 0, mark:false, a:0, b:0 }; if (n === 'edge' || n === 'save' || n === 'brush') o.a = e.power; else if (n === 'slip') o.a = e.amount; else if (n === 'pop') { o.a = e.power; o.mark = !!e.jump; } else if (n === 'land') { o.a = e.power; o.mark = !!e.clean; o.b = e.air; } return o; }
