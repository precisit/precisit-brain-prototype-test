// Gun, roar, thread, needle, and what it costs to be hit.
import { TUNE } from './tune.js';
import * as S from './swarm.js';
import * as fx from './fx.js';
import { P, kickGun, bounce } from './player.js';
import { cam, shake, punch, fovKick, roll, dolly } from './camera.js';
import { flats, loopFill } from './render.js';
import { clamp, lerp, rnd, TAU, angDiff, hypot2, smooth } from './math.js';
import { rumble } from './input.js';
import { audio } from './audio.js';

export const G = {
  time: 0, kills: 0, heat: 0, sinceKill: 0, roar: 1, stop: 0, slow: 0, slowT: 0, slowRest: 0, hurtFlash: 0, hurt: 0, shots: 0, combo: 0, comboT: 0,
  popups: [], loops: [], chain: null, bullets: [], roars: [], pops: [], killsNow: 0, burst: 0, needles: 0, bestLoop: 0, dry: 0, exposure: 0, justHit: 0, by: {},
};
export function resetCombat() { Object.assign(G, { time: 0, kills: 0, heat: 0, sinceKill: 0, roar: 1, stop: 0, slow: 0, slowT: 0, slowRest: 0, hurtFlash: 0, hurt: 0, chain: null, burst: 0, needles: 0, bestLoop: 0, exposure: 0, dawnT: 0, combo: 0, comboT: 0, by: {}, roarsFired: 0 }); G.popups.length = G.loops.length = G.bullets.length = G.roars.length = G.pops.length = 0; fireClock = 0; }
const pan = (x) => clamp((x - cam.x) / 16, -0.9, 0.9);
const stop = t => { G.stop = Math.max(G.stop, t); };
export const popup = (n, x, z, big) => G.popups.push({ n, x, z, big, t: 0 });

// ------------------------------------------------------------------ killing
export function kill(i, cause, dx, dz, power = 1) {
  if (S.state[i] === S.DEAD) return false;
  const x = S.px[i], y = S.py[i], z = S.pz[i], sz = S.size[i];
  if (S.type[i] === S.BRUTE) return hitBrute(i, cause === 'gun' ? 1 : cause === 'roar' ? 7 : cause === 'loop' ? 99 : 6, dx, dz);
  const hot = S.state[i] === S.LIT || S.state[i] === S.LEAP;
  G.by[cause] = (G.by[cause] || 0) + 1; S.state[i] = S.DEAD; if (!P.dead) G.kills++; G.killsNow++; G.sinceKill = 0; G.combo++; G.comboT = 1.2;
  G.heat = clamp(G.heat + TUNE.heat.perKill * (cause === 'gun' ? 1 : 0.55)); if (cause !== 'roar') G.roar = Math.min(TUNE.roar.charges, G.roar + (cause === 'gun' ? 1 : 0.2) / TUNE.roar.kills);
  S.calm(S.sectorOf(x - P.x, z - P.z), cause === 'gun' ? 0.055 : 0.05, 2);
  if (hot) G.pops.push({ x, z, t: 0.045 + Math.random() * 0.03 });
  // how much to throw about depends on how many die at once
  const crowd = G.killsNow, rich = crowd < 10 ? 1 : crowd < 40 ? 0.5 : crowd < 110 ? 0.25 : 0.1, f = [S.fx[i], S.fy[i], S.fz[i]];
  if (cause === 'gun') {
    const p = 6 + 5 * power; fx.ink(x, y + 0.3, z, 7 * rich + 1 | 0, dx * p, 2, dz * p, 3.2); fx.splat(x + dx * rnd(0.3, 1.2), z + dz * rnd(0.3, 1.2), rnd(0.5, 0.95) * sz, rnd(0.32, 0.55) * sz, Math.atan2(dz, dx), 0, 1.25, 0, 0, 0.2);
    fx.corpse(x, y + 0.15, z, dx * p * rnd(0.6, 1.2) + rnd(-2, 2), rnd(3, 7), dz * p * rnd(0.6, 1.2) + rnd(-2, 2), ...f, sz, Math.random() < 0.5 ? 1 : -1, rnd(-22, 22), rnd(2.2, 4.5));
    if (rich > 0.4) { for (let k = 0; k < 2; k++) fx.corpse(x, y + 0.3, z, dx * p * 0.8 + rnd(-4, 4), rnd(4, 9), dz * p * 0.8 + rnd(-4, 4), ...f, sz * rnd(0.25, 0.42), k ? 1 : -1, rnd(-30, 30), rnd(1.2, 2.6)); fx.emit(fx.GLOW, x, y + 0.4, z, 0, 0, 0, 0.9, 0.09, 1.6, 0.8, 0.3, 0.8); }
  } else if (cause === 'roar') {
    const p = rnd(9, 19) * power; if (Math.random() < 0.65) fx.corpse(x, y + 0.2, z, dx * p + rnd(-3, 3), rnd(4, 11) * power, dz * p + rnd(-3, 3), ...f, sz, Math.random() < 0.4 ? 2 : Math.random() < 0.5 ? 1 : -1, rnd(-20, 20), rnd(2, 4.2));
    fx.ink(x, y + 0.3, z, 5 * rich + 1 | 0, dx * p * 0.8, 3, dz * p * 0.8, 4); if (Math.random() < 0.3 + rich) fx.splat(x + dx, z + dz, rnd(0.7, 1.3), rnd(0.4, 0.6), Math.atan2(dz, dx), 0, 1.3, 0, 0, 0.3);
  } else if (cause === 'snap') {
    const p = rnd(5, 9); for (const c of [1, -1]) if (rich > 0.2 || Math.random() < 0.6) fx.corpse(x, y + 0.2, z, dx * p * c + rnd(-1, 1), rnd(3, 6.5), dz * p * c + rnd(-1, 1), ...f, sz, c, rnd(-14, 14), rnd(2.2, 4.2));
    fx.ink(x, y + 0.3, z, 6 * rich + 1 | 0, dx * 3, 3, dz * 3, 5); if (Math.random() < 0.35 + rich) fx.splat(x, z, rnd(0.6, 1.1), rnd(0.5, 0.8), rnd(TAU), 0, 1.3, 0, 0, 0.2);
  } else {                                                         // loop, pop, wave, nova
    const p = rnd(3, 9) * power; if (rich > 0.3 || Math.random() < 0.55) fx.corpse(x, y + 0.2, z, dx * p + rnd(-3, 3), rnd(6, 15) * power, dz * p + rnd(-3, 3), ...f, sz, Math.random() < 0.3 ? 2 : Math.random() < 0.5 ? 1 : -1, rnd(-20, 20), rnd(2.5, 4.5));
    fx.ink(x, y + 0.4, z, 5 * rich + 1 | 0, dx * p, 6, dz * p, 5, 1.2); if (Math.random() < 0.3 + rich) fx.splat(x, z, rnd(0.7, 1.4), rnd(0.6, 1.1), rnd(TAU), 0, 1.35, 0, 0, 0.3);
  }
  return true;
}
G.kill = kill;
function hitBrute(i, dmg, dx, dz) {
  S.hp[i] -= dmg; S.flash[i] = 0.42; const x = S.px[i], z = S.pz[i]; S.vx[i] += dx * dmg * 0.5; S.vz[i] += dz * dmg * 0.5;
  fx.sparks(x - dx * 1.1, 1.1, z - dz * 1.1, 5, 8, 1.2, 2.4, 3, -dx * 5, 3, -dz * 5); fx.ink(x - dx, 1.1, z - dz, 2, -dx * 3, 2, -dz * 3, 3); audio.play('clank', { pan: pan(x), vol: 0.6, rate: rnd(0.9, 1.1) });
  if (S.hp[i] > 0) return false;
  S.state[i] = S.DEAD; G.kills++; G.pops.push({ x, z, t: 0.02, big: true }); G.roar = Math.min(TUNE.roar.charges, G.roar + 1);
  for (let k = 0; k < 16; k++) { const a = rnd(TAU), s = rnd(4, 12); fx.corpse(x, 1, z, Math.cos(a) * s, rnd(6, 16), Math.sin(a) * s, S.fx[i], 0, S.fz[i], rnd(0.7, 2.1), k & 1 ? 1 : -1, rnd(-14, 14), rnd(3, 6)); }
  return true;
}

