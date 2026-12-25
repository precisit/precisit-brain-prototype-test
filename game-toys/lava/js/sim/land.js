// The hillside before anybody touched it. Used by the earth itself (x and z from 0 to 256) and by the picture for the country around. North (-z) is up the mountain, south is the town and the sea.
import { clamp, smooth, lerp, vn, fbm, sin } from './num.js';
export const WAVES = 3.5; // how high the big waves of the ground go
const SLOPE = z => z < 0 ? .19 : lerp(lerp(.19, .075, smooth(70, 104, z)), .175, smooth(150, 196, z)); // steep, a shoulder to work on, steep again
export const TAB = new Float64Array(1201); { let y = 60; for (let i = 0; i <= 1200; i++) { TAB[i] = y; const z = i - 400; y -= z > 300 ? .175 * (1 - smooth(300, 420, z) * .55) : SLOPE(z); } const y0 = TAB[400]; for (let i = 0; i <= 1200; i++) TAB[i] += 60 - y0; }
const along = z => { const t = clamp(z + 400, 0, 1199), i = Math.floor(t), f = t - i; return TAB[i] + (TAB[i + 1] - TAB[i]) * f; };
// Mounds that ask to be pushed, and hollows that ask to be filled: x, z, radius, height
export const MOUNDS = [[116, 160, 15, 4.4], [163, 157, 15, 4.6], [62, 104, 17, 4.2], [206, 108, 15, 4.4], [88, 208, 16, 4.0], [184, 214, 15, 4.0], [118, 50, 20, 4.8], [70, 150, 12, -2.6], [212, 60, 15, -3.8]];
export const gully = z => 137 + 26 * sin(z * .0185 + .6) + 9 * sin(z * .047);
// THE THREE ROADS. The river comes down one gully to a flat shoulder (z 92). From there three roads lead on: to an empty bay in the west, to the town, and to an empty bay in the east.
// At the fork the ground is almost flat, and only the brook's own hollow leads to the town. Whoever closes it lifts what runs there over one of the two lips, a metre and a half up: a few bladefuls decide. Below the shoulder (z 175) each is a ravine: once taken, it is kept.
// Each row: z, x of the middle, depth, half width. Between the rows it runs smoothly. (The graphics chip works out the same roads beyond the hill: ROADGLSL.)
export const ROADS = [[[92, 140, 0, 13], [103, 131, .45, 12], [112, 121, .90, 12], [122, 110, 1.4, 12], [132, 99, 1.9, 13], [150, 79, 2.7, 13], [180, 54, 3.6, 13], [256, 40, 3.7, 13], [310, 37, 3.4, 13], [420, 30, 2.8, 12]],
  [[92, 140, 0, 12], [112, 140, .35, 12], [140, 140, .9, 12], [180, 136, 3.6, 12], [256, 138, 3.6, 12], [290, 138, 1.4, 15], [330, 138, 0, 20]],
  [[92, 140, 0, 13], [103, 151, .45, 12], [112, 160, .90, 12], [122, 170, 1.4, 12], [132, 182, 1.9, 13], [150, 197, 2.5, 13], [180, 211, 3.5, 13], [256, 224, 3.6, 13], [310, 229, 3.4, 13], [420, 236, 2.8, 12]]];
