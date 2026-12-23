import { initGL, gl } from './gl.js';
import { TUNE } from './tune.js';
import { m4, clamp, lerp, damp, angDiff, rnd, TAU, smooth } from './math.js';
import * as RD from './render.js';
import * as S from './swarm.js';
import * as FX from './fx.js';
import * as PL from './player.js';
import { P } from './player.js';
import { cam, updateCamera, resetCam, pick, project, rayDist } from './camera.js';
import { I, initInput, poll, updateRumble, rumble, listeners as inL, rumbleState } from './input.js';
import * as C from './combat.js';
import { G } from './combat.js';
import { D, direct, resetDirector } from './director.js';
import { stepFormations, drawFormations, pickTall, Wave, Arm } from './formations.js';
import { skyAt } from './world.js';
import { audio } from './audio.js';

const canvas = document.getElementById('c'), Q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const st = { mode: 'title', paused: false, last: 0, acc: 0, alpha: 1, time: 0, scale: 1, quality: 1, msaa: 4, fade: 0, ts: 1, auto: !Q.has('step') };
let best = 0; try { best = +localStorage.getItem('swarm.best') || 0; } catch (e) { }
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { TUNE.camera.shake = 0.35; TUNE.camera.speedBlur = 0; }
if (best) $('was').textContent = best;
const aimPt = [0, -5]; const STEP = 1 / 60;

function reset() {
  S.reset(); C.resetCombat(); resetDirector(); PL.resetPlayer(); FX.clearFx(); RD.clearStains(); resetCam(P); st.acc = 0; st.alpha = 1; $('over').className = '';
  for (let k = 0; k < 420; k++) { const a = rnd(TAU), r = rnd(17, 44); S.spawn(Math.cos(a) * r, Math.sin(a) * r); }       // something is already out there
}
function start() { if (st.mode === 'title') { st.mode = 'play'; cam.introTo = 0; $('title').className = 'gone'; audio.start && audio.start(); } }

function pause(on) { if (st.paused === on) return; st.paused = on; $('pause').className = on ? 'on' : ''; audio.pause(on); if (on && document.pointerLockElement) document.exitPointerLock(); }
function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2), s = Math.min(1, Math.sqrt(2560 * 1600 / (innerWidth * innerHeight * dpr * dpr))) * dpr * st.quality, w = Math.round(innerWidth * s), h = Math.round(innerHeight * s);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } RD.resize(w, h, st.msaa);
}

// ------------------------------------------------------------------ aiming
function aim(dt) {
  if (P.dead) return;
  if (I.device === 'pad') {
    if (I.aim > 0.15) {
      let a = Math.atan2(I.az, I.ax); a += assist(a); const sharp = lerp(0.055, 0.016, clamp(I.aim * 1.2 - 0.2)); P.aim += angDiff(P.aim, a) * (1 - Math.exp(-dt / sharp));
    } else if (I.move > 0.3 && P.firing <= 0) P.aim += angDiff(P.aim, Math.atan2(I.mz, I.mx)) * (1 - Math.exp(-dt / 0.09));
  } else { pick(I.cx, I.cy, 1.0, aimPt); const T = pickTall(rayDist(I.cx, I.cy)); if (T) { aimPt[0] = T.x; aimPt[1] = T.z; } const dx = aimPt[0] - P.x, dz = aimPt[1] - P.z, d = Math.hypot(dx, dz); if (d > 0.35) P.aim += angDiff(P.aim, Math.atan2(dz, dx)) * (1 - Math.exp(-dt / 0.012)); }
  P.ax = Math.cos(P.aim); P.az = Math.sin(P.aim);
}
// the stick leans a little toward whatever is about to strike; never far, never against you
function assist(a) {
  let bestS = 0, out = 0; const cone = 0.20;
  S.near(P.x, P.z, 13, (i, dx, dz, d2) => { const s = S.state[i], big = S.type[i] === S.BRUTE; if (s !== S.LIT && s !== S.LEAP && !big) return; const off = angDiff(a, Math.atan2(dz, dx)), ao = Math.abs(off); if (ao > cone) return; const w = (1 - ao / cone) * (big ? 0.8 : 1) * (1.4 - Math.sqrt(d2) / 13); if (w > bestS) { bestS = w; out = off; } });
  return out * clamp(bestS * 1.3) * 0.75;
}

