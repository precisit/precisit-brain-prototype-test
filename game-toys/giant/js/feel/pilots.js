// Simulated hands, for tests and pictures. Each is a model of a person: late, uneven, with a plan. Same number, same hands.
import { NO_HANDS } from './swing.js'; import { clamp, dot, sub, len, unit, UP } from '../core/vec.js';
const rnd = q => () => (q = q*16807%2147483647)/2147483647, { sin, abs, sign, min, max } = Math;
const late = (f, by) => { const q = []; return (dt, s) => { q.push(f(dt, s)); return q.length > by*120 ? q.shift() : { ...NO_HANDS }; }; };   // a hand answers what the eye saw a while ago
const thumb = (f, quick = 9) => { let x = 0, y = 0, w = 0; return (dt, s) => { const h = f(dt, s), k = 1-Math.exp(-quick*dt); x += (h.x-x)*k; y += (h.y-y)*k; w += (h.water-w)*min(1, k*1.6); return { ...h, x, y, water:w < .03 ? 0 : w }; }; };
// like a child on a swing: with the movement, and back as soon as it dies out
const rock = (x, s) => { const side = dot(s.v, s.r), out = dot(sub(s.p, s.rope.a), s.r); return abs(side) > 2.6 ? sign(side) : out*x > 1.5 ? -x : x; };
export const PILOTS = {
  none:() => () => ({ ...NO_HANDS }),
  finger:() => () => ({ ...NO_HANDS, water:1 }),                                   // only one thing: the trigger, held down
  calm:seed => { const r = rnd(seed+7); let t = 0, x = 0, y = 0, on = 1, until = 0; return late(thumb((dt, s) => { t += dt; if (t > until) { until = t+2+r()*3; const k = r(); x = k < .45 ? 0 : (r() < .5 ? -1 : 1)*(.4+.5*r()); y = r() < .3 ? (r()-.5)*1.4 : 0; on = r() < .85 ? .75+.25*r() : 0; } return { ...NO_HANDS, x, y, water:on, free:false }; }, 5), .25); },
  clumsy:seed => { const r = rnd(seed+31); let x = 0, y = 0, w = 0, a = false; return thumb((dt) => { if (r() < dt*3) { x = r()*2.4-1.2; y = r()*2.4-1.2; } if (r() < dt*2.2) w = r() < .6 ? r()*1.3 : 0; if (r() < dt*1.6) a = !a; return { ...NO_HANDS, x:clamp(x, -1, 1), y:clamp(y, -1, 1), water:clamp(w), free:a }; }, 14); },
  // leans into the swing, never touches the water
  swinger:seed => { const r = rnd(seed+3); let x = 1, free = 0, wait = 2; return late(thumb((dt, s) => { if (s.rope.on) x = rock(x, s); wait -= dt; free -= dt; if (s.rope.on && wait < 0 && s.v[1] > 3 && s.angle > .75 && s.speed > 6) { free = .5+.4*r(); wait = 2.5+r()*2; } return { ...NO_HANDS, x, y:0, free:free > 0 }; }), .12); },
  // pulls in the belly of the swing, spares the pressure on the way up, lets go near the top, throws again on the way down
  skilled:seed => { const r = rnd(seed+101); let x = 1, free = 0, wait = 3, plan = 1, turns = 0; return late(thumb((dt, s) => { const low = s.angle < .95, falling = s.v[1] < 0; if (s.rope.on) x = rock(x, s); wait -= dt; free -= dt; let water = 0; if (s.rope.on) { water = s.speed < 4 ? 1 : low ? 1 : s.pressure > .75 && falling ? .8 : 0; if (wait < 0 && s.v[1] > 4 && s.angle > .85 && s.angle < 1.35 && s.speed > 10) { free = .55+.5*r(); wait = 3.5+r()*4; turns++; if (turns%3 === 0) plan = -plan; } } else water = s.fly.t > .12 && s.fly.t < .7 ? 1 : .3; const y = s.rope.on ? (s.rope.l > 19 ? .7 : s.rope.l < 11 ? -.4 : s.p[1] < 16 ? .8 : 0) : .4; return { ...NO_HANDS, x:s.rope.on ? x : plan*.7+x*.3, y, water, free:free > 0 }; }), .09); },
};
export const makePilot = (name, seed = 1) => (PILOTS[name] || PILOTS.none)(seed);