const road = (B, x, z) => { if (z <= B[0][0] || z >= B[B.length - 1][0]) return [0, 9]; let k = 0; while (z > B[k + 1][0]) k++; const a = B[k], b = B[k + 1], t = (z - a[0]) / (b[0] - a[0]), q = t * t * (3 - 2 * t), d = (x - lerp(a[1], b[1], q)) / lerp(a[3], b[3], t); return [lerp(a[2], b[2], q) / (1 + d * d * d * d), Math.abs(d)]; };
// A low hill at the end of the middle road: the houses stand round it, and what comes down there parts and spreads
export const HILL = [138, 316, 30, 2.6]; const church = (x, z) => { const d = ((x - HILL[0]) ** 2 + (z - HILL[1]) ** 2) / HILL[2] ** 2; return d < 1 ? HILL[3] * (1 - d) * (1 - d) : 0; };
const roads = (x, z) => { const a = road(ROADS[0], x, z), b = road(ROADS[1], x, z), c = road(ROADS[2], x, z); return [Math.max(a[0], b[0], c[0]) - church(x, z), Math.min(a[1], b[1], c[1])]; }; // how deep here, and how far from the nearest road in half widths
export const roadX = (n, z) => { const B = ROADS[n]; let k = 0; while (k < B.length - 2 && z > B[k + 1][0]) k++; const a = B[k], b = B[k + 1], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t * t * (3 - 2 * t)); };
export const ROADGLSL = 'vec2 road1(vec2 p, vec4 a, vec4 b){ float t = clamp((p.y-a.x)/(b.x-a.x),0.,1.), q = t*t*(3.-2.*t), d = (p.x-mix(a.y,b.y,q))/mix(a.w,b.w,t); return vec2(mix(a.z,b.z,q)/(1.+d*d*d*d),abs(d)); }\nvec2 roads(vec2 p){ vec2 r = vec2(0.,9.), b;\n' + ROADS.map(B => B.slice(0, -1).map((a, k) => `if(p.y>${a[0]}.&&p.y<=${B[k + 1][0]}.){ b = road1(p,vec4(${a.join(',')}),vec4(${B[k + 1].join(',')})); r = vec2(max(r.x,b.x),min(r.y,b.y)); }`).join('\n')).join('\n') + `\n{ vec2 c = (p-vec2(${HILL[0]}.,${HILL[1]}.))/${HILL[2]}.; float k = max(0.,1.-dot(c,c)); r.x -= ${HILL[3].toFixed(2)}*k*k; } return r; }
float brookBed(vec2 p){ float z = p.y, m = 137.+26.*sin(z*.0185+.6)+9.*sin(z*.047), c = mix(m,z<290.?mix(136.,138.,clamp((z-180.)/76.,0.,1.)):138.,smoothstep(80.,108.,z))+1.6*sin(z*.13)+.9*sin(z*.31+1.), d = (p.x-c)/2., q = d*d; return z<200. ? 0. : .85/(1.+q*q)*(1.-smoothstep(385.,410.,z)); } // (above z 200 the hill itself has it)
`;
// Old cracks deep under the hill, the first from the mountain and the others branching from it: x, z. Lava from below follows them (see below.js)
export const CRACKS = [[[152, 4], [148, 40], [134, 72], [118, 100], [110, 128], [118, 158], [112, 190]], [[148, 40], [168, 72], [172, 104], [158, 130], [166, 164], [170, 196]], [[172, 104], [198, 128], [206, 158]], [[118, 100], [90, 118], [76, 146], [78, 180]]];
// The brook has cut itself a narrow bed, down the gully, along the middle road and through the town
export const brookX = z => { const t = smooth(80, 108, z); return lerp(gully(z), roadX(1, z), t) + 1.6 * sin(z * .13) + .9 * sin(z * .31 + 1); };
const brookBed = (x, z) => { const d = (x - brookX(z)) / 2.0, q = d * d, e = (x - brookX(z)) / 5.4, w = e * e, on = smooth(-20, 4, z) * (1 - smooth(385, 410, z)); return (.50 / (1 + q * q) + .70 / (1 + w * w * w) * smooth(66, 84, z) * (1 - smooth(150, 185, z)) + (.32 * smooth(102, 109, z) * (1 - smooth(114, 126, z)) - .92 * smooth(78, 92, z) * (1 - smooth(95, 106, z))) / (1 + w * w)) * on; }; // on the shoulder it runs in a hollow with banks: there a heap can hold it
// The broad shape, without mounds and small bumps: what the blade takes as level
export const lie = (x, z) => along(z) + (fbm(x / 84, z / 84, 3, 11) - .5) * WAVES;
export const broad = (x, z) => { const g = (x - gully(z)) / 12; return lie(x, z) + (vn(x / 21, z / 21, 23) - .5) * 1.5 - 3.4 / (1 + g * g) * smooth(-60, 30, z) * (1 - smooth(88, 112, z)) - roads(x, z)[0]; };
const small = (x, z) => (vn(x / 7, z / 7, 29) - .5) * .42 + (vn(x / 2.6, z / 2.6, 31) - .5) * .10;
const mound = (x, z) => { let y = 0; for (const [mx, mz, r, h] of MOUNDS) { const dx = x - mx, dz = z - mz, d = (dx * dx + dz * dz) / (r * r); if (d < 1) { const k = 1 - d; y += h * k * k; } } return y; };
// Old lava on both sides and in a few places on the hill: nobody moves that. 0 = deep earth, 1 = bare rock
export function rocky(x, z) { const w = (vn(z / 23, 3.3, 41) - .5) * 16, side = Math.min(x + w, 256 - x + (vn(z / 19, 8.1, 43) - .5) * 16), top = z + (vn(x / 21, 1.7, 47) - .5) * 12, low = 256 - z + (vn(x / 17, 5.2, 53) - .5) * 8;
  const gap = z < 100 ? smooth(9, 20, Math.abs(x - gully(z))) : smooth(1.0, 1.9, roads(x, z)[1]); const edge = Math.max((1 - smooth(9, 17, side)) * gap, (1 - smooth(5, 12, top)) * gap, (1 - smooth(5, 11, low)) * gap), spot = smooth(.705, .76, fbm(x / 31, z / 31, 3, 59)); return Math.max(edge, spot * .9 * gap); }