// ------------------------------------------------------------------ one frame
function tick(rdt) {
  st.time += rdt; poll(); if (I.any) start();
  if (I.pause && st.mode !== 'title') pause(!st.paused); else if (st.paused && I.any) { pause(false); I.dash = I.roar = false; }
  if (st.paused) return;
  if (P.dead) { P.deadT += rdt; if ((P.deadT > 0.7 && I.any) || I.restart) { reset(); cam.intro = 0.45; I.dash = I.roar = false; } } else if (I.restart && st.mode === 'play') reset();

  // time: stops on big hits, stretches on a needle
  G.stop = Math.max(0, G.stop - rdt); const N = TUNE.needle, sl = G.slowT > 0 ? smooth(0, 0.16, G.slowT) : 0; G.slow = damp(G.slow, sl, sl > G.slow ? 0.02 : 0.09, rdt);
  st.ts = G.stop > 0 ? 0.03 : lerp(1, N.slow, G.slow); if (P.dead) st.ts = Math.min(st.ts, lerp(0.22, 0.9, smooth(0.5, 1.4, P.deadT))); const dt = rdt * st.ts, pdt = rdt * lerp(st.ts, 1, G.stop > 0 ? 0 : 0.30 * G.slow);
  if (st.mode === 'title') { D.t = 0; }

  if (G.dawnT > 0) { G.dawnT -= rdt; cam.introTo = G.dawnT > 0 && G.dawnT < 7.5 && !P.dead ? 0.80 : 0; }       // at sunrise the lens sinks to the horizon for a while
  aim(rdt);
  if (I.dash) P.want = TUNE.dash.buffer; P.want = Math.max(0, P.want - rdt); if (P.want > 0 && st.mode === 'play') C.tryDash(I);
  if (I.roar && st.mode === 'play') C.roarNow();
  C.combatClock(dt, rdt);
  PL.movePlayer(pdt, I);
  // bodies pressing against you slow your feet
  let press = 0; S.near(P.x, P.z, 1.15, i => { if (S.py[i] < 1.2) press++; }); P.wade = damp(P.wade, lerp(1, TUNE.move.wade, clamp(press / 7)), 0.08, dt);

  RD.R.sea = S.sw.sea; if (!D.freeze) direct(st.mode === 'play' && !P.dead ? dt : 0, G.heat);
  st.acc += dt; let n = 0; while (st.acc >= STEP && n < 4) { st.acc -= STEP; n++; stepFormations(STEP); S.step(STEP, P, D); if (st.mode === 'play' && !P.dead) S.chooseStrikers(STEP, P, D); C.checkStrikes(); } if (n === 4) st.acc = 0; st.alpha = clamp(st.acc / STEP);

  RD.R.lights.length = 0; RD.flats.n = 0; RD.rib.n = 0; if (!P.dead) RD.R.lights.push({ x: P.x + P.ax * 0.4, y: 2.1, z: P.z + P.az * 0.4 + 0.5, r: 6.5, cr: 2.2, cg: 1.0, cb: 0.36 });      // the one warm thing out here
  C.updateGun(dt, I.fire && st.mode === 'play'); C.updateThread(dt);
  PL.posePlayer(pdt, st.time); st.tall = damp(st.tall || 0, drawFormations(), 0.5, rdt);
  updateCamera(dt, rdt, st.time, P, I, D.tension, G.slow, st.tall);
  FX.updateParticles(dt); FX.updateCorpses(dt); FX.updateFlashes(dt); C.drawBullets(); C.drawThread(st.time); marks(rdt);
  updateRumble(rdt); hud(rdt); sound(rdt);
}

