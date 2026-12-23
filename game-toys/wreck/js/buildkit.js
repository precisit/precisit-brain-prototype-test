// The construction kit: every wall, slab and column is cut into rigid pieces (for the simulation)
// and gets an irregular broken outline (for the eye). Neighbours share the same outline, so nothing shows until it breaks.
export const MAT = { CONCRETE: 0, SLAB: 1, BRICK: 2, PLASTER: 3, GLASS: 4, STEEL: 5, WOOD: 6, FURN: 7, METAL: 8, ROOF: 9 };
export const F = { COLUMN: 1, BASE: 2, DYN: 4, FRAIL: 8, NOBOND: 16, FIXED: 32 };
export const LAY = { concrete: 0, rubble: 1, brick: 2, brickcore: 3, stucco: 4, plaster: 5, stripes: 6, damask: 7, floral: 8, retro: 9, planks: 10, tile: 11, checker: 12, carpet: 13, gravel: 14, asphalt: 15, paving: 16, dirt: 17, metal: 18, rust: 19, board: 20, corrugated: 21, fabric: 22, plain: 23, clock: 24, poster: 25, stone: 26, leaves: 27, steel: 28 };
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; f(); f(); f.r = (a, b) => a + (b - a) * f(); f.i = (a, b) => Math.floor(a + (b - a + 1) * f()); f.pick = a => a[Math.floor(f() * a.length)]; f.ch = p => f() < p; return f; }
const h2 = (x, y) => { let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h2(ix, iy) * (1 - u) + h2(ix + 1, iy) * u) * (1 - v) + (h2(ix, iy + 1) * (1 - u) + h2(ix + 1, iy + 1) * u) * v; };
const COURSE = 0.25;
export const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const look = (layer, color, o = {}) => ({ l: layer, c: typeof color === 'number' ? hex(color) : color, in: o.in ?? 1, s: o.s ?? 1, m: o.m ?? 0 });