const jag = (x, z) => { const j = fbm(x / 6.5, z / 6.5, 3, 61); return j * j; };
// For the picture: the same ground anywhere, slowly
export const height = (x, z) => { const k = rocky(x, z); return broad(x, z) + mound(x, z) + small(x, z) - brookBed(x, z) + (x > -30 && x < 286 && z > -30 && z < 286 ? k * (1 + 4.2 * jag(x, z)) : 0); };
// A field worked out on a coarse net and drawn smoothly (Catmull-Rom) onto all columns
function field(n, c, step, f) { const m = Math.round(n * c / step) + 4, src = new Float64Array(m * m), mid = new Float64Array(m * n), out = new Float32Array(n * n), q = c / step; for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) src[z * m + x] = f((x - 1) * step, (z - 1) * step);
  const W = new Float64Array(n * 4), I = new Int32Array(n); for (let i = 0; i < n; i++) { const p = i * q, k = Math.floor(p), t = p - k; I[i] = k; W[i * 4] = ((-t + 2) * t - 1) * t / 2; W[i * 4 + 1] = ((3 * t - 5) * t * t + 2) / 2; W[i * 4 + 2] = ((-3 * t + 4) * t + 1) * t / 2; W[i * 4 + 3] = (t - 1) * t * t / 2; }
  for (let z = 0; z < m; z++) for (let x = 0; x < n; x++) { const k = z * m + I[x], w = x * 4; mid[z * n + x] = src[k] * W[w] + src[k + 1] * W[w + 1] + src[k + 2] * W[w + 2] + src[k + 3] * W[w + 3]; }
  for (let z = 0; z < n; z++) { const a = I[z] * n, w = z * 4, w0 = W[w], w1 = W[w + 1], w2 = W[w + 2], w3 = W[w + 3]; for (let x = 0; x < n; x++) out[z * n + x] = mid[a + x] * w0 + mid[a + n + x] * w1 + mid[a + 2 * n + x] * w2 + mid[a + 3 * n + x] * w3; } return out; }
// Fills the columns: h = height, d = how deep the earth is, a, b, c = where the layers lie below the surface
export function fill(n, c, set) { const base = field(n, c, 2, broad), k = field(n, c, 1, rocky), fine = field(n, c, .5, (x, z) => small(x, z) - brookBed(x, z)), jags = field(n, c, .5, (x, z) => rocky(x, z) > 0 ? jag(x, z) : 0), deep = field(n, c, 4, (x, z) => vn(x / 27, z / 27, 67));
  const A = field(n, c, .5, (x, z) => .20 + .30 * vn(x / 17, z / 17, 79) + .07 * vn(x / 2.1, z / 2.1, 83)), Bb = field(n, c, 1, (x, z) => .62 + .5 * vn(x / 23, z / 23, 89) + .08 * vn(x / 3, z / 3, 97)), D = field(n, c, 2, (x, z) => .85 + .6 * vn(x / 19, z / 19, 101));
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = z * n + x, r = clamp(k[i], 0, 1); set(i, x, z, base[i] + mound(x * c, z * c) + fine[i] + r * (1 + 4.2 * jags[i]), (1 - r) * (5.2 + 2.6 * deep[i]) - r * .6, A[i], A[i] + Bb[i], A[i] + Bb[i] + D[i]); } }
