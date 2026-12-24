// Where to stand and where to come in: on snow, not in a tree, not in each other. And how a newcomer is led along behind a friend.
export const PLACE = {
  apart: 1.6,          // m   nobody nearer to anybody than this
  rounds: [1.9, 2.6, 3.4, 4.6, 6.5], // m   how far from a standing friend we look for room, nearest first
  behind: 1.0,         // s   behind a skiing friend, on their own track
  lane: 1.9,           // m   between two people at the top
  gap: 1.05,           // s   the distance kept while being led
};
export const SIDE = [0, 1, -1, 2, -2, 3, -3, 4]; // which place each colour has
const { sin, cos, atan2, hypot, abs, min, max } = Math, wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function makePlaces(world){
  const clear = (x, z, room = 0) => { for (const o of world.near?.(x, z, 3 + room) || []) if (hypot(o.x - x, o.z - z) < Math.max(o.r + .9, o.soft + .35) + room) return false; return true; };
  const level = (x, z, y, d) => abs(world.ground(x, z).y - y) < .35 + d * .75;
  const alone = (x, z, others) => others.every(o => !o.s || hypot(o.s.x - x, o.s.z - z) > PLACE.apart);
  const api = { clear,
    lane(colour){ const a = world.start, k = SIDE[colour % 8] * PLACE.lane, yaw = a.yaw || 0; for (const back of [0, 1.5, -1.5, 3]) { const x = a.x - cos(yaw) * k - sin(yaw) * back, z = a.z + sin(yaw) * k - cos(yaw) * back; if (clear(x, z)) return { x, z, yaw }; } return { ...a, yaw }; },
    // f = a friend as shown; others = everybody shown. Returns { x, z, yaw, speed }.
    beside(f, others = [], colour = 1){
      const s = f.s, rest = others.filter(o => o !== f && o.here);
      if (s.speed > 2.5 && !s.crash) { // in behind, on snow they have just skied over themselves
        const T = f.trail, now = T.length ? T[T.length - 1].at : 0; for (let i = T.length - 1; i >= 0; i--) { const p = T[i]; if (now - p.at < PLACE.behind * 120 || !p.ok) continue; if (hypot(p.x - s.x, p.z - s.z) < 3 || !alone(p.x, p.z, rest)) continue; return { x:p.x, z:p.z, yaw:p.go, speed:p.speed }; }
        const go = atan2(s.vx, s.vz); for (const t of [1, 1.4, .7]) for (const a of [0, 1.5, -1.5, 3, -3]) { const x = s.x - sin(go) * s.speed * t - cos(go) * a, z = s.z - cos(go) * s.speed * t + sin(go) * a; if (clear(x, z, .5) && clear(x + sin(go) * 5, z + cos(go) * 5, .3) && alone(x, z, rest)) return { x, z, yaw:go, speed:s.speed }; } }
      const y = world.ground(s.x, s.z).y, first = colour & 1 ? 1 : -1; for (const d of PLACE.rounds) for (const a of [0, .35, -.35, .8, -.8, 1.3, -1.3]) for (const side of [first, -first]) { const t = s.yaw - side * (Math.PI / 2 + a), x = s.x + sin(t) * d, z = s.z + cos(t) * d; if (clear(x, z) && level(x, z, y, d) && alone(x, z, others)) return { x, z, yaw:s.yaw, speed:0 }; }
      return { x:s.x - cos(s.yaw) * 2, z:s.z + sin(s.yaw) * 2, yaw:s.yaw, speed:0 }; },
    // One moment between two places a and b of an old track (pack.js, packLine), as the skis were there: only what a track needs.
    along(a, b, u, o){ const d = hypot(b.x - a.x, b.z - a.z), h = (p, m, q, n) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * q + (u3 - u2) * n; }, m = (x, y) => x + (y - x) * u, x = h(a.x, sin(a.go) * d, b.x, sin(b.go) * d), z = h(a.z, cos(a.go) * d, b.z, cos(b.go) * d), go = a.go + wrap(b.go - a.go) * u, yaw = a.yaw + wrap(b.yaw - a.yaw) * u, v = m(a.v, b.v), edge = m(a.edge, b.edge), load = m(a.load, b.load), tip = clamp(abs(edge) / .6, 0, 1), out = edge > 0 ? 0 : 1, half = .15 + .04 * tip, ahead = .13 * tip * Math.sign(edge);
      Object.assign(o, { x, z, vx:sin(go) * v, vz:cos(go) * v, vy:0, speed:v, yaw, skid:m(a.skid, b.skid), snow:world.snow(x, z), crash:null, air:0 }); for (let i = 0; i < 2; i++) { const p = i ? half : -half, f = i ? ahead : -ahead, k = o.skis[i], mine = i === out; Object.assign(k, { x:x - cos(yaw) * p + sin(yaw) * f, z:z + sin(yaw) * p + cos(yaw) * f, yaw, edge, load:load * (mine ? .5 + .3 * tip : .5 - .3 * tip), sink:m(a.sink, b.sink), on:a.on && b.on }); } return o; },
    // Hands that ski after a friend, in their tracks.
    follow(s, f){ const T = f.trail, o = f.s, far = hypot(o.x - s.x, o.z - s.z), go = s.speed > 1.5 ? atan2(s.vx, s.vz) : s.yaw, want = max(6, s.speed * .75); let aim = o, best = 1e9, i0 = T.length - 1; for (let i = T.length - 1; i >= 0; i--) { const d = hypot(T[i].x - s.x, T[i].z - s.z); if (d < best) { best = d; i0 = i; } }
      for (let i = i0; i < T.length; i++) if (hypot(T[i].x - s.x, T[i].z - s.z) > want) { aim = T[i]; break; }
      const off = wrap(go - atan2(aim.x - s.x, aim.z - s.z)), keep = max(3.2, o.speed * PLACE.gap), over = s.speed - o.speed; const brake = clamp((over * .28 + (keep - far) * .18), 0, 1), stop = o.speed < 1.5 && far < 5; return stop ? { x:0, y:0, press:0, brake:1, jump:false } : { x:clamp(off * 1.7, -1, 1), y:far > keep * 1.6 && s.speed < 7 ? .9 : 0, press:far > keep * 1.6 ? 1 : far > keep ? .35 : 0, brake:brake > .15 ? brake : 0, jump:false }; } };
  return api;
}
