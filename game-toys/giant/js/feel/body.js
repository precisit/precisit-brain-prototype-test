// What the hands feel of the giant: where the skin is, which way it faces, how it breathes and twitches, which spots are clean.
// It knows nothing of how the giant looks. Any shape baked into giant.bin / giant.json (tools/shape.mjs) works.
import { add, sub, mul, dot, len, unit, clamp, ease } from '../core/vec.js'; import { GIANT } from './tuning.js';
const KIND = { Float32Array, Int16Array, Uint16Array, Uint8Array, Uint32Array }, { min, max, abs, floor, exp, sqrt, hypot } = Math;
export const I = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; // matrices as the graphics chip wants them: column after column
export const by = (m, p) => [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]], turn = (m, p) => [m[0]*p[0]+m[4]*p[1]+m[8]*p[2], m[1]*p[0]+m[5]*p[1]+m[9]*p[2], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]],
  back = (m, p) => { const x = p[0]-m[12], y = p[1]-m[13], z = p[2]-m[14]; return [m[0]*x+m[1]*y+m[2]*z, m[4]*x+m[5]*y+m[6]*z, m[8]*x+m[9]*y+m[10]*z]; };
export class Body {
  constructor(info, raw){ this.info = info; const take = n => { const [at, n_, t] = info.arrays[n]; return new KIND[t](raw, at, n_); };
    this.skin = {}; for (const k of Object.keys(info.arrays)) this.skin[k] = take(k); this.grid = this.skin.grid; const g = info.grid; this.lo = g.lo; this.dim = g.dim; this.cell = g.cell;
    const n = this.count = info.body/3, m = this.mid = new Float32Array(n*3), P = this.skin.position, X = this.skin.index; for (let t = 0; t < n; t++) for (let q = 0; q < 3; q++) m[t*3+q] = (P[X[t*3]*3+q]+P[X[t*3+1]*3+q]+P[X[t*3+2]*3+q])/3;
    this.cells = new Map(); for (let t = 0; t < n; t++) { const k = this.#key(m[t*3], m[t*3+1], m[t*3+2]); (this.cells.get(k) || this.cells.set(k, []).get(k)).push(t); }
    // patches of about six metres, to know where moss is left that one can reach
    const pt = new Map(); for (let t = 0; t < n; t++) { const y = m[t*3+1]; if (y < 9) continue; const k = floor(m[t*3]/6)+99+200*(floor(y/6)+99+200*(floor(m[t*3+2]/6)+99)), up = this.skin.normal[X[t*3]*4+1]/32767, e = pt.get(k) || pt.set(k, { at:[0,0,0], n:0, up:0, list:[] }).get(k); e.n++; e.up += up; for (let q = 0; q < 3; q++) e.at[q] += m[t*3+q]; if (t%5 === 0) e.list.push(t); } this.patches = [...pt.values()].filter(e => e.n > 40 && e.up/e.n > -.6).map(e => ({ at:e.at.map(v => v/e.n), list:e.list }));
    this.names = info.bones.map(b => b[0]); this.reset(); }
  leftAt(patch){ let s = 0; for (const t of patch.list) s += this.clean[t] < 110 ? 1 : 0; return s/patch.list.length; }   // how much moss is left there, 0..1
  patchNear(p, now){ let best = null, cost = 1e9; for (const e of this.patches) { const d = hypot(e.at[0]-p[0], (e.at[1]-p[1]+2)*1.25, e.at[2]-p[2]); if (d < 6 || d+6 > cost || e.rest > now) continue; const l = this.leftAt(e); if (l < .7) continue; const c = d+(1-l)*20+(e.at[1] < 13 ? 8 : 0); if (c < cost) { cost = c; best = e; } } return best; }
  ontoAsleep(q){ for (let i = 0; i < 9; i++) q = add(q, this.normalAt(q, 1), -this.raw(q[0], q[1], q[2])*.9); return q; }   // the nearest spot on the skin as it is baked: no breath, no twitch
  // a spot of the skin remembered with the bones that carry it
  hold(at){ let best = 1e9, v = 0; this.near(at, at, 2, (t, e) => { if (e < best) { best = e; v = this.skin.index[t*3]; } }); const { bone, weight } = this.skin; return [0,1,2,3].map(i => [bone[v*4+i], weight[v*4+i]/255]).filter(x => x[1] > 0); }
  follow(hold, q){ if (!this.pose) return q; const o = [0,0,0]; for (const [b, w] of hold) { const r = by(this.pose[b], q); o[0] += r[0]*w; o[1] += r[1]*w; o[2] += r[2]*w; } return o; }
  turnBy(hold, n){ if (!this.pose) return n; const o = [0,0,0]; for (const [b, w] of hold) { const r = turn(this.pose[b], n); o[0] += r[0]*w; o[1] += r[1]*w; o[2] += r[2]*w; } return unit(o); }
  normalAt(q, e = .6){ return unit([this.raw(q[0]+e,q[1],q[2])-this.raw(q[0]-e,q[1],q[2]), this.raw(q[0],q[1]+e,q[2])-this.raw(q[0],q[1]-e,q[2]), this.raw(q[0],q[1],q[2]+e)-this.raw(q[0],q[1],q[2]-e)]); }
  reset(){ for (const e of this.patches) e.rest = -1; this.clean = new Uint8Array(this.count); this.washed = 0; this.deep = 0; this.deepV = 0; this.waves = []; this.pose = null; this.time = 0; this.changed = []; }
  #key(x, y, z){ return (floor(x/2)+64) + 128*((floor(y/2)+64) + 128*(floor(z/2)+64)); }
  // ---- breathing: how far a spot moves when the lungs are full. look/skin.js does the same sum on the graphics chip
  breath(p){ const w = exp(-((p[0]*p[0]) + (p[1]-36)*(p[1]-36) + (p[2]+2)*(p[2]+2))/576), k = w*GIANT.swell/26, up = GIANT.rise*ease(8, 44, p[1]); return [p[0]*k, (p[1]-34)*.25*k+up, p[2]*k]; }
  raw(x, y, z){ const { lo, dim, cell, grid:G } = this; let a = (x-lo[0])/cell, b = (y-lo[1])/cell, c = (z-lo[2])/cell, over = 0; const A = clamp(a, 0, dim[0]-1.001), B = clamp(b, 0, dim[1]-1.001), C = clamp(c, 0, dim[2]-1.001); if (A !== a || B !== b || C !== c) over = hypot(A-a, B-b, C-c)*cell; const i = A|0, j = B|0, k = C|0, u = A-i, v = B-j, w = C-k, sy = dim[0], sz = dim[0]*dim[1], o = i+sy*j+sz*k;
    const e = G[o]+(G[o+1]-G[o])*u, f = G[o+sy]+(G[o+sy+1]-G[o+sy])*u, g = G[o+sz]+(G[o+sz+1]-G[o+sz])*u, h = G[o+sy+sz]+(G[o+sy+sz+1]-G[o+sy+sz])*u, r = e+(f-e)*v; return (r+(g+(h-g)*v-r)*w)/100+over; }
  // ---- when the giant moves its limbs (this.pose = one matrix for each bone), a place is felt by the bone it lies nearest
  home(p, pose = this.pose){ let best = 1e9, at = 0; for (let b = 0; b < pose.length; b++) { const L = this.info.feel[b]; if (!L) continue; const q = back(pose[b], p); for (const [c, r] of L) { const d = hypot(q[0]-c[0], q[1]-c[1], q[2]-c[2])-r; if (d < best) { best = d; at = b; } } } return at; }
  rest(p){ return this.pose ? back(this.pose[this.home(p)], p) : p; }      // where this place was when the giant slept
  carry(home, q){ let best = 1e9, v = 0; this.near(home, home, 1.6, (t, e) => { if (e < best) { best = e; v = this.skin.index[t*3]; } }); const o = [0,0,0], { bone, weight } = this.skin; for (let i = 0; i < 4; i++) { const w = weight[v*4+i]/255; if (w) { const r = by(this.pose[bone[v*4+i]], q); o[0] += r[0]*w; o[1] += r[1]*w; o[2] += r[2]*w; } } return o; }   // a spot of the skin, wherever the limbs have taken it
  dist(p){ let m = null, q = p; if (this.pose) { m = this.pose[this.home(p)]; q = back(m, p); } const b = this.breath(q), k = this.deep; let d = this.raw(q[0]-b[0]*k, q[1]-b[1]*k, q[2]-b[2]*k); for (const w of this.waves) d -= this.#wave(w, q); return d; }
  normal(p, e = .6){ let m = null, q = p; if (this.pose) { m = this.pose[this.home(p)]; q = back(m, p); } const b = this.breath(q), k = this.deep, x = q[0]-b[0]*k, y = q[1]-b[1]*k, z = q[2]-b[2]*k, n = unit([this.raw(x+e,y,z)-this.raw(x-e,y,z), this.raw(x,y+e,z)-this.raw(x,y-e,z), this.raw(x,y,z+e)-this.raw(x,y,z-e)]); return m ? turn(m, n) : n; }
  onto(p, off = 0, times = 5){ for (let i = 0; i < times; i++) p = add(p, this.normal(p, 1), (off-this.dist(p))*.9); return p; }   // the nearest spot on the skin
  drift(p){ return mul(this.breath(p), this.deepV); }                   // how fast the skin itself moves there
  // ---- a twitch: a ring that runs out from where it tickled
  #wave(w, p){ const t = this.time-w.t, r = hypot(p[0]-w.p[0], p[1]-w.p[1], p[2]-w.p[2])-GIANT.twitchSpeed*t; return w.power*exp(-r*r/(GIANT.twitchWide*GIANT.twitchWide))*exp(-t*2.6)*min(1, t*14); }
  twitch(p, power){ this.waves.push({ p:this.rest(p), t:this.time, power }); if (this.waves.length > 4) this.waves.shift(); }
  step(dt){ this.time += dt; while (this.waves.length && this.time-this.waves[0].t > 2.2) this.waves.shift(); }
  // ---- washing: every triangle under a stroke from a to b becomes clean. Gives back how much was new (m2, roughly).
  near(a, b, r, f){ const R = r+.6, lo = [0,1,2].map(i => min(a[i], b[i])-R), hi = [0,1,2].map(i => max(a[i], b[i])+R), d = sub(b, a), l2 = dot(d, d) || 1e-9; for (let k = floor(lo[2]/2); k <= floor(hi[2]/2); k++) for (let j = floor(lo[1]/2); j <= floor(hi[1]/2); j++) for (let i = floor(lo[0]/2); i <= floor(hi[0]/2); i++) { const L = this.cells.get((i+64)+128*((j+64)+128*(k+64))); if (L) for (const t of L) { const x = this.mid[t*3]-a[0], y = this.mid[t*3+1]-a[1], z = this.mid[t*3+2]-a[2], s = clamp((x*d[0]+y*d[1]+z*d[2])/l2), e = hypot(x-d[0]*s, y-d[1]*s, z-d[2]*s); if (e < R) f(t, e); } } }
  wash(a, b, r, power){ const k = this.deep, A = this.rest(a), B = this.rest(b), ba = this.breath(A), bb = this.breath(B), p = add(A, ba, -k), q = add(B, bb, -k); let fresh = 0; this.near(p, q, r, (t, e) => { if (e < r) { const v = Math.round(255*power*(1-ease(r*.75, r, e)*.6)); if (v > this.clean[t]) { fresh += (v-this.clean[t])/255; this.clean[t] = v; } } }); this.washed += fresh; return fresh*.28; }
  cleanAt(p){ const k = this.deep, q = this.rest(p), s = add(q, this.breath(q), -k); let best = 1e9, c = 0; this.near(s, s, .6, (t, e) => { if (e < best) { best = e; c = this.clean[t]; } }); return c/255; }
}
export async function loadBody(base){ const u = new URL(base, document.baseURI), [info, raw] = await Promise.all([fetch(new URL('giant.json', u)).then(r => r.json()), fetch(new URL('giant.bin', u)).then(r => r.arrayBuffer())]); return new Body(info, raw); }
