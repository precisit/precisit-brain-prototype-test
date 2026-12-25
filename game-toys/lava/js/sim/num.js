// Arithmetic that gives the same answer in every browser: only + - * / and sqrt, which all chips round alike. (Math.sin may differ in the last digit.)
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const toward = (x, goal, step) => x < goal ? Math.min(goal, x + step) : Math.max(goal, x - step);
const TAU = 6.283185307179586;
export function sin(a) { a -= Math.floor(a / TAU + .5) * TAU; if (a > TAU / 4) a = TAU / 2 - a; else if (a < -TAU / 4) a = -TAU / 2 - a;
  const s = a * a; return a * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s * (1 / 362880 - s / 39916800))))); }
export const cos = a => sin(a + TAU / 4);
export const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; };
export const rnd = (x, y, z) => hash(x, y, z) / 4294967296;
// Smooth noise, 0..1
export function vn(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = rnd(i, j, s), b = rnd(i + 1, j, s), c = rnd(i, j + 1, s), d = rnd(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const fbm = (x, y, n = 4, s = 0) => { let a = .5, r = 0, t = 0; for (let k = 0; k < n; k++) { r += a * vn(x, y, s + k); t += a; const q = x * 1.62 + y * 1.18 + 7.3; y = y * 1.62 - x * 1.18 + 3.1; x = q; a *= .5; } return r / t; };