// A lit body is full of its own strike: kill it in time and it takes its neighbours along.
function updatePops(dt) {
  for (let k = G.pops.length - 1; k >= 0; k--) {
    const p = G.pops[k]; p.t -= dt; if (p.t > 0) continue; G.pops.splice(k, 1); const r = p.big ? TUNE.brute.novaRadius : TUNE.strike.burst;
    S.near(p.x, p.z, r, (i, dx, dz, d2) => { const d = Math.sqrt(d2) + 0.01; if (S.type[i] !== S.BRUTE || p.big) kill(i, 'pop', dx / d, dz / d, p.big ? 1.1 : 0.7); });
    S.shove(p.x, p.z, r * 2, p.big ? 15 : 7, 0.5); S.scare(p.x, p.z, r * 2.1, p.big ? 1 : 0.5);
    fx.ring(p.x, p.z, 0.3, r * (p.big ? 2 : 1.5), p.big ? 0.5 : 0.28, 0.15, 1.7, 2.3, p.big ? 1.6 : 1, 0.3, 0.3); fx.flashLight(p.x, 1.2, p.z, r * 4, 1.5, 9, 13, p.big ? 0.4 : 0.18);
    fx.sparks(p.x, 0.6, p.z, p.big ? 40 : 9, p.big ? 17 : 10, 0.3, 2.2, 3, 0, 3, 0, 0.5); fx.emit(fx.GLOW, p.x, 0.7, p.z, 0, 0, 0, r * 1.5, 0.16, 0.25, 1.7, 2.3, 1);
    if (p.big) { fx.crack(p.x, p.z, 4.2, 1); shake(0.55); stop(0.07); fx.dustPuff(p.x, p.z, 14, 7, 1.1, 0.5); fx.splat(p.x, p.z, 3.4, 3.1, rnd(TAU), 0, 1.5, 0, 0, 0.6); audio.play('nova', { pan: pan(p.x) }); audio.duck(0.4, 0.3); rumble(0.9, 0.6, 0.35); } else { audio.play('pop', { pan: pan(p.x), vol: 0.7, rate: rnd(0.9, 1.2) }); }
  }
}

