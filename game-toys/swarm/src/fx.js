// Drops, dust, sparks, fire, broken bodies, marks on the ground, lights that flash and fade.
import { particles, flats, splats, rib, corpses, R, STAIN_HALF } from './render.js';
import { rnd, clamp, lerp, TAU } from './math.js';

export const DROP = 0, SPARK = 1, DUST = 2, FIRE = 3, GLOW = 4, STAR = 5;
const N = 8000, f = () => new Float32Array(N);
const X=f(),Y=f(),Z=f(),VX=f(),VY=f(),VZ=f(),AGE=f(),LIFE=f(),SZ=f(),GROW=f(),DRAG=f(),GRAV=f(),CR=f(),CG=f(),CB=f(),CA=f(),ROT=f(); const KIND = new Uint8Array(N);
let n = 0;
const DEF = [ // drag, gravity, growth
  [0.25, 19, 0], [2.2, 9, -0.6], [2.1, -0.35, 1.5], [3.2, -2.2, 1.5], [0, 0, 0], [0, 0, 0.4] ];
export function emit(k, x, y, z, vx, vy, vz, size, life, r, g, b, a = 1) {
  if (n >= N) return; const i = n++; X[i]=x;Y[i]=y;Z[i]=z;VX[i]=vx;VY[i]=vy;VZ[i]=vz;AGE[i]=0;LIFE[i]=life;SZ[i]=size;KIND[i]=k;CR[i]=r;CG[i]=g;CB[i]=b;CA[i]=a;ROT[i]=Math.random()*TAU; const d=DEF[k]; DRAG[i]=d[0];GRAV[i]=d[1];GROW[i]=d[2];
}
export function splat(x, z, hx, hz, rot, shape, r, g, b, a) { if (Math.abs(x) < STAIN_HALF && Math.abs(z) < STAIN_HALF) splats.push(x, z, hx, hz, rot, Math.random(), shape, 0, r, g, b, a); }

const wind = [1.1, 0.35];
export function updateParticles(dt) {
  particles.n = 0;
  for (let i = 0; i < n;) {
    AGE[i] += dt;
    if (AGE[i] >= LIFE[i]) { kill(i); continue; }
    const k = KIND[i], e = Math.exp(-DRAG[i] * dt); VX[i]*=e; VZ[i]*=e; VY[i]=VY[i]*e-GRAV[i]*dt; if (k === DUST) { VX[i]+=wind[0]*dt*1.6; VZ[i]+=wind[1]*dt*1.6; }
    X[i]+=VX[i]*dt; Y[i]+=VY[i]*dt; Z[i]+=VZ[i]*dt;
    if (Y[i] < 0.02) {
      if (k === DROP && CB[i] > 0.3) { kill(i); continue; }                      // clear water leaves nothing
      if (k === DROP) { const s = SZ[i] * rnd(3.4, 7), v = Math.hypot(VX[i], VZ[i]); splat(X[i], Z[i], s * (1 + v * 0.10), s, Math.atan2(VZ[i], VX[i]), 0, 0.85, 0, 0, 0.1); kill(i); continue; }
      if (k === SPARK) { Y[i] = 0.02; VY[i] *= -0.45; VX[i]*=0.7; VZ[i]*=0.7; } else if (k === DUST || k === FIRE) { Y[i] = 0.02; VY[i] = Math.abs(VY[i]) * 0.2; }
    }
    const t = AGE[i] / LIFE[i], s = SZ[i] * (GROW[i] >= 0 ? 1 + GROW[i] * (1 - (1 - t) * (1 - t)) : 1 + GROW[i] * t); let a = CA[i], p = t * 0.999;
    if (k === DUST) a *= (1 - t) * Math.min(1, t * 9); else if (k === SPARK) a *= 1 - t * t; else if (k === GLOW || k === STAR) a *= (1 - t) * (1 - t); else if (k === FIRE) a *= t > 0.6 ? (1 - t) / 0.4 : 1;
    if (k === DUST || k === FIRE || k >= GLOW) particles.push(X[i], Y[i], Z[i], s, ROT[i] + t * 0.8 * (ROT[i] > 3.14 ? 1 : -1), ROT[i], 0, k + p, CR[i], CG[i], CB[i], a);
    else particles.push(X[i], Y[i], Z[i], s, VX[i], VY[i], VZ[i], k + p, CR[i], CG[i], CB[i], a);
    i++;
  }
}
function kill(i) { n--; if (i === n) return; for (const A of ALL) A[i] = A[n]; }
const ALL = [X,Y,Z,VX,VY,VZ,AGE,LIFE,SZ,GROW,DRAG,GRAV,CR,CG,CB,CA,ROT,KIND];
export const particleCount = () => n;

