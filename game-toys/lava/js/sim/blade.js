// What the blade does to the earth: it cuts firm ground loose, takes the heap along as one body, and is a wall that grains don't pass.
import { TUNE } from './tuning.js'; import { clamp, smooth } from './num.js'; import { N, C, G } from './earth.js';
const B = TUNE.blade, THICK = .85, W2 = B.width / 2, MAXR = 96;
const M = new Int32Array(MAXR * MAXR), VX = new Float64Array(MAXR * MAXR), VZ = new Float64Array(MAXR * MAXR), CV = new Float64Array(MAXR * MAXR), BINS = Math.ceil(B.width / C) + 3, reach = new Float64Array(BINS), reach2 = new Float64Array(BINS);
// blade: { x, z middle of the cutting edge; fx, fz forward; edge = height of the edge (m), tilt = its rise per metre to the right; v = speed, w = turning, D = distance from the turning point }
export function clearWall(E) { for (const i of E.wallCells) E.wall[i] = 0; E.wallCells.length = 0; }
export function push(E, b, dt) {
  const { H, loose, firm, rock, wall, wallLow } = E, fx = b.fx, fz = b.fz, rx = -fz, rz = fx, out = { cut: 0, carried: 0, moved: 0, rock: 0, rockAt: 0, front: 0 }; clearWall(E);
  const far = B.wedge * 4.6; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const u of [-W2 - .6, W2 + .6]) for (const v of [-THICK - .4, far]) { const x = b.x + rx * u + fx * v, z = b.z + rz * u + fz * v; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const i0 = clamp(Math.floor(x0 / C), 2, N - 3), i1 = clamp(Math.ceil(x1 / C), 2, N - 3), j0 = clamp(Math.floor(z0 / C), 2, N - 3), j1 = clamp(Math.ceil(z1 / C), 2, N - 3), w = Math.min(MAXR, i1 - i0 + 1), h = Math.min(MAXR, j1 - j0 + 1);
  E.wallTop = Math.round((b.edge + B.height) * G);
  // 1. The edge cuts what stands above it, rock it cannot
  const cells = [];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const X = (i0 + x) * C - b.x, Z = (j0 + z) * C - b.z, v = X * fx + Z * fz; if (v < -THICK || v > .38) continue; const u = X * rx + Z * rz; if (u < -W2 || u > W2) continue; const i = (j0 + z) * N + i0 + x, e = Math.round((b.edge + b.tilt * u) * G);
    wall[i] = v > .001 ? 1 : 2; wallLow[i] = e; E.wallCells.push(i); if (v < C * .5) cells.push([v, i, e, u]);
    if (rock[i] > e && v > -.4) { out.rock = Math.max(out.rock, (rock[i] - e) / G); out.rockAt = u; }
    const top = rock[i] + firm[i]; if (v < C * .5 && top > e && firm[i] > 0) { const share = clamp(.5 - v / C, 0, 1), n = E.loosen(i, Math.round((top - Math.max(e, rock[i])) * share)); if (n) { out.cut += n; E.wake(i); } } }
  // 2. How high the heap stands along the blade, and so how far ahead the push is felt
  reach.fill(0); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const X = (i0 + x) * C - b.x, Z = (j0 + z) * C - b.z, v = X * fx + Z * fz; if (v < 0 || v > .8) continue; const u = X * rx + Z * rz, k = Math.round((u + W2) / C) + 1; if (k < 0 || k >= BINS) continue; const i = (j0 + z) * N + i0 + x; if (loose[i] > 0) reach[k] = Math.max(reach[k], (H[i] - Math.max((b.edge + b.tilt * u) * G, rock[i] + firm[i])) / G); }
  for (let n = 0; n < 2; n++) { for (let k = 0; k < BINS; k++) reach2[k] = (reach[Math.max(0, k - 1)] + reach[k] * 2 + reach[Math.min(BINS - 1, k + 1)]) / 4; reach.set(reach2); }
  // 3. The heap goes along: every column hands over the part that crosses its border in this step
  let any = false; for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const q = z * MAXR + x, X = (i0 + x) * C - b.x, Z = (j0 + z) * C - b.z, v = X * fx + Z * fz, u = X * rx + Z * rz, i = (j0 + z) * N + i0 + x; let s = 0; M[q] = 0; VX[q] = VZ[q] = 0;
    if (v > -THICK && Math.abs(u) < W2 + .3) { const k = clamp((u + W2) / C + 1, 0, BINS - 1.001), kf = Math.floor(k), L = Math.min(far, B.wedge * (reach[kf] + (reach[kf + 1] - reach[kf]) * (k - kf))); s = (v < 0 ? 1 : 1 - smooth(L * .66, L + .01, v)) * (1 - smooth(W2 - .1, W2 + .3, Math.abs(u))); if (L < .06 && v > 0) s = 0; }
    if (s > 0) { const base = Math.max(Math.round((b.edge + b.tilt * u) * G), rock[i] + firm[i]), m = Math.min(loose[i], H[i] - base); if (m > 0) { const vn = b.v + b.w * u, vt = b.w * (b.D + v); // forward and sideways speed of the blade here, turning included
          if (vn > 0) { M[q] = m; VX[q] = (fx * vn - rx * vt * .8) * s * dt / C; VZ[q] = (fz * vn - rz * vt * .8) * s * dt / C; any = true; if (v > 0) { out.carried += m * s; out.front = Math.max(out.front, m / G); } } } } }
  if (any) for (const [V, step, dq, oth] of [[VX, 1, 1, h], [VZ, N, MAXR, w]]) { const len = V === VX ? w : h, sq = V === VX ? MAXR : 1, si = V === VX ? N : 1;
      if (V === VZ) for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const q = z * MAXR + x; if (VX[q] || VZ[q] || M[q]) { const i = (j0 + z) * N + i0 + x, X = (i0 + x) * C - b.x, Z = (j0 + z) * C - b.z, base = Math.max(Math.round((b.edge + b.tilt * (X * rx + Z * rz)) * G), rock[i] + firm[i]); M[q] = Math.max(0, Math.min(loose[i], H[i] - base)); } }
      for (let o = 0; o < oth; o++) { const q0 = o * sq, base = j0 * N + i0 + o * si; let prev = 0;
        for (let a = 0; a < len - 1; a++) { const q = q0 + a * dq, vel = (V[q] + V[q + dq]) * .5; let n = 0; const A = M[q], D = M[q + dq];
          if (vel > 0 && A > 0) { const back = a ? M[q - dq] : A, s1 = A - back, s2 = D - A, sl = s1 * s2 > 0 ? (s1 > 0 ? Math.min(s1, s2) : Math.max(s1, s2)) : 0; n = Math.min(A - Math.max(0, prev), Math.floor(vel * (A + .5 * (1 - vel) * sl) + .5)); if (n < 0) n = 0; }
          else if (vel < 0 && D > 0) { const next = a < len - 2 ? M[q + 2 * dq] : D, s1 = next - D, s2 = D - A, sl = s1 * s2 > 0 ? (s1 > 0 ? Math.min(s1, s2) : Math.max(s1, s2)) : 0; n = -Math.min(D, Math.floor(-vel * (D - .5 * (1 + vel) * sl) + .5)); if (n > 0) n = 0; }
          CV[a] = n; prev = n < 0 ? -n : 0; }
        for (let a = 0; a < len - 1; a++) { const n = CV[a], i = base + a * step; if (n > 0) { E.give(i, i + step, n); E.mov[i + step] = 8; E.wake(i + step); E.wake(i); } else if (n < 0) { E.give(i + step, i, -n); E.mov[i] = 8; E.wake(i); E.wake(i + step); } } } }
  // 4. Nothing stays inside the steel: what the front has reached goes ahead of it
  if (b.v > -.05) { cells.sort((a, c) => a[0] - c[0] || a[1] - c[1]); for (const [v, i, e, u] of cells) { let m = Math.min(loose[i], H[i] - Math.max(e, rock[i] + firm[i])); if (m <= 0) continue; const x = i % N, z = (i - x) / N, ax = Math.round(x + fx * 1.25), az = Math.round(z + fz * 1.25), j = az * N + ax, share = clamp(.5 + v / C, 0, 1); if (j === i) continue; const keep = Math.floor(share * Math.max(0, H[j] - Math.max(e, rock[j] + firm[j]))); m -= Math.min(m, keep); if (m > 0) { E.give(i, j, m); E.mov[i] = E.mov[j] = 8; E.wake(i); E.wake(j); out.moved += m; } } }
  // 5. Above the steel nothing holds the heap: there it leans back on the upper edge, and the crown stands a step ahead. A heap far too high falls over the blade
  const lean = []; for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const i = (j0 + z) * N + i0 + x; if (loose[i] <= 0 || H[i] <= E.wallTop) continue; const X = (i0 + x) * C - b.x, Z = (j0 + z) * C - b.z, v = X * fx + Z * fz; if (v < 0 || v > 5 || Math.abs(X * rx + Z * rz) > W2) continue; const over = H[i] - E.wallTop - Math.round((.10 + v * .78) * G); if (over > 0) lean.push([v, i, over]); }
  lean.sort((a, c) => a[0] - c[0] || a[1] - c[1]); for (const [v, i, over] of lean) { const x = i % N, z = (i - x) / N, j = Math.round(z + fz * 1.3) * N + Math.round(x + fx * 1.3); if (j !== i) { E.give(i, j, Math.min(loose[i], Math.floor(over * .6))); E.mov[i] = E.mov[j] = 8; E.wake(i); E.wake(j); } if (v < .5 && over > 1.5 * G) { const k = Math.round(z - fz * 6) * N + Math.round(x - fx * 6); if (wall[k] === 0) { E.give(i, k, Math.floor(over * .1)); E.mov[k] = 10; E.wake(k); } } }
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const q = z * MAXR + x; if (M[q] > 0) { const i = (j0 + z) * N + i0 + x; E.fx[i] = VX[q] * C / dt; E.fz[i] = VZ[q] * C / dt; E.turned[i] = E.tick; } }
  const cell = C * C / G; out.cut *= cell; out.carried *= cell; out.moved *= cell; return out; }