// ------------------------------------------------------------------ the gun
let fireClock = 0;
export function updateGun(dt, firing) {
  fireClock = Math.max(0, fireClock - dt); G.sinceKill += dt; const H = TUNE.heat;
  if (G.sinceKill > H.coolDelay) G.heat = Math.max(0, G.heat - H.cool * dt);
  if (firing && !P.dead && fireClock <= 0 && !P.dashing) { fireClock += 1 / lerp(TUNE.gun.rate, TUNE.gun.rateHot, G.heat); shoot(); }
  for (let k = G.bullets.length - 1; k >= 0; k--) { const b = G.bullets[k]; if (fly(b, dt)) G.bullets.splice(k, 1); }
}
function shoot() {
  const T = TUNE.gun, a = P.aim + (Math.random() - 0.5) * 2 * T.spread, dx = Math.cos(a), dz = Math.sin(a), h = G.heat, m = P.muzzle; G.shots++; P.firing = 1;
  G.bullets.push({ x: P.x + dx * 0.35, z: P.z + dz * 0.35, y: 1.05, dx, dz, d: 0, left: Math.floor(lerp(T.pierce, T.pierceHot, h) + Math.random()), mx: m[0], my: m[1], mz: m[2], hot: h, len: 0 });
  P.kx -= dx * T.kick * 8 / 8; P.kz -= dz * T.kick; kickGun(1); punch(-dx, -dz, 0.085 + 0.045 * h); cam.trauma = Math.max(cam.trauma, 0.17 + 0.07 * h); roll((Math.random() - 0.5) * 0.10);
  fx.flashLight(m[0] + dx * 1.2, 1.9, m[2] + dz * 1.2, 12, 9 + 5 * h, 3.3 + 2.2 * h, 0.7 + 1.0 * h, 0.075); fx.emit(fx.STAR, m[0] + dx * 0.25, m[1], m[2] + dz * 0.25, 0, 0, 0, rnd(0.65, 0.95) + 0.3 * h, 0.055, 3, 1.35, 0.35, 1);
  fx.emit(fx.FIRE, m[0] + dx * 0.4, m[1], m[2] + dz * 0.4, dx * 9, 0.4, dz * 9, 0.20 + 0.1 * h, 0.16, 1, 1, 1, 0.75); if (G.shots % 2) fx.emit(fx.DUST, m[0] + dx * 0.4, m[1], m[2] + dz * 0.4, dx * 4 + rnd(-1, 1), 0.9, dz * 4 + rnd(-1, 1), 0.28, 0.7, 0.42, 0.40, 0.38, 0.26);
  // the case jumps out to the right
  const rx = -dz, rz = dx; fx.emit(fx.SPARK, P.x + dx * 0.4 + rx * 0.3, 1.35, P.z + dz * 0.4 + rz * 0.3, rx * rnd(2.5, 4) - dx, rnd(3, 4.5), rz * rnd(2.5, 4) - dz, 0.05, 0.8, 1.5, 0.85, 0.3, 0.9);
  audio.play('shot', { rate: rnd(0.965, 1.035) * (1 + 0.10 * h), vol: 0.9, pan: pan(m[0]) * 0.3, heat: h }); rumble(0.34 + 0.12 * h, 0.5, 0.075, 0.35);
}
const hits = [];
function fly(b, dt) {
  const T = TUNE.gun, step = Math.min(T.speed * dt, T.range - b.d), ax = b.x, az = b.z, bx = ax + b.dx * step, bz = az + b.dz * step; hits.length = 0;
  S.near((ax + bx) / 2, (az + bz) / 2, step / 2 + 1.7, (i, ox, oz) => {
    const qx = S.px[i] - ax, qz = S.pz[i] - az, al = qx * b.dx + qz * b.dz, r = (S.type[i] === S.BRUTE ? 0.40 : 0.40) * S.size[i] + T.width; if (al < -0.3 || al > step + 0.2) return;
    const pr = Math.abs(qx * b.dz - qz * b.dx); if (pr < r && S.py[i] < (S.state[i] === S.SLOT ? 5 : 2.6)) hits.push([al, i]);
  });
  hits.sort((p, q) => p[0] - q[0]); let end = -1;
  for (const [al, i] of hits) {
    if (S.state[i] === S.DEAD) continue; const x = S.px[i], z = S.pz[i], big = S.type[i] === S.BRUTE;
    kill(i, 'gun', b.dx, b.dz, 1); if (!big) audio.play('hit', { pan: pan(x), vol: 0.55, rate: rnd(0.85, 1.2) });
    S.near(x, z, T.pushRadius, (j, dx, dz, d2) => { if (S.type[j] === S.BRUTE || S.state[j] === S.SLOT) return; const k = 1 - Math.sqrt(d2) / T.pushRadius, d = Math.sqrt(d2) + 0.05; S.vx[j] += (b.dx * 0.75 + dx / d * 0.7) * T.push * k; S.vz[j] += (b.dz * 0.75 + dz / d * 0.7) * T.push * k; S.vy[j] += T.push * 0.55 * k * S.seed[j]; S.fear[j] = Math.max(S.fear[j], 0.34 * k); });
    b.left -= big ? 9 : 1; if (b.left <= 0) { end = al; break; }
  }
  for (const o of S.obstaclesNear(ax, az, bx, bz)) { end = Math.max(0, o); fx.sparks(ax + b.dx * end, b.y, az + b.dz * end, 6, 9, 2.5, 1.2, 0.4, -b.dx * 5, 2, -b.dz * 5); audio.play('clank', { pan: pan(bx), vol: 0.25, rate: rnd(1.1, 1.4) }); break; }
  b.px = b.x; b.pz = b.z; const go = end >= 0 ? end : step; b.x += b.dx * go; b.z += b.dz * go; b.d += go; b.len = Math.min(b.len + go, 3.4 + 1.5 * b.hot);
  if (end >= 0) { fx.flashLight(b.x, 0.9, b.z, 5, 8, 3.4, 1, 0.07); return true; }
  return b.d >= T.range - 0.01;
}
const pts = [];
export function drawBullets() {
  for (const b of G.bullets) { const k = clamp(1 - b.d / 5), ox = (b.mx - (P.x + b.dx * 1.4)) * k, oz = (b.mz - (P.z + b.dz * 1.4)) * k, y = lerp(b.y, b.my, k), h = b.hot, L = b.len; pts.length = 0; pts.push(b.x - b.dx * L + ox, y, b.z - b.dz * L + oz, b.x - b.dx * L * 0.35 + ox, y, b.z - b.dz * L * 0.35 + oz, b.x + ox, y, b.z + oz); fx.ribbon(pts, t => 0.05 + t * (0.13 + 0.07 * h), 2.6 + h, 1.05 + 0.75 * h, 0.22 + 0.7 * h, 0, 1.25); }
}

