// Time of day. One evening, one night, one morning.
import { lerp, clamp } from './math.js';
const n3 = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const K = {
  gold:  { sunDir: n3([-0.66, 0.40, -0.62]), sunCol: [12.5, 8.0, 4.3], zen: [0.20, 0.33, 0.60], hor: [0.92, 0.62, 0.44], glow: [2.2, 1.15, 0.45], down: [0.20, 0.14, 0.11], amb: [0.26, 0.40, 0.74], fog: [0.60, 0.40, 0.31], fogDen: 0.013, exposure: 0.84, stars: 0, disc: [60, 40, 20], sat: 1.10, lo: [0.93, 0.97, 1.10], hi: [1.04, 1.0, 0.95], lamp: 0.0 },
  dusk:  { sunDir: n3([-0.74, 0.20, -0.60]), sunCol: [11.5, 4.1, 1.5], zen: [0.10, 0.13, 0.36], hor: [0.78, 0.30, 0.24], glow: [2.4, 0.75, 0.22], down: [0.13, 0.07, 0.07], amb: [0.20, 0.22, 0.52], fog: [0.36, 0.16, 0.18], fogDen: 0.014, exposure: 1.02, stars: 0.4, disc: [70, 26, 8], sat: 1.14, lo: [0.90, 0.95, 1.16], hi: [1.06, 0.98, 0.94], lamp: 0.25 },
  night: { sunDir: n3([0.55, 0.62, -0.56]), sunCol: [0.95, 1.75, 3.2], zen: [0.014, 0.036, 0.095], hor: [0.035, 0.080, 0.155], glow: [0.10, 0.18, 0.30], down: [0.015, 0.022, 0.040], amb: [0.022, 0.056, 0.140], fog: [0.022, 0.050, 0.095], fogDen: 0.016, exposure: 1.18, stars: 2.2, disc: [6, 8, 11], sat: 1.12, lo: [0.90, 0.98, 1.14], hi: [1.05, 1.0, 0.95], lamp: 1.0 },
  dawn:  { sunDir: n3([0.76, 0.22, -0.60]), sunCol: [13, 7.0, 4.6], zen: [0.22, 0.34, 0.60], hor: [1.05, 0.62, 0.50], glow: [2.6, 1.2, 0.7], down: [0.20, 0.13, 0.12], amb: [0.28, 0.38, 0.70], fog: [0.62, 0.40, 0.36], fogDen: 0.012, exposure: 0.96, stars: 0, disc: [70, 40, 24], sat: 1.10, lo: [0.94, 0.96, 1.10], hi: [1.04, 1.0, 0.96], lamp: 0.1 },
};
const SEQ = [K.gold, K.dusk, K.night, K.dawn, K.gold], out = {};
export function skyAt(t) {
  t = clamp(t, 0, 3.999); const i = t | 0, f = t - i, a = SEQ[i], b = SEQ[i + 1], turn = Math.abs(a.sunDir[0] - b.sunDir[0]) > 0.9;
  for (const k in a) { const x = a[k], y = b[k]; out[k] = Array.isArray(x) ? x.map((v, j) => lerp(v, y[j], f)) : lerp(x, y, f); }
  if (turn) { const d = f < 0.5 ? a : b, g = Math.abs(f - 0.5) * 2; out.sunDir = d.sunDir.slice(); out.sunCol = d.sunCol.map(v => v * Math.pow(g, 1.15)); const glow = 1 - g; out.amb = out.amb.map((v, j) => v + glow * [0.15, 0.17, 0.30][j]); out.exposure *= 1 + 0.22 * glow;      // between sun and moon the sky itself gives the light
    out.disc = d.disc.map(v => v * g); }
  else out.sunDir = n3(out.sunDir);
  return out;
}
