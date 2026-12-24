// ?friends=3 : friends without a network, for pictures and tests. Pilots ski the same mountain on this computer; what they do goes through the real packing, and through a line that delays, jitters and loses.
//   &line=40,25,3  = milliseconds on the way, at most so many more, percent lost.  Same address = same friends.
import { Bus } from '../core/bus.js'; import { Ride } from '../ride/ride.js'; import { makePilot } from '../ride/pilots.js'; import { Sender } from './send.js'; import { unpack } from './pack.js';
const WHO = [['good', 'Ida'], ['expert', 'Jonas'], ['short', ''], ['beginner', 'Mia'], ['carve', 'Sam'], ['tuck', 'Otto'], ['clumsy', '']];
const TALK = [['wow'], ['follow'], ['race'], ['wait'], ['text', 'That view 😍'], ['text', 'left of the trees, the snow is still soft there']];
export function makePretend({ world, q, party, clock }){
  const n = Math.min(7, Math.max(0, +q.get('friends') || 0)), [ms, jitter, lost] = (q.get('line') || '40,25,2').split(',').map(Number); let r = 7; const chance = () => (r = (r * 16807) % 2147483647) / 2147483647, all = [];
  const names = (q.get('who') || '').split(',').filter(Boolean);
  for (let i = 0; i < n; i++) { const [p, name] = names[i] ? [names[i], WHO[i][1]] : WHO[i], bus = new Bus(), ride = new Ride(world, bus), id = 101 + i, f = party.add(id, { name, colour:(i + 1) % 8 }); const say = +(q.get('talk') ?? 1);
    all.push({ id, f, bus, ride, name:p, pilot:null, sender:new Sender(world, ride, bus), line:[], wait:.6 + i * .5, i, home:6 + 5 * chance(), talk:4 + i * 5 + 6 * chance(), say }); }
  // everybody stands a few metres ahead of you at first, so that you see them; then off they go, one after the other
  let begun = false; const place = p => { const at = party.places.lane(p.f.colour), a = 4 + p.i * 1.5; p.ride.reset({ x:at.x + Math.sin(at.yaw) * a, z:at.z + Math.cos(at.yaw) * a, yaw:at.yaw }); p.ride.resting = true; party.rest(p.ride.place, p.f.colour); p.pilot = makePilot(p.name, world, 11 + p.i); };
  return { all, step(dt){ if (!begun) { begun = true; all.forEach(place); }
    for (const p of all) { p.wait -= dt; const s = p.ride.s, idle = p.wait > 0; let h = idle ? { x:0, y:0, press:0, brake:s.speed > .5 ? 1 : 0, jump:false } : p.pilot(dt, s); if (!idle) p.ride.resting = false;
      if (s.home?.still > p.home) { place(p); p.wait = 1.5; } p.ride.step(dt, h); p.sender.step(); p.f.day = party.day; const b = p.sender.next(); if (b && chance() * 100 >= lost) p.line.push({ at:clock() + (ms + jitter * chance() * chance()) * .12, b });
      for (let i = 0; i < p.line.length; i++) if (p.line[i].at <= clock()) { const o = unpack(p.line[i].b); p.line.splice(i--, 1); if (o) party.hear(p.id, o); }
      if (p.say && (p.talk -= dt) < 0) { const [k, t] = TALK[Math.floor(chance() * TALK.length)]; party.said(p.id, k, t || ''); p.talk = 14 + 20 * chance(); } } } };
}