// ------------------------------------------------------------------ the roar: one great breath of fire that cuts a road
export function roarNow() {
  if (P.dead) return; if (G.roar < 1) { if (G.dry <= 0) { audio.play('dry', { vol: 0.6 }); G.dry = 0.25; } return; }
  G.roar -= 1; G.roarsFired++; const T = TUNE.roar, dx = Math.cos(P.aim), dz = Math.sin(P.aim), m = P.muzzle;
  G.roars.push({ x: P.x, z: P.z, dx, dz, r: 0, n: 0 }); const boost = P.dashing || P.sinceDash < 0.12 ? T.dashBoost : 1; P.kx -= dx * T.kick * boost; P.kz -= dz * T.kick * boost; P.firing = 1; kickGun(3.2);       // fired backwards in a dash it is a rocket stop(TUNE.time.roarStop); shake(0.62); punch(-dx, -dz, 0.95); fovKick(0.42); roll(rnd(-0.5, 0.5)); dolly(-0.10);
  fx.flashLight(m[0] + dx * 2.5, 2.0, m[2] + dz * 2.5, 28, 42, 16, 3.6, 0.26); fx.emit(fx.STAR, m[0] + dx * 0.6, m[1], m[2] + dz * 0.6, 0, 0, 0, 1.7, 0.09, 3.4, 1.7, 0.6, 1); fx.emit(fx.GLOW, m[0] + dx * 2.2, 1.2, m[2] + dz * 2.2, 0, 0, 0, 3.6, 0.13, 2.0, 0.75, 0.18, 0.7);
  G.tongues = { t: 0, x: P.x, z: P.z, a: P.aim, l: Array.from({ length: 15 }, () => [rnd(-0.40, 0.40), rnd(0.55, 1.05), rnd(0.25, 1.1), rnd(0.5, 1)]) };
  for (let k = 0; k < 64; k++) { const a = P.aim + rnd(-0.33, 0.33), s = rnd(9, 46); fx.emit(fx.FIRE, m[0] + dx * 0.4, m[1] + rnd(-0.2, 0.3), m[2] + dz * 0.4, Math.cos(a) * s, rnd(-0.5, 2.8), Math.sin(a) * s, rnd(0.35, 0.95), rnd(0.25, 0.65), 1, 1, 1, 0.85); }
  fx.sparks(m[0], m[1], m[2], 40, 10, 3, 1.3, 0.3, dx * 26, 3, dz * 26, 0.55); fx.dustPuff(P.x - dx * 0.4, P.z - dz * 0.4, 12, 5, 0.8, 0.5, -dx * 5, -dz * 5); fx.ring(P.x + dx, P.z + dz, 0.5, 6.5, 0.32, 1.8, 0.85, 0.3, 0.6, 0.4);
  for (let k = 1; k < 9; k++) fx.splat(P.x + dx * k * 1.25, P.z + dz * k * 1.25, 1.5, 0.35 + k * 0.17, P.aim, 1, 0, 0.42 * (1 - k / 11), 0, 0.4);
  audio.play('roar', { pan: pan(m[0]) * 0.3 }); audio.duck(0.65, 0.5); rumble(1, 0.9, 0.38, 1);
}
function updateRoars(dt) {
  const T = TUNE.roar;
  for (let k = G.roars.length - 1; k >= 0; k--) {
    const w = G.roars[k], r0 = w.r, r1 = Math.min(T.range, w.r + T.front * dt); w.r = r1; const mid = (r0 + r1) / 2;
    S.near(w.x + w.dx * mid, w.z + w.dz * mid, (r1 - r0) / 2 + 1.6 + mid * 0.6, (i, ax, az) => {
      const qx = S.px[i] - w.x, qz = S.pz[i] - w.z, al = qx * w.dx + qz * w.dz; if (al < r0 - (r0 === 0 ? 0.8 : 0) || al >= r1) return; const pr = Math.abs(qx * w.dz - qz * w.dx), W = 1.0 + al * Math.tan(T.angle) * 0.72; if (pr > W * 1.5) return;
      const e = pr / W, sx = Math.sign(qx * -w.dz + qz * w.dx), ox = w.dx * 0.9 + -w.dz * sx * e * 0.6, oz = w.dz * 0.9 + w.dx * sx * e * 0.6;
      if (e < 0.70 && Math.random() < 1.05 - al / T.range * 0.55 || (e < 1 && Math.random() < 0.45 - al / T.range * 0.3)) { if (kill(i, 'roar', ox, oz, 1.15 - al / T.range * 0.5)) w.n++; }
      else if (S.type[i] !== S.BRUTE && S.state[i] !== S.SLOT) { const p = 11 * (1.5 - e); S.vx[i] += ox * p; S.vz[i] += oz * p; S.vy[i] += p * 0.6 * S.seed[i] + 2; S.state[i] = S.FLUNG; S.timer[i] = 0; S.lit[i] = 0; S.spin[i] = (S.seed[i] - 0.5) * 24; S.fear[i] = 0.9; }
    });
    if (r1 >= T.range - 0.01) { G.roars.splice(k, 1); S.holdOpen(w.x + w.dx, w.z + w.dz, w.x + w.dx * T.range * 0.92, w.z + w.dz * T.range * 0.92, 2.5, T.laneOpen); if (w.n >= 30) popup(w.n, w.x + w.dx * 6, w.z + w.dz * 6, false); }
  }
}

