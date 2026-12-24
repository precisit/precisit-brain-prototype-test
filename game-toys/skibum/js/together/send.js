// The sending half: looks at the ride at every step and has a parcel ready 20 times a second, fewer while standing still.
import { pack, FLAG } from './pack.js'; import { moment, tilt, under, note, SMOOTH } from './smooth.js';
const TELL = new Set(['edge', 'bite', 'slip', 'pop', 'takeoff', 'land', 'save', 'brush']);
export class Sender {
  constructor(world, ride, bus){ Object.assign(this, { world, ride, w:0, lost:0, seq:0, run:0, n:0, events:[], id:0, out:[], before:{}, g:{}, o:{}, more:0, still:0, skipped:null }); this.off = [bus.on('*', (e, n) => { if (n === 'start') this.run = (this.run + 1) & 255; else if (TELL.has(n)) { this.events.push(note(n, e, this.w, this.id = (this.id + 1) & 255)); if (this.events.length > 12) this.events.shift(); } })]; }
  // Once per step of the ride. `wall` = what our clock should say (steps), when the picture stutters or the window was hidden: then time went by without skiing, and we say so.
  step(wall = null){
    this.w++; if (wall !== null) { const d = wall - this.w; if (d > 60) { this.w += Math.round(d); this.lost += Math.round(d); } else if (d > 4) { this.w++; this.lost++; } else if (d < -4 && d > -600) { this.w--; this.lost--; } }
    const s = this.ride.s, k = ++this.n % SMOOTH.every; if (k === SMOOTH.every - 1) { this.before.yaw = s.yaw; this.before.leg = s.leg; this.before.phi = tilt(s, under(this.world, s.x, s.z, s.yaw, this.g)); return; } if (k) return; this.now();
  }
  now(){ const s = this.ride.s, o = moment(this.world, s, this.before, 1 / 120, this.o), calm = s.speed < .05 && !s.crash && !s.air && Math.abs(o.yawRate) < .02; o.flags |= this.more; o.w = this.w; o.lost = this.lost; o.run = this.run; this.events = this.events.filter(e => this.w - e.w < 36); // each event rides along for .3 s: five chances to arrive
    this.still = calm ? this.still + 1 : 0; if (this.still > 3) o.flags |= FLAG.slow;
    if (this.still > 3 && this.n % SMOOTH.slow) { this.skipped = pack(o); return; } if (!this.still && this.skipped) this.#send(this.skipped); this.skipped = null; this.#send(pack(o, this.events.slice(-6))); } // off again after standing: the last moment of standing goes first, so that the start is exact
  #send(b){ this.seq = (this.seq + 1) & 65535; b[1] = this.seq >> 8; b[2] = this.seq & 255; this.out.push(b); if (this.out.length > 40) this.out.shift(); }
  // This very moment, whatever the rhythm: the last one before the pictures stop.
  last(){ this.before.yaw = this.ride.s.yaw; this.before.leg = this.ride.s.leg; this.before.phi = tilt(this.ride.s, under(this.world, this.ride.s.x, this.ride.s.z, this.ride.s.yaw, this.g)); this.still = 0; this.now(); }
  // The window was hidden and is back: our clock is the wall's again, whatever we did ahead of time.
  sync(wall){ const d = Math.round(wall - this.w); this.w += d; this.lost += d; }
  next(){ return this.out.shift() || null; }
}
