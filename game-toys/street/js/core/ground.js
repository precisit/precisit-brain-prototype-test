// A town as numbers: how far it is to the nearest wall, where one can stand, where the lamps hang and where the tide comes in. Made from the town file alone, for any town.
import { TUNE } from './tune.js';
import { clamp } from './num.js';
export const G = 256, CELL = 0.8, HALF = G * CELL / 2, GG = G * G, SG = 512, SC = 0.4, FAR = 3.2;
export const cellAt = (x, z) => { let a = ((x + HALF) / CELL) | 0, b = ((z + HALF) / CELL) | 0; if (a < 1) a = 1; else if (a > G - 2) a = G - 2; if (b < 1) b = 1; else if (b > G - 2) b = G - 2; return b * G + a; };
export function makeGround(town) {
  const sdf = new Float32Array(SG * SG).fill(FAR), inn = new Uint8Array(SG * SG), rings = [];
  for (const s of town.solids) { rings.push(s.o); for (const h of s.h) rings.push(h); }
  const X = i => (i + 0.5) * SC - HALF;
  for (const s of town.solids) {                                                   // inside or not, row by row
    let z0 = 1e9, z1 = -1e9; for (let i = 1; i < s.o.length; i += 2) { z0 = Math.min(z0, s.o[i]); z1 = Math.max(z1, s.o[i]); }
    for (let j = Math.max(0, Math.floor((z0 + HALF) / SC)); j <= Math.min(SG - 1, Math.ceil((z1 + HALF) / SC)); j++) {
      const z = X(j) + 1e-5, xs = []; for (const r of [s.o, ...s.h]) for (let i = 0, n = r.length; i < n; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % n], bz = r[(i + 3) % n]; if (az > z !== bz > z) xs.push(ax + (z - az) / (bz - az) * (bx - ax)); }
      xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] + HALF) / SC - 0.5)); i <= Math.min(SG - 1, Math.floor((xs[k + 1] + HALF) / SC - 0.5)); i++) inn[j * SG + i] = 1;
    }
  }
  for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) {
    const ax = r[i], az = r[i + 1], ex = r[(i + 2) % n] - ax, ez = r[(i + 3) % n] - az, l2 = ex * ex + ez * ez; if (l2 < 1e-6) continue;
    const i0 = Math.max(0, ((Math.min(ax, ax + ex) - FAR + HALF) / SC) | 0), i1 = Math.min(SG - 1, ((Math.max(ax, ax + ex) + FAR + HALF) / SC) | 0), j0 = Math.max(0, ((Math.min(az, az + ez) - FAR + HALF) / SC) | 0), j1 = Math.min(SG - 1, ((Math.max(az, az + ez) + FAR + HALF) / SC) | 0);
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const px = X(q) - ax, pz = X(j) - az, t = clamp((px * ex + pz * ez) / l2), dx = px - ex * t, dz = pz - ez * t, d = Math.sqrt(dx * dx + dz * dz), k = j * SG + q; if (d < sdf[k]) sdf[k] = d; }
  }
  for (let k = 0; k < SG * SG; k++) if (inn[k]) sdf[k] = -sdf[k];
  const round = (x, z, r) => { for (let j = Math.max(0, ((z - r - FAR + HALF) / SC) | 0); j <= Math.min(SG - 1, ((z + r + FAR + HALF) / SC) | 0); j++) for (let i = Math.max(0, ((x - r - FAR + HALF) / SC) | 0); i <= Math.min(SG - 1, ((x + r + FAR + HALF) / SC) | 0); i++) { const dx = X(i) - x, dz = X(j) - z, d = Math.sqrt(dx * dx + dz * dz) - r, k = j * SG + i; if (d < sdf[k]) sdf[k] = d; } };
  let [sx, sz] = town.start; const reach = town.reach;
  if (sdf[Math.floor((sz + HALF) / SC) * SG + Math.floor((sx + HALF) / SC)] < 1.2) { let b = 1e9, q = null; for (let k = 0; k < SG * SG; k++) if (sdf[k] > 1.6) { const x = X(k % SG), z = X((k / SG) | 0), d = (x - sx) * (x - sx) + (z - sz) * (z - sz); if (d < b) { b = d; q = [x, z]; } } if (q) { [sx, sz] = q; town.start = q.map(v => Math.round(v * 100) / 100); } }       // the start was inside a house: the nearest open place instead
  let well = null; for (const w of town.well) if (Math.hypot(w[0] - sx, w[1] - sz) < 26 && (!well || Math.hypot(w[0] - sx, w[1] - sz) < Math.hypot(well[0] - sx, well[1] - sz))) well = w;
  if (!well) well = [sx + 5, sz]; round(well[0], well[1], 1.35); for (const t of town.trees) round(t[0], t[1], 0.28);
  // what can be walked to from the square; courtyards behind the houses are closed
  const seen = new Uint8Array(SG * SG), at = (x, z) => Math.floor((z + HALF) / SC) * SG + Math.floor((x + HALF) / SC), q = [at(sx, sz)]; seen[q[0]] = 1;
  while (q.length) { const k = q.pop(), i = k % SG, j = (k / SG) | 0; for (const n of [k - 1, k + 1, k - SG, k + SG]) { const a = n % SG, b = (n / SG) | 0; if (a < 2 || b < 2 || a > SG - 3 || b > SG - 3 || Math.abs(a - i) > 1 || seen[n] || sdf[n] < 0.42) continue; const x = X(a), z = X(b); if (x * x + z * z > (reach + 9) * (reach + 9)) continue; seen[n] = 1; q.push(n); } }
  const wide = seen.slice(); for (let j = 2; j < SG - 2; j++) for (let i = 2; i < SG - 2; i++) { const k = j * SG + i; if (!seen[k]) for (let b = -2; b <= 2 && !wide[k]; b++) for (let a = -2; a <= 2; a++) if (seen[k + b * SG + a]) { wide[k] = 1; break; } }
  for (let k = 0; k < SG * SG; k++) if (!wide[k] && sdf[k] > 0) { const x = X(k % SG), z = X((k / SG) | 0); if (x * x + z * z < reach * reach) sdf[k] = -0.6; }
  function wall(x, z) { let u = (x + HALF) / SC - 0.5, v = (z + HALF) / SC - 0.5; if (u < 0) u = 0; else if (u > SG - 1.001) u = SG - 1.001; if (v < 0) v = 0; else if (v > SG - 1.001) v = SG - 1.001; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * SG + i; return (sdf[k] * (1 - f) + sdf[k + 1] * f) * (1 - g) + (sdf[k + SG] * (1 - f) + sdf[k + SG + 1] * f) * g; }
  const N = [0, 0]; function normal(x, z) { const e = 0.3, a = wall(x + e, z) - wall(x - e, z), b = wall(x, z + e) - wall(x, z - e), l = Math.sqrt(a * a + b * b) || 1; N[0] = a / l; N[1] = b / l; return N; }
  const ray = (x, z, dx, dz, max) => { let t = 0; while (t < max) { const d = wall(x + dx * t, z + dz * t); if (d < 0.08) return t; t += Math.max(0.12, d * 0.95); } return max; };          // metres to the first wall
  const sees = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz) || 1e-6; return ray(ax, az, dx / l, dz / l, l) >= l - 0.35; };
  const open = new Uint8Array(GG), list = [], rim = []; for (let c = 0; c < GG; c++) { const x = (c % G + 0.5) * CELL - HALF, z = (((c / G) | 0) + 0.5) * CELL - HALF, r2 = x * x + z * z; if (c % G < 2 || c % G > G - 3 || c < 2 * G || c >= GG - 2 * G) continue; let in4 = 0; for (const e of [-0.2, 0.2]) for (const f of [-0.2, 0.2]) { const k = at(x + e, z + f); if (wide[k] && sdf[k] > 0.24) in4 = 1; } if (in4 && r2 < (reach + 8) * (reach + 8)) { open[c] = 1; list.push(c); if (r2 > (reach - 1) * (reach - 1)) rim.push(c); } }
  const cells = Int32Array.from(list);
  // the places where streets leave the map: the tide comes in there
  const mark = new Int32Array(GG).fill(-1), mouths = []; for (const c of rim) mark[c] = -2;
  for (const c of rim) if (mark[c] === -2) { const m = { cells: [], x: 0, z: 0 }, s = [c]; mark[c] = mouths.length; while (s.length) { const k = s.pop(); m.cells.push(k); for (const n of [k - 1, k + 1, k - G, k + G]) if (mark[n] === -2) { mark[n] = mouths.length; s.push(n); } } for (const k of m.cells) { m.x += (k % G + 0.5) * CELL - HALF; m.z += (((k / G) | 0) + 0.5) * CELL - HALF; } m.x /= m.cells.length; m.z /= m.cells.length; if (m.cells.length > 7) mouths.push(m); }
  // lamps: each new one goes where it lights most ground that is still dark
  const L = TUNE.lamp, lamps = town.lamps ? town.lamps.map(l => ({ ...l })) : [{ x: well[0], z: well[1], nx: 0, nz: 1, y: 3.1, well: true }], spots = []; const dark = new Uint8Array(GG); for (const c of cells) if ((c % G + ((c / G) | 0)) % 2 === 0) dark[c] = 1;
  const reachOf = (x, z, r) => { const o = [], m = Math.ceil(r / CELL), c0 = cellAt(x, z); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const c = c0 + b * G + a; if (c < 0 || c >= GG || !dark[c]) continue; const px = (c % G + 0.5) * CELL - HALF, pz = (((c / G) | 0) + 0.5) * CELL - HALF; if ((px - x) * (px - x) + (pz - z) * (pz - z) < r * r && sees(x, z, px, pz)) o.push(c); } return o; };
  if (!town.lamps) {
  for (const c of reachOf(well[0] + 1.9, well[1], 13)) dark[c] = 0; for (const c of reachOf(well[0] - 1.9, well[1], 13)) dark[c] = 0;
  if (!town.lamps) for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) { const ax = r[i], az = r[i + 1], ex = r[(i + 2) % n] - ax, ez = r[(i + 3) % n] - az, l = Math.sqrt(ex * ex + ez * ez); if (l < 1.6) continue; const m = Math.max(1, Math.round(l / 4)); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = ax + ex * t, z = az + ez * t; for (const s of [1, -1]) { const nx = ez / l * s, nz = -ex / l * s, px = x + nx * 0.95, pz = z + nz * 0.95; if (px * px + pz * pz < (reach + 4) * (reach + 4) && Math.abs(px) < HALF - 3 && Math.abs(pz) < HALF - 3 && seen[at(px, pz)] && wall(x + nx * 0.5, z + nz * 0.5) > 0.3) spots.push({ x: px, z: pz, nx, nz, y: 3.7, of: null }); } } }
  for (const s of spots) s.of = reachOf(s.x, s.z, L.reach);
  if (!town.lamps) while (lamps.length < 70) { let b = null, bn = 0; for (const s of spots) { let n = 0; for (const c of s.of) n += dark[c]; if (n > bn && !lamps.some(o => (o.x - s.x) * (o.x - s.x) + (o.z - s.z) * (o.z - s.z) < L.apart * L.apart)) { bn = n; b = s; } } if (!b || bn < 14) break; for (const c of b.of) dark[c] = 0; lamps.push({ x: b.x, z: b.z, nx: b.nx, nz: b.nz, y: b.y }); }
  }
  return { town, sdf, wall, normal, ray, sees, open, cells, mouths, lamps, well, reach, area: cells.length * CELL * CELL };
}
