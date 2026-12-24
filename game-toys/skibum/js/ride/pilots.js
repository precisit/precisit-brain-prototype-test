// Scripted hands, for tests and for watching the whole: ?pilot=beginner|clumsy|good|expert|straight|tuck|short|smear|hockey|leap|heli|none
// A pilot only sees what a player sees (a little late) and only has what a player has: a stick, two triggers, a button.
const { sin, cos, atan2, abs, sign, min, max, hypot, exp } = Math, wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const PILOTS = {
  // stick, press: how far they go · swing: how far across the hill before they change (rad) · late: reaction (s) · thumb: how quickly the thumb moves (1/s) · sway: how uneven (0..1) · fast: speed they like (m/s) · scared: speed at which they brake
  beginner: { stick:.7,  press:0,   swing:.75, late:.32, thumb:7,  sway:.35, fast:11, scared:16 },
  clumsy:   { stick:1,   press:.5,  swing:.8,  late:.38, thumb:30, sway:.8,  fast:16, scared:23, jerk:true },
  good:     { stick:.72, press:.6,  swing:.72, late:.16, thumb:10, sway:.12, fast:19, scared:29 },
  expert:   { stick:.86, press:1,   swing:.8,  late:.1,  thumb:13, sway:.03, fast:25, scared:40, feels:true },
  short:    { stick:.95, press:.35, swing:.34, late:.1,  thumb:22, sway:.03, fast:9,  scared:40, flick:.42, check:.75 },
  straight: { straight:true, press:0 }, tuck: { straight:true, press:1 }, smear: { straight:true, press:0, smear:.45 }, hockey: { straight:true, press:0, hockey:4 }, leap: { straight:true, press:.3, leap:4 }, heli: { straight:true, press:.3, leap:4, heli:true }, none: { none:true },
};
PILOTS.carve = PILOTS.good;

export function makePilot(name, world, seed = 1){
  const p = PILOTS[name] || PILOTS.good, out = { x:0, y:0, press:0, brake:0, jump:false }; let n = seed * 7919 + name.length * 104729, side = 1, since = 0, i = 0, size = 1, hold = 1, t = 0, stick = 0, press = 0, dodge = 0, look = 0, lost = 0; const seen = [];
  const chance = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  // Which way the run goes: a point on the line some way ahead.
  const ahead = s => { const L = world.line, d = 18 + s.speed * 1.6; if (!L?.length) return atan2(0, 1); let best = 1e9, bi = i; for (let j = max(0, i - 3); j < min(L.length, i + 40); j++) { const e = hypot(L[j].x - s.x, L[j].z - s.z); if (e < best) { best = e; bi = j; } } i = bi; let j = i, sum = -best * .5; while (j < L.length - 1 && sum < d) { sum += hypot(L[j+1].x - L[j].x, L[j+1].z - L[j].z); j++; } return atan2(L[j].x - s.x, L[j].z - s.z); };
  const blocked = s => { let push = 0; if (!world.near) return 0; for (const f of [.5, .9, 1.4]) { const x = s.x + s.vx * f, z = s.z + s.vz * f; for (const o of world.near(x, z, 5) || []) { if (!o.r) continue; const rx = -cos(s.yaw), rz = sin(s.yaw), off = (o.x - s.x) * rx + (o.z - s.z) * rz - (s.vx * rx + s.vz * rz) * f; push += -(sign(off) || 1) * max(0, 1 - abs(off) / (2.5 + o.r + (o.soft || 0) * .5)) * (1.4 - f * .5) * 1.5; } } return clamp(push, -1, 1); };
  return (dt, s) => {
    t += dt; since += dt; if (p.none) return out;
    const go = s.speed > 1.5 ? atan2(s.vx, s.vz) : s.yaw; if ((look -= dt) < 0) { look = .1; seen.way = ahead(s); dodge = blocked(s); const g = world.ground(s.x, s.z), up = -(g.nx * sin(seen.way) + g.nz * cos(seen.way)); if (s.speed < 4 && up > .05) lost = 3; if ((lost -= .1) > 0) seen.way = atan2(g.nx, g.nz); } // the way goes uphill: follow the slope down for a while
    seen.push({ t, off:wrap(go - seen.way), speed:s.speed, load:s.load, chatter:s.chatter, carve:s.carve, save:s.save }); while (seen.length > 1 && seen[0].t < t - (p.late || .15)) seen.shift(); const e = seen[0];
    if (p.straight) { out.x = clamp(e.off * 1.6 + dodge, -1, 1) * .8; out.press = p.press; out.brake = p.hockey && t > p.hockey ? 1 : p.smear || 0; if (p.leap) { out.jump = t % p.leap > p.leap - .4; if (p.heli && s.air > .06) { out.x = 1; out.brake = s.air < .55 ? 1 : 0; } } return out; }
    // Change edges when far enough across the hill; further across when it goes faster than liked.
    const swing = max(.22, p.swing + clamp((e.speed - p.fast) * .045, -.4, .5)) * size; if (since > .3 * hold && e.off * side < -swing) { side = -side; since = 0; size = 1 + (chance() - .5) * p.sway; hold = 1 + (chance() - .5) * p.sway; }
    let want = side * p.stick * (1 + (chance.a = hold - 1) * .5), squeeze = p.press * ease(.12, .5, since) * (1 - ease(.55, .9, -e.off * side / swing));
    let check = 0; if (p.flick) { want *= since < p.flick ? 1 : .6; check = p.check * ease(p.flick * .5, p.flick, since) * ease(7, 11, e.speed); if (since > .72) { side = -side; since = 0; } }
    if (p.feels) { const ease_ = 1 - .45 * ease(.35, .95, e.chatter); want *= ease_; squeeze *= ease_; if (s.snow.ice > .4) squeeze *= ease(.1, .9, since); if (e.carve < .5) { want *= .35; squeeze = 0; } }
    else if (e.save > .3 && !p.jerk) want *= .3;
    if (e.speed < 5) want = clamp(e.off * 1.2, -.7, .7), squeeze = .6;
    if (abs(dodge) > .15) want = clamp(want * .4 + dodge * 1.2, -1, 1);
    stick += (want - stick) * (1 - exp(-p.thumb * dt)); press += (squeeze - press) * (1 - exp(-9 * dt)); out.x = clamp(stick, -1, 1); out.press = p.jerk ? (press > .25 ? 1 : 0) : press; out.y = p.feels ? clamp(.6 - since, -.4, .5) : 0; out.brake = e.speed > p.scared ? min(1, (e.speed - p.scared) * .25) * (p.jerk ? 1 : .6) : check; return out;
  };
}