// ------------------------------------------------------------------ broken bodies
const CN = 1400, c = () => new Float32Array(CN);
const cx=c(),cy=c(),cz=c(),cvx=c(),cvy=c(),cvz=c(),cfx=c(),cfy=c(),cfz=c(),cux=c(),cuy=c(),cuz=c(),cw=c(),cax=c(),caz=c(),csz=c(),cage=c(),clife=c(),ccut=c(),cseed=c(),cglow=c(),crest=c();
const CALL=[cx,cy,cz,cvx,cvy,cvz,cfx,cfy,cfz,cux,cuy,cuz,cw,cax,caz,csz,cage,clife,ccut,cseed,cglow,crest]; let cnN = 0;
export function corpse(x, y, z, vx, vy, vz, fx, fy, fz, size, cut, spin, life) {
  let i = cnN; if (cnN >= CN) i = (Math.random() * CN) | 0; else cnN++;
  cx[i]=x;cy[i]=y;cz[i]=z;cvx[i]=vx;cvy[i]=vy;cvz[i]=vz;cfx[i]=fx;cfy[i]=fy;cfz[i]=fz; cux[i]=0;cuy[i]=1;cuz[i]=0; cw[i]=spin; const l=Math.hypot(vx,vz)+0.01; cax[i]=vz/l+rnd(-.5,.5); caz[i]=-vx/l+rnd(-.5,.5); const q=Math.hypot(cax[i],caz[i])||1; cax[i]/=q; caz[i]/=q;
  csz[i]=size;cage[i]=0;clife[i]=life;ccut[i]=cut;cseed[i]=Math.random();cglow[i]=1;crest[i]=0;
}
export function updateCorpses(dt) {
  const D = corpses.data;
  for (let i = 0; i < cnN;) {
    cage[i] += dt; if (cage[i] > clife[i]) { cnN--; if (i !== cnN) for (const A of CALL) A[i] = A[cnN]; continue; }
    if (!crest[i]) {
      cvy[i] -= 21 * dt; cx[i] += cvx[i] * dt; cy[i] += cvy[i] * dt; cz[i] += cvz[i] * dt;
      const a = cw[i] * dt, C = Math.cos(a), S = Math.sin(a), ax = cax[i], az = caz[i];
      for (let q = 0; q < 2; q++) { const A = q ? cux : cfx, B = q ? cuy : cfy, E = q ? cuz : cfz, x = A[i], y = B[i], z = E[i], d = (ax * x + az * z) * (1 - C); A[i] = x*C - az*y*S + ax*d; B[i] = y*C + (az*x - ax*z)*S; E[i] = z*C + ax*y*S + az*d; }
      if (cy[i] < 0.1 && cvy[i] < 0) { if (cvy[i] < -3.5) { cvy[i] *= -0.32; cvx[i] *= 0.55; cvz[i] *= 0.55; cw[i] *= -0.5; } else { crest[i] = 1; cy[i] = 0.04; } }
    }
    cglow[i] *= Math.exp(-dt * 1.7);
    const left = clife[i] - cage[i], k = clamp(left / 0.7), o = i * 16;
    D[o]=cx[i];D[o+1]=cy[i]-(1-k)*0.4*csz[i];D[o+2]=cz[i];D[o+3]=csz[i]*(0.55+0.45*k);D[o+4]=cfx[i];D[o+5]=cfy[i];D[o+6]=cfz[i];D[o+7]=cseed[i]*6; D[o+8]=cux[i];D[o+9]=cuy[i];D[o+10]=cuz[i];D[o+11]=cglow[i];D[o+12]=0;D[o+13]=0;D[o+14]=ccut[i];D[o+15]=cseed[i];
    i++;
  }
  corpses.n = cnN;
}

// ------------------------------------------------------------------ flashes of light, rings
const lights = [];
export function flashLight(x, y, z, r, cr, cg, cb, life) { lights.push({ x, y, z, r, cr, cg, cb, t: 0, T: life }); if (lights.length > 40) lights.shift(); }
const rings = [];
export function ring(x, z, r0, r1, life, cr, cg, cb, a = 1, w = 0.28, y = 0.06) { rings.push({ x, z, r0, r1, t: 0, T: life, cr, cg, cb, a, w, y }); if (rings.length > 60) rings.shift(); }
export function updateFlashes(dt) {
  for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.t += dt; if (l.t >= l.T) { lights.splice(i, 1); continue; } const k = Math.pow(1 - l.t / l.T, 1.6); R.lights.push({ x: l.x, y: l.y, z: l.z, r: l.r, cr: l.cr * k, cg: l.cg * k, cb: l.cb * k }); }
  for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt; if (q.t >= q.T) { rings.splice(i, 1); continue; } const t = q.t / q.T, e = 1 - Math.pow(1 - t, 3); flats.push(q.x, q.y, q.z, lerp(q.r0, q.r1, e), 0, 0, q.w * (1 - t * 0.6), 0, q.cr, q.cg, q.cb, q.a * (1 - t) * (1 - t)); }
}
export function clearFx() { n = 0; cnN = 0; lights.length = 0; rings.length = 0; }