export class Struct {
  constructor(seed) {
    this.R = rng(seed); this.P = []; this.bonds = []; this.v = new Float32Array(32 * 1024 * 8); this.vb = new Uint8Array(this.v.buffer); this.vi = new Int8Array(this.v.buffer); this.nv = 0; this.idx = new Uint32Array(200000); this.ni = 0; this.gl = new Uint32Array(20000); this.ng = 0; this.pid = 0; this.info = {};
  }
  grow() { if ((this.nv + 600) * 8 > this.v.length) { const n = new Float32Array(this.v.length * 1.7 | 0); n.set(this.v); this.v = n; this.vb = new Uint8Array(n.buffer); this.vi = new Int8Array(n.buffer); } if (this.ni + 3000 > this.idx.length) { const n = new Uint32Array(this.idx.length * 1.7 | 0); n.set(this.idx); this.idx = n; } if (this.ng + 200 > this.gl.length) { const n = new Uint32Array(this.gl.length * 2); n.set(this.gl); this.gl = n; } }
  vert(x, y, z, nx, ny, nz, u, v, L, shade = 1) {
    const i = this.nv++, o = i * 8, b = i * 32; const f = this.v; f[o] = x; f[o + 1] = y; f[o + 2] = z; this.vi[b + 12] = nx * 127; this.vi[b + 13] = ny * 127; this.vi[b + 14] = nz * 127; this.vb[b + 15] = L.l; f[o + 4] = u * L.s; f[o + 5] = v * L.s;
    const c = L.c; this.vb[b + 24] = Math.min(255, c[0] * 255 * shade); this.vb[b + 25] = Math.min(255, c[1] * 255 * shade); this.vb[b + 26] = Math.min(255, c[2] * 255 * shade); this.vb[b + 27] = L.in * 127 + (L.m ? 128 : 0); const p = this.pid; this.vb[b + 28] = p & 255; this.vb[b + 29] = p >> 8; this.vb[b + 30] = 0; this.vb[b + 31] = 0; return i;
  }
  tri(a, b, c) { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // physics piece
  piece(cx, cy, cz, hx, hy, hz, mat, flags = 0, o = {}) { const id = this.P.length; this.P.push([cx, cy, cz, hx, hy, hz, o.yaw || 0, mat, flags, o.dens || 1, o.pitch || 0, o.roll || 0]); this.pid = id; this.grow(); return id; }
  bond(i, j, c, n, a, b, s = 1, yaw = 0) { this.bonds.push([i, j, c[0], c[1], c[2], n[0], n[1], n[2], a, b, s, yaw]); }
  // box mesh in piece space. looks: one look or [x-,x+,y-,y+,z-,z+]
  mbox(x0, y0, z0, x1, y1, z1, L, uo = [0, 0, 0], skip = 0, rot = null) {
    this.grow(); const S = Array.isArray(L) ? L : [L, L, L, L, L, L]; const q = (f, nx, ny, nz, pts) => { if (skip >> f & 1) return; const l = S[f]; const v = pts.map(p => { let [x, y, z] = p, u, w; if (nx) { u = z + uo[2]; w = y + uo[1]; } else if (ny) { u = x + uo[0]; w = z + uo[2]; } else { u = x + uo[0]; w = y + uo[1]; } let a = nx, b = ny, c = nz; if (rot) { [x, y, z] = rot(x, y, z); [a, b, c] = rot(nx, ny, nz, 1); } return this.vert(x, y, z, a, b, c, u, w, l); }); this.quad(v[0], v[1], v[2], v[3]); };
    q(0, -1, 0, 0, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]); q(1, 1, 0, 0, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]);
    q(2, 0, -1, 0, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]); q(3, 0, 1, 0, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    q(4, 0, 0, -1, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]); q(5, 0, 0, 1, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
  }
  rod(ax, ay, az, bx, by, bz, r, L) { // thin bar, hidden inside the neighbour until it is torn out
    this.grow(); let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ux = Math.abs(dy) > 0.8 ? 1 : 0, uy = ux ? 0 : 1; let sx = dy * 0 - dz * uy, sy = dz * ux - dx * 0, sz = dx * uy - dy * ux; const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl; const tx = dy * sz - dz * sy, ty = dz * sx - dx * sz, tz = dx * sy - dy * sx; const id = [];
    for (let k = 0; k < 3; k++) { const a = k * 2.0944, c = Math.cos(a), s = Math.sin(a), nx = sx * c + tx * s, ny = sy * c + ty * s, nz = sz * c + tz * s; id.push(this.vert(ax + nx * r, ay + ny * r, az + nz * r, nx, ny, nz, 0, 0, L), this.vert(bx + nx * r, by + ny * r, bz + nz * r, nx, ny, nz, l, 0, L)); } for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; this.quad(id[k * 2], id[j * 2], id[j * 2 + 1], id[k * 2 + 1]); }
  }
  glassQuad(p, n, L) { this.grow(); const v = p.map((q, i) => this.vert(q[0], q[1], q[2], n[0], n[1], n[2], i == 1 || i == 2 ? 1 : 0, i > 1 ? 1 : 0, L)); const g = this.gl; g[this.ng++] = v[0]; g[this.ng++] = v[1]; g[this.ng++] = v[2]; g[this.ng++] = v[0]; g[this.ng++] = v[2]; g[this.ng++] = v[3]; }

  /* A flat element cut into pieces. o: corner (u=0,v=0, middle of the thickness). U,V: axis letters. looks: front (+N side), back, edge */
  panel(o, U, V, W, H, th, us, vs, mat, front, back, edge, opt = {}) {
    const ax = { x: 0, y: 1, z: 2 }, iu = ax[U], iv = ax[V], iN = 3 - iu - iv, sgn = opt.flip ? -1 : 1, amp = opt.warp ?? 0.14, brick = opt.brick, ids = []; const seed = this.R() * 100; const fade = (t, L) => Math.min(1, Math.min(t, L - t) / 0.5);
    const warp = (u, v) => { if (!amp) return [u, v]; const a = amp * 2; return [u + (vn(u * 2.3 + seed, v * 2.3) - 0.5) * a * Math.max(0, fade(u, W)), v + (vn(u * 2.3, v * 2.3 + seed + 40) - 0.5) * a * Math.max(0, fade(v, H))]; };
    const cross = (iu + 1) % 3 == iv ? 1 : -1; // orientation of U x V relative to N
    for (let j = 0; j < vs.length - 1; j++) { const v0 = vs[j], v1 = vs[j + 1]; const row = typeof us === 'function' ? us(j) : us;
      for (let i = 0; i < row.length - 1; i++) { const u0 = row[i], u1 = row[i + 1]; if (opt.hole && opt.hole((u0 + u1) / 2, (v0 + v1) / 2)) continue; const c = [o[0], o[1], o[2]], h = [0, 0, 0]; c[iu] += (u0 + u1) / 2; c[iv] += (v0 + v1) / 2; h[iu] = (u1 - u0) / 2; h[iv] = (v1 - v0) / 2; h[iN] = th / 2; let fl = opt.flags || 0; if (opt.base && v0 < 0.01) fl |= F.BASE; const id = this.piece(c[0], c[1], c[2], h[0], h[1], h[2], mat, fl, { dens: opt.dens }); ids.push(id); const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; const uo = opt.uo || [0, 0];
        const put = (u, v, d, n, tu, tv, L, sh) => { const p = [0, 0, 0]; p[iu] = u - cu; p[iv] = v - cv; p[iN] = d; const q = [0, 0, 0]; if (n === 2) { q[iN] = d > 0 ? 1 : -1; } else { q[iu] = n[0]; q[iv] = n[1]; } return this.vert(p[0], p[1], p[2], q[0], q[1], q[2], tu, tv, L, sh); };
        const Lf = sgn > 0 ? front : back, Lb = sgn > 0 ? back : front, t = th / 2;
        const face = (a, b, c, d) => { if (cross > 0) this.quad(a, b, c, d); else this.quad(a, d, c, b); };
        if (brick) { // toothed outline along the courses
          const n = Math.max(1, Math.round((v1 - v0) / COURSE)), dv = (v1 - v0) / n; const tooth = (u, k) => { if (u < 0.02 || u > W - 0.02) return u; const c = Math.round((v0 + uo[1]) / COURSE + k), off = (c & 1 ? 0.25 : 0) - uo[0]; let x = Math.round((u - off) / 0.5) * 0.5 + off; const r = h2(u * 7 + seed, c); if (r > 0.8 && x + 0.5 < W - 0.2) x += 0.5; else if (r < 0.2 && x - 0.5 > 0.2) x -= 0.5; return x; }; const sh = 1;
          let pl = 0, pr = 0; for (let k = 0; k < n; k++) { const a = Math.min(tooth(u0, k), cu - 0.06), b = Math.max(tooth(u1, k), cu + 0.06), y0 = v0 + k * dv, y1 = y0 + dv; for (const s of [1, -1]) { const L = s > 0 ? Lf : Lb; const q = [put(a, y0, t * s, 2, a + uo[0], y0 + uo[1], L, sh), put(b, y0, t * s, 2, b + uo[0], y0 + uo[1], L, sh), put(b, y1, t * s, 2, b + uo[0], y1 + uo[1], L, sh), put(a, y1, t * s, 2, a + uo[0], y1 + uo[1], L, sh)]; if (s > 0) face(...q); else face(q[3], q[2], q[1], q[0]); }
            const side = (u, s) => { const q = [put(u, y0, -t, [s, 0], 0, y0, edge), put(u, y0, t, [s, 0], th, y0, edge), put(u, y1, t, [s, 0], th, y1, edge), put(u, y1, -t, [s, 0], 0, y1, edge)]; if (s < 0) face(...q); else face(q[3], q[2], q[1], q[0]); }; side(a, -1); side(b, 1);
            const cap = (x0, x1, y, s) => { if (x1 - x0 < 0.01) return; const q = [put(x0, y, -t, [0, s], x0, 0, edge), put(x1, y, -t, [0, s], x1, 0, edge), put(x1, y, t, [0, s], x1, th, edge), put(x0, y, t, [0, s], x0, th, edge)]; if (s > 0) face(...q); else face(q[3], q[2], q[1], q[0]); }; if (k == 0) cap(a, b, y0, -1); else { cap(a, pl, y0, -1); cap(pr, b, y0, -1); cap(pl, a, y0, 1); cap(b, pr, y0, 1); } if (k == n - 1) cap(a, b, y1, 1); pl = a; pr = b; }
          continue; }
        const pts = []; const seg = opt.seg || 0.62; const side = (a, b, c, d) => { const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / seg)); for (let k = 0; k < n; k++) { const s = k / n; pts.push(warp(a + (c - a) * s, b + (d - b) * s)); } }; side(u0, v0, u1, v0); side(u1, v0, u1, v1); side(u1, v1, u0, v1); side(u0, v1, u0, v0); const n = pts.length;
        for (const s of [1, -1]) { const L = s > 0 ? Lf : Lb; const m = put(cu, cv, t * s, 2, cu + uo[0], cv + uo[1], L); const r = pts.map(p => put(p[0], p[1], t * s, 2, p[0] + uo[0], p[1] + uo[1], L)); for (let k = 0; k < n; k++) { const a = r[k], b = r[(k + 1) % n]; if ((s > 0) === (cross > 0)) this.tri(m, a, b); else this.tri(m, b, a); } }
        let per = 0; for (let k = 0; k < n; k++) { const p = pts[k], q = pts[(k + 1) % n]; const du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1; const nn = [dv / l, -du / l]; const a = put(p[0], p[1], -t, nn, per, 0, edge), b = put(q[0], q[1], -t, nn, per + l, 0, edge), c2 = put(q[0], q[1], t, nn, per + l, th, edge), d = put(p[0], p[1], t, nn, per, th, edge); per += l; if (cross > 0) this.quad(a, b, c2, d); else this.quad(a, d, c2, b); }
        if (opt.rebar) { const L = REBAR; const hu = (u1 - u0) / 2, hv = (v1 - v0) / 2; const ex = (s, e) => s ? 0 : 0.18 + this.R() * 0.3; const rod = (x0, y0, x1, y1) => { const a = [0, 0, 0], b = [0, 0, 0]; a[iu] = x0; a[iv] = y0; b[iu] = x1; b[iv] = y1; const j = (this.R() - 0.5) * th * 0.5; a[iN] = b[iN] = j; this.rod(a[0], a[1], a[2], b[0], b[1], b[2], 0.016, L); };
          const eL = u0 < 0.02, eR = u1 > W - 0.02, eB = v0 < 0.02, eT = v1 > H - 0.02; for (let k = 0; k < 2; k++) { const y = (this.R() - 0.5) * hv * 1.5; if (!eL) rod(-hu - ex(eL), y, -hu + 0.2, y); if (!eR) rod(hu - 0.2, y + 0.1, hu + ex(eR), y + 0.1); const x = (this.R() - 0.5) * hu * 1.5; if (!eB) rod(x, -hv - ex(eB), x, -hv + 0.2); if (!eT) rod(x + 0.1, hv - 0.2, x + 0.1, hv + ex(eT)); } } } }
    return ids;
  }
  column(x, z, y0, y1, s, L, o = {}) { const n = o.n || 2, ids = [], hs = s / 2, sz = (o.sz || s) / 2; const cut = [y0]; for (let k = 1; k < n; k++) cut.push(y0 + (y1 - y0) * (k / n + (this.R() - 0.5) * 0.12)); cut.push(y1); const tilt = cut.map((_, k) => k == 0 || k == n ? [0, 0, 0, 0] : [0, 1, 2, 3].map(() => (this.R() - 0.5) * 0.3)); const E = o.edge || BROKEN;
    for (let k = 0; k < n; k++) { const a = cut[k], b = cut[k + 1], c = (a + b) / 2; const id = this.piece(x, c, z, hs, (b - a) / 2, sz, o.mat ?? MAT.CONCRETE, (o.flags ?? F.COLUMN) | (o.base && k == 0 ? F.BASE : 0), { dens: o.dens }); ids.push(id); const X = [-hs, hs, hs, -hs], Z = [-sz, -sz, sz, sz]; const lo = X.map((_, i) => a - c + tilt[k][i]), hi = X.map((_, i) => b - c + tilt[k + 1][i]); let per = 0;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const nx = [0, 1, 0, -1][i], nz = [-1, 0, 1, 0][i], w = i & 1 ? sz * 2 : s; const v = [this.vert(X[i], lo[i], Z[i], nx, 0, nz, per, lo[i] + c, L), this.vert(X[i], hi[i], Z[i], nx, 0, nz, per, hi[i] + c, L), this.vert(X[j], hi[j], Z[j], nx, 0, nz, per + w, hi[j] + c, L), this.vert(X[j], lo[j], Z[j], nx, 0, nz, per + w, lo[j] + c, L)]; per += w; this.quad(...v); }
      const cap = (h, up) => { const m = this.vert(0, (h[0] + h[1] + h[2] + h[3]) / 4 + (up ? 0.06 : -0.06) * (k ? 1 : 0), 0, 0, up ? 1 : -1, 0, 0, 0, E); const r = X.map((_, i) => this.vert(X[i], h[i], Z[i], X[i] * 0.4, up ? 0.9 : -0.9, Z[i] * 0.4, X[i], Z[i], E)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (up) this.tri(m, r[j], r[i]); else this.tri(m, r[i], r[j]); } }; cap(lo, false); cap(hi, true);
      if (!o.norebar) for (let i = 0; i < 4; i++) { const rx = X[i] * 0.62, rz = Z[i] * 0.62; const e0 = k ? 0.2 + this.R() * 0.35 : 0, e1 = k < n - 1 ? 0.2 + this.R() * 0.35 : 0.16; if (e1) this.rod(rx, hi[i] - 0.15, rz, rx + (this.R() - 0.5) * 0.06, hi[i] + e1, rz + (this.R() - 0.5) * 0.06, 0.02, REBAR); if (e0) this.rod(rx, lo[i] + 0.15, rz, rx, lo[i] - e0, rz, 0.02, REBAR); } }
    return ids; }
  // decoration that follows a piece: boxes in world coordinates
  deco(id, x0, y0, z0, x1, y1, z1, L, skip = 0) { const p = this.P[id]; this.pid = id; this.mbox(x0 - p[0], y0 - p[1], z0 - p[2], x1 - p[0], y1 - p[1], z1 - p[2], L, [p[0], p[1], p[2]], skip); }
  box(x0, y0, z0, x1, y1, z1, mat, L, flags = 0, o = {}) { const id = this.piece((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, mat, flags, o); const hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2; if (L) this.mbox(-hx, -hy, -hz, hx, hy, hz, L, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], o.skip || 0); return id; }
  finish(lot) { // offset piece ids to the lot and pack everything for transfer
    const base = lot * 2048; const n = this.nv, b = this.vb; for (let i = 0; i < n; i++) { const o = i * 32 + 28; const p = (b[o] | b[o + 1] << 8) + base; b[o] = p & 255; b[o + 1] = p >> 8; }
    const P = new Float32Array(this.P.length * 12); this.P.forEach((p, i) => P.set(p, i * 12)); const B = new Float32Array(this.bonds.length * 12); this.bonds.forEach((p, i) => B.set(p, i * 12));
    return { P, B, V: this.v.slice(0, n * 8), I: this.idx.slice(0, this.ni), G: this.gl.slice(0, this.ng), info: this.info, nP: this.P.length, nB: this.bonds.length };
  }
}
export const BROKEN = look(LAY.rubble, 0xcfc6b8), REBAR = look(LAY.rust, 0x8a4a2c), CORE = look(LAY.brickcore, 0xc8684a);
export const cuts = (R, L, target, jit = 0.18, snap = 0) => { const n = Math.max(1, Math.round(L / target)), a = [0]; for (let k = 1; k < n; k++) { let x = L * (k / n + (R() - 0.5) * jit / n * 2); if (snap) x = Math.round(x / snap) * snap; a.push(x); } a.push(L); return a; };
