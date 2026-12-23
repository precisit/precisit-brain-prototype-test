// Decides how much, how bold, and when.
import { TUNE } from './tune.js';
import * as S from './swarm.js';
import { P } from './player.js';
import { Wave, Arm, activeCount } from './formations.js';
import { clamp, lerp, rnd, TAU, smooth } from './math.js';

export const D = { t: 0, pop: 0, courage: 0.1, tokens: 1, strikeEvery: 1, packs: 0, packSize: 1, speed: 1, tension: 0, day: 0, sea: 44, scale: 1, streams: [], spawnAcc: 0, bruteT: 0, freeze: false };
export function resetDirector() { Object.assign(D, { t: 0, pop: 0, tension: 0, day: 0, sea: 44, spawnAcc: 0, bruteT: 48, waveT: 26, armT: 74, calmT: 0, won: 0, round: 0 }); D.streams = [0, 1, 2, 3, 4, 5].map(k => ({ a: rnd(TAU), v: rnd(-0.12, 0.12), w: rnd(0.16, 0.4) })); }

export function direct(dt, heat) {
  D.t += dt; const t = D.t, k = clamp(smooth(0, 200, t) + D.round * 0.35, 0, 1.4);
  D.pop = t < 14 ? lerp(160, 620, t / 14) : lerp(620, 4300, Math.pow(clamp((t - 14) / 190), 0.75)) + 300 * heat; D.pop *= D.scale;
  D.courage = lerp(0.10, 0.36, k) + 0.10 * heat; D.tokens = Math.round(lerp(1, 13, Math.pow(clamp(t / 210), 0.8)) + 3 * heat); D.strikeEvery = lerp(1.25, 0.20, Math.pow(k, 0.7)); D.packs = clamp((t - 30) / 160) * 0.6; D.packSize = 2 + 3 * k; D.speed = lerp(0.9, 1.12, k);
  D.day = t < 330 ? clamp(t / 105, 0, 2) : Math.min(3, 2 + (t - 330) / 16);
  if (t > 346) { dawn(dt); return; } D.sea = lerp(44, 38, k);
  // rivers of them pour in from the shore
  const room = Math.min(D.pop, S.MAX - 60) - S.sw.n; D.spawnAcc += dt * clamp(room * 0.9, 0, lerp(160, 620, k)); let n = D.spawnAcc | 0; D.spawnAcc -= n; if (room <= 0) n = 0;
  for (const s of D.streams) s.a += s.v * dt;
  while (n-- > 0) { const s = D.streams[(Math.random() * D.streams.length) | 0], a = Math.random() < 0.3 ? rnd(TAU) : s.a + (Math.random() + Math.random() + Math.random() - 1.5) * s.w * 2, r = D.sea + rnd(-0.5, 4.5); S.spawn(Math.cos(a) * r, Math.sin(a) * r); }
  D.bruteT -= dt; if (D.bruteT < 0 && S.sw.brutes < 1 + k * 4) { D.bruteT = lerp(17, 7, k); const a = rnd(TAU); S.spawn(Math.cos(a) * D.sea, Math.sin(a) * D.sea, S.BRUTE); }
  // the great gestures, spaced so there is a breath between them
  const waves = activeCount('wave'), arms = activeCount('arm'); if (!arms) D.armT -= dt; D.waveT -= dt * (arms ? 0.45 : 1);
  if (D.waveT < 0 && waves < 1 + (k > 0.7)) { D.waveT = lerp(19, 9, k) * rnd(0.85, 1.2); new Wave(thick(), TUNE.wave.dist, lerp(10, 17, k) * rnd(0.9, 1.15)); }
  if (D.armT < 0 && !waves && arms < 1 + (t > 230)) { D.armT = lerp(52, 30, k); new Arm(thick() + rnd(-0.4, 0.4), rnd(9, 11)); }
  D.tension = clamp(S.sw.nearCount / 95) * 0.65 + clamp(S.sw.n / 3600) * 0.35;
  S.sw.sea = D.sea;
}

// the side where most of them are
function thick() { let b = 0, bs = -1; const n = 12, h = new Float32Array(n); S.near(P.x, P.z, 20, (i, dx, dz) => { h[((Math.atan2(dz, dx) / TAU + 1) * n | 0) % n]++; }); for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, room = 1 - clamp((P.x * Math.cos(a) + P.z * Math.sin(a)) / 40), v = (h[k] + h[(k + 1) % n] * 0.5 + h[(k + n - 1) % n] * 0.5 + 20) * room * rnd(0.6, 1.4); if (v > bs) { bs = v; b = a; } } return b; }

// the sun comes up: the tide loses all heart and drains away. Then evening again, and worse.
function dawn(dt) {
  if (!D.won) { D.won = 1; D.dawnT = 0; D.onDawn && D.onDawn(); }
  D.dawnT += dt; D.courage = 0; D.tokens = 0; D.tension = clamp(1 - D.dawnT / 5) * 0.5; D.sea = lerp(D.sea, 52, 1 - Math.exp(-dt / 5)); S.sw.sea = D.sea; S.nerve.fill(0);
  for (let i = 0; i < S.sw.n; i++) { if (S.state[i] === S.LIT) S.state[i] = S.FREE; S.fear[i] = 1; S.lit[i] = 0; if (D.dawnT > 1.5 && S.px[i] ** 2 + S.pz[i] ** 2 > (D.sea - 4) ** 2 || (D.dawnT > 11 && Math.random() < dt)) S.state[i] = S.DEAD; }
  if (D.dawnT > 13) { D.day = 3 + clamp((D.dawnT - 13) / 9, 0, 0.99); } if (D.dawnT > 22) { D.t = 45; D.day = 0; D.won = 0; D.round++; D.waveT = 6; D.armT = 25; D.bruteT = 8; }
}