// what the mix needs to know: where they are, how near, how afraid
const mixState = { energy: 0 };
function sound(rdt) {
  let l = 0, r = 0, m = 0; for (let s = 0; s < S.SECT; s++) { const c = Math.cos((s + 0.5) / S.SECT * TAU), v = S.sectN[s] * clamp(1.5 - S.holdR[s] / 7, 0.3, 1.2); l += v * Math.max(0, -c); r += v * Math.max(0, c); m += v * (1 - Math.abs(c)); }
  const k = v => clamp(Math.pow(v / 90, 0.7)), want = clamp(D.tension * 0.62 + G.heat * 0.42 + (S.formations.some(f => !f.gone) ? 0.18 : 0)); mixState.energy = damp(mixState.energy, want, want > mixState.energy ? 1.2 : 3.5, rdt);
  audio.update(rdt, { left: k(l), right: k(r), mid: k(m), panic: clamp(S.sw.panic * 2.2), tension: D.tension, heat: G.heat, firing: P.firing > 0.3 && !P.dead, slow: G.slow, hp1: P.hp === 1 && !P.dead, energy: mixState.energy, playing: st.mode === 'play' && !P.dead });
}
S.listeners.lit = (i, n) => audio.play('chirp', { pan: clamp((S.px[i] - cam.x) / 11, -0.95, 0.95), vol: 0.7 + 0.12 * n, rate: rnd(0.9, 1.15) });
S.listeners.leap = (i, d) => { if (S.type[i] === S.BRUTE) audio.play('wavego', { pan: clamp((S.px[i] - cam.x) / 12, -0.9, 0.9), vol: 0.7, rate: 1.5 }); else audio.play('leap', { pan: clamp((S.px[i] - cam.x) / 11, -0.95, 0.95), rate: rnd(0.9, 1.15) }); };

// ------------------------------------------------------------------ marks under the feet, warnings, the reticle
const foot = { n: 0 };
function splash(x, z, k) { FX.ring(x, z, 0.1, 0.9 * k, 0.55, 0.5, 0.55, 0.65, 0.5, 0.16, 0.03); for (let q = 0; q < 5 * k; q++) { const a = rnd(TAU), s = rnd(1, 2.6) * k; FX.emit(FX.DROP, x, 0.05, z, Math.cos(a) * s + P.vx * 0.25, rnd(1.5, 3.6) * k, Math.sin(a) * s + P.vz * 0.25, rnd(0.018, 0.045), 0.5, 0.30, 0.36, 0.45, 0.8); } }
// the air is never empty: salt in the sun, cold sparks at night
let moteT = 0; function motes(dt) { moteT += dt * 26; while (moteT > 1) { moteT--; const n = clamp(D.day - 1), x = cam.x + rnd(-17, 17), z = cam.z + rnd(-14, 12); if (Math.random() < 0.55) FX.emit(FX.GLOW, x, rnd(0.4, 6), z, rnd(0.4, 1.8), rnd(-0.15, 0.3), rnd(-0.2, 0.7), rnd(0.03, 0.07), rnd(1.6, 3.4), lerp(1.5, 0.12, n), lerp(1.05, 0.55, n), lerp(0.6, 0.75, n), 0.75); } }
function marks(dt) {
  const F = RD.flats, t = st.time;
  if (P.footfall !== foot.n) { foot.n = P.footfall; const s = foot.n & 1 ? 1 : -1, rx = -P.vz / (P.speed + 0.1), rz = P.vx / (P.speed + 0.1); FX.splat(P.x + rx * 0.16 * s, P.z + rz * 0.16 * s, 0.24, 0.12, Math.atan2(P.vz, P.vx), 3, 0, 0, 0, 0.75); FX.emit(FX.DUST, P.x + rx * 0.16 * s, 0.08, P.z + rz * 0.16 * s, -P.vx * 0.12 + rnd(-0.4, 0.4), rnd(0.3, 0.9), -P.vz * 0.12 + rnd(-0.4, 0.4), 0.17, rnd(0.4, 0.8), 0.86, 0.80, 0.72, 0.42); const wet = RD.wetness(P.x, P.z); audio.play(wet > 0.5 ? 'splash' : 'step', { vol: wet > 0.5 ? 0.6 : 0.9, rate: rnd(0.9, 1.1) }); if (wet > 0.5) splash(P.x + rx * 0.16 * s, P.z + rz * 0.16 * s, 1); }
  if (P.dashing && RD.wetness(P.x, P.z) > 0.5) splash(P.x, P.z, 1.8);
  motes(dt);
  if (P.dashing && Math.random() < 0.9) FX.emit(FX.DUST, P.x, 0.15, P.z, P.dx * 4 + rnd(-2, 2), rnd(0.4, 1.4), P.dz * 4 + rnd(-2, 2), 0.5, rnd(0.4, 0.8), 0.86, 0.8, 0.72, 0.4);
  if (!P.dead && st.mode === 'play') {
    // dashes left: arcs of warm light round the feet
    const n = TUNE.dash.charges, w = TAU / n; for (let k = 0; k < n; k++) { const f = clamp(P.charges - k), a = -Math.PI / 2 + (k - 1) * w, full = f >= 1; F.push(P.x, 0.05, P.z, 1.02, a, 2, (w / 2 - 0.13) * (full ? 1 : Math.max(0.02, f)), full ? 0.055 : 0.03, 2.6, 1.05, 0.22, full ? 0.95 : 0.35); }
    // where the shot goes
    const L = 5.5; F.push(P.x + P.ax * 1.7, 0.06, P.z + P.az * 1.7, 0.10, P.aim, 3, L, 0, 2.2, 0.9, 0.25, I.device === 'pad' ? 0.30 : 0.12);
    if (G.roar >= 1) { for (let q = 0; q < Math.floor(G.roar); q++) F.push(P.x, 0.05, P.z, 1.22 + q * 0.14, P.aim, 2, 0.30, 0.05, 3.2, 1.0, 0.25, 0.9 + 0.3 * Math.sin(t * 6)); }
    if (P.safe > 0 && P.safe < TUNE.player.safeAfterHit) F.push(P.x, 0.05, P.z, 1.4, 0, 0, 0.16, 0, 0.3, 1.2, 1.5, 0.35 + 0.35 * Math.sin(t * 34));
  }
  S.near(P.x, P.z, 11, (i, dx, dz, d2) => {
    const s = S.state[i]; if (s !== S.LIT && s !== S.LEAP) return; const x = S.px[i], z = S.pz[i], big = S.type[i] === S.BRUTE, l = S.lit[i], a = s === S.LIT ? Math.atan2(-dz, -dx) : Math.atan2(S.vz[i], S.vx[i]);
    F.push(x, 0.05, z, (big ? 2.6 : 1.15) * (0.7 + 0.5 * l), 0, 1, 0, 0, 0.1, 1.15, 1.5, 0.55 * l);
    if (s === S.LIT) F.push(x, 0.07, z, big ? 1.25 : 0.34, a, 3, big ? 13 : Math.min(Math.sqrt(d2) + 0.8, 7), t, 0.12, 1.5, 1.95, (0.2 + 0.8 * l * l) * (big ? 0.95 : 0.62));
    if (big || (s === S.LEAP)) RD.R.lights.push({ x, y: S.py[i] + 0.7, z, r: big ? 7 : 4, cr: 0.3 * l, cg: 3.4 * l, cb: 4.6 * l });
  });
}

