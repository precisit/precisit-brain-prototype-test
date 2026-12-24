// The end of the run, as places and numbers: where to stop, what to look back at, where the eye stands. The mountain may say so in `world.lookback`; what it leaves out is worked out here.
export const HOME = {
  reach: 80,        // m     coming this near to the bottom, on its level, you have arrived
  brake: 11, turnIn: .24, // m/s2, s   how hard the last stop bites, and the moment it takes to throw the skis across: decides where it begins
  eye: 12, high: 2.1, aside: .42, // m, m, share   the last picture: distance to the skier, height over the snow, how far from the middle they stand (1 = the edge)
  sky: 5, feet: 3,  // °     air over the skyline, snow under the feet: these two decide how wide the lens is, so the whole mountain fits
  drawBack: 32,     // s     then, slowly, the eye goes back to where the mountain's maker wants it: the skier grows small, the run stays
  swing: 6.2,       // s     how long the eye takes to walk round
  arm: 1,           // s     standing this long, and everything let go, before a press means "again" (triggers: 2.5 times as long)
};
const { atan2, hypot } = Math;
export function homeOf(w){
  if (!w.finish) return null; const g = w.lookback || {}, L = w.line || [], f = { x:g.rest?.x ?? w.finish.x, z:g.rest?.z ?? w.finish.z }; f.y = w.ground(f.x, f.z).y;
  // What to look at: the middle of what can be seen of the run from there.
  let look = g.tx === undefined ? null : { x:g.tx, y:g.ty, z:g.tz };
  if (!look) { const seen = []; for (let i = 0; i < L.length - 20; i += 4) { const y = w.ground(L[i].x, L[i].z).y, d = hypot(L[i].x - f.x, L[i].z - f.z); let clear = d > 150; for (let s = 20; clear && s < d - 20; s += 25) { const t = s / d; if (w.ground(f.x + (L[i].x - f.x) * t, f.z + (L[i].z - f.z) * t).y > f.y + 3 + (y - f.y - 3) * t) clear = false; } if (clear) seen.push({ x:L[i].x, y, z:L[i].z }); }
    const m = seen.length ? seen : [{ x:L[0].x, y:w.ground(L[0].x, L[0].z).y, z:L[0].z }], mid = k => (Math.min(...m.map(p => p[k])) + Math.max(...m.map(p => p[k]))) / 2; look = { x:mid('x'), y:mid('y'), z:mid('z') }; }
  return { ...f, look, yaw:atan2(look.x - f.x, look.z - f.z), eye:g.x === undefined ? null : { x:g.x, y:g.y, z:g.z }, r:HOME.reach };
}