// ------------------------------------------------------------------ dash, thread, needle
export function tryDash(I) {
  if (P.dead || P.dashing || P.charges < 1) { if (!P.dashing && !P.dead && P.charges < 1 && P.want >= TUNE.dash.buffer - 0.001) audio.play('dry', { vol: 0.35, rate: 1.5 }); return false; }
  let dx = I.mx, dz = I.mz; if (I.move < 0.2) { dx = Math.cos(P.aim); dz = Math.sin(P.aim); } const l = hypot2(dx, dz) || 1; dx /= l; dz /= l;
  P.charges -= 1; P.dashing = true; P.dt = 0; P.dx = dx; P.dz = dz; P.dashed = 0; P.want = 0; bounce(-2.2);
  const needle = G.slowRest <= 0 && isNeedle(dx, dz);
  if (!G.chain) G.chain = { nodes: [{ x: P.x, z: P.z, d: 0 }], t: 0, needle: false, n: 0, len: 0, caught: 0, dashes: 0 }; const c = G.chain; c.t = 0; c.dashes++;
  if (needle) { c.needle = true; G.slowT = TUNE.needle.slowTime; G.slowRest = TUNE.needle.rest; G.needles++; G.roar = Math.min(TUNE.roar.charges, G.roar + 0.35); G.heat = clamp(G.heat + 0.06); P.charges = Math.min(TUNE.dash.charges, P.charges + 1); audio.play('needle'); audio.duck(0.55, 0.5); fx.ring(P.x, P.z, 0.4, 4.5, 0.4, 2.6, 1.5, 0.5, 1.2, 0.12, 0.5); rumble(0.3, 0.9, 0.3); dolly(-0.05); }
  fx.dustPuff(P.x, P.z, 9, 4, 0.55, 0.55, -dx * 6, -dz * 6); fovKick(0.22); punch(dx, dz, 0.22); audio.play('dash', { rate: rnd(0.95, 1.06) * (1 + (c.dashes - 1) * 0.06), pan: 0 }); rumble(0.35, 0.65, 0.14); fx.flashLight(P.x, 1, P.z, 7, 9, 4, 1.2, 0.16);
  return true;
}
export function needleBonus() {
  if (G.slowRest > 0) return; G.slowT = TUNE.needle.slowTime * 0.8; G.slowRest = TUNE.needle.rest; G.needles++; G.roar = Math.min(TUNE.roar.charges, G.roar + 0.35); P.charges = Math.min(TUNE.dash.charges, P.charges + 1); audio.play('needle'); audio.duck(0.5, 0.5); fx.ring(P.x, P.z, 0.4, 4.5, 0.4, 2.6, 1.5, 0.5, 1.2, 0.12, 0.5); rumble(0.3, 0.9, 0.3);
}
function isNeedle(dx, dz) {
  const N = TUNE.needle; let threat = false; if (S.sw.n < 1) return false;
  S.near(P.x, P.z, 8, (i, ox, oz, d2) => {
    const d = Math.sqrt(d2), s = S.state[i];
    if (S.type[i] === S.BRUTE) { if (s === S.LEAP && d < 5.5 && -(ox * S.vx[i] + oz * S.vz[i]) / (d * TUNE.brute.chargeSpeed) > 0.75) threat = true; }
    else if (s === S.LEAP) { const v = -(ox * S.vx[i] + oz * S.vz[i]) / d; if (v > 5 && (d - 0.7) / v < N.threat) threat = true; }
    else if (s === S.LIT && TUNE.strike.telegraph - S.timer[i] < 0.07 && d < 5) threat = true;
  });
  for (const f of S.formations) if (f.threat && f.threat(P) < N.threat) threat = true;
  if (threat) return true;
  // a gap: bodies on both sides, near, and coming together
  let run = 0, tight = 0;
  for (let a = 1.0; a < 6; a += 0.7) { let L = 9, Rr = 9, lv = 0, rv = 0, mid = 0; const cx = P.x + dx * a, cz = P.z + dz * a;
    S.near(cx, cz, 1.9, (i, ox, oz) => { if (Math.abs(ox * dx + oz * dz) > 0.6 || S.py[i] > 1.6) return; const s = -ox * dz + oz * dx, v = -S.vx[i] * dz + S.vz[i] * dx; if (Math.abs(s) < 0.42) mid++; if (s > 0 && s < Rr) { Rr = s; rv = v; } if (s < 0 && -s < L) { L = -s; lv = v; } });
    if (L < 2 && Rr < 2 && L + Rr < N.gap && mid === 0 && lv - rv > 0.8) { run++; if (run > tight) tight = run; } else run = 0; }
  return tight >= 2;
}

