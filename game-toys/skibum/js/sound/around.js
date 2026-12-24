// What surrounds the skier's ears: trees rushing by, how closed the woods are, how far down we are, which way the corduroy runs. Asks the world, changes nothing.
const { sin, cos, atan2, hypot, min, max, abs } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export class Around {
  constructor(world) { this.w = world; this.top = world.ground(world.start.x, world.start.z).y; this.end = world.finish ? world.ground(world.finish.x, world.finish.z).y : this.top - 700; this.view = { yaw:0, woods:0, low:0, ridge:0, cable:0, cableSide:0, passes:[] }; this.seen = new Map(); this.i = 0; this.t = 0; this.li = 0; this.ridge = null; const r = world.run, at = (s, o) => { const p = r.along(s); return { x:p.x - p.tz * o, z:p.z + p.tx * o }; }; this.cable = r?.along && r.finish > 3600 ? [at(3560, -92), at(1452, -46)] : null; } // the cable car as the world draws it (life.js)
  reset() { this.seen.clear(); this.li = 0; this.ridge = null; this.view.woods = 0; this.view.passes = []; }
  look(dt, s, yaw) {
    const v = this.view, w = this.w; v.yaw = yaw; v.passes = []; v.light = w.lookName; this.t += dt; v.low = clamp((this.top - s.y) / max(50, this.top - this.end), 0, 1);
    if (++this.i % 3 === 0) { // twenty times a second is plenty for trees
      const near = w.near?.(s.x, s.z, 34) || []; let n = 0; const ux = -cos(yaw), uz = sin(yaw), V = max(.1, hypot(s.vx, s.vz)), fx = s.vx / V, fz = s.vz / V;
      for (const o of near) { const dx = o.x - s.x, dz = o.z - s.z, d = hypot(dx, dz), big = clamp((o.h ?? 6) / 9, .1, 1); if (big > .3) n += clamp(1.15 - d / 34, 0, 1) ** 1.5;
        const along = dx * fx + dz * fz, lead = V * .10; if (!this.seen.has(o) && along < lead && along > -3 && d < 9 && V > 4) { this.seen.set(o, this.t); if (v.passes.length < 3) v.passes.push([clamp((dx * ux + dz * uz) / 3, -1, 1), clamp(1.5 / (1 + d * .55), 0, 1), big]); } }
      v.woods = clamp(n / 14, 0, 1); if (this.seen.size > 60) for (const [o, t] of this.seen) if (this.t - t > 3) this.seen.delete(o);
      if (this.cable) { const [a, b] = this.cable, X = b.x - a.x, Z = b.z - a.z, t = clamp(((s.x - a.x) * X + (s.z - a.z) * Z) / (X * X + Z * Z), 0, 1), cx = a.x + X * t - s.x, cz = a.z + Z * t - s.z, d = hypot(cx, cz), end = min(hypot(a.x - s.x, a.z - s.z), hypot(b.x - s.x, b.z - s.z)); v.cable = clamp(1.25 - d / 150, 0, 1) * .5 + clamp(1.2 - end / 110, 0, 1) * .6; v.cableSide = clamp((cx * ux + cz * uz) / max(12, d), -1, 1); }
      // corduroy lies along the run where there is one, else straight down the hill
      const L = w.line; let r = null; if (w.ridge) r = w.ridge(s.x, s.z); else if (L?.length > 2) { let best = 1e9, bi = this.li; for (let j = max(0, this.li - 4); j < min(L.length - 1, this.li + 30); j++) { const e = hypot(L[j].x - s.x, L[j].z - s.z); if (e < best) { best = e; bi = j; } } this.li = bi; const a = L[max(0, bi - 1)], b = L[min(L.length - 1, bi + 2)]; if (best < 90) r = atan2(b.x - a.x, b.z - a.z); }
      if (r === null) { const g = w.ground(s.x, s.z); r = atan2(g.nx, g.nz); } if (this.ridge === null) this.ridge = r; this.ridge += atan2(sin(r - this.ridge), cos(r - this.ridge)) * .06; v.ridge = this.ridge; }
    return v;
  }
}
