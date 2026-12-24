// Listens to friends: where they are from your ears, what their skis do, who is near enough to be heard in full. The sound of it is made in guests.js. Alone, nothing in here runs.
import { SOUND, P, GEO, MATES } from './tuning.js'; import { Listener } from './listen.js'; import { compose } from './tune.js';
const { sin, cos, max, min, abs, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, n0 = v => Number.isFinite(v) ? v : 0, SIZE = GEO.length + P.length;

export class Company {
  constructor() { this.mates = new Map(); this.clock = 0; this.began = 0; this.free = Array.from({ length:MATES }, (_, i) => i); this.signs = []; this.quiet = 0; this.buf = Array.from({ length:MATES + 1 }, (_, n) => new Float32Array(n * SIZE)); this.out = []; this.x = this.z = null; this.list = []; this.view = { yaw:0, ridge:0, low:.5, woods:0 }; }
  // from the main bus
  hear(name, e = {}) {
    if (name === 'start') this.began = this.clock; else if (name === 'finish') this.total = n0(e.t);
    else if (name === 'home') this.chorus = true;
    else if (name === 'friend') { this.many = this.clock - (this.lastCame ?? -9) < 3 ? this.many + 1 : 0; this.lastCame = this.clock; this.sign(e.id, this.many > 1 ? 'came' : 'come', .5); } else if (name === 'friendGone') this.sign(e.id, 'go', 0); else if (name === 'said') this.sign(e.id, e.kind || 'text', 0, e);
  }
  sign(id, kind, wait = 0) { if (this.signs.length < 6 && !this.signs.some(s => s.id === id && s.kind === kind)) this.signs.push({ id, kind, wait }); }
  // Somebody new. Their own Listener turns their ride into numbers with the very rules that turn yours.
  meet(f) {
    const slot = this.free.shift(); if (slot === undefined) return null; const m = { f, id:f.id, slot, ears:new Listener(), d:99, x:null, z:null, full:0, turns:[], gone:false, lost:0, colour:f.colour | 0, tell:[] };
    f.bus?.on('*', (e, n) => { if (m.gone) return; if (n === 'edge' || n === 'finish') this.turned(m); if (n !== 'home' && n !== 'breath') m.ears.hear(n, e); }); this.mates.set(f.id, m); return m;
  }
  // one turn of theirs is over: kept for the tune at the end, with the moment it happened on our clock
  turned(m) { const a = m.ears.arc; if (!a || a === m.last) return; m.last = a; const len = m.ears.now - a.a; if (len < .3 || len > 12 || a.v < 3) return; m.turns.push({ at:this.clock - len / 2, side:a.side, power:clamp((a.peak - 1) / 1.6, 0, 1), clean:a.clean > .72, low:m.low, len }); if (m.turns.length > 900) m.turns.shift(); }
  // your own list for the tune has just been made: friends' turns are set to it
  set(lead) { const o = this.join; this.join = null; return o ? compose(lead, o, SOUND.replayWait, SOUND.replayFor) : null; }
  // me = your own ride.s. Gives back { g: numbers for every friend, e: what to tell } or null when there is nobody.
  frame(dt, me, yaw, friends, view) {
    this.clock += dt; const n = friends?.size || 0; if (!n && !this.mates.size && !this.signs.length) { this.chorus = false; return null; } const out = this.out = [];
    for (const [id, m] of this.mates) if (friends?.get(id) !== m.f) { m.gone = true; out.push([m.slot, 'go']); this.mates.delete(id); this.left ||= new Map(); this.left.set(id, m); this.rest ||= []; this.rest.push([m.slot, .8]); }
    if (this.rest) for (let i = this.rest.length - 1; i >= 0; i--) if ((this.rest[i][1] -= dt) < 0) { this.free.push(this.rest[i][0]); this.rest.splice(i, 1); }
    // your ears are a little behind you, between you and the eye, so that who you see beside you is heard beside you
    const fx = sin(yaw), fz = cos(yaw), ex = me.x - fx * 2.2, ez = me.z - fz * 2.2, moved = this.x !== null && hypot(ex - this.x, ez - this.z) > 9; this.x = ex; this.z = ez; const v = this.view; v.yaw = yaw; v.ridge = n0(view?.ridge); this.list.length = 0;
    if (friends) for (const f of friends.values()) {
      const s = f.s; if (!s || f.here === false || !Number.isFinite(s.x + s.z)) continue; let m = this.mates.get(f.id); if (!m) { m = this.meet(f); if (!m) continue; out.push([m.slot, 'come']); } this.list.push(m);
      const dx = s.x - ex, dz = s.z - ez, dy = n0(s.y - me.y), flat = hypot(dx, dz), d = hypot(flat, dy), ahead = dx * fx + dz * fz, right = -dx * cos(yaw) + dz * sin(yaw), jump = m.x !== null && hypot(s.x - m.x, s.z - m.z) > 5 + 45 * dt; if (jump || moved) out.push([m.slot, 'cut']); m.x = s.x; m.z = s.z;
      const near = jump || moved || !dt ? 0 : clamp((m.d - d) / dt / 6, 0, 1); m.loom = (m.loom || 0) + (near - (m.loom || 0)) * min(1, dt * 4); // coming nearer: a little louder, so that you know in time
      m.d = d; m.pan = right / max(2.2, flat) * .96; m.rear = clamp(-ahead / max(3, flat), 0, 1); m.rel = hypot(n0(s.vx) - n0(me.vx), n0(s.vz) - n0(me.vz)); m.low = clamp((n0(this.top) - n0(s.y)) / max(50, n0(this.top) - n0(this.end)), 0, 1);
      const tell = m.ears.frame(dt, s, v); if (!f.away) for (const e of tell) if (e[0] !== 'start') out.push([m.slot, ...e]);
    }
    // the nearest few in full; who is in keeps a small advantage, so that it doesn't flicker between two
    this.list.sort((a, b) => a.d * (a.full ? .8 : 1) - b.d * (b.full ? .8 : 1)); const g = this.buf[this.list.length]; let o = 0;
    this.list.forEach((m, i) => { m.full = i < SOUND.friendsFull && m.d < 55 ? 1 : 0; const at = SOUND.friendsAt, gain = min(SOUND.friendsTop, at / (at * .6 + m.d) * (1 + SOUND.friendsLoom * m.loom)) * ease(210, 150, m.d) * (m.f.away ? 0 : 1); g[o] = m.slot; g[o + 1] = gain; g[o + 2] = m.pan; g[o + 3] = m.rear; g[o + 4] = m.d; g[o + 5] = ease(9, 2, m.d); g[o + 6] = m.rel; g[o + 7] = m.full; g.set(m.ears.p, o + GEO.length); o += SIZE; });
    // signs one after the other, never a rattle
    this.quiet -= dt; for (const s of this.signs) s.wait -= dt; const i = this.quiet < 0 ? this.signs.findIndex(s => s.wait < 0) : -1; if (i >= 0) { const s = this.signs.splice(i, 1)[0], m = this.mates.get(s.id) || this.left?.get(s.id); this.quiet = .28; if (m || !s.id) out.push([m ? m.slot : -1, 'sign', s.kind, m ? m.colour : 0]); }
    if (this.chorus) { this.chorus = false; const T = max(10, this.total || this.clock - this.began), others = []; for (const m of [...this.mates.values(), ...(this.left?.values() || [])]) { const notes = m.turns.map(t => ({ ...t, u:(t.at - this.began) / T })).filter(t => t.u >= 0 && t.u <= 1); if (notes.length) others.push({ colour:m.colour, notes }); } if (others.length) this.join = others; }
    return { g:this.list.length ? g : null, e:out.length ? out : null };
  }
}
