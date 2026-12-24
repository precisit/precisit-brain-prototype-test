// The eye. It follows the hips, not the feet: so you see the skis swing out from under the body.
// Angles are thought of as a film-maker would: how steeply we look (`pitch`), where in the picture the skier stands (`place`), how far away, how wide.
import * as T from 'three'; import { HOME } from './home.js';
export const CAMERA = {
  far: 6.1, near: 4.3,       // m      distance standing still, and at full speed (closer + wider = faster, and the skier keeps their size)
  wide0: 54, wide1: 76,      // °      field of view, top to bottom, standing still and at full speed
  fast: 30,                  // m/s    what counts as full speed
  look0: 7, lookSlope: .56, lookMax: 27, // °  how far down we look: on the flat, more per degree of slope, never more than this. Less than the slope itself: so the hill falls away under you
  sky: 7,                    // °      the horizon stays at least this far inside the top of the picture
  place0: .2, place1: .38,   //        how far under the middle the skier stands (1 = the lower edge), on the flat and on 35°
  turn: .46,                 //        share of each turn the picture follows; 1 = always right behind, 0 = always down the hill
  quick: 3.4, slow: .55,     // 1/s    how fast it follows a turn, how fast it forgets the old direction
  whip: 3,                   // rad/s  never faster than this, however suddenly the skier sets off another way (a hard turn is 2)
  behind: 2.6,               // rad    but the old direction is never further behind than this
  downhill: .5,              //        on steep ground the picture turns this much towards the fall line: that is where the next turn is, and where it is steep
  ahead: .32,                // s      looks this far into the turn
  tilt: .11, tiltMax: .12,   //, rad   share of the body's lean that tilts the horizon, and the most
  heavy: .16, squeeze: .35,  // m per g  sinks and comes closer under load, rises in the light moment
  give: .13,                 // s      it is left behind a little when the skier is pulled aside, speeds up or brakes: metres per m/s of change
  low: .85,                  // m      never closer to the snow than this
  inside: .75,               // m      second view only, low and close: it rides on the inside of the turn, so the skier swings from one side of the picture to the other
  shake: 1,                  //        0 = none
};
const { sin, cos, atan2, abs, sign, min, max, hypot, exp, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, D = PI / 180;
const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => atan2(sin(a), cos(a)), k = (rate, dt) => 1 - exp(-rate * dt);

export function makeCamera({ bus, q }){
  const K = CAMERA, cam = new T.PerspectiveCamera(K.wide0, 1, .1, 120000); cam.rotation.order = 'YXZ';
  let home = null, on = false, view = +(q?.get('view') || 0), pressed = false, t = 0; const c = {}; // everything that has inertia
  const jolt = { v:0, x:0 }; bus?.on('land', e => { jolt.v -= 2.6 * e.power; }); bus?.on('crash', () => { jolt.v -= 1.6; }); bus?.on('pop', e => { c.kick = max(c.kick || 0, e.power); });
  const height = (w, x, z) => w.ground(x, z).y;
  function start(s, w){ const dir = s.speed > 2 ? atan2(s.vx, s.vz) : s.yaw; home = null; Object.assign(c, { go:dir, fast:dir, slow:dir, yaw:dir, slope:slope(s, w, dir), x:s.com.x, y:s.com.y, z:s.com.z, vx:s.vx, vz:s.vz, ox:0, oz:0, speed:s.speed, lean:0, load:1, dist:K.far * .8, lift:0, lookX:0, lookY:0, air:0, kick:0, wide:K.wide0, fall:0, back:1, aim:0, round:0, gx:0, gz:0, steep:0, down:dir, near:1 }); hill(s, w, 0); jolt.v = jolt.x = 0; on = true; }
  // How steep it is where we look: from a little behind the skier to where they will be in a second.
  function slope(s, w, yaw){ const a = 12 + s.speed * .7, x = s.com.x, z = s.com.z, y0 = height(w, x - sin(yaw) * 5, z - cos(yaw) * 5), y1 = height(w, x + sin(yaw) * a, z + cos(yaw) * a); return atan2(y0 - y1, a + 5); }

  // The lie of the hill around the skier, wider than one turn: which way is down, and how steep.
  function hill(s, w, dt){ const x = s.com.x, z = s.com.z, e = 14, a = (height(w, x - e, z) - height(w, x + e, z)) / (2 * e), b = (height(w, x, z - e) - height(w, x, z + e)) / (2 * e), f = dt ? k(1.5, dt) : 1; c.gx += (a - c.gx) * f; c.gz += (b - c.gz) * f; c.steep = Math.atan(hypot(c.gx, c.gz)); c.down = atan2(c.gx, c.gz); }

  // Trees between us and the skier, now or in a moment: walk round the skier just far enough to see past them. If that isn't enough, step closer, in front of the tree. In a fall nothing is walked round: it fades out.
  function clear(s, w, yaw, dist, dt){
    let best = 0, least = 1e9, room = 1; const list = [], N = 5;
    // Houses are walked round further, as far as beside the skier: the eye never looks through a wall. share = how much of the way back is free in a direction.
    const big = (w.near?.(c.x, c.z, dist + 1) || []).filter(o => o.r > .5 && c.y + dist * .5 < (o.y ?? 0) + o.h), share = a => { let m = 1; for (const o of big) { const ex = o.x - c.x, ez = o.z - c.z, along = -(ex * sin(yaw + a) + ez * cos(yaw + a)), q = (o.r + .4) ** 2 - (ex * ex + ez * ez - along * along); if (q > 0 && along + Math.sqrt(q) > 0) m = min(m, max(0, along - Math.sqrt(q)) / dist); } return m; };
    if (c.fall < .5) for (const t of [0, .25, .5, .75, 1]) { const a = -s.turnRate * t / 2, x = c.x + (s.vx * cos(a) + s.vz * sin(a)) * t, z = c.z + (s.vz * cos(a) - s.vx * sin(a)) * t; for (const o of w.near?.(x - sin(yaw) * dist * .55, z - cos(yaw) * dist * .55, dist * .6 + 1) || []) if (o.kind !== 'pole' && (o.soft > .5 || o.r > .4)) list.push(o.x - x, o.z - z, max(o.r, o.soft * .85) + .3, 1 - t * .7, t); }
    const blocks = (j, a) => { const dx = -sin(yaw + a) * dist, dz = -cos(yaw + a) * dist, f = clamp((list[j] * dx + list[j + 1] * dz) / (dist * dist), .15, 1.1), d = hypot(list[j] - dx * f, list[j + 1] - dz * f); return d < list[j + 2] ? 1 - d / list[j + 2] : 0; };
    const most = big.length ? 26 : 10; if (list.length || big.length && c.fall < .5) for (let i = -most; i <= most; i++) { const a = i * .09; let cost = abs(a) * .4 + abs(a - c.round) * 1.2 + (big.length ? 7 * (1 - share(a)) : 0); for (let j = 0; j < list.length; j += N) { const b = blocks(j, a); if (b) cost += list[j + 3] * (1.4 * b + .25); } if (cost < least) { least = cost; best = a; } }
    c.aim += (best - c.aim) * k(4, dt); c.round += (c.aim - c.round) * k(4, dt);
    for (let j = 0; j < list.length; j += N) if (list[j + 4] < .3 && blocks(j, c.round) > .12) { const far = hypot(list[j], list[j + 1]); if (far > 1.2) room = min(room, clamp((far - list[j + 2] * .55) / dist, .45, 1)); }
    if (big.length) room = min(room, max(.3, share(c.round)));
    c.near += (room - c.near) * k(14, dt); return c.round;
  }

  function frame(dt, s, w, h){
    if (!on) start(s, w); t += dt; const tip = !!h?.view; if (tip && !pressed) view = (view + 1) % 2; pressed = tip;
    // --- what the skier does, with the weight of a camera
    const go = c.go = s.speed > 2 ? atan2(s.vx, s.vz) : c.go + wrap(s.yaw - c.go) * (s.home ? 0 : k(s.t < 3 ? 6 : .5, dt)), aim = go - clamp(s.turnRate * K.ahead, -.5, .5) * (s.crash ? 0 : 1);
    c.fast += clamp(wrap(aim - c.fast) * k(s.crash ? 1 : K.quick, dt), -K.whip * dt, K.whip * dt); hill(s, w, dt); c.slow += (c.fast + wrap(c.down - c.fast) * K.downhill * ease(10 * D, 28 * D, c.steep) - c.slow) * k(K.slow, dt);
    if (abs(c.fast - c.slow) > K.behind) c.slow = c.fast - sign(c.fast - c.slow) * K.behind; const yaw0 = c.slow + (c.fast - c.slow) * K.turn; // both angles run on without end, never brought back to one round: or the picture would flip to the other side when the skier turns right about
    c.speed += (s.speed - c.speed) * k(1.8, dt); const v = ease(0, K.fast, c.speed) * .75 + .25 * clamp(c.speed / K.fast, 0, 1.3);
    c.slope += (max(slope(s, w, yaw0), c.steep * .72) - c.slope) * k(2.6, dt); c.lean += ((s.crash ? 0 : s.lean) - c.lean) * k(5, dt); c.load += (s.load - c.load) * k(7, dt); c.air += ((s.air > .2 ? 1 : 0) - c.air) * k(s.air ? 2.5 : 3.5, dt); c.fall += ((s.crash ? 1 : 0) - c.fall) * k(3, dt); c.kick *= 1 - k(4, dt);
    // The hips are followed at once along the ground, a little softly up and down: that is where bumps and g are felt.
    const f = k(4.5, dt), hold = v => clamp(v, -7, 7) * K.give * (1 - c.fall); c.vx += (s.vx - c.vx) * f; c.vz += (s.vz - c.vz) * f; c.ox += (hold(s.vx - c.vx) - c.ox) * k(12, dt); c.oz += (hold(s.vz - c.vz) - c.oz) * k(12, dt); c.x = s.com.x - c.ox; c.z = s.com.z - c.oz; c.y += (s.com.y - c.y + s.vy * dt) * k(9, dt) + 0; if (abs(s.com.y - c.y) > .7) c.y = s.com.y - Math.sign(s.com.y - c.y) * .7;
    jolt.v += (-90 * jolt.x - 11 * jolt.v) * dt; jolt.x += jolt.v * dt;

    // --- the picture we want
    const film = view === 1, deg = max(0, c.slope / D), steep = clamp(deg / 35, 0, 1), g = clamp(c.load - 1, -1, 2);
    const wide = c.wide = lerp(K.wide0, K.wide1, min(v, 1.1)) + (film ? 8 : 0) - 1.5 * g + 5 * c.kick * v + 4 * c.air, half = wide / 2;
    let pitch = min(K.look0 + K.lookSlope * (c.slope / D), K.lookMax, half - K.sky) + 3 * c.air; if (film) pitch = pitch * .85 - 1;
    const place = lerp(K.place0, K.place1, steep) - .06 * min(v, 1) + (film ? .03 : 0), up = pitch * D + Math.atan(place * Math.tan(half * D)); // up = how high above the skier the camera stands, as an angle
    let dist = lerp(K.far, K.near, v) * (film ? .62 : 1) - K.squeeze * g * .5 + 1.6 * c.air + 1.2 * c.fall;
    // --- the right stick: walk round the skier; let go and it comes back
    const lx = h?.lookX || 0, ly = h?.lookY || 0, asks = lx || ly; c.lookX += (lx * PI * .95 - c.lookX) * k(lx ? 3.2 : 3.6, dt); c.lookY += (ly * .55 - c.lookY) * k(asks ? 4 : 3.6, dt); c.yaw = yaw0;
    const yaw = yaw0 - c.lookX + clear(s, w, yaw0 - c.lookX, dist, dt), round = 1 - cos(c.lookX), el = clamp(up + c.lookY - (c.slope + up * .35) * round * .5, -.35, 1.2), dirx = sin(yaw), dirz = cos(yaw);

    // --- stand there, but over the snow, with a clear view and outside the trees
    const tx = c.x, ty = c.y + .12 - K.heavy * g * .5 + jolt.x * .5, tz = c.z; const near = c.near;
    c.back += (near - c.back) * k(near < c.back ? 7 : 1.6, dt); dist *= c.back;
    const aside = film ? clamp(c.lean, -1.1, 1.1) * K.inside * (1 - round * .5) : 0, px = tx - dirx * cos(el) * dist - dirz * aside, pz = tz - dirz * cos(el) * dist + dirx * aside; let py = ty + sin(el) * dist, need = height(w, px, pz) + (film ? .55 : K.low); for (const f of [.3, .6]) need = max(need, (height(w, lerp(px, tx, f), lerp(pz, tz, f)) + .35 - ty * f) / (1 - f));
    c.lift += (max(0, need - py) - c.lift) * k(need - py > c.lift ? 14 : 2.5, dt); py = max(py + c.lift, height(w, px, pz) + .4);
    // --- look: keep the skier at their place in the picture, whatever pushed us
    const toSkier = atan2(py - ty, hypot(tx - px, tz - pz)), down = lerp(toSkier - Math.atan(place * Math.tan(half * D)), toSkier, ease(.2, 1.2, round));
    const S = K.shake, rough = S * (.0045 * s.chatter + .0011 * ease(22, 36, c.speed) + .004 * s.skid * ease(5, 15, s.speed)), wob = (a, b) => sin(t * a) * .6 + sin(t * b + 1) * .4;
    cam.position.set(px, py, pz); cam.rotation.set(-down + rough * wob(71, 113) + jolt.x * .05, yaw + PI + rough * .7 * wob(83, 59), clamp(-c.lean * K.tilt * (film ? 1.8 : 1), -K.tiltMax * (film ? 1.8 : 1), K.tiltMax * (film ? 1.8 : 1)) + rough * .8 * wob(67, 97));
    let lens = wide; if (s.home?.still) lens = lookBack(dt, s, w, h, lens); if (abs(cam.fov - lens) > .01) { cam.fov = lens; cam.updateProjectionMatrix(); }
  }

  // ---- the end of the run: walk round the skier, from behind their back to below them, and look up at the whole mountain with their tracks on it
  function lastPicture(s, w){
    const H = s.home, L = H.look, at = { x:s.x, y:s.y, z:s.z }, to = atan2(L.x - at.x, L.z - at.z), P = {}; let best = 1e9;
    // The skyline over there, so that the lens takes in all of it.
    const skyline = (x, y, z, yaw) => { let m = -1; for (let d = 60; d < 6000; d *= 1.12) m = max(m, atan2(height(w, x + sin(yaw) * d, z + cos(yaw) * d) - y, d)); return m; };
    for (const side of [1, -1]) for (const turn of [0, .12, -.12, .24, -.24]) { // where nothing stands between us, the skier and the mountain
      const top = skyline(at.x, at.y + 2, at.z, to), wide = clamp((top + atan2(HOME.high, HOME.eye)) / D + HOME.sky + HOME.feet, 30, 56), off = Math.atan(HOME.aside * Math.tan(wide * D / 2) * cam.aspect) * side, yaw = to + turn, from = yaw + off, x = at.x - sin(from) * HOME.eye, z = at.z - cos(from) * HOME.eye;
      let bad = abs(turn) * 4 + (side === (H.side || 1) ? 0 : .3); for (const o of w.near?.(x + sin(yaw) * 24, z + cos(yaw) * 24, 28) || []) { if (o.kind === 'pole') continue; const f = (o.x - x) * sin(yaw) + (o.z - z) * cos(yaw), a = abs((o.x - x) * cos(yaw) - (o.z - z) * sin(yaw)); if (f > -1 && a < max(o.r, o.soft || 0) + max(0, f) * .35) bad += 3 / (2 + max(0, f)) * (o.h > 2 ? 1 : .3); }
      if (bad < best) { best = bad; Object.assign(P, { x, z, yaw, wide, side }); } }
    P.y = max(height(w, P.x, P.z) + 1.3, at.y + HOME.high); const top = skyline(P.x, P.y, P.z, P.yaw), feet = atan2(P.y - at.y, hypot(P.x - at.x, P.z - at.z)); P.wide = clamp((top + feet) / D + HOME.sky + HOME.feet, 28, 60); P.pitch = top + HOME.sky * D - P.wide * D / 2;
    const dx = at.x - P.x, dz = at.z - P.z; P.round = atan2(dx, dz); P.dist = hypot(dx, dz); P.up = P.y - at.y; return P;
  }
  function lookBack(dt, s, w, h, lens){
    if (!home) { home = lastPicture(s, w); const p = cam.position, e = cam.rotation, dx = s.x - p.x, dz = s.z - p.z; Object.assign(home, { from:{ round:atan2(dx, dz), dist:hypot(dx, dz), up:p.y - s.y, aim:wrap(e.y - PI - atan2(dx, dz)), pitch:e.x, roll:e.z, wide:lens }, gx:0, gy:0, ax:0, ay:0, free:0 }); let way = wrap(home.round - home.from.round); if (abs(way) > 1.8 && way * home.side > 0) way -= sign(way) * 2 * PI; home.way = way; if (h) h.gazeX = h.gazeY = 0; }
    const A = home.from, t1 = s.home.still, u = clamp(t1 / HOME.swing, 0, 1), e = u * u * u * (u * (6 * u - 15) + 10), late = ease(.35, 1, u), calm = t1 - HOME.swing * .7;
    // Look round as long as you like; after a while without a hand the eye comes back to the mountain by itself.
    const lx = h?.lookX || 0, ly = h?.lookY || 0, mx = h?.gazeX || 0, my = h?.gazeY || 0; if (h) h.gazeX = h.gazeY = 0; if (lx || ly || mx || my) home.free = 0; else home.free += dt;
    home.gx += lx * 1.5 * dt + mx; home.gy = clamp(home.gy + ly * .9 * dt + my, -.7, .6); if (home.free > 9) { home.gx = wrap(home.gx) * (1 - k(.7, dt)); home.gy *= 1 - k(.7, dt); } home.ax += (home.gx - home.ax) * k(6, dt); home.ay += (home.gy - home.ay) * k(6, dt);
    const breath = calm > 0 ? ease(0, 6, calm) : 0, round = A.round + home.way * e + breath * .02 * sin(calm * .21), dist = lerp(A.dist, home.dist, e) + breath * .18 * sin(calm * .13), up = lerp(A.up, home.up, e) + .5 * sin(PI * e), x = s.x - sin(round) * dist, z = s.z - cos(round) * dist, y = max(s.y + up, height(w, x, z) + .9);
    const wide = lerp(A.wide, home.wide, late) - breath * .8 * (1 - exp(-calm / 20)), aim = lerp(A.aim, wrap(home.yaw - home.round), late), pitch = lerp(lerp(A.pitch, -atan2(y - s.y - .9, dist), ease(0, .4, u)), home.pitch, late);
    // The long goodbye: back to the far eye, along a straight line, still looking at the same mountain.
    const far = s.home.eye && hypot(s.home.eye.x - s.x, s.home.eye.z - s.z) < 60 ? s.home.eye : null, b = far ? ease(1.5, HOME.drawBack, t1 - HOME.swing) : 0, px = lerp(x, far?.x ?? x, b), pz = lerp(z, far?.z ?? z, b), py = max(lerp(y, far?.y ?? y, b), height(w, px, pz) + .9), L = s.home.look, yaw = round + aim, there = b ? yaw + wrap(atan2(L.x - px, L.z - pz) - yaw) * b * .6 : yaw;
    cam.position.set(px, py, pz); cam.rotation.set(clamp(pitch - home.ay, -1.2, 1.2), there - home.ax + PI, A.roll * (1 - ease(0, .3, u))); return wide;
  }
  return { cam, state:c, get view(){ return view; }, cut(){ on = false; }, frame };
}
