// You: feet, gaze, the heavy lamp that swings after it, and the dash.
import { TUNE } from './tune.js';
import { sin, cos, clamp, lerp, ease, turn } from './num.js';
export function makeYou(ground, start, look, emit) {
  const Y = TUNE.you, U = TUNE.turn, B = TUNE.beam, D = TUNE.dash;
  const y = { x: start[0], z: start[1], px: start[0], pz: start[1], vx: 0, vz: 0, gaze: look, pgaze: look, turnV: 0, held: 0, beam: look, pbeam: look, beamV: 0, tilt: 0, open: 0, light: 1, out: 0, press: 0, charges: D.charges, dashing: false, dashT: 0, dashL: 0, dx: 0, dz: 0, dpow: 0, want: 0, since: 9, passed: 0, ice: 0, mud: 0, fire: 0, wade: 1, load: 0, steps: 0, hurt: 0, blind: 0, near: 0,
    steal(k) { if (y.out > 0) return; y.light -= k; y.hurt = 1; } };
  const tauS = {}; const E = (dt, tau) => tauS[tau] ??= ease(dt, tau);
  function slide(dx, dz) { const m = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.ceil(m / 0.12)); let hit = 0; for (let k = 0; k < n; k++) { y.x += dx / n; y.z += dz / n; for (let r = 0; r < 3; r++) { const d = ground.wall(y.x, y.z); if (d >= Y.radius) break; const N = ground.normal(y.x, y.z); y.x += N[0] * (Y.radius - d); y.z += N[1] * (Y.radius - d); const into = dx * N[0] + dz * N[1]; hit = Math.max(hit, m > 1e-6 ? -into / m : 0); } } const r = Math.sqrt(y.x * y.x + y.z * y.z), R = ground.reach - 11; if (r > R) { y.x *= R / r; y.z *= R / r; } return hit; }
  function step(dt, I, tide, lines) {
    y.px = y.x; y.pz = y.z; y.pgaze = y.gaze; y.pbeam = y.beam; y.since += dt; y.hurt = Math.max(0, y.hurt - dt * 2.5);
    // gaze: the stick sets how fast you sweep, so a small push is a slow sweep and cuts deep
    const s = clamp(I.turn, -1, 1), a = Math.abs(s), c = a * (1 - U.fine + U.fine * a) * (s < 0 ? -1 : 1), top = lerp(U.speed, U.pourSpeed, y.open); y.held = a > 0.92 ? y.held + dt : 0; const flick = clamp((y.held - U.flickAfter) / 0.25) * U.flick * (1 - 0.6 * y.open);
    y.turnV += (c * top + (s < 0 ? -flick : flick) * (a > 0.92 ? 1 : 0) - y.turnV) * E(dt, U.snap); const mouse = clamp(I.look, -0.6, 0.6); y.gaze = turn(y.gaze + y.turnV * dt + mouse); if (Math.abs(y.gaze - y.pgaze) > 3) y.pgaze += y.gaze > y.pgaze ? 6.283185307179586 : -6.283185307179586;
    y.tilt += (clamp(I.tilt, -1, 1) - y.tilt) * E(dt, 0.12); y.open += (clamp(I.pour, 0, 1) - y.open) * E(dt, I.pour > y.open ? B.open : B.shut); if (y.out > 0) y.open = 0;
    // the lamp: a weight on a spring
    const w = lerp(B.follow, B.pourFollow, y.open) * (1 - B.drag * y.load), e = turn(y.gaze - y.beam); y.beamV += (w * w * e - 2 * B.damp * w * y.beamV) * dt + 0; y.beam = turn(y.beam + y.beamV * dt); if (Math.abs(y.beam - y.pbeam) > 3) y.pbeam += y.beam > y.pbeam ? 6.283185307179586 : -6.283185307179586;
    // feet
    const fx = cos(y.gaze), fz = sin(y.gaze); let mx = I.mx, my = I.my, ml = Math.sqrt(mx * mx + my * my); if (ml > 1) { mx /= ml; my /= ml; ml = 1; } const wx = fx * my - fz * mx, wz = fz * my + fx * mx;
    y.press += (clamp(tide.press / TUNE.press.full) - y.press) * E(dt, 1 / (tide.press / TUNE.press.full > y.press ? TUNE.press.up : TUNE.press.down) * 0.6);
    if (I.dash) y.want = D.buffer; else y.want = Math.max(0, y.want - dt); if (y.charges < D.charges) y.charges = Math.min(D.charges, y.charges + dt / D.recharge);
    if (!y.dashing && y.want > 0 && y.charges >= 1 && y.out <= 0) { y.want = 0; y.charges -= 1; y.dashing = true; y.dashT = 0; y.dpow = y.press; y.dashL = D.length + D.pressLength * y.dpow; y.passed = 0; y.ice = 0; y.mud = 0; y.fire = D.fire + D.pressFire * y.dpow; if (ml > 0.25) { y.dx = wx / ml; y.dz = wz / ml; } else { y.dx = fx; y.dz = fz; } lines.begin(y.x, y.z, y.dpow, y.dx, y.dz); emit('dash', y.x, y.z, y.dx, y.dz, y.dpow); y.press *= 0.35; }
    if (y.dashing) {
      const cv = t => 1.35 * t - 0.35 * t * t * t, t0 = y.dashT / D.time, ax = y.x, az = y.z; y.dashT += dt; const t1 = Math.min(1, y.dashT / D.time), go = (cv(t1) - cv(t0)) * Math.max(0, y.dashL - y.mud * D.mud), hit = slide(y.dx * go, y.dz * go); lines.to(y.x, y.z, y.dpow);
      if (hit > 0.35) { const N = ground.normal(y.x, y.z), k = y.dx * N[0] + y.dz * N[1]; if (k < 0 && k > -0.8) { y.dx -= k * N[0]; y.dz -= k * N[1]; const l = Math.sqrt(y.dx * y.dx + y.dz * y.dz) || 1; y.dx /= l; y.dz /= l; } }
      const reach = D.reach + D.pressReach * y.dpow, mxx = (ax + y.x) / 2, mzz = (az + y.z) / 2, half = Math.sqrt((y.x - ax) * (y.x - ax) + (y.z - az) * (y.z - az)) / 2, b = tide.b;
      tide.around(mxx, mzz, reach + half, (i, dx, dz) => { const al = dx * y.dx + dz * y.dz, sd = -dx * y.dz + dz * y.dx, as = Math.abs(sd); if (as > reach || Math.abs(al) > half + 0.8 || b.state[i] === 4 || b.state[i] === 3 && b.timer[i] < 0.1) return; const w = b.rime[i], k = 1 - as / reach * 0.5; if (as < 1.1) { if (w > 0.45) y.ice += w; else y.mud++; } { const give = Math.min(y.fire, (D.heat + D.pressHeat * y.dpow) * k * (1 - 0.75 * w)); b.heat[i] += give; y.fire -= Math.min(give, 1); } if (w > 0.45) { y.passed++; return; } const sg = sd < 0 ? -1 : 1; b.vx[i] += (-y.dz * sg * 0.9 + y.dx * 0.45) * D.side * k; b.vz[i] += (y.dx * sg * 0.9 + y.dz * 0.45) * D.side * k; b.vy[i] = D.up * k * (0.6 + 0.7 * b.seed[i]); if (b.state[i] !== 4) { b.state[i] = 3; b.timer[i] = 0; } y.passed++; });
      y.vx = y.dx * D.carry; y.vz = y.dz * D.carry;
      if (y.ice > D.ice && y.dashing) { y.vx *= -0.35; y.vz *= -0.35; y.dashT = D.time; emit('thud', y.x + y.dx * 0.6, y.z + y.dz * 0.6, y.dx, y.dz, y.ice); }
      if (t1 >= 1 || y.dashT >= D.time) { y.dashing = false; y.since = 0; lines.end(y.dpow, y.dx, y.dz); let left = 0; tide.around(y.x + y.dx * 1.2, y.z + y.dz * 1.2, D.clear, i => { if (tide.b.state[i] < 3) left++; }); if (y.passed >= D.refund && left < D.free) { y.charges = Math.min(D.charges, y.charges + 1); emit('through', y.x, y.z, y.dx, y.dz, y.passed); } emit('land', y.x, y.z, y.dx, y.dz, y.passed); }
    } else {
      y.wade += ((1 - (1 - Y.wade) * clamp(tide.touching / 9)) - y.wade) * E(dt, 0.12); const bx = cos(y.beam), bz = sin(y.beam), back = ml > 0.05 ? clamp(-(wx * bx + wz * bz) / ml) : 0;
      const sp = lerp(Y.run, Y.pour, y.open) * y.wade * (1 - (1 - Y.back) * back) * (y.out > 0 ? 0.35 : 1), k = y.since < D.carryTime ? E(dt, 0.09) : E(dt, ml > 0.1 ? Y.snap : Y.stop); y.vx += (wx * sp - y.vx) * k; y.vz += (wz * sp - y.vz) * k;
      const ox = y.x, oz = y.z; slide(y.vx * dt, y.vz * dt); y.vx = (y.x - ox) / dt; y.vz = (y.z - oz) / dt; const v = Math.sqrt(y.vx * y.vx + y.vz * y.vz); if (v > 15) { y.vx *= 15 / v; y.vz *= 15 / v; } y.steps += v * dt;
    }
  }
  return { y, step };
}