// ------------------------------------------------------------------ the few numbers there are
const pops = [], hudState = { kills: -1, shown: 0, hp: -1 };
function hud(dt) {
  hudState.shown += (G.kills - hudState.shown) * Math.min(1, dt * 18); const k = Math.round(hudState.shown); if (k !== hudState.kills) { hudState.kills = k; $('kills').textContent = k; } $('kills').style.opacity = hudState.kills > 0 && !P.dead ? 1 : 0;
  while (G.popups.length) { const p = G.popups.shift(), e = document.createElement('div'); e.className = 'pop' + (p.big ? ' big' : ''); e.textContent = p.n; $('pops').appendChild(e); pops.push({ ...p, e }); if (pops.length > 8) pops.shift().e.remove(); }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 0.95) { p.e.remove(); pops.splice(i, 1); continue; } const s = project(p.x, 1.6 + p.t * 1.8, p.z), z = p.t < 0.09 ? lerp(2.1, 1, p.t / 0.09) : 1; p.e.style.transform = `translate(${s[0] * innerWidth}px,${(1 - s[1]) * innerHeight}px) translate(-50%,-50%) scale(${z * (1 + Math.min(p.n, 200) / 260)})`; p.e.style.opacity = p.t > 0.6 ? 1 - (p.t - 0.6) / 0.35 : 1; }
  if (hudState.hp !== P.hp) { $('hp').innerHTML = Array.from({ length: TUNE.player.hp }, (_, i) => `<i class="${i < P.hp ? 'on' : ''}"></i>`).join(''); $('hp').className = P.hp < hudState.hp ? 'hit' : 'up'; hudState.hp = P.hp; $('hp').style.animation = 'none'; void $('hp').offsetWidth; $('hp').style.animation = ''; } $('hp').style.opacity = st.mode === 'play' && !P.dead ? 1 : 0;
  hints(dt);
  const r = $('ret'); if (I.device === 'mouse' && st.mode === 'play' && !P.dead) { const k2 = PL.P.firing > 0.7 ? 1.25 : 1; r.style.opacity = 1; r.style.transform = `translate(${I.cx * innerWidth}px,${I.cy * innerHeight}px) scale(${k2})`; } else r.style.opacity = 0;
}
// ------------------------------------------------------------------ hints: a picture of a button, shown until you have done it once
const H = { moved: 0, fired: 0, dashed: 0, roared: 0, looped: 0, cur: '', loopT: 0, mute: 0 };
const key = (t, w = 1) => `<b class="key" style="width:${5.2 * w}vh">${t}</b>`, stick = (l, d) => `<b class="stick"><u class="${d}">${l}</u></b>`, trig = l => `<b class="trig">${l}</b>`;
const mouse = side => `<svg class="mouse" viewBox="0 0 30 42"><rect x="2" y="2" width="26" height="38" rx="13" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="${side === 'l' ? 'M15 3v15H3v-3Q3 3 15 3' : side === 'r' ? 'M15 3v15h12v-3Q27 3 15 3' : ''}" fill="currentColor"/></svg>`;
const ICON = {
  move: p => p ? stick('L', 'orbit') + stick('R', 'push') : `<span class="wasd">${key('W')}<br>${key('A')}${key('S')}${key('D')}</span>` + mouse('l'),
  dash: p => p ? trig('LT') : key('', 3.4) , roar: p => p ? trig('RT') : mouse('r'),
  loop: p => (p ? trig('LT') : key('', 2.2)) + `<svg class="loop" viewBox="0 0 60 54"><path class="f" d="M8 46L52 46L30 8Z"/><path class="l" pathLength="100" d="M8 46L52 46L30 8Z"/></svg>`,
};
function hints(dt) {
  let want = ''; const pad = I.device === 'pad'; if (I.move > 0.4) H.moved += dt; if (P.firing > 0.5) H.fired += dt; if (P.dashing) H.dashed = 1; if (G.roarsFired) H.roared = 1; if (G.bestLoop > 0) H.looped = 1;
  if (st.mode === 'play' && !P.dead) { if (H.moved < 0.7 || H.fired < 0.5) want = 'move'; else if (!H.dashed && D.t > 5) want = 'dash'; else if (!H.roared && D.t > 11 && G.roar >= 1) want = 'roar'; else if (!H.looped && D.t > 20 && H.loopT < 14 && H.dashed) { want = 'loop'; H.loopT += dt; } }
  const id = want && want + (pad ? 'p' : 'm'); if (id !== H.cur) { H.cur = id; if (want) $('hint').innerHTML = ICON[want](pad); $('hint').className = want ? 'on' : ''; }
  H.mute = st.mode === 'play' && audio.ctx && audio.ctx.state !== 'running' && !st.paused || (st.mode === 'play' && !audio.ctx) ? H.mute + dt : 0; $('mute').classList.toggle('on', H.mute > 0.8);
}
D.onDawn = () => { audio.play('armdown', { vol: 0.8 }); audio.play('heal'); C.heal(5); G.dawnT = 9; if (G.kills > best) { best = G.kills; try { localStorage.setItem('swarm.best', best); } catch (e) { } } };
G.onDeath = () => { if (G.kills > best) { best = G.kills; try { localStorage.setItem('swarm.best', best); } catch (e) { } } $('final').textContent = G.kills; $('best').textContent = best; setTimeout(() => { if (P.dead) $('over').className = 'on'; }, 500); };

