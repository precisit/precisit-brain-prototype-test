// Over the shoulder, down in the street. In a narrow place it rises instead of bumping into walls; pressed on all sides it lifts, so that you see what you are in.
import { LOOK } from './look.js';
import { mul, persp, view } from './mat.js';
const { sin, cos, min, max, exp, tan, PI, hypot } = Math;
export function makeCamera(ground) {
  const c = { x: 0, y: 1, z: 0, d: 5, up: 3, fov: 52, trauma: 0, kick: 0, roll: 0, t: 0, near: 0.12, far: 420, eye: [0, 3, 0], fresh: true, pushX: 0, pushZ: 0, yaw: 0 };
  c.reset = () => { c.fresh = true; }; c.shake = k => { c.trauma = min(1, c.trauma + k); }; c.punch = k => { c.kick += k; };
  c.step = (dt, v, aspect) => {                                                    // v: x z gaze beam open press dashing tilt out turnV
    const L = LOOK.camera, E = t => 1 - exp(-dt / t); c.t += dt; if (c.fresh) { c.x = v.x; c.z = v.z; c.d = L.back; c.up = L.up; c.fov = L.fov; c.fresh = false; c.yaw = v.gaze; }
    const k = E(v.dashing ? 0.10 : L.follow); c.x += (v.x - c.x) * k; c.z += (v.z - c.z) * k; const a = v.gaze, fx = cos(a), fz = sin(a), rx = -fz, rz = fx, sR = ground.ray(c.x, c.z, rx, rz, 3), sL = ground.ray(c.x, c.z, -rx, -rz, 3), side = max(sL > 1.6 ? -1.15 : -0.2, min(sL < 1.2 ? min(1.2, sR - 0.8) : L.side * (1 - 0.35 * v.open), (sR - 1.15) * 1.5));     // away from the wall you walk along
    const want = L.back + (L.pourBack - L.back) * v.open + v.press * L.pressBack + (v.dashing ? 0.5 : 0); // how much room there is behind you, over a wide fan, so that it changes gently as you turn. Little room: the eye comes closer, but never closer than L.least; then it steps through the wall,
    // houses are open from the inside, and what still stands between you and the eye melts away
    let room = 0, w = 0; for (let i = -5; i <= 5; i++) { const q = 1 - Math.abs(i) * 0.12; room += min(1, ground.ray(c.x, c.z, cos(a + PI + i * 0.13), sin(a + PI + i * 0.13), want) / want) * q; w += q; } room = room / w; const s1 = max(0, min(1, (room - 0.28) / 0.45)), d = L.least + (want - L.least) * s1 * s1 * (3 - 2 * s1);
    let X = c.x - fx * d + rx * side, Z = c.z - fz * d + rz * side; const q = ground.wall(X, Z); if (q < L.air) { const n = ground.normal(X, Z), t = max(0, min(1, (q + 1.5) / 1.2)), m = (L.air - q) * t * t * (3 - 2 * t); X += n[0] * m; Z += n[1] * m; }
    const bk = -(X - c.x) * fx - (Z - c.z) * fz, sd = (X - c.x) * rx + (Z - c.z) * rz; c.d += (bk - c.d) * E(0.14); c.side = (c.side ?? sd) + (sd - (c.side ?? sd)) * E(0.14); const lack = max(0, want - c.d - 0.3);
    const up = L.up + lack * L.rise + v.press * L.pressUp - v.open * 0.25; c.up += (up - c.up) * E(0.14); 
    c.fov += (L.fov + (L.pourFov - L.fov) * v.open + v.press * 4 - c.fov) * E(0.12); c.kick *= exp(-dt * 7); c.trauma = max(0, c.trauma - dt * 1.7); const s = c.trauma * c.trauma * L.shake, t = c.t * 23, n = (q, o) => (sin(t * q + o) + sin(t * q * 1.73 + o * 2.1)) * 0.5; c.roll += ((v.turnV || 0) * -0.010 - c.roll) * E(0.12);
    const eye = [c.x - fx * c.d + rx * c.side + n(1.1, 1) * s * 0.14, c.up + n(1.3, 4) * s * 0.12, c.z - fz * c.d + rz * c.side + n(0.9, 7) * s * 0.14], ahead = L.ahead * (1 - lack * 0.10), off = max(-0.6, min(0.6, c.side)) * 0.75, tx = c.x + fx * ahead + rx * off, tz = c.z + fz * ahead + rz * off, ty = L.look + (v.tilt || 0) * 2.2 - lack * 0.10; let dir = [tx - eye[0], ty - eye[1], tz - eye[2]]; if (c.force) { const f = c.force(v); eye.splice(0, 3, ...f.eye); dir = f.at.map((q, i) => q - eye[i]); } c.eye = eye; c.dir = dir; { let shut = 0; for (let k = 1; k < 9; k++) { const t = k / 9; if (ground.wall(eye[0] + (c.x - eye[0]) * t, eye[2] + (c.z - eye[2]) * t) < -0.02) shut = 1; } c.cut = (c.cut ?? 0) + (shut - (c.cut ?? 0)) * E(shut ? 0.05 : 0.18); } const l = hypot(...dir); c.dir = dir.map(q => q / l);
    const fov = (c.fov + c.kick) * PI / 180, V = view(eye, dir, c.roll + n(0.8, 11) * s * 0.025), P = persp(fov, aspect, c.near, c.far); c.vp = mul(P, V); c.view = V; c.right = [V[0], V[4], V[8]]; c.upv = [V[1], V[5], V[9]]; c.pix = 1 / tan(fov / 2); c.toYou = hypot(c.x - eye[0], 1.1 - eye[1], c.z - eye[2]);
    return c;
  };
  return c;
}