// ------------------------------------------------------------------ glowing ribbons that face the lens
export function ribbon(pts, width, r, g, b, a0, a1) {      // pts: flat array x,y,z ; width number or fn(t)
  const D = rib.data, m = pts.length / 3; if (m < 2) return; const cam = R.cam; let px0 = 0, py0 = 0, pz0 = 0, px1 = 0, py1 = 0, pz1 = 0, pa = 0, has = false;
  for (let i = 0; i < m; i++) {
    const x = pts[i*3], y = pts[i*3+1], z = pts[i*3+2], j = Math.min(i + 1, m - 1), k = Math.max(i - 1, 0);
    const tx = pts[j*3]-pts[k*3], ty = pts[j*3+1]-pts[k*3+1], tz = pts[j*3+2]-pts[k*3+2], ex = cam[0]-x, ey = cam[1]-y, ez = cam[2]-z;
    let sx = ty*ez-tz*ey, sy = tz*ex-tx*ez, sz = tx*ey-ty*ex; const l = Math.hypot(sx,sy,sz)||1, t = i/(m-1), w = (typeof width === 'function' ? width(t) : width)/l; sx*=w; sy*=w; sz*=w; const a = lerp(a0, a1, t);
    if (has && rib.n + 6 <= 6000) { const o = rib.n * 8; const put = (q, X, Y, Z, u, A) => { D[o+q*8]=X;D[o+q*8+1]=Y;D[o+q*8+2]=Z;D[o+q*8+3]=u;D[o+q*8+4]=r;D[o+q*8+5]=g;D[o+q*8+6]=b;D[o+q*8+7]=A; };
      put(0,px0,py0,pz0,-1,pa); put(1,px1,py1,pz1,1,pa); put(2,x-sx,y-sy,z-sz,-1,a); put(3,px1,py1,pz1,1,pa); put(4,x+sx,y+sy,z+sz,1,a); put(5,x-sx,y-sy,z-sz,-1,a); rib.n += 6; }
    px0=x-sx;py0=y-sy;pz0=z-sz;px1=x+sx;py1=y+sy;pz1=z+sz;pa=a;has=true;
  }
}

export const crack = (x, z, r, a = 0.9) => splat(x, z, r, r, rnd(TAU), 4, 0, a, 0, 0.3);
// ------------------------------------------------------------------ recipes
export function dustPuff(x, z, num, speed, size, a = 0.5, dx = 0, dz = 0) { for (let i = 0; i < num; i++) { const t = Math.random() * TAU, s = speed * rnd(0.3, 1); emit(DUST, x + Math.cos(t) * 0.2, rnd(0.05, 0.35), z + Math.sin(t) * 0.2, Math.cos(t) * s + dx * rnd(0.5, 1), rnd(0.2, 1.3), Math.sin(t) * s + dz * rnd(0.5, 1), size * rnd(0.6, 1.3), rnd(0.5, 1.25), 0.62, 0.57, 0.52, a * rnd(0.2, 0.42)); } }
export function sparks(x, y, z, num, speed, r, g, b, dx = 0, dy = 0, dz = 0, life = 0.4) { for (let i = 0; i < num; i++) { const t = Math.random() * TAU, u = rnd(-0.2, 1), s = speed * rnd(0.3, 1), c = Math.sqrt(1 - u * u * 0.8); emit(SPARK, x, y, z, Math.cos(t) * c * s + dx * rnd(0.5, 1.1), u * s + dy, Math.sin(t) * c * s + dz * rnd(0.5, 1.1), rnd(0.02, 0.055), life * rnd(0.5, 1.2), r, g, b, 1); } }
export function ink(x, y, z, num, dx, dy, dz, speed, big = 1) { for (let i = 0; i < num; i++) { const t = Math.random() * TAU, s = speed * rnd(0.15, 1), k = rnd(0.25, 1); emit(DROP, x, y, z, dx * k + Math.cos(t) * s, dy * k + rnd(0.2, 1) * speed * 0.9, dz * k + Math.sin(t) * s, rnd(0.018, 0.06) * big, 2, 0.022, 0.02, 0.12, 1); } }