function draw(rdt) {
  const sky = skyAt(D.day); st.fade = Math.min(1, st.fade + rdt * 1.6);
  RD.render({ sky, focus: [cam.x, 0, cam.z - 3], shadowRadius: lerp(27, 34, cam.tension) + cam.intro * 10, alpha: st.alpha, lod: 20, dt: rdt * st.ts, time: st.time, player: [P.x, 0.9, P.z], hidePlayer: false, cover: P.dead, heat: G.heat, hurtFlash: G.hurtFlash * (P.dead ? 0.2 : 1), rim: 0.22, life: clamp(P.hp / TUNE.player.hp), lampPow: sky.lamp * (P.dead ? 0 : 1), lampGlow: 0.55 + 0.75 * sky.lamp, lampP: P.lampP, lampD: P.lampD, sea: S.sw.sea, seesSky: cam.seesSky, center: cam.center, radial: cam.radial, aberr: 0.12 + G.hurt * 2.4 + cam.trauma * 0.5, slow: G.slow, hurt: clamp(G.hurt * 0.8 + (P.hp <= 1 && !P.dead ? 0.35 + 0.12 * Math.sin(st.time * 6) : 0) + (P.dead ? clamp(P.deadT) : 0)), bloom: G.heat, exposure: 1 + G.exposure * 0.9, fadeIn: st.fade });
}