export function updateThread(dt) {
  const T = TUNE.thread, c = G.chain;
  if (c) {
    const last = c.nodes[c.nodes.length - 1], dx = P.x - last.x, dz = P.z - last.z, d = hypot2(dx, dz), gap = P.dashing ? 0.34 : 0.45; let steps = Math.floor(d / gap);
    for (let k = 1; k <= steps; k++) { const q = k * gap / d; c.len += gap; c.nodes.push({ x: last.x + dx * q, z: last.z + dz * q, d: P.dashing ? 1 : 0.6, v: rnd(-1, 1) }); if (closeLoop(c)) return after(dt); }
    let caught = 0; const n = c.nodes.length;
    for (let k = 0; k < n; k++) { const q = c.nodes[k]; S.near(q.x, q.z, T.catchRadius, i => { const s = S.state[i]; if (S.type[i] === S.BRUTE || s === S.SLOT || S.py[i] > 2.3) return; if (s !== S.STRUNG) { S.state[i] = S.STRUNG; S.timer[i] = 0; S.lit[i] = 0; c.caught++; if (c.caught % 3 === 1) audio.play('pluck', { rate: Math.pow(2, Math.min(18, c.caught / 3) / 12), vol: 0.35, pan: pan(q.x) }); } caught++; }); }
    c.n = caught; if (!P.dashing) c.t += dt; if (c.t > T.hold) { G.chain = null; snap(c); }
  }
  after(dt);
}
function after(dt) { updateLoops(dt); updateRoars(dt); updatePops(dt); }

