// The mountain as numbers: height, snow and things to hit. No picture here. Data from tools/world_bake.py.
// The surface is a smooth curve through the 2 m samples (cubic B-spline), so slope never jumps and an edge can hold. The shader draws the very same curve.
export const BUMP = { chop:.075, wind:.035, tile:256, cell:.25 };   // metres of relief in chopped and wind-blown snow; size of the repeating pattern
const base = new URL('../../assets/world/', import.meta.url);

const inflate = async (blob, at, len) => new Uint8Array(await new Response(new Blob([blob.subarray(at, at + len)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
async function heights(blob, h){ const b = await inflate(blob, h.at, h.len), n = h.w * h.h, a = new Float32Array(n), up = new Int32Array(h.w); let k = 0;
  for (let j = 0; j < h.h; j++) { let left = 0; for (let i = 0; i < h.w; i++, k++) { const z = b[k] | b[n + k] << 8 | b[2*n + k] << 16; left += (z >>> 1) ^ -(z & 1); up[i] += left; a[k] = up[i] * h.unit; } } return { ...h, a }; }
function rand(seed){ return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The repeating relief of chopped (r) and wind-blown (g) snow, in units of -1..1. Same numbers for the skis and for the picture.
function relief(){
  const N = BUMP.tile, r = rand(5), out = [new Float32Array(N*N), new Float32Array(N*N)];
  const wave = (o, nx, nz, amp, fold) => { const g = Float32Array.from({ length:nx*nz }, () => r()*2-1), W = [0,0,0,0], V = [0,0,0,0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i/N*nx, z = j/N*nz + (nz > nx ? .35*Math.sin(i/N*Math.PI*2*3) : 0), ix = Math.floor(x), iz = Math.floor(z); bs(x-ix, W); bs(z-iz, V); let s = 0;
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += V[b]*W[a]*g[((iz+b-1)%nz+nz)%nz*nx + ((ix+a-1)%nx+nx)%nx]; s *= 2.2; o[j*N+i] += amp * (fold ? 1 - 2*Math.sqrt(s*s + .02) : s); } };
  wave(out[0], 20, 20, .62, false); wave(out[0], 37, 37, .34, true); wave(out[1], 9, 26, .7, true); wave(out[1], 21, 50, .3, false); return out;
}
const bs = (t, w) => { const s = 1-t, t2 = t*t; w[0] = s*s*s/6; w[3] = t2*t/6; w[1] = (3*t2*t - 6*t2 + 4)/6; w[2] = 1-w[0]-w[1]-w[3]; }, bd = (t, w) => { const s = 1-t; w[0] = -s*s/2; w[3] = t*t/2; w[1] = (3*t*t - 4*t)/2; w[2] = -w[0]-w[1]-w[3]; };

export async function loadLand(){
  const [head, buf] = await Promise.all([fetch(new URL('mountain.json', base)).then(r => r.json()), fetch(new URL('mountain.bin', base)).then(r => r.arrayBuffer())]), blob = new Uint8Array(buf);
  const [core, ring, mid, wide, horizon, sn, sn2, th] = await Promise.all([...['core','ring','mid','wide','horizon'].map(n => heights(blob, head[n])), ...['snow','snowRing','things'].map(n => inflate(blob, head[n].at, head[n].len))]);
  const unpack = (h, sn) => { const { w:sw, h:sh } = h, n = sw*sh, k4 = new Uint8Array(n*4); for (let c = 0; c < 4; c++) { let k = c*n; for (let j = 0; j < sh; j++) { let v = 0; for (let i = 0; i < sw; i++, k++) { v = v + sn[k] & 255; k4[(j*sw+i)*4+c] = v; } } } return k4; }; core.kinds = unpack(head.snow, sn); ring.kinds = unpack(head.snowRing, sn2);
  const bumps = relief(), W = [0,0,0,0], V = [0,0,0,0], Wd = [0,0,0,0], Vd = [0,0,0,0], R = { y:0, a:0, b:0 };
  function spline(a, w, h, gx, gz, inv){ let ix = Math.floor(gx), iz = Math.floor(gz); ix = ix < 1 ? 1 : ix > w-3 ? w-3 : ix; iz = iz < 1 ? 1 : iz > h-3 ? h-3 : iz; const tx = Math.min(1, Math.max(0, gx-ix)), tz = Math.min(1, Math.max(0, gz-iz)); bs(tx, W); bs(tz, V); bd(tx, Wd); bd(tz, Vd); let y = 0, dx = 0, dz = 0;
    for (let j = 0; j < 4; j++) { const k = (iz+j-1)*w + ix-1, p = a[k], q = a[k+1], r = a[k+2], s = a[k+3], l = p*W[0]+q*W[1]+r*W[2]+s*W[3]; y += V[j]*l; dz += Vd[j]*l; dx += V[j]*(p*Wd[0]+q*Wd[1]+r*Wd[2]+s*Wd[3]); } R.y = y; R.a = dx*inv; R.b = dz*inv; return R; }
  function tile(a, x, z){ const N = BUMP.tile, gx = x/BUMP.cell, gz = z/BUMP.cell, ix = Math.floor(gx), iz = Math.floor(gz), m = N-1; bs(gx-ix, W); bs(gz-iz, V); bd(gx-ix, Wd); bd(gz-iz, Vd); let y = 0, dx = 0, dz = 0;
    for (let j = 0; j < 4; j++) { const k = (iz+j-1 & m)*N, p = a[k + (ix-1 & m)], q = a[k + (ix & m)], r = a[k + (ix+1 & m)], s = a[k + (ix+2 & m)], l = p*W[0]+q*W[1]+r*W[2]+s*W[3]; y += V[j]*l; dz += Vd[j]*l; dx += V[j]*(p*Wd[0]+q*Wd[1]+r*Wd[2]+s*Wd[3]); } R.y = y; R.a = dx/BUMP.cell; R.b = dz/BUMP.cell; return R; }
  // the finely measured part, and the ring round it: everything gravity can take you to. Which sheet a place lies on
  const inside = (g, x, z) => { const r = g.rect; return x >= r[0] && z >= r[1] && x <= r[0]+r[2] && z <= r[1]+r[3]; }, sheet = (x, z) => inside(core, x, z) ? core : inside(ring, x, z) ? ring : null, on = (g, x, z) => spline(g.a, g.w, g.h, (x-g.x0)/g.step, (z-g.z0)/g.step, 1/g.step);
  const far = (x, z) => { const g = x > mid.x0+20 && z > mid.z0+20 && x < mid.x0+(mid.w-4)*mid.step && z < mid.z0+(mid.h-4)*mid.step ? mid : wide; return spline(g.a, g.w, g.h, (x-g.x0)/g.step, (z-g.z0)/g.step, 1/g.step); };
  const K = [0,0,0,0]; function kindAt(g, x, z){ const sw = g.w, kinds = g.kinds, gx = Math.min(sw-1.001, Math.max(0, (x-g.x0)/g.step)), gz = Math.min(g.h-1.001, Math.max(0, (z-g.z0)/g.step)), ix = gx|0, iz = gz|0, fx = gx-ix, fz = gz-iz, k = (iz*sw+ix)*4, a = (1-fx)*(1-fz)/255, b = fx*(1-fz)/255, c = (1-fx)*fz/255, d = fx*fz/255, s4 = sw*4;
    for (let i = 0; i < 4; i++) K[i] = kinds[k+i]*a + kinds[k+4+i]*b + kinds[k+s4+i]*c + kinds[k+s4+4+i]*d; return K; }
  const out = (y, a, b, o) => { const l = 1/Math.sqrt(a*a+1+b*b); o.y = y; o.nx = -a*l; o.ny = l; o.nz = -b*l; return o; };
  // smooth(x,z): the slope without the small bumps. ground(x,z): what the skis meet. Both take an optional object to fill, to save memory.
  const smooth = (x, z, o = {}) => { const g = sheet(x, z), r = g ? on(g, x, z) : far(x, z); return out(r.y, r.a, r.b, o); };
  const ground = (x, z, o = {}) => { const g = sheet(x, z); if (!g) return smooth(x, z, o); const r = on(g, x, z); let y = r.y, a = r.a, b = r.b; const k = kindAt(g, x, z), c = k[2]*BUMP.chop, w = (k[1] + (1-k[0]-k[1]-k[2])*.35)*BUMP.wind;
    if (c > .001) { const t = tile(bumps[0], x, z); y += t.y*c; a += t.a*c; b += t.b*c; } if (w > .001) { const t = tile(bumps[1], x, z); y += t.y*w; a += t.a*w; b += t.b*w; } return out(y, a, b, o); };
  const snow = (x, z) => { const g = sheet(x, z); if (!g) return { groom:0, ice:0, powder:1, chop:0, depth:.4 }; const k = kindAt(g, x, z), t = Math.max(1, k[0]+k[1]+k[2]), powder = Math.max(0, 1-(k[0]+k[1]+k[2])/t); return { groom:k[0]/t, ice:k[1]/t, chop:k[2]/t, powder, depth:g === core ? k[3] : .38*powder+.004 }; };

  // --- trees, rocks, poles
  const t16 = new Uint16Array(th.buffer), tn = head.things.n, TH = head.things, things = [], names = ['spruce','birch','rock'], CELL = 16, grid = new Map(), add = o => { things.push(o); const k = Math.floor(o.x/CELL)*8192 + Math.floor(o.z/CELL); (grid.get(k) || grid.set(k, []).get(k)).push(o); return o; };
  for (let i = 0; i < tn; i++) { const x = t16[i]*TH.unit + TH.x0, z = t16[tn+i]*TH.unit + TH.z0, h = t16[2*tn+i]/20, kind = names[t16[3*tn+i]]; add({ x, y:smooth(x, z).y, z, h, kind, r:kind === 'spruce' ? .10+h*.017 : kind === 'birch' ? .05+h*.014 : h*.75, soft:kind === 'spruce' ? .35+h*.17 : kind === 'birch' ? .3+h*.13 : 0, id:things.length }); }
  // blocks of ice along the ridge at the edge of the frozen shore
  { const g = ring, q = rand(41); for (let j = 4; j < g.h-4; j++) for (let i = 4; i < g.w-4; i++) { const k = j*g.w+i; if (g.kinds[k*4+1] < 165 || g.a[k] > 7.5 || g.a[k] < 1.3 || q() > .16) continue; const x = g.x0+(i+q()-.5)*g.step, z = g.z0+(j+q()-.5)*g.step, h = .35+1.15*q()*q(); add({ x, y:smooth(x, z).y+h*.12, z, h, kind:'iceblock', r:h*.7, soft:0, id:things.length }); } }
  const line = head.run.line.map(p => ({ x:p[0], z:p[1] })), half = s => { const H = head.run.half; for (let i = 1; i < H.length; i++) if (s <= H[i][0]) { const [a, b] = [H[i-1], H[i]]; return a[1] + (b[1]-a[1])*Math.max(0, (s-a[0])/(b[0]-a[0])); } return H.at(-1)[1]; };
  const along = s => { const f = Math.max(0, Math.min(line.length-1.001, s/head.run.step)), i = f|0, t = f-i, a = line[i], b = line[i+1], l = Math.hypot(b.x-a.x, b.z-a.z); return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, tx:(b.x-a.x)/l, tz:(b.z-a.z)/l, half:half(s) }; };   // place, direction (tx,tz) and half width s metres down the run; right is (-tz, tx)
  for (let s = head.run.start+14; s < head.run.finish; s += 32) for (const e of [-1, 1]) { const p = along(s), o = e*(p.half + 1.2), x = p.x - p.tz*o, z = p.z + p.tx*o; add({ x, y:smooth(x, z).y, z, h:1.7, kind:'pole', side:e, s, r:0, soft:.22, id:things.length }); }
  const put = o => add({ y:smooth(o.x, o.z).y, soft:0, r:0, h:3, id:things.length, ...o });          // for whatever others build: house, mast, cairn, lantern
  const near = (x, z, r) => { const l = [], a = Math.floor((x-r-6)/CELL), b = Math.floor((x+r+6)/CELL), c = Math.floor((z-r-6)/CELL), d = Math.floor((z+r+6)/CELL); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const g = grid.get(i*8192 + j); if (g) for (const o of g) if (Math.hypot(o.x-x, o.z-z) < r + Math.max(o.r, o.soft)) l.push(o); } return l; };
  // Where to stand when the run is over, and look back: eye (x y z), what to look at (tx ty tz), angle of view top to bottom; `rest` = where the skier best stands, inside that picture.
  const eB = along(head.run.finish+88), eR = along(head.run.finish+48), eye = { x:eB.x-eB.tz*5, z:eB.z+eB.tx*5 }, lookback = { ...eye, y:smooth(eye.x, eye.z).y+3.1, tx:-330, ty:418, tz:-92, fov:48, rest:{ x:eR.x+eR.tz*7, z:eR.z-eR.tx*7 } };
  const S = along(head.run.start), F = along(head.run.finish);
  return { ground, smooth, snow, near, put, sheet, sea:-.3, lookback, line:line.slice(Math.ceil(head.run.start/head.run.step)), start:{ x:S.x, z:S.z, yaw:Math.atan2(S.tx, S.tz) }, finish:{ x:F.x, z:F.z, r:F.half + 6 }, run:{ ...head.run, line, along }, things, data:{ core, ring, mid, wide, horizon, bumps } };
}
