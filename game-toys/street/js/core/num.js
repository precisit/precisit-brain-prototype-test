// Arithmetic that gives the same answer in every browser: only + - * / and sqrt, which all of them must round alike. (Math.sin, exp and atan2 may differ in the last digit.)
export const TAU = 6.283185307179586, PI = TAU / 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function sin(x) { x -= Math.floor(x / TAU) * TAU; let s = 1; if (x > PI) { x -= PI; s = -1; } if (x > PI / 2) x = PI - x; const y = x * x; return s * x * (1 + y * (-1.6666666666e-1 + y * (8.3333333e-3 + y * (-1.98412e-4 + y * 2.7526e-6)))); }
export const cos = x => sin(x + PI / 2);
export function atan2(y, x) { const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, a = ax > ay ? ay / (ax + 1e-30) : ax / (ay + 1e-30), s = a * a; let r = a * (0.99999933 + s * (-0.33329856 + s * (0.19946536 + s * (-0.13908534 + s * (0.09642004 + s * (-0.05590986 + s * (0.02186123 - s * 0.00405406))))))); if (ay > ax) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r; }
export function exp(x) { let v = 1 + x / 4096; for (let i = 0; i < 12; i++) v *= v; return v; }
export const ease = (dt, tau) => 1 - exp(-dt / tau);                          // share of the way there in dt, for something that needs about tau
export const turn = a => a - Math.floor((a + PI) / TAU) * TAU;                 // into -PI..PI
export class Dice { constructor(s = 1) { this.s = s >>> 0; } next() { let t = this.s = this.s + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } }
