// Every shape in the game is built here, from code.
import { clamp, lerp, seeded, TAU, noise2 } from './math.js';

const V = {
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], mul: (a, k) => [a[0]*k, a[1]*k, a[2]*k],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  norm: a => { const l = Math.hypot(...a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }, dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
};

// ------------------------------------------------------------------ the bodies
class Body {                               // vertex: pos3 nor3 aux4(leg phase, swing, glow, kind)
  constructor() { this.v = []; this.i = []; }
  vert(p, n, a) { this.v.push(...p, ...n, ...a); return this.v.length / 10 - 1; }
  shell(rings, M, ridge = 0.12) {          // rings: [z, halfWidth, top, base, glow]
    const P = [], N = [];
    for (const [z, w, h, b] of rings) { const row = []; for (let j = 0; j <= M; j++) { const t = j / M * Math.PI, s = Math.sin(t), c = Math.cos(t); const y = Math.pow(s, 0.75) * (1 - ridge) + ridge * Math.exp(-(c * c) / 0.11); row.push([w * Math.sign(c) * Math.pow(Math.abs(c), 0.85), b + (h - b) * y, z]); } P.push(row); }
    for (let k = 0; k < P.length; k++) { N.push([]); for (let j = 0; j <= M; j++) { const a = P[Math.min(k+1, P.length-1)][j], b = P[Math.max(k-1, 0)][j], c = P[k][Math.min(j+1, M)], d = P[k][Math.max(j-1, 0)]; let n = V.norm(V.cross(V.sub(a, b), V.sub(c, d))); if (n[1] < 0 && P[k][j][1] > rings[k][3] + 0.02) n = V.mul(n, -1); if (j === 0) n = V.norm([1, 0.25, n[2]]); if (j === M) n = V.norm([-1, 0.25, n[2]]); N[k].push(n); } }
    const base = [];
    for (let k = 0; k < P.length; k++) base.push(P[k].map((p, j) => this.vert(p, N[k][j], [0, 0, (rings[k][4] || 0), 0])));
    for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < M; j++) { const a = base[k][j], b = base[k][j+1], c = base[k+1][j], d = base[k+1][j+1]; this.i.push(a, b, c, b, d, c); }
  }
  spike(a, b, r0, r1, sides, aux0, aux1) { // tapered prism from a to b
    const d = V.norm(V.sub(b, a)), up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = V.norm(V.cross(up, d)), y = V.cross(d, x), A = [], B = [];
    for (let s = 0; s < sides; s++) { const t = s / sides * TAU, n = V.add(V.mul(x, Math.cos(t)), V.mul(y, Math.sin(t))); A.push(this.vert(V.add(a, V.mul(n, r0)), n, aux0)); B.push(this.vert(V.add(b, V.mul(n, r1)), n, aux1)); }
    for (let s = 0; s < sides; s++) { const t = (s + 1) % sides; this.i.push(A[s], A[t], B[s], A[t], B[t], B[s]); }
    if (this.caps && r1 > 0.012) { const c = this.vert(V.add(b, V.mul(d, r1 * 0.7)), d, aux1); for (let s = 0; s < sides; s++) this.i.push(B[s], B[(s + 1) % sides], c); }
    if (this.caps && r0 > 0.03) { const c = this.vert(V.add(a, V.mul(d, -r0 * 0.7)), V.mul(d, -1), aux0); for (let s = 0; s < sides; s++) this.i.push(A[(s + 1) % sides], A[s], c); }
  }
  blade(a, b, c, w, aux) {                 // flat double-sided triangle fan a-b-c with width
    const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    const i0 = this.vert(a, n, aux), i1 = this.vert(b, n, aux), i2 = this.vert(c, n, aux); this.i.push(i0, i1, i2);
  }
  legs(thick, reach, sides, knee = 0.5) {
    const L = [[0.26, 0.42, 0.60], [0.06, 0.05, 0.02], [-0.14, -0.32, -0.56]];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const ph = ((k + (s > 0 ? 1 : 0)) % 2) * Math.PI + k * 0.35, [h, kn, ft] = L[k];
      const H = [s * 0.24, 0.12, h], K = [s * 0.56 * reach, knee, kn * reach], F = [s * 0.82 * reach, 0.0, ft * reach];
      this.spike(H, K, 0.05 * thick, 0.042 * thick, sides, [ph, 0, 0, 1], [ph, 0.45, 0, 1]);
      this.spike(K, F, 0.046 * thick, 0.006, sides, [ph, 0.45, 0, 1], [ph, 1, 0, 1]);
    }
  }
  done() { return { v: new Float32Array(this.v), i: new Uint16Array(this.i), n: this.i.length, stride: 40 }; }
}

// A trilobite with a grudge: round head shield, overlapping back plates, a long tail spine, sickles folded under the rim.
function trilobite(b, o) {
  const M = o.M, W = o.wide;
  // back plates first, each one's rear lip lifted over the next
  const n = o.plates, z0 = 0.10, z1 = -0.50; for (let k = 0; k < n; k++) {
    const a = lerp(z0, z1, k / n), c = lerp(z0, z1, (k + 1) / n) - 0.035, wa = W * lerp(0.90, 0.34, Math.pow(k / n, 1.3)), wc = W * lerp(0.90, 0.34, Math.pow((k + 1) / n, 1.3)) * 1.03, ha = o.high * lerp(0.90, 0.50, k / n), hc = o.high * lerp(0.96, 0.52, (k + 1) / n) + 0.02;
    b.shell([[c, wc * 0.97, hc - 0.035, 0.08, 0.9], [c + 0.012, wc, hc, 0.07, 0], [lerp(c, a, 0.6), wa * 0.99, ha, 0.07, 0], [a, wa * 0.94, ha - 0.045, 0.08, 0]], M, o.lobe);
    if (o.pleura) for (const s of [-1, 1]) b.blade([s * wc * 0.93, 0.13, a - 0.01], [s * wc * 0.95, 0.12, c], [s * (wc + 0.10), 0.05, c - 0.10], 0, [0, 0, 0, 0]);
  }
  // tail
  b.spike([0, 0.17, -0.48], [0, 0.10, o.tail], 0.055, 0.004, o.sides, [0, 0, 0.35, 0], [0, 0, 0, 0]);
  // head shield
  const R = [], F = o.rings; for (let k = 0; k < F.length; k++) { const t = F[k], z = 0.02 + 0.46 * t, w = W * 1.10 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))), h = o.high * (1.08 - 0.62 * Math.pow(t, 2.2)); R.push([z, Math.max(w, 0.02), Math.max(h, 0.09), 0.05, k === 0 ? 1.0 : 0]); }
  b.shell(R, M, o.lobe * 0.8);
  for (const s of [-1, 1]) {
    b.spike([s * W * 1.02, 0.09, 0.12], [s * W * 1.24, 0.06, -0.30], 0.05, 0.004, o.sides, [0, 0, 0, 0], [0, 0, 0, 0]);          // cheek spines
    if (o.eyes !== false) b.spike([s * W * 0.46, o.high * 0.80, 0.24], [s * W * 0.50, o.high * 0.90, 0.29], 0.042, 0.026, o.eyeSides || 4, [0, 0, 2, 0], [0, 0, 2, 0]);   // eyes
    b.spike([s * 0.16, 0.10, 0.34], [s * 0.34, 0.15, 0.60], 0.04 * o.arm, 0.032 * o.arm, 3, [0, 0, 0, 2], [0, 0, 0, 2]);            // sickles
    b.spike([s * 0.34, 0.15, 0.60], [s * 0.10, 0.06, 0.86], 0.036 * o.arm, 0.003, 3, [0, 0, 0, 2], [0, 0, 0.5, 2]);
  }
}
export function buildMite(lod) {
  const b = new Body();
  if (lod === 0) { trilobite(b, { M: 8, wide: 0.37, high: 0.30, plates: 4, lobe: 0.34, tail: -1.02, sides: 3, rings: [0, 0.3, 0.62, 0.86, 1], pleura: true, arm: 1 }); b.legs(0.62, 0.86, 3, 0.30); }
  else if (lod === 1) { trilobite(b, { M: 5, wide: 0.37, high: 0.30, plates: 2, lobe: 0.34, tail: -1.02, sides: 2, rings: [0, 0.6, 1], pleura: false, arm: 1.2, eyeSides: 3 }); b.legs(0.9, 0.86, 2, 0.30); }
  else {                                   // only ever seen as a shadow
    b.shell([[-0.55, 0.12, 0.16, 0, 0], [-0.1, 0.33, 0.30, 0, 0], [0.18, 0.39, 0.30, 0, 0], [0.48, 0.06, 0.12, 0, 0]], 3, 0.1); b.spike([0, 0.15, -0.5], [0, 0.10, -1.02], 0.05, 0.004, 2, [0, 0, 0, 0], [0, 0, 0, 0]); b.legs(1.1, 0.86, 2, 0.30);
  }
  return b.done();
}
export function buildBrute() {
  const b = new Body(); b.caps = true; trilobite(b, { eyes: false, M: 14, wide: 0.42, high: 0.40, plates: 6, lobe: 0.30, tail: -0.86, sides: 5, rings: [0, 0.2, 0.4, 0.6, 0.76, 0.9, 1], pleura: true, arm: 2.1 });
  const c = [0, 0, 0, 0];
  for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) { const a = 0.25 + k * 0.28, x = Math.sin(a) * 0.44, z = 0.02 + Math.cos(a) * 0.40; b.spike([s * x * 0.92, 0.22 + 0.04 * k, z * 0.95], [s * x * 1.42, 0.40 + 0.05 * k, z * 1.12 - k * 0.05], 0.055, 0.004, 5, c, c); }
    for (let k = 0; k < 4; k++) b.spike([s * (0.22 - k * 0.02), 0.36 - k * 0.04, -0.02 - k * 0.12], [s * (0.34 - k * 0.03), 0.60 - k * 0.06, -0.16 - k * 0.13], 0.045, 0.003, 5, c, c); }
  for (let k = 0; k < 5; k++) b.spike([0, 0.42 - k * 0.035, 0.12 - k * 0.12], [0, 0.72 - Math.abs(k - 1) * 0.07, 0.0 - k * 0.13], 0.055, 0.003, 5, c, c);
  // a cluster of small eyes on each side of the brow, and lit cracks down the back
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = k * 1.256, x = s * (0.17 + Math.cos(a) * 0.045), z = 0.335 + Math.sin(a) * 0.035, y = 0.315 - Math.sin(a) * 0.022; b.spike([x, y - 0.02, z - 0.01], [x, y + 0.014, z + 0.012], 0.017, 0.013, 6, [0, 0, 2, 0], [0, 0, 2, 0]); }
  b.legs(1.35, 0.98, 6, 0.40); return b.done();
}

// ------------------------------------------------------------------ solid things: pos3 nor3 col3 rough metal emissive part
class Solid {
  constructor() { this.v = []; this.i = []; this.m = null; this.col = [1,1,1]; this.rough = 0.6; this.metal = 0; this.em = 0; this.part = 0; }
  mat(col, rough = 0.6, metal = 0, em = 0) { this.col = col; this.rough = rough; this.metal = metal; this.em = em; return this; }
  at(part) { this.part = part; return this; }
  xf(f) { this.m = f; return this; }
  vert(p, n) { if (this.m) { [p, n] = this.m(p, n); } this.v.push(...p, ...n, ...this.col, this.rough, this.metal, this.em, this.part); return this.v.length / 13 - 1; }
  grid(P, closeU = false, flat = false) {  // P[k][j]
    const K = P.length, J = P[0].length, idx = [];
    let flip = 1;                          // make normals point away from the axis, whichever way the shape was described
    if (closeU) { let sum = 0; for (let k = 0; k < K; k++) { const c = P[k].reduce((q, p) => V.add(q, V.mul(p, 1 / J)), [0,0,0]); for (let j = 0; j < J; j++) { const a = V.sub(P[Math.min(k+1,K-1)][j], P[Math.max(k-1,0)][j]), b = V.sub(P[k][(j+1)%J], P[k][(j+J-1)%J]); sum += V.dot(V.cross(b, a), V.sub(P[k][j], c)); } } if (sum < 0) flip = -1; }
    for (let k = 0; k < K; k++) { idx.push([]); for (let j = 0; j < J; j++) {
      const jn = closeU ? (j + 1) % J : Math.min(j + 1, J - 1), jp = closeU ? (j + J - 1) % J : Math.max(j - 1, 0);
      let a = V.sub(P[Math.min(k+1,K-1)][j], P[Math.max(k-1,0)][j]); const b = V.sub(P[k][jn], P[k][jp]);
      if (Math.hypot(...b) < 1e-5) { const kk = k === 0 ? 1 : k - 1; const c = P[kk].reduce((s, p) => V.add(s, V.mul(p, 1 / J)), [0,0,0]); idx[k].push(this.vert(P[k][j], V.norm(V.sub(P[k][j], c)))); continue; }
      idx[k].push(this.vert(P[k][j], V.mul(V.norm(V.cross(b, a)), flip))); } }
    for (let k = 0; k < K - 1; k++) for (let j = 0; j < (closeU ? J : J - 1); j++) { const j2 = (j + 1) % J, a = idx[k][j], b = idx[k][j2], c = idx[k+1][j], d = idx[k+1][j2]; this.i.push(a, b, c, b, d, c); }
    return this;
  }
  lathe(prof, segs = 12, o = [0,0,0], axis = 'y') { // prof: [[r, t]...] along the axis
    return this.grid(prof.map(([r, t]) => { const row = []; for (let j = 0; j < segs; j++) { const a = j / segs * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r; row.push(axis === 'y' ? [o[0]+x, o[1]+t, o[2]-y] : axis === 'z' ? [o[0]+x, o[1]+y, o[2]+t] : [o[0]+t, o[1]+x, o[2]+y]); } return row; }), true);
  }
  box(c, s, bev = 0.02) {                  // rounded-ish box: 6 faces inset, joined by bevels
    const [x, y, z] = s.map(v => v / 2);
    const face = (n, u, v, du, dv, dn) => { const O = V.add(c, V.mul(n, dn)), a = V.mul(u, du - bev), b = V.mul(v, dv - bev); const q = [V.sub(V.sub(O,a),b), V.sub(V.add(O,a),b), V.add(V.sub(O,a),b), V.add(V.add(O,a),b)].map(p => this.vert(p, n)); this.i.push(q[0], q[1], q[2], q[1], q[3], q[2]); };
    const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],nX=[-1,0,0],nY=[0,-1,0],nZ=[0,0,-1];
    face(X,Y,Z,y,z,x); face(nX,Z,Y,z,y,x); face(Y,Z,X,z,x,y); face(nY,X,Z,x,z,y); face(Z,X,Y,x,y,z); face(nZ,Y,X,y,x,z);
    const S = [-1, 1]; const q4 = (a, b, d, e, n) => { const q = [a,b,d,e].map(p => this.vert(V.add(c, p), n)); this.i.push(q[0], q[1], q[2], q[1], q[3], q[2]); };
    for (const i of S) for (const j of S) {
      q4([i*x,j*(y-bev),-(z-bev)],[i*x,j*(y-bev),z-bev],[i*(x-bev),j*y,-(z-bev)],[i*(x-bev),j*y,z-bev], V.norm([i,j,0]));
      q4([i*x,-(y-bev),j*(z-bev)],[i*x,y-bev,j*(z-bev)],[i*(x-bev),-(y-bev),j*z],[i*(x-bev),y-bev,j*z], V.norm([i,0,j]));
      q4([-(x-bev),i*y,j*(z-bev)],[x-bev,i*y,j*(z-bev)],[-(x-bev),i*(y-bev),j*z],[x-bev,i*(y-bev),j*z], V.norm([0,i,j]));
    }
    return this;
  }
  limb(r0, r1, len, segs = 9, squash = 1) { // capsule hanging down -y from the origin
    const p = []; for (let k = 0; k <= 3; k++) { const a = k / 3 * Math.PI / 2; p.push([Math.sin(a) * r0, Math.cos(a) * r0]); }
    p.push([(r0 + r1) / 2 * 1.06, -len * 0.45]);
    for (let k = 3; k >= 0; k--) { const a = k / 3 * Math.PI / 2; p.push([Math.sin(a) * r1, -len - Math.cos(a) * r1]); }
    return this.lathe(p.map(([r, t]) => [Math.max(r, 1e-4), t]), segs);
  }
  tube(pts, rad, segs = 8, rough = 0) {    // sweep along points; rad(t) -> radius
    let N = [0, 1, 0]; const P = [], n = pts.length;
    for (let k = 0; k < n; k++) {
      const T = V.norm(V.sub(pts[Math.min(k+1,n-1)], pts[Math.max(k-1,0)])); if (Math.abs(V.dot(T, N)) > 0.95) N = [1, 0, 0.1];
      N = V.norm(V.sub(N, V.mul(T, V.dot(T, N)))); const B = V.cross(T, N), row = [], r = rad(k / (n - 1));
      for (let j = 0; j < segs; j++) { const a = j / segs * TAU, rr = r * (1 + rough * noise2(k * 0.9, j * 1.7, 5)); row.push(V.add(pts[k], V.add(V.mul(N, Math.cos(a) * rr), V.mul(B, Math.sin(a) * rr)))); }
      P.push(row);
    }
    return this.grid(P, true);
  }
  torus(R, r, c, sN = 16, tN = 8, ax = 'y', sx = 1) {
    const P = []; for (let k = 0; k <= sN; k++) { const a = k / sN * TAU, row = []; for (let j = 0; j < tN; j++) { const b = j / tN * TAU, q = R + Math.cos(b) * r, x = Math.cos(a) * q * sx, y = Math.sin(a) * q, z = Math.sin(b) * r; row.push(V.add(c, ax === 'y' ? [x, z, y] : ax === 'z' ? [x, y, z] : [z, x, y])); } P.push(row); }
    if (ax === 'y') P.reverse(); return this.grid(P, true);
  }
  blob(c, r, seed, seg = 14, rough = 0.35) {   // rock
    const P = []; for (let k = 0; k <= seg / 2; k++) { const t = k / (seg / 2) * Math.PI, row = []; for (let j = 0; j < seg; j++) { const a = j / seg * TAU, d = [Math.sin(t) * Math.cos(a), Math.cos(t), -Math.sin(t) * Math.sin(a)]; const n = noise2(d[0]*1.7+seed, d[2]*1.7+d[1]*1.3+seed*2, 2) * rough + noise2(d[0]*4+seed, d[2]*4+d[1]*3, 6) * rough * 0.35; const lobe = seg > 8 ? 0.16 * Math.pow(Math.abs(Math.sin(a * 2.5 + seed) * Math.sin(t * 3.1 + seed * 0.7)), 0.6) * Math.pow(Math.max(0, Math.sin(t)), 2.4) : 0, f = 0.9 + n * 0.75 + lobe; row.push([c[0]+d[0]*r[0]*f, c[1]+d[1]*r[1]*f, c[2]+d[2]*r[2]*f]); } P.push(row); }
    return this.grid(P, true);
  }
  done() { return { v: new Float32Array(this.v), i: new Uint32Array(this.i), n: this.i.length, stride: 52 }; }
}

export const PART = { pelvis: 0, torso: 1, head: 2, armUL: 3, armLL: 4, armUR: 5, armLR: 6, thighL: 7, shinL: 8, bootL: 9, thighR: 10, shinR: 11, bootR: 12, gun: 13, barrel: 14, count: 15 };
export function buildDiver() {
  const s = new Solid(), brass = [0.86, 0.50, 0.17], dark = [0.055, 0.05, 0.05], canvas = [0.105, 0.085, 0.075], leather = [0.15, 0.065, 0.03], steel = [0.20, 0.19, 0.19], lead = [0.10, 0.10, 0.11];
  const P = PART;
  // pelvis
  s.at(P.pelvis).mat(canvas, 0.85).lathe([[0.02,-0.16],[0.15,-0.12],[0.19,0.0],[0.175,0.12],[0.02,0.16]], 12);
  s.mat(leather, 0.55).torus(0.185, 0.035, [0,0.08,0], 16, 6); s.mat(brass, 0.28, 1).box([0,0.08,0.20],[0.11,0.09,0.04],0.015);
  for (const x of [-0.2, 0.2]) s.mat(leather, 0.6).box([x,-0.02,0.03],[0.08,0.17,0.15],0.02);
  // torso: canvas suit, brass breastplate, air tank
  s.at(P.torso).mat(canvas, 0.85).lathe([[0.02,-0.06],[0.17,-0.02],[0.205,0.14],[0.23,0.32],[0.18,0.46],[0.02,0.52]], 14);
  s.mat(brass, 0.3, 1).lathe([[0.27,0.27],[0.275,0.33],[0.235,0.42],[0.175,0.49],[0.165,0.53]], 18);
  s.mat(brass, 0.22, 1).torus(0.165, 0.032, [0,0.52,0], 20, 7);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; s.mat([0.95,0.65,0.3],0.25,1).lathe([[0.001,0.022],[0.018,0.014],[0.02,0]],6,[Math.cos(a)*0.235,0.41,Math.sin(a)*0.235]); }
  s.mat(leather, 0.5).box([0,0.22,0.19],[0.09,0.34,0.05],0.02);
  s.mat(steel, 0.35, 1).lathe([[0.001,-0.02],[0.08,0.0],[0.095,0.06],[0.095,0.36],[0.07,0.43],[0.001,0.45]],12,[-0.1,0.05,-0.25]).lathe([[0.001,-0.02],[0.08,0.0],[0.095,0.06],[0.095,0.36],[0.07,0.43],[0.001,0.45]],12,[0.1,0.05,-0.25]);
  s.mat(brass, 0.3, 1).torus(0.1, 0.016, [-0.1,0.18,-0.25], 12, 5).torus(0.1,0.016,[0.1,0.18,-0.25],12,5).torus(0.1,0.016,[-0.1,0.36,-0.25],12,5).torus(0.1,0.016,[0.1,0.36,-0.25],12,5);
  for (const x of [-1, 1]) s.mat(brass, 0.26, 1).lathe([[0.001,0.12],[0.075,0.10],[0.125,0.03],[0.135,-0.05],[0.12,-0.07]],14,[x*0.29,0.37,0]);
  // helmet: copper ball, lamp behind the port
  s.at(P.head).mat(brass, 0.2, 1).lathe([[0.001,0.40],[0.06,0.395],[0.13,0.365],[0.19,0.30],[0.215,0.21],[0.205,0.12],[0.17,0.05],[0.16,0.0]], 22);
  s.mat([0.95,0.62,0.25],0.22,1).torus(0.165,0.028,[0,0.02,0],20,7);
  s.mat(brass, 0.25, 1).lathe([[0.13,0.13],[0.135,0.235],[0.115,0.245],[0.105,0.235]],18,[0,0.20,0],'z');
  s.mat([1,0.72,0.35], 0.1, 0, 1.0).lathe([[0.108,0.225],[0.07,0.25],[0.001,0.262]],16,[0,0.20,0],'z');
  for (const x of [-1,1]) { s.mat(brass,0.25,1).lathe([[0.075,x*0.17],[0.08,x*0.225],[0.06,x*0.235]],12,[0,0.22,0],'x'); s.mat([1,0.72,0.35],0.1,0,1.0).lathe([[0.062,x*0.222],[0.001,x*0.236]],10,[0,0.22,0],'x'); }
  s.mat(brass,0.25,1).tube([[-0.05,0.31,0.215],[-0.05,0.20,0.262],[-0.05,0.09,0.232]],()=>0.011,5).tube([[0.05,0.31,0.215],[0.05,0.20,0.262],[0.05,0.09,0.232]],()=>0.011,5);
  s.mat(steel,0.4,1).lathe([[0.035,0.39],[0.035,0.45],[0.05,0.455],[0.05,0.475],[0.001,0.48]],10);
  // arms
  for (const [U, L] of [[P.armUL, P.armLL], [P.armUR, P.armLR]]) {
    s.at(U).mat(canvas, 0.85).limb(0.085, 0.07, 0.27); s.at(L).mat(canvas, 0.85).limb(0.072, 0.055, 0.24);
    s.mat(leather, 0.55).lathe([[0.074,-0.14],[0.082,-0.16],[0.076,-0.25],[0.06,-0.26]],10); s.mat(leather,0.5).lathe([[0.001,-0.22],[0.062,-0.25],[0.07,-0.30],[0.045,-0.35],[0.001,-0.36]],10);
  }
  for (const [T, S, B] of [[P.thighL, P.shinL, P.bootL], [P.thighR, P.shinR, P.bootR]]) {
    s.at(T).mat(canvas, 0.85).limb(0.115, 0.085, 0.43, 10); s.mat(leather,0.55).torus(0.115,0.02,[0,-0.2,0],12,5);
    s.at(S).mat(canvas, 0.85).limb(0.088, 0.07, 0.42, 10); s.mat(leather, 0.5).lathe([[0.085,-0.16],[0.098,-0.18],[0.088,-0.40],[0.075,-0.42]],10); s.mat(brass,0.28,1).lathe([[0.001,0.02],[0.055,0.0],[0.07,-0.05],[0.03,-0.08]],8,[0,0.02,0.06]);
    s.at(B).mat(lead, 0.45, 0.8).box([0,-0.055,0.055],[0.15,0.11,0.32],0.03); s.mat(brass,0.3,1).box([0,-0.05,0.185],[0.155,0.09,0.08],0.02); s.mat(leather,0.55).lathe([[0.085,0.10],[0.085,0.0],[0.08,-0.02]],10);
  }
  // the gun: a harpoon cannon. body
  s.at(P.gun).mat(steel, 0.38, 1).box([0,0,0.05],[0.12,0.17,0.58],0.025);
  s.mat(brass, 0.24, 1).lathe([[0.001,-0.34],[0.10,-0.33],[0.125,-0.28],[0.125,-0.12],[0.10,-0.07],[0.001,-0.06]],14,[0,0.0,0],'z');
  s.mat(leather,0.5).box([0,-0.15,-0.12],[0.05,0.18,0.08],0.02).box([0,-0.13,0.30],[0.06,0.14,0.09],0.02);
  s.mat(steel,0.4,1).lathe([[0.001,-0.075],[0.105,-0.07],[0.115,-0.03],[0.115,0.05],[0.105,0.09],[0.001,0.095]],16,[0.0,-0.16,0.10],'x');       // drum
  s.mat(brass,0.3,1).torus(0.115,0.012,[0.0,-0.16,0.10],16,5,'x');
  s.mat([1,0.5,0.15],0.4,0,2.0).box([0.0,0.095,0.10],[0.035,0.03,0.34],0.01);                                                                // coil that heats up
  s.mat(brass,0.3,1).box([0,0.115,-0.10],[0.05,0.05,0.08],0.012).box([0,0.115,0.29],[0.05,0.05,0.05],0.012);
  // barrel (slides)
  s.at(P.barrel).mat(dark, 0.3, 1).lathe([[0.075,0.30],[0.075,0.42],[0.052,0.45],[0.052,0.98],[0.078,1.0],[0.085,1.03],[0.085,1.15],[0.062,1.18],[0.045,1.17],[0.045,1.0]],14,[0,0,0],'z');
  for (let k = 0; k < 6; k++) s.mat(brass,0.26,1).torus(0.066,0.012,[0,0,0.50+k*0.075],14,5,'z');
  s.mat([1,0.45,0.12],0.4,0,2.0).lathe([[0.055,0.50],[0.0555,0.92]],12,[0,0,0],'z');
  for (const y of [-1,1]) s.mat(steel,0.35,1).box([0.0,y*0.085,1.09],[0.03,0.05,0.10],0.008);
  return s.done();
}

export function buildWorld() {
  const s = new Solid().at(0), R = seeded(77), obs = [], bone = [0.70,0.60,0.47], rust = [0.30,0.12,0.055], rock = [0.21,0.185,0.18], wood = [0.17,0.105,0.07];
  // the whale: spine half sunk, ribs standing like a nave
  const A = [-27, -5], B = [-5, -27], spine = [];
  const spAt = t => { const x = lerp(A[0], B[0], t) + Math.sin(t * 3.0) * -2.2, z = lerp(A[1], B[1], t) + Math.sin(t * 3.0) * -2.2; return [x, 0.18 + 0.18 * Math.sin(t * 9), z]; };
  for (let k = 0; k < 26; k++) {
    const t = k / 25, p = spAt(t), q = spAt(t + 0.01), d = V.norm(V.sub(q, p)), sd = [-d[2], 0, d[0]], r = lerp(0.62, 0.30, Math.abs(t - 0.42) * 1.6);
    s.mat(bone, 0.75).xf((v, n) => [[p[0]+d[0]*v[2]+sd[0]*v[0], p[1]+v[1], p[2]+d[2]*v[2]+sd[2]*v[0]], [d[0]*n[2]+sd[0]*n[0], n[1], d[2]*n[2]+sd[2]*n[0]]]);
    s.lathe([[0.001,-0.34],[r*0.95,-0.32],[r*0.78,0],[r*0.95,0.32],[0.001,0.34]],12,[0,0,0],'z'); s.box([0,r*0.95,0],[0.14,r*1.3,0.34],0.05); for (const x of [-1,1]) s.box([x*r*1.35,r*0.2,0],[r*1.3,0.14,0.26],0.05);
    if (k > 2 && k < 21 && k % 2 === 1) for (const x of [-1, 1]) {
      const u = (k - 3) / 17, H = 6.6 * Math.sin(Math.PI * (0.22 + 0.62 * u)) + 0.8, W = 3.6 * Math.sin(Math.PI * (0.25 + 0.55 * u)) + 0.8, broken = (k === 9 && x > 0) ? 0.42 : (k === 15 && x < 0) ? 0.6 : 1, pts = [];
      for (let m = 0; m <= 16; m++) { const a = m / 16 * broken, th = a * Math.PI * 0.80; pts.push([x * (0.35 + W * Math.sin(th) * (1.0 - 0.25 * a)), H * (1 - Math.cos(th)) * 0.56, (a * a) * -0.9 + 0.25 * Math.sin(k * 3 + a * 3)]); }
      s.tube(pts, a => lerp(0.24, 0.085, Math.pow(a, 1.2)) * (broken < 1 && a > 0.96 ? 0.6 : 1), 8, 0.12);
      const c = pts[5]; obs.push({ x: p[0] + sd[0]*c[0]*0.9 + d[0]*c[2], z: p[2] + sd[2]*c[0]*0.9 + d[2]*c[2], r: 0.34, bone: true });
    }
    s.xf(null);
    if (k % 2 === 0) obs.push({ x: p[0], z: p[2], r: r * 1.1, dome: true, ky: 1.0, low: true });
  }
  { // skull
    const p = [-2.4, 0, -30.2]; const d = V.norm([1, 0, -0.75]), sd = [-d[2], 0, d[0]]; s.mat(bone, 0.75).xf((v, n) => [[p[0]+d[0]*v[2]+sd[0]*v[0], v[1], p[2]+d[2]*v[2]+sd[2]*v[0]], [d[0]*n[2]+sd[0]*n[0], n[1], d[2]*n[2]+sd[2]*n[0]]]);
    s.lathe([[0.01,-1.6],[1.3,-1.3],[1.75,-0.3],[1.5,0.8],[1.0,2.2],[0.62,4.6],[0.30,6.8],[0.01,7.4]],16,[0,0.7,0],'z');
    for (const x of [-1,1]) s.tube([[x*2.0,0.2,-0.6],[x*2.7,0.5,1.2],[x*2.3,0.35,3.6],[x*1.2,0.3,6.2],[x*0.5,0.2,7.6]], a => lerp(0.42,0.14,a), 8, 0.1);
    s.xf(null); obs.push({ x: p[0], z: p[2], r: 2.0, dome: true, ky: 1 }, { x: p[0]+d[0]*3, z: p[2]+d[2]*3, r: 1.3, dome: true, ky: 1 });
  }
  { // the anchor, fallen crooked, its chain running off into the salt
    const p = [21, 0, -11], yaw = -0.7, tilt = 0.52, c = Math.cos(yaw), sn = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    s.mat(rust, 0.7, 0.55).xf((v, n) => { const f = a => { const x1 = a[0]*ct - a[1]*st, y1 = a[0]*st + a[1]*ct; return [x1*c + a[2]*sn, y1, -x1*sn + a[2]*c]; }; const q = f(v); return [[p[0]+q[0], q[1]+0.3, p[2]+q[2]], f(n)]; });
    s.tube([[0,-0.2,0],[0,2.5,0],[0,5.6,0]], a => lerp(0.36,0.24,a), 10, 0.06); s.tube([[-1.7,4.9,0.0],[0,5.0,0],[1.7,4.9,0]], () => 0.17, 8, 0.05); s.lathe([[0.001,-0.25],[0.25,-0.1],[0.25,0.1],[0.001,0.25]],8,[-1.75,4.9,0],'x').lathe([[0.001,-0.25],[0.25,-0.1],[0.25,0.1],[0.001,0.25]],8,[1.75,4.9,0],'x');
    s.torus(0.5,0.12,[0,6.1,0],16,7,'x'); const arm = []; for (let k = -10; k <= 10; k++) { const a = k / 10 * 1.15; arm.push([Math.sin(a)*2.6, 2.3 - Math.cos(a)*2.6, 0]); } s.tube(arm, a => 0.33 - Math.abs(a-0.5)*0.24, 9, 0.05);
    for (const x of [-1,1]) s.box([x*2.35,1.35,0],[0.24,1.0,0.95],0.08); s.xf(null);
    let x = p[0]-5.0, z = p[2]+3.2, a = 2.45; for (let k = 0; k < 34; k++) { a += Math.sin(k * 0.45) * 0.12; const dx = Math.cos(a) * 0.62, dz = Math.sin(a) * 0.62; const v = k % 2; s.mat(rust,0.72,0.5).xf((q, n) => { const ca = Math.cos(a), sa = Math.sin(a), g = w => { const y = v ? w[2] : w[1], zz = v ? -w[1] : w[2]; return [w[0]*ca - zz*sa, y, w[0]*sa + zz*ca]; }; const o = g(q); return [[x+o[0], 0.13+o[1], z+o[2]], g(n)]; }); s.torus(0.25,0.075,[0,0,0],12,6,'y',1.55); s.xf(null); x += dx; z += dz; }
    obs.push({ x: p[0], z: p[2], r: 1.0 }, { x: p[0]-1.6, z: p[2]-1.2, r: 0.8 }, { x: p[0]+1.4, z: p[2]+1.2, r: 0.7 });
  }
  { // a wreck, bow up, on the far shore
    const p = [13, -0.6, -31], yaw = 0.55, c = Math.cos(yaw), sn = Math.sin(yaw); s.mat(wood, 0.85).xf((v, n) => { const f = a => [a[0]*c + a[2]*sn, a[1], -a[0]*sn + a[2]*c]; const q = f(v); return [[p[0]+q[0], p[1]+q[1]+(v[2]+4)*0.16, p[2]+q[2]], f(n)]; });
    const frame = (z, w, h) => { const pts = []; for (let k = -8; k <= 8; k++) { const a = k / 8; pts.push([w * Math.sign(a) * Math.pow(Math.abs(a), 0.55), h * Math.pow(Math.abs(a), 2.2), z]); } return pts; };
    const prof = z => { const t = clamp((z + 8) / 17); return [3.4 * Math.pow(Math.sin(Math.PI * (0.18 + 0.80 * t) ), 0.6), 4.2 + t * t * 2.4]; };
    for (let k = 0; k <= 13; k++) { const z = -8 + k * 1.3, [w, h] = prof(z), pts = frame(z, w, h); s.tube(R() < 0.25 ? pts.slice(0, 13) : pts, () => 0.16, 5, 0.1); }
    for (const sd of [-1, 1]) for (let row = 0; row < 7; row++) { if (R() < 0.12) continue; const a0 = 0.30 + row * 0.095, pts = []; let z0 = -8 + R() * 5, z1 = 9 - R() * 4; for (let k = 0; k <= 14; k++) { const z = lerp(z0, z1, k / 14), [w, h] = prof(z); pts.push([sd * w * Math.pow(a0, 0.55), h * Math.pow(a0, 2.2) + 0.02, z]); } s.mat([wood[0]*(0.7+R()*0.6), wood[1]*(0.7+R()*0.6), wood[2]*(0.7+R()*0.5)],0.9).tube(pts, () => 0.21, 4, 0.05); }
    s.mat(wood,0.85).tube([[0,0,-9],[0,0.0,0],[0,0.6,7],[0,3.4,10.4],[0,7.4,11.6]], () => 0.26, 6, 0.08); s.tube([[0.3,0.5,-1],[1.2,6,-1.6],[2.3,12.5,-2.4]], a => lerp(0.27,0.13,a), 7, 0.05); s.tube([[-1.4,8.4,-1.0],[1.65,8.9,-1.9],[4.6,9.6,-2.8]], () => 0.11, 6, 0.05); s.xf(null);
    obs.push({ x: 13, z: -31, r: 3.4 }, { x: 13 + sn*5, z: -31 + c*5, r: 2.8 }, { x: 13 - sn*5, z: -31 - c*5, r: 3.0 });
  }
  // rocks
  const rocks = [[17.5,9.5,2.1],[20.2,11.6,1.3],[16.0,12.4,0.9],[-19.5,13.5,2.4],[-22.4,11.0,1.4],[-17.2,16.6,1.1],[7.5,-17.5,1.25],[-12.5,4.6,0.85],[28,2,1.8],[-31,2,2.6],[2.5,23.5,1.5],[30,-22,3.2],[-20,-26,2.4],[33,16,3.4],[-33,22,3.6]];
  rocks.forEach(([x, z, r], k) => { s.mat(rock, 0.8).blob([x, r * 0.18, z], [r, r * 0.8, r * 0.92], k * 3.7 + 1, r > 1.2 ? 34 : 24, 0.30); obs.push({ x, z, r: r * 0.98, dome: true, ky: 1.15 }); });
  // pebbles, shells and splinters: they make speed readable
  for (let k = 0; k < 620; k++) { const a = R() * TAU, q = Math.sqrt(R()) * 44, x = Math.cos(a) * q, z = Math.sin(a) * q, r = 0.04 + Math.pow(R(), 4) * 0.22, c = R(); s.mat(c < 0.55 ? rock : c < 0.85 ? bone : [0.5,0.3,0.25], 0.8).blob([x, r * 0.25, z], [r * (1 + R()), r * 0.7, r * (0.7 + R() * 0.6)], k, 6, 0.4); }
  const w = s.done(); w.obstacles = obs; return w;
}
