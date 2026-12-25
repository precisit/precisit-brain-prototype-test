// One night in one quarter. game.step(input) moves it on by a sixtieth of a second, and nothing else does: same town, same seed, same inputs, same night, to the last bit.
// The picture and the sound only read. What happens is told in game.events, which the reader empties.
import { TUNE } from './tune.js';
import { makeGround, G, CELL, HALF, cellAt } from './ground.js';
import { makeTide } from './tide.js';
import { makeLight } from './light.js';
import { makeLines } from './lines.js';
import { makeYou } from './you.js';
import { Dice, clamp, lerp, sin, cos, atan2, TAU } from './num.js';
export const DT = 1 / 60, STILL = { mx: 0, my: 0, turn: 0, look: 0, tilt: 0, pour: 0, dash: false };
export function makeGame(town, { seed = 1, ground = makeGround(town), sea = true } = {}) {
  const dice = new Dice(seed), events = [], emit = (kind, x, z, a = 0, b = 0, c = 0, d = 0) => { if (events.length < 4000) events.push({ kind, x, z, a, b, c, d, tick: g.tick }); };
  const lamps = ground.lamps.map((l, i) => ({ ...l, i, fuel: 1, kindle: 0, press: 0, since: 99, c: cellAt(l.x, l.z) }));
  const light = makeLight(ground), tide = makeTide(ground, dice, emit), lines = makeLines(ground), { y: you, step: walk } = makeYou(ground, town.start, town.look, emit);
  const g = { town, ground, dice, events, emit, lamps, light, tide, lines, you, tick: 0, time: 0, want: 0, flow: 0, mouths: [], seaOn: sea, lit: lamps.length, killed: 0, noise: light.E, goals: [] };
  const T = TUNE;
  function swell(dt) {                                                              // a sea without goals: it swells, stands, and ebbs, and turns to other streets
    const S = T.sea, per = g.time / S.period, k = per % 1, crest = Math.min(T.tide.max * 0.94, S.first + (S.crest - S.first) * Math.min(1, per / 2.2) + S.grow * per);
    g.want = k < S.calm ? crest * 0.25 : crest * (0.45 + 0.55 * clamp((k - S.calm) / 0.35)); const M = ground.mouths; if (!M.length) return;
    if (g.mouths.length === 0 || g.time >= g.turnAt) { g.turnAt = g.time + S.turn; g.mouths = []; const n = 2 + (dice.next() < 0.5 ? 1 : 0); for (let q = 0; q < n * 3 && g.mouths.length < n; q++) { const i = (dice.next() * M.length) | 0; if (!g.mouths.includes(i)) g.mouths.push(i); } }
    if (tide.b.n < g.want) { g.flow += S.rate * dt; } while (g.flow >= 1) { g.flow -= 1; const m = M[g.mouths[(dice.next() * g.mouths.length) | 0]], c = m.cells[(dice.next() * m.cells.length) | 0]; if (tide.count[c] > 3) continue; const x = (c % G + dice.next()) * CELL - HALF, z = (((c / G) | 0) + dice.next()) * CELL - HALF; if (ground.wall(x, z) < 0.3) continue; const l = Math.sqrt(x * x + z * z); tide.add(x, z, -x / l * 3, -z / l * 3); }
  }
  function kindle(l, why) { l.fuel = 1; l.kindle = 0; l.since = 0; g.lit++; emit('lit', l.x, l.z, l.i, why); tide.blast(l.x, l.z, T.lamp.flare, T.lamp.flareKick, T.lamp.flareHeat); }
  function lampsStep(dt) {
    const L = T.lamp, b = tide.b; for (const l of lamps) {
      l.since += dt; const e = light.E[l.c]; let near = 0;
      if (l.fuel > 0) {
        const ring = L.ring + (L.ringFull - L.ring) * Math.sqrt(l.fuel); tide.around(l.x, l.z, ring + 0.9, (i, dx, dz, d2) => { near++; if (b.state[i] !== 0) return; const d = Math.sqrt(d2) + 0.02; if (d < ring) { const k = (ring - d) * 5.5 * dt * 6; b.vx[i] += dx / d * k; b.vz[i] += dz / d * k; if (d < ring * 0.75) b.heat[i] += 0.55 * dt; } });
        l.press += (near - l.press) * 0.1; l.fuel -= near * L.lean * dt; if (e > 0.15) l.fuel = Math.min(1, l.fuel + Math.min(1, e) * L.feed * dt);
        if (l.fuel <= 0) { l.fuel = 0; l.since = 0; g.lit--; emit('doused', l.x, l.z, l.i); }
      } else { if (e > 0.12) l.kindle += Math.min(1, e * 1.4) * L.catch * dt; else l.kindle = Math.max(0, l.kindle - dt * 0.35); if (l.kindle >= 1) kindle(l, 0); else if (you.dashing) { const dx = l.x - you.x, dz = l.z - you.z; if (dx * dx + dz * dz < L.dash * L.dash) kindle(l, 1); } }
    }
  }
  function linesStep(dt) {
    const K = lines.K, b = tide.b, W = T.line; for (const c of g.marked || []) tide.lineCost[c] = 0; const marked = g.marked = [];
    for (let i = 0; i < K.n; i++) if (K.on[i]) {
      const c = cellAt(K.x[i], K.z[i]), nx = K.nx[i], nz = K.nz[i], w = W.width * (1 + 0.35 * K.power[i]), hot = K.age[i] < W.hot; if (K.held[i]) for (const k of [c, c + 1, c + G]) if (!tide.lineCost[k]) { tide.lineCost[k] = T.tide.lineCost; marked.push(k); }
      const kx = K.x[i], kz = K.z[i], c0 = cellAt(kx - w - 0.35, kz - w - 0.35), c1 = cellAt(kx + w + 0.35, kz + w + 0.35), wide = (c1 % G) - (c0 % G), { x, y, z, px, pz, vx, vz, heat, state } = b, start = tide.start; let lean = 0;
      for (let row = c0; row <= c1; row += G) for (let j = start[row], e = start[row + wide + 1]; j < e; j++) {
        const dx = x[j] - kx, dz = z[j] - kz, al = -dx * nz + dz * nx; if (al > 0.32 || al < -0.32) continue; const sd = dx * nx + dz * nz; if (sd > w + 0.3 || sd < -w - 0.3 || state[j] === 4 || state[j] === 2 || state[j] === 5 || y[j] > 1.9) continue;
        const s = (px[j] - kx) * nx + (pz[j] - kz) * nz < 0 ? -1 : 1, d = sd * s;
        if (d < w) { const m = (w - d) * 0.8 * s; x[j] += nx * m; z[j] += nz * m; const into = -(vx[j] * nx + vz[j] * nz) * s; if (into > 0) { vx[j] += nx * s * into * 1.2; vz[j] += nz * s * into * 1.2; } if (hot) heat[j] += W.hotHeat * dt; else if (heat[j] < W.warmMax) heat[j] += W.warmHeat * dt; } lean++;
      } K.lean[i] += lean;
    }
    lines.step(dt, lamps, emit, you.dashing);
  }
  function life(dt) {
    const L = T.light, b = tide.b; if (you.out > 0) { you.out -= dt; if (you.out <= 0) { you.out = 0; you.light = 0.75; you.charges = T.dash.charges; you.press = 0; tide.blast(you.x, you.z, L.flare, L.flareKick, 0.55, 0.6); emit('match', you.x, you.z); } return; }
    let n = 0; tide.around(you.x, you.z, L.reach, i => { if (b.state[i] === 0 && b.y[i] < 1.5) n++; }); if (n && !you.dashing) { you.light -= Math.min(L.drainMax, n * L.drain) * dt * (g.seaOn ? Math.min(1, 0.4 + g.time * 0.024) : 1); if (n > 5) you.hurt = Math.max(you.hurt, 0.35); }
    let warm = 0; for (const l of lamps) if (l.fuel > 0) { const dx = l.x - you.x, dz = l.z - you.z; if (dx * dx + dz * dz < 25) warm = 1; } if (n < 3) you.light = Math.min(1, you.light + (L.mend + warm * L.mendLamp) * dt);
    if (you.light <= 0) { you.light = 0; you.out = L.dark; you.dashing = false; emit('out', you.x, you.z); }
    // now and then one coils and leaps for your lamp
    const P = T.leap; g.nextLeap = (g.nextLeap || 0) - dt; if (g.nextLeap <= 0 && b.near > 10) { g.nextLeap = P.every; let best = -1, bs = 1e9; tide.around(you.x, you.z, P.to, (i, dx, dz, d2) => { if (b.state[i] !== 0 || d2 < P.from * P.from || b.nerve[i] < P.need || b.lit[i] > 0.4 || b.timer[i] < 1) return; const s = b.seed[i] * 7 % 1 + d2 * 0.02; if (s < bs) { bs = s; best = i; } }); if (best >= 0) { b.state[best] = 1; b.timer[best] = 0; emit('coil', b.x[best], b.z[best]); } }
  }
  // the night has already begun: the tide is on its way down three streets, and the lamps it has passed are out
  function begin() {
    const S = T.sea; tide.sort(); tide.crowd(light); tide.findWay([{ c: cellAt(you.x, you.z), u: 0 }], light.E);
    const X = c => (c % G + 0.5) * CELL - HALF, Z = c => (((c / G) | 0) + 0.5) * CELL - HALF, gate = m => { let c = m.cells[0]; for (const k of m.cells) if (tide.U[k] < tide.U[c]) c = k; return c; };
    const follow = (m, stop, each) => { let c = gate(m); for (let n = 0; n < 700 && tide.U[c] > stop; n++) { const x = X(c), z = Z(c); each(x, z, tide.U[c], tide.flowX[c], tide.flowZ[c]); const next = cellAt(x + tide.flowX[c] * CELL * 1.2, z + tide.flowZ[c] * CELL * 1.2); if (next === c) break; c = next; } };
    const M = ground.mouths, all = M.map((m, i) => i).filter(i => tide.U[gate(M[i])] < 1 << 27); if (!all.length) return;
    // three streets far apart; and you look down the one where you see them from furthest away
    let best = 0; for (let again = 0; again < 8 && best < 26; again++) {
      const pick = []; for (let q = 0; q < 24 && pick.length < Math.min(3, all.length); q++) { const i = all[(dice.next() * all.length) | 0]; if (!pick.includes(i) && pick.every(o => (M[o].x - M[i].x) * (M[o].x - M[i].x) + (M[o].z - M[i].z) * (M[o].z - M[i].z) > 1600)) pick.push(i); }
      for (const i of pick) { let far = 0, ax = 1, az = 0; follow(M[i], 20, (x, z) => { const d = Math.sqrt((x - you.x) * (x - you.x) + (z - you.z) * (z - you.z)); if (d > far && ground.sees(you.x, you.z, x, z)) { far = d; ax = x - you.x; az = z - you.z; } }); if (far > best) { best = far; g.mouths = pick; g.first = i; you.gaze = you.pgaze = you.beam = you.pbeam = atan2(az, ax); } }
    }
    g.turnAt = S.turn;
    for (const i of g.mouths) { const lead = i === g.first, front = S.head * (lead ? 1 : 1.5) * 12.5; follow(M[i], lead ? 60 : front, (x, z, u, fx, fz) => {
      if (u > front) for (let k = 0; k < S.pack * (lead ? 1.5 : 1); k++) { const px = x + (dice.next() - 0.5) * 5, pz = z + (dice.next() - 0.5) * 5; if (ground.wall(px, pz) > 0.35 && ground.sees(x, z, px, pz)) tide.add(px, pz, fx * 4, fz * 4); }
      for (const l of lamps) if (l.fuel > 0 && !l.well && (l.x - x) * (l.x - x) + (l.z - z) * (l.z - z) < (u > front ? 30 : 12)) { l.fuel = 0; g.lit--; } }); }
    events.length = 0;
  }
  g.step = (I = STILL) => {
    const dt = DT, B = T.beam, b = tide.b; g.tick++; g.time += dt; if (g.seaOn) swell(dt);
    tide.sort(); tide.crowd(light);
    if (g.tick % 6 === 1) { const goals = g.goals; goals.length = 0; if (you.out <= 0) { goals.push({ c: cellAt(you.x, you.z), u: 0 }); const v = Math.sqrt(you.vx * you.vx + you.vz * you.vz); if (v > 2) { const L = ground.ray(you.x, you.z, you.vx / v, you.vz / v, v * T.tide.lead) - 0.6; if (L > 2) goals.push({ c: cellAt(you.x + you.vx / v * L, you.z + you.vz / v * L), u: 4 }); } } for (const l of lamps) if (l.fuel > 0) goals.push({ c: l.c, u: T.tide.lampFar }); tide.findWay(goals, light.E); }
    walk(dt, I, b2(tide), lines); const fx = cos(you.beam), fz = sin(you.beam), dim = you.out > 0 ? 0 : 0.35 + 0.65 * Math.sqrt(you.light);
    light.shine(you.x + fx * 0.35, you.z + fz * 0.35, you.beam, lerp(B.wide, B.narrow, you.open), lerp(B.reach, B.pourReach, you.open), lerp(B.power, B.pourPower, you.open) * dim * (you.dashing ? 0.4 : 1), tide.count, g.tick);
    you.load += (clamp(light.taken / B.pourPower * 1.6) - you.load) * 0.12;
    tide.move(dt, g.tick, you, light, you.beamV); tide.touch(dt, g.tick, you); linesStep(dt); tide.walls(you); tide.burst(dt); lampsStep(dt); life(dt);
    you.near = b.near; g.killed = b.shattered;
  };
  const b2 = t => { t.press = t.b.press; t.touching = t.b.touching; return t; };
  g.print = () => { let h = 2166136261; const add = v => { F64[0] = v; h = Math.imul(h ^ U32[0], 16777619); h = Math.imul(h ^ U32[1], 16777619); }; add(you.x); add(you.z); add(you.gaze); add(you.beam); add(you.light); add(tide.b.n); add(g.killed); for (const l of lamps) add(l.fuel); for (let i = 0; i < tide.b.n; i++) { add(tide.b.x[i]); add(tide.b.z[i]); add(tide.b.heat[i]); } return (h >>> 0).toString(16); };
  if (sea) begin();
  return g;
}
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