function snap(c, quiet) {
  const T = TUNE.thread, r = c.needle ? T.needleCut : T.cutRadius, N = c.nodes; let n = 0; const hitB = new Set(), cuts = new Map();
  for (let k = 0; k < N.length; k++) {
    const a = N[Math.max(0, k - 1)], b = N[Math.min(N.length - 1, k + 1)], l = hypot2(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
    S.near(N[k].x, N[k].z, r, (i, dx, dz) => { if (S.type[i] === S.BRUTE) { if (!hitB.has(i)) { hitB.add(i); kill(i, 'snap', -tz, tx); } return; } if (S.py[i] > 3 && S.state[i] !== S.SLOT) return; if (S.state[i] === S.SLOT) { const f = S.formations[S.group[i]]; if (f && f.sever && !f.dead) { const q = f.along(N[k].x, N[k].z); if (q[0] > 0.5 && q[0] < f.L && Math.abs(q[1]) < 1.2) cuts.set(f, Math.min(cuts.get(f) || 99, q[0])); } } const s = Math.sign(-dx * tz + dz * tx) || 1; if (kill(i, 'snap', -tz * s, tx * s)) n++; });
    if (k % 3 === 1) { fx.splat(N[k].x, N[k].z, l * 0.95, c.needle ? 0.30 : 0.2, Math.atan2(tz, tx), 2, 0, 0.5, 1.5, 0.5); }
    if (k % 2 === 0) fx.emit(fx.DUST, N[k].x, 0.2, N[k].z, -tz * rnd(-4, 4), rnd(0.5, 2), tx * rnd(-4, 4), 0.5, rnd(0.4, 0.9), 0.85, 0.75, 0.6, 0.35);
  }
  for (let k = 0; k < N.length; k += 4) { S.shove(N[k].x, N[k].z, T.throwRadius * (c.needle ? 1.3 : 1), T.throwPower * (c.needle ? 1.25 : 1) * (n > 3 ? 1 : 0.4), 0.42); if (n > 3) S.scare(N[k].x, N[k].z, T.throwRadius, 0.55); }
  if (N.length > 2) { const m = N[N.length >> 1]; S.holdOpen(N[0].x, N[0].z, N[N.length - 1].x, N[N.length - 1].z, n > 3 ? 1.7 : 0.8, 0.7); for (let k = 2; k < N.length; k += 7) fx.flashLight(N[k].x, 1, N[k].z, 9 + (c.needle ? 5 : 0), 6, 2.4, 0.5, 0.2); G.flashLine = { pts: N.map(q => [q.x, q.z]), t: 0, w: c.needle ? 1.8 : 1 };
    const big = clamp(n / 45); if (!quiet) { audio.play('snap', { vol: 0.55 + 0.45 * big, rate: 1.12 - 0.22 * big, pan: pan(m.x) * 0.5 }); if (n > 14) { audio.play('snapdeep', { vol: big }); audio.duck(0.3 + 0.35 * big, 0.35); } shake(0.16 + 0.42 * big); stop(TUNE.time.snapStop * (0.35 + big)); rumble(0.45 + 0.5 * big, 0.8, 0.16 + 0.2 * big); fovKick(-0.12 * big); }
    if (n >= 12 && !quiet) popup(n, m.x, m.z, n >= 50); }
  for (const [f, l] of cuts) f.sever(l);
  const back = Math.min(c.dashes, Math.floor(n / T.refundKills)); if (back > 0) { P.charges = Math.min(TUNE.dash.charges, P.charges + back); if (!quiet) audio.play('refund', { vol: 0.5, rate: 1 + back * 0.06 }); }
  if (c.needle && n >= 10) heal(1); return n;
}
export function heal(k) { if (P.hp < TUNE.player.hp && !P.dead) { P.hp = Math.min(TUNE.player.hp, P.hp + k); audio.play('heal'); fx.ring(P.x, P.z, 0.3, 2.4, 0.6, 2.8, 0.8, 0.15, 1.2, 0.35, 0.4); G.healed = 1; } }

const cr2 = (ax, az, bx, bz) => ax * bz - az * bx;
function closeLoop(c) {
  const N = c.nodes, n = N.length - 1; if (n < 14 || c.len < 8.5) return false; const A = N[n - 1], B = N[n], rx = B.x - A.x, rz = B.z - A.z; let from = -1;
  for (let j = 0; j < n - 10 && from < 0; j++) { const C = N[j], D = N[j + 1], sx = D.x - C.x, sz = D.z - C.z, den = cr2(rx, rz, sx, sz); if (Math.abs(den) > 1e-6) { const t = cr2(C.x - A.x, C.z - A.z, sx, sz) / den, u = cr2(C.x - A.x, C.z - A.z, rx, rz) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) from = j; } }
  if (from < 0) for (let j = 0; j < n - 18 && from < 0; j++) if (hypot2(N[j].x - B.x, N[j].z - B.z) < TUNE.thread.loopMagnet) from = j;
  if (from < 0) return false; const poly = N.slice(from).map(q => [q.x, q.z]); let area = 0; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; } area = Math.abs(area / 2); if (area < 5) return false;
  G.chain = null; let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length; let rad = 0; for (const p of poly) rad = Math.max(rad, hypot2(p[0] - cx, p[1] - cz));
  c.nodes.push({ x: N[from].x, z: N[from].z, d: 1, v: 0 }); G.loops.push({ poly, cx, cz, rad, area, t: 0, c, done: false, tri: triangulate(poly) }); audio.play('loopin'); audio.duck(0.6, 0.45); G.slowT = Math.max(G.slowT, 0.20); rumble(0.2, 0.7, 0.22); G.flashLine = { pts: c.nodes.map(q => [q.x, q.z]), t: 0, w: 1.2 }; return true;
}
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function updateLoops(dt) {
  loopFill.n = 0; loopFill.a = 0;
  for (let k = G.loops.length - 1; k >= 0; k--) {
    const L = G.loops[k]; L.t += dt; const T0 = 0.16;
    if (!L.done) {
      S.near(L.cx, L.cz, L.rad, i => { if (S.type[i] === S.BRUTE || S.state[i] === S.SLOT) return; if (S.state[i] !== S.STRUNG && inside(L.poly, S.px[i], S.pz[i])) { S.state[i] = S.STRUNG; S.timer[i] = 0; S.vy[i] = 3.5 + 3 * S.seed[i]; S.gold[i] = 0.5; } });
      if (L.t >= T0) {
        L.done = true; let n = 0; S.near(L.cx, L.cz, L.rad + 0.3, (i, dx, dz, d2) => { if (inside(L.poly, S.px[i], S.pz[i])) { const d = Math.sqrt(d2) + 0.1; if (kill(i, 'loop', dx / d * 0.5, dz / d * 0.5, 1)) n++; } }); n += snap(L.c, true); G.bestLoop = Math.max(G.bestLoop, n);
        const b = clamp(n / 130); S.shove(L.cx, L.cz, L.rad + 6, 18, 0.55); S.scare(L.cx, L.cz, L.rad + 9, 1); P.charges = TUNE.dash.charges; G.roar = Math.min(TUNE.roar.charges, G.roar + 0.5); if (n >= TUNE.player.healPerLoopKills) heal(1); if (n > 5) popup(n, L.cx, L.cz, true);
        fx.ring(L.cx, L.cz, L.rad * 0.6, L.rad + 8, 0.5, 2.0, 0.8, 0.2, 0.55, 0.22, 0.2); fx.flashLight(L.cx, 2.5, L.cz, 24, 12, 4.6, 0.9, 0.4); fx.emit(fx.GLOW, L.cx, 1, L.cz, 0, 0, 0, L.rad * 1.3, 0.14, 0.9, 0.34, 0.07, 0.6);
        for (let q = 0; q < 50; q++) { const a = rnd(TAU), r = Math.sqrt(Math.random()) * L.rad; fx.emit(fx.SPARK, L.cx + Math.cos(a) * r, 0.3, L.cz + Math.sin(a) * r, Math.cos(a) * 3, rnd(7, 22), Math.sin(a) * 3, 0.05, rnd(0.4, 0.9), 3, 1.4, 0.3, 1); } fx.dustPuff(L.cx, L.cz, 20, 9, 1.2, 0.5);
        fx.crack(L.cx, L.cz, L.rad + 2.2, 1); shake(0.45 + 0.4 * b); stop(TUNE.time.loopStop * (0.5 + b * 0.8)); fovKick(0.35); audio.play('boom', { vol: 0.7 + 0.3 * b, rate: 1.1 - 0.2 * b }); audio.duck(0.75, 0.7); rumble(1, 1, 0.5); G.exposure = 0.10;
      }
    }
    const a = L.done ? 0.55 * Math.max(0, 1 - (L.t - T0) / 0.35) : 0.25 + L.t / T0 * 0.6; if (L.t > T0 + 0.35) { G.loops.splice(k, 1); continue; } loopFill.a = Math.max(loopFill.a, a); for (const t of L.tri) { if (loopFill.n >= 297) break; for (const p of t) { const o = loopFill.n++ * 3; loopFill.v[o] = p[0]; loopFill.v[o + 1] = 0.08; loopFill.v[o + 2] = p[1]; } }
  }
}
function triangulate(P0) {
  const step = Math.max(1, Math.floor(P0.length / 40)), p = P0.filter((_, i) => i % step === 0); let ar = 0; for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) p.reverse(); const out = []; let g = 0;
  while (p.length > 3 && g++ < 300) { let cut = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; if (cr2(b[0]-a[0], b[1]-a[1], c[0]-b[0], c[1]-b[1]) <= 0) continue; let ok = true; for (const q of p) if (q !== a && q !== b && q !== c && cr2(b[0]-a[0],b[1]-a[1],q[0]-a[0],q[1]-a[1]) >= 0 && cr2(c[0]-b[0],c[1]-b[1],q[0]-b[0],q[1]-b[1]) >= 0 && cr2(a[0]-c[0],a[1]-c[1],q[0]-c[0],q[1]-c[1]) >= 0) { ok = false; break; } if (ok) { out.push([a, b, c]); p.splice(i, 1); cut = true; break; } } if (!cut) p.splice(0, 1); }
  if (p.length === 3) out.push([p[0], p[1], p[2]]); return out;
}
export function drawThread(time) {
  const c = G.chain;
  if (c && c.nodes.length > 1) { pts.length = 0; const n = c.nodes.length, tense = clamp(c.t / TUNE.thread.hold), w = 1 + c.n * 0.02; for (let k = 0; k < n; k++) { const q = c.nodes[k], wob = Math.sin(time * 70 + k * 1.3) * 0.05 * (0.3 + tense) * Math.min(1, k / 3); pts.push(q.x + wob, 0.62 + wob, q.z - wob); } pts.push(P.x, 0.9, P.z); const g = c.needle ? 1.5 : 1; fx.ribbon(pts, (0.16 + 0.12 * tense) * Math.min(1.8, w) * g, 2.6 * g, (1.15 + 0.5 * tense) * g, 0.28 + 0.6 * tense * g, 0.8, 1.1); }
  const Q = G.tongues; if (Q) { const k = Q.t / 0.17; if (k >= 1) G.tongues = null; else for (const [a, l, y, w] of Q.l) { const c = Math.cos(Q.a + a * 0.86), s = Math.sin(Q.a + a * 0.86), r1 = TUNE.roar.range * l * Math.min(1, k * 2.6 + 0.25), r0 = 1.1 + r1 * Math.max(0, k * 1.5 - 0.5); if (r0 >= r1) continue; pts.length = 0; for (let q = 0; q <= 4; q++) { const r = lerp(r0, r1, q / 4); pts.push(Q.x + c * r, y + (1 - y) * (1 - q / 4), Q.z + s * r); } fx.ribbon(pts, t => w * (0.10 + 0.34 * Math.sin(Math.min(1, t * 1.05) * Math.PI)), 3.0, 1.0, 0.18, 0.9 * (1 - k), 0.35 * (1 - k)); } }
  const L = G.flashLine; if (L) { const k = 1 - L.t / 0.16; if (k <= 0) G.flashLine = null; else { pts.length = 0; for (const q of L.pts) pts.push(q[0], 0.6, q[1]); fx.ribbon(pts, 0.75 * L.w * k, 5, 3.0, 1.2, 1.2 * k, 1.2 * k); fx.ribbon(pts, 2.4 * L.w * k, 1.6, 0.55, 0.08, 0.6 * k, 0.6 * k); } }
}

