// The lens. Leads where you go and where you aim, breathes with the crowd, takes the blows.
import { TUNE } from './tune.js';
import { m4, clamp, lerp, damp, noise1, smooth, Spring } from './math.js';
import { R } from './render.js';

export const cam = { x: 0, z: 0, dist: 20, pitch: 50, fov: 40, trauma: 0, tension: 0, intro: 1, aimX: 0, aimZ: 0, center: [0.5, 0.5], radial: 0, seesSky: true, vx: 0, vz: 0 };
const kx = new Spring(5.5, 0.55), kz = new Spring(5.5, 0.55), kf = new Spring(3.2, 0.6), kr = new Spring(4, 0.5), kd = new Spring(2.6, 0.75);
const stable = m4.ident(), stableInv = m4.ident(), view = m4.ident(), proj = m4.ident();
export const shake = a => { cam.trauma = clamp(cam.trauma + a); };
export const punch = (dx, dz, k) => { kx.kick(dx * k * 34); kz.kick(dz * k * 34); };
export const fovKick = k => kf.kick(k * 20);
export const roll = k => kr.kick(k * 25);
export const dolly = k => kd.kick(k * 16);
export function resetCam(P) { cam.x = P.x; cam.z = P.z; cam.trauma = 0; cam.radial = 0; for (const s of [kx, kz, kf, kr, kd]) { s.x = 0; s.v = 0; } }

export function updateCamera(dt, rdt, time, P, I, tension, slow, tall) {
  const C = TUNE.camera;
  cam.intro = damp(cam.intro, cam.introTo || 0, 0.42, rdt); if (cam.intro < 0.002 && !cam.introTo) cam.intro = 0;
  cam.tension = damp(cam.tension, tension, tension > cam.tension ? 0.9 : 1.8, dt);
  // look where the player looks
  const sx = I.device === 'pad' ? I.ax * I.aim : clamp((I.cx - 0.5) * 2.1, -1, 1), sz = I.device === 'pad' ? I.az * I.aim : clamp((I.cy - 0.5) * 2.1, -1, 1), at = I.device === 'pad' ? 0.24 : 0.13;
  const live = (1 - cam.intro) * (P.dead ? 0 : 1); cam.aimX = damp(cam.aimX, sx * C.aimLead * live, at, rdt); cam.aimZ = damp(cam.aimZ, sz * C.aimLead * live, at, rdt);
  // a dash runs away from the lens; the lens then catches up
  const vl = Math.hypot(P.vx, P.vz), vk = vl > 8 ? 8 / vl : 1; cam.lag = damp(cam.lag || 0, P.dashing ? 1 : 0, P.dashing ? 0.01 : 0.11, dt);
  const tx = P.x + P.vx * vk * C.lead + cam.aimX, tz = P.z + P.vz * vk * C.lead + cam.aimZ, f = lerp(C.follow, C.followDash, cam.lag); cam.x = damp(cam.x, tx, f, dt); cam.z = damp(cam.z, tz, f, dt);
  const i = smooth(0, 1, cam.intro), d = lerp(lerp(C.near, C.far, cam.tension) + tall * 4.5 - slow * 2.6 + kd.step(rdt) - (P.dead ? 7 * smooth(0, 1.8, P.deadT) : 0), 8.2, i), pitch = lerp(C.pitch - tall * 15 - slow * 3, 13, i) * Math.PI / 180, fov = (lerp(C.fov + tall * 7, 46, i) + kf.step(rdt) + (P.dashing ? 2 : 0)) * Math.PI / 180;
  const T = cam.trauma * cam.trauma * C.shake; cam.trauma = Math.max(0, cam.trauma - rdt * 1.5);
  const n = k => noise1(time * 23, k), kxv = kx.step(rdt) * C.shake, kzv = kz.step(rdt) * C.shake;
  const fx = cam.x, fz = cam.z - lerp(0.9, 0, i), cy = Math.sin(pitch) * d, cz = Math.cos(pitch) * d;
  const build = (shk, V, out) => {
    const e = [fx + shk * (n(11) * T * 0.5 + kxv), cy + 0.6 + shk * n(12) * T * 0.35, fz + cz + shk * (n(13) * T * 0.4 + kzv)], c = [fx + shk * (n(14) * T * 0.75 + kxv * 1.15), lerp(0.6, 1.65, i) + shk * n(15) * T * 0.4, fz + shk * (n(16) * T * 0.75 + kzv * 1.15) - i * 0.2];
    const r = shk * (n(17) * T * 0.055 + kr.x * 0.02 * C.shake) + clamp(-P.vx * 0.0009, -0.02, 0.02) * (1 - i); m4.look(V, e, c, [Math.sin(r), Math.cos(r), 0]); m4.persp(proj, fov, R.w / Math.max(1, R.h), 0.5, 700); m4.mul(out, proj, V); return e;
  };
  kr.step(rdt); build(0, view, stable); m4.inv(stableInv, stable); const e = build(1, R.view, R.VP); R.cam[0] = e[0]; R.cam[1] = e[1]; R.cam[2] = e[2]; R.proj.set(proj); m4.inv(R.invVP, R.VP);
  cam.seesSky = (pitch - fov / 2) < 0.16; cam.radial = damp(cam.radial, (P.dashing ? 0.022 : slow * 0.010) * C.speedBlur, P.dashing ? 0.03 : 0.08, rdt);
  const s = project(P.x, 1.1, P.z); cam.center[0] = s[0]; cam.center[1] = s[1]; cam.d = d;
}
export function project(x, y, z) { const m = R.VP, w = m[3]*x + m[7]*y + m[11]*z + m[15]; return [(m[0]*x + m[4]*y + m[8]*z + m[12]) / w * 0.5 + 0.5, (m[1]*x + m[5]*y + m[9]*z + m[13]) / w * 0.5 + 0.5, w]; }
// where the mouse points, on a plane at height h, ignoring the shaking
export function pick(cx, cy, h, out) {
  const m = stableInv, x = cx * 2 - 1, y = 1 - cy * 2, un = z => { const w = m[3]*x+m[7]*y+m[11]*z+m[15]; return [(m[0]*x+m[4]*y+m[8]*z+m[12])/w, (m[1]*x+m[5]*y+m[9]*z+m[13])/w, (m[2]*x+m[6]*y+m[10]*z+m[14])/w]; };
  const a = un(-1), b = un(1), dy = b[1] - a[1], t = dy < -1e-4 ? (h - a[1]) / dy : 1; out[0] = a[0] + (b[0]-a[0])*t; out[1] = a[2] + (b[2]-a[2])*t; return out;
}
export function rayDist(cx, cy) { const a = [0, 0], b = [0, 0]; pick(cx, cy, 0, a); pick(cx, cy, 8, b); const dx = b[0]-a[0], dy = 8, dz = b[1]-a[1], l = Math.hypot(dx, dy, dz), ux = dx/l, uy = dy/l, uz = dz/l; return (x, y, z) => { const px = x-a[0], py = y, pz = z-a[1], k = px*ux+py*uy+pz*uz; return Math.hypot(px-ux*k, py-uy*k, pz-uz*k); }; }
