// Light and cold as maps seen from above. The game's own numbers become pictures here: every lamp, line, flash and wall bounce, and where the tide has frozen the stones. Any number of lights costs the same.
import { gl, texture } from './gl.js';
import { G, GG, CELL, HALF, SG, SC, cellAt } from '../core/ground.js';
import { LOOK } from './look.js';
export function makeFields(ground, lamps) {
  const lampA = new Float32Array(GG * 4), glowA = new Float32Array(GG * 4), crowdA = new Uint8Array(GG * 4), rime = new Float32Array(GG), flash = new Float32Array(GG * 3), stateA = new Float32Array(Math.max(1, lamps.length) * 4);
  const lampT = texture(G, G, gl.RGBA16F, gl.RGBA, gl.FLOAT), glowT = texture(G, G, gl.RGBA16F, gl.RGBA, gl.FLOAT), crowdT = texture(G, G, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), stateT = texture(lamps.length, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, { filter: gl.NEAREST });
  // what each lamp reaches, worked out once
  const sets = lamps.map(l => { const o = [], R = 15, c0 = cellAt(l.x, l.z), m = Math.ceil(R / CELL); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const c = c0 + b * G + a; if (c < 0 || c >= GG) continue; const x = (c % G + 0.5) * CELL - HALF, z = (((c / G) | 0) + 0.5) * CELL - HALF, dx = l.x - x, dz = l.z - z, d2 = dx * dx + dz * dz; if (d2 > R * R || ground.wall(x, z) < -0.55) continue; let see = 0; for (const [u, v] of [[0, 0], [0.5, 0.2], [-0.2, 0.5], [-0.4, -0.4]]) if (ground.sees(l.x, l.z, x + u, z + v)) see++; if (!see) continue; const w = see / 4 / (d2 + 9) * (1 - d2 / (R * R)); o.push(c, w, dx, dz); } return Float32Array.from(o); });
  // how much sky each place sees, how far to the wall
  const openA = new Uint8Array(SG * SG * 4); for (let j = 0; j < SG; j += 2) for (let i = 0; i < SG; i += 2) { const x = (i + 1) * SC - HALF, z = (j + 1) * SC - HALF, w = ground.wall(x, z); let s = 0; if (w > -1.2) { const n = w < 0.3 ? ground.normal(x, z) : null, X = n ? x + n[0] * (0.35 - w) : x, Z = n ? z + n[1] * (0.35 - w) : z; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, d = ground.ray(X, Z, Math.cos(a), Math.sin(a), 40); s += 1 - 15 / Math.sqrt(225 + d * d * 1.3); } s /= 12; } for (const k of [0, 1, SG, SG + 1]) { const c = (j * SG + i + k) * 4; openA[c] = Math.min(255, 38 + s * 330); } }
  for (let c = 0; c < SG * SG; c++) { openA[c * 4 + 1] = Math.max(0, Math.min(255, ground.sdf[c] * 80)); }
  const openT = texture(SG, SG, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { data: openA });
  const up = (t, w, h, f, ty, d) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f, ty, d); };
  let last = -1;
  return {
    lampT, glowT, crowdT, stateT, openT, stateA,
    flash(x, z, c, k) { const q = cellAt(x, z) * 3; flash[q] += c[0] * k; flash[q + 1] += c[1] * k; flash[q + 2] += c[2] * k; },
    tick(g, dt) {                                                                  // once per step of the game: cold creeps, light thaws
      const b = g.tide.b, cells = g.ground.cells, n = g.tide.count, E = g.light.E; const f = Math.exp(-dt * 7); for (let i = 0; i < GG * 3; i++) flash[i] *= f; if (g.tick % 3) return;
      for (let q = 0; q < cells.length; q++) { const c = cells[q]; let r = rime[c]; if (n[c]) r += (1 - r) * Math.min(0.5, n[c] * 0.035); else r -= 0.0009; r -= E[c] * 0.10; if (r < 0) r = 0; rime[c] = r; } void b;
      for (const l of g.lamps) if (l.fuel > 0) for (let d = -3; d <= 3; d++) for (let a = -3; a <= 3; a++) if (a * a + d * d < 11) { const c = l.c + d * G + a; rime[c] = Math.max(0, rime[c] - 0.02); }
    },
    frame(g, time, eye) {
      lampA.fill(0); lamps.forEach((l, i) => { const L = g.lamps[i], on = L.fuel > 0, low = L.fuel < 0.35 ? 0.62 + 0.38 * Math.sin(time * 31 + i * 5) * Math.sin(time * 17.3 + i) : 1, catching = L.kindle > 0 ? L.kindle * 0.35 * (0.6 + 0.4 * Math.sin(time * 40)) : 0, p = on ? (0.5 + 0.5 * Math.sqrt(L.fuel)) * low * (0.96 + 0.04 * Math.sin(time * 7 + i * 3)) * (1 + 2.2 * Math.exp(-L.since * 5)) : Math.max(catching, 0.25 * Math.exp(-L.since * 3)) + 1.6 * Math.exp(-L.since * 22); stateA[i * 4] = on ? 1 : 0; stateA[i * 4 + 1] = L.since; stateA[i * 4 + 2] = p * (l.well ? 1.5 : 1); stateA[i * 4 + 3] = L.fuel; if (p < 0.004) return; const dx = l.x - eye[0], dz = l.z - eye[2]; if (dx * dx + dz * dz > 110 * 110) return; const s = sets[i], k = p * LOOK.lamp.light * (l.well ? 1.6 : 1); for (let q = 0; q < s.length; q += 4) { const c = s[q] * 4, w = s[q + 1] * k; lampA[c] += w; lampA[c + 1] += w * s[q + 2]; lampA[c + 2] += w * s[q + 3]; } });
      up(lampT, G, G, gl.RGBA, gl.FLOAT, lampA); up(stateT, lamps.length, 1, gl.RGBA, gl.FLOAT, stateA);
      glowA.fill(0); const add = (c, r, gg, b, R) => { const m = R; for (let d = -m; d <= m; d++) for (let a = -m; a <= m; a++) { const w = 1 / (1 + (a * a + d * d) * 0.55) - 1 / (1 + (m + 1) * (m + 1) * 0.55); if (w <= 0) continue; const q = (c + d * G + a) * 4; if (q < 0 || q >= GG * 4) continue; glowA[q] += r * w; glowA[q + 1] += gg * w; glowA[q + 2] += b * w; } };
      const K = g.lines.K, lc = LOOK.line.colour, li = LOOK.line.light; for (let i = 0; i < K.n; i++) if (K.on[i]) { const s = li * (0.75 + 0.6 * K.power[i]) * Math.min(1, K.life[i] * 2.5) * (1 + 2.5 * Math.exp(-K.age[i] * 6)); add(cellAt(K.x[i], K.z[i]), lc[0] * s, lc[1] * s, lc[2] * s, 4); }
      for (let c = 0; c < GG; c++) { const r = flash[c * 3]; if (r > 0.02) { const k = 1 / (1 + r * 0.55); add(c, r * k, flash[c * 3 + 1] * k, flash[c * 3 + 2] * k, 3); } }
      const L = g.light, bc = LOOK.beam.colour; for (let i = 0; i < L.count; i++) { const c = L.touched[i], e = Math.min(2.2, L.E[c] * LOOK.beam.spill + L.B[c] * LOOK.beam.bounce); if (e > 0.002) { const q = c * 4; for (const [o, w] of [[0, 0.40], [4, 0.15], [-4, 0.15], [G * 4, 0.15], [-G * 4, 0.15]]) { const k = q + o; if (k < 0 || k >= GG * 4) continue; glowA[k] += e * bc[0] * w; glowA[k + 1] += e * bc[1] * w; glowA[k + 2] += e * bc[2] * w; } } }
      for (let i = 0; i < GG * 4; i += 4) { const m = Math.max(glowA[i], glowA[i + 2]); if (m > 0.4) { const k = 1 / (1 + (m - 0.4) * LOOK.line.tame); glowA[i] *= k; glowA[i + 1] *= k; glowA[i + 2] *= k; } }
      up(glowT, G, G, gl.RGBA, gl.FLOAT, glowA);
      if (g.tick !== last) { last = g.tick; const n = g.tide.rho, h = g.tide.high; for (let c = 0; c < GG; c++) { crowdA[c * 4] = rime[c] * 255; crowdA[c * 4 + 1] = Math.min(255, n[c] * 26); crowdA[c * 4 + 2] = Math.min(255, h[c] * 85); } up(crowdT, G, G, gl.RGBA, gl.UNSIGNED_BYTE, crowdA); }
    },
    reset() { rime.fill(0); flash.fill(0); },
  };
}