// ------------------------------------------------------------------ being hit
export function hurt(dmg, fromX, fromZ, heavy) {
  if (P.dead || P.safe > 0 || P.dashing || (P.sinceDash < TUNE.dash.graceAfter)) return false;
  P.hp -= dmg; P.safe = TUNE.player.safeAfterHit; const dx = P.x - fromX, dz = P.z - fromZ, l = hypot2(dx, dz) || 1; P.kx += dx / l * (heavy ? 17 : 10); P.kz += dz / l * (heavy ? 17 : 10); G.heat *= 1 - TUNE.heat.lossOnHit; G.hurtFlash = 1; G.hurt = 1; G.justHit = 1; stop(TUNE.time.hitStop); shake(heavy ? 0.85 : 0.62); punch(dx / l, dz / l, 0.7); roll(rnd(-0.9, 0.9));
  S.shove(P.x, P.z, 6.5, 13, 0.5); S.scare(P.x, P.z, 7, 0.9); S.nerve.fill(0); fx.ring(P.x, P.z, 0.5, 6.5, 0.42, 2.2, 0.7, 0.2, 0.7, 0.2, 0.4); fx.sparks(P.x, 1.1, P.z, 26, 12, 3, 0.9, 0.15, 0, 4, 0, 0.6); fx.dustPuff(P.x, P.z, 10, 6, 0.8, 0.5); audio.play('hurt'); audio.duck(0.8, 0.9); audio.muffle(P.hp <= 1 ? 1.1 : 0.5); rumble(1, 1, 0.45);
  if (P.hp <= 0) die(); return true;
}
function die() { P.dead = true; P.deadT = 0; G.slowT = 0; G.chain = null; stop(0.35); shake(1); audio.play('death'); audio.duck(1, 2.5); audio.muffle(3.5); rumble(1, 1, 0.9); G.onDeath && G.onDeath(); }

// called after every step of the crowd
export function checkStrikes() {
  S.near(P.x, P.z, 2.6, (i, dx, dz, d2) => {
    if (S.state[i] !== S.LEAP) return; const d = Math.sqrt(d2);
    if (S.type[i] === S.BRUTE) { if (d < 1.55) { if (hurt(1, S.px[i], S.pz[i], true)) { S.state[i] = S.DOWN; S.timer[i] = -0.6; S.lit[i] = 0; } } }
    else if (d < TUNE.strike.reach && S.py[i] < 1.9) hurt(1, S.px[i], S.pz[i], false);
  });
}
export function combatClock(dt, rdt) {
  G.time += dt; G.killsNow = 0; G.dry -= rdt; G.slowRest -= rdt; G.slowT = Math.max(0, G.slowT - rdt); G.hurtFlash = Math.max(0, G.hurtFlash - rdt * 7); G.hurt = Math.max(0, G.hurt - rdt * 1.4); G.exposure = Math.max(0, G.exposure - rdt * 1.2); G.comboT -= dt; if (G.comboT < 0) G.combo = 0; if (G.flashLine) G.flashLine.t += rdt; if (G.tongues) G.tongues.t += dt + rdt * 0.15;
}