// ------------------------------------------------------------------ keep it smooth: trade pixels for time
const perf = { n: 0, t: 0, good: 0, bad: 0, cool: 2, fps: 60, worst: 0, ceiling: 1 };
function adapt(raw) {
  perf.t += raw; perf.n++; perf.worst = Math.max(perf.worst, raw); if (perf.t < 0.5) return; const ms = perf.t / perf.n * 1000; perf.fps = 1000 / ms; perf.t = 0; perf.n = 0; perf.worst = 0; perf.cool -= 0.5; if (perf.cool > 0 || document.hidden) return;
  if (st.cpuSim > 8.5) D.scale = Math.max(0.45, D.scale * 0.93); else if (st.cpuSim < 5 && D.scale < 1) D.scale = Math.min(1, D.scale * 1.01);
  if (ms > 18.2) { perf.good = 0; if (st.quality <= 0.62) st.msaa = 2; if (++perf.bad >= 2 && st.quality > 0.6) { perf.ceiling = st.quality; st.quality = Math.max(0.6, st.quality * (ms > 26 ? 0.78 : 0.88)); perf.bad = 0; perf.cool = 1; } }
  else { if (perf.bad) perf.bad = 0; if (++perf.good > 8 && st.quality < 1) { const q = Math.min(1, st.quality * 1.1); if (q < perf.ceiling * 0.98 || perf.good > 30) { st.quality = q; perf.good = 0; perf.cool = 1; } } }
}
let lastRaw = 0;
function loop(now) {
  if (st.auto) requestAnimationFrame(loop); const raw = (now - st.last) / 1000; st.last = now; lastRaw = raw; if (raw > 0 && raw < 0.25) adapt(raw); const rdt = clamp(raw, 0.001, 0.05); fit(); const a = performance.now(); tick(rdt); const b = performance.now(); if (!st.paused) draw(rdt); const c = performance.now();
  st.cpuSim = damp(st.cpuSim || 0, b - a, 0.5, rdt); st.cpuDraw = damp(st.cpuDraw || 0, c - b, 0.5, rdt); if (st.onFrame) st.onFrame(raw, b - a, c - b);
}
try {
  initGL(canvas); initInput(canvas); RD.initRender(); const obs = RD.R.world.obstacles; S.setObstacles(obs); PL.setObstacles(obs); fit(); reset(); cam.intro = 1; cam.introTo = 1; inL.gesture = () => audio.unlock(); inL.lost = () => { if (st.mode === 'play' && !P.dead && st.auto && !I.keepAlive) pause(true); }; RD.warm();
  if (st.auto) requestAnimationFrame(t => { st.last = t; requestAnimationFrame(loop); });
  document.body.classList.add('ready');
} catch (e) { console.error(e); document.body.dataset.error = e.message; }
window.SWARM = { Wave, Arm, __draw: draw, fit, st, S, P, G, D, I, cam, R: RD.R, TUNE, C, FX, RD, perf, reset, start, rumbleState, audio, frame(dt) { fit(); tick(dt); draw(dt); }, stepOnly(dt) { tick(dt); } };
