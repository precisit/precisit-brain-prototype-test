// The beam as light really goes: a fan of rays that runs along the lanes, is swallowed by bodies, and comes back off the walls. What burns is exactly where this says there is light, and the picture draws the same numbers.
import { TUNE } from './tune.js';
import { G, GG, CELL, HALF } from './ground.js';
import { sin, cos, clamp, lerp } from './num.js';
const RAYS = 84, STEP = 0.4;
export function makeLight(ground) {
  const { wall, normal } = ground, T = TUNE.beam, fade = 1 - STEP / T.haze;
  const E = new Float32Array(GG), B = new Float32Array(GG), DX = new Float32Array(GG), DZ = new Float32Array(GG), A = new Float32Array(GG), touched = new Int32Array(GG), on = new Uint8Array(GG); let nt = 0;
  const rough = Float32Array.from({ length: 256 }, (_, i) => ((i * 97 % 256) / 255 - 0.5) * 2);
  const L = { E, B, DX, DZ, A, touched, count: 0, taken: 0, hits: new Float32Array(RAYS * 8), nhits: 0, RAYS };
  // power in bodies' heat per second; count = bodies in each cell
  L.shine = (x, z, yaw, half, reach, power, count, tick) => {
    for (let i = 0; i < nt; i++) { const c = touched[i]; E[c] = B[c] = DX[c] = DZ[c] = A[c] = 0; on[c] = 0; } nt = 0; L.taken = 0; L.nhits = 0;
    if (power <= 0) { L.count = 0; return; }
    let sum = 0; for (let r = 0; r < RAYS; r++) { const u = ((r + 0.5) / RAYS) * 2 - 1, w = 1 - u * u; sum += w * w * 0.6 + w * 0.4; }
    for (let r = 0; r < RAYS; r++) {
      const u = ((r + 0.5) / RAYS) * 2 - 1, w = 1 - u * u, a = yaw + u * half; let e = power * (w * w * 0.6 + w * 0.4) / sum, dx = cos(a), dz = sin(a), px = x, pz = z, left = reach, b = 0; const e0 = e;
      while (left > 0 && e > e0 * 0.02) {
        px += dx * STEP; pz += dz * STEP; left -= STEP; const d = wall(px, pz);
        if (d < 0.06) {
          if (b >= T.bounces) break; const n = normal(px, pz), k = dx * n[0] + dz * n[1]; if (L.nhits < L.hits.length / 4) { const h = L.nhits++ * 4; L.hits[h] = px; L.hits[h + 1] = pz; L.hits[h + 2] = e / e0 * w; L.hits[h + 3] = b; }
          if (k < 0) { dx -= 2 * k * n[0]; dz -= 2 * k * n[1]; } px += n[0] * (0.1 - d); pz += n[1] * (0.1 - d);
          const s = rough[(r * 7 + b * 31 + tick * 13) & 255] * T.scatter, c = 1 - s * s * 0.5, ndx = dx * c - dz * s, ndz = dz * c + dx * s; dx = ndx; dz = ndz; const l = 1 / Math.sqrt(dx * dx + dz * dz); dx *= l; dz *= l; e *= T.wall; b++; continue;
        }
        const c = (((pz + HALF) / CELL) | 0) * G + (((px + HALF) / CELL) | 0); if (c < 0 || c >= GG) break; if (!on[c]) { on[c] = 1; touched[nt++] = c; }
        e *= fade; const n = count[c], s = e * STEP; E[c] += s; DX[c] += dx * s; DZ[c] += dz * s; if (b) B[c] += s;
        if (n) { const t = n * T.depth * STEP, k = t / (1 + t); A[c] += e * k; L.taken += e * k; e -= e * k; }
      }
    }
    L.count = nt;
  };
  return L;
}
