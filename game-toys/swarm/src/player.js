// The diver: movement, body, cloak.
import { TUNE } from './tune.js';
import { clamp, lerp, damp, angDiff, noise1, hypot2, TAU, Spring, rnd } from './math.js';
import { PART } from './meshes.js';
import { R, cloth } from './render.js';

export const P = {
  x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, aim: -Math.PI / 2, ax: 0, az: -1, r: 0.42,
  dashing: false, dt: 0, dx: 0, dz: 0, dashed: 0, charges: 3, want: 0, sinceDash: 9, carry: 0,
  safe: 0, hp: 5, dead: false, deadT: 0, firing: 0, wade: 1, speed: 0, step: 0, footfall: 0,
  muzzle: [0, 1.2, 0], lampP: [0, 1.9, 0], lampD: [0, -0.3, -1],
};
const recoil = new Spring(7, 0.42), recoilUp = new Spring(6, 0.38), squash = new Spring(5, 0.4);
export const kickGun = k => { recoil.kick(k * 5.0); recoilUp.kick(k * 2.2); };
export const bounce = k => squash.kick(k);
let obstacles = []; export const setObstacles = o => { obstacles = o; };

export function resetPlayer() {
  Object.assign(P, { x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, dashing: false, charges: TUNE.dash.charges, want: 0, sinceDash: 9, carry: 0, safe: 1.2, hp: TUNE.player.hp, dead: false, deadT: 0, firing: 0, wade: 1 });
  initCloak();
}

export function movePlayer(dt, I) {
  const T = TUNE.move, D = TUNE.dash;
  P.safe = Math.max(0, P.safe - dt); P.sinceDash += dt;
  if (P.charges < D.charges) P.charges = Math.min(D.charges, P.charges + dt / D.recharge);
  let wx = I.mx * I.move, wz = I.mz * I.move; if (P.dead) wx = wz = 0;
  if (P.dashing) {
    const t0 = P.dt / D.time; P.dt += dt; const t1 = Math.min(1, P.dt / D.time);
    const curve = t => 1.32 * t - 0.32 * t * t * t;                       // leaves like a shot, eases a little at the end
    const s = (curve(t1) - curve(t0)) * D.length; P.x += P.dx * s + P.kx * dt; P.z += P.dz * s + P.kz * dt; P.dashed += s;
    P.vx = P.dx * D.length / D.time * 0.5; P.vz = P.dz * D.length / D.time * 0.5;
    if (t1 >= 1) { P.dashing = false; P.sinceDash = 0; P.carry = 1; P.vx = P.dx * D.carry; P.vz = P.dz * D.carry; }
  } else {
    P.carry = Math.max(0, P.carry - dt / D.carryTime);
    const top = lerp(T.speed, T.speedFiring, clamp(P.firing * 3)) * P.wade, wl = hypot2(wx, wz);
    const tau = (wl > 0.05 ? T.accel : T.brake) * (1 + P.carry * 2.2);
    P.vx = damp(P.vx, wx * top, tau, dt); P.vz = damp(P.vz, wz * top, tau, dt);
    P.x += (P.vx + P.kx) * dt; P.z += (P.vz + P.kz) * dt;
  }
  P.kx = damp(P.kx, 0, 0.09, dt); P.kz = damp(P.kz, 0, 0.09, dt); P.firing = Math.max(0, P.firing - dt * 4);
  for (const o of obstacles) { const dx = P.x - o.x, dz = P.z - o.z, r = P.r + o.r * (o.low ? 0.8 : 1), d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) + 1e-4; P.x = o.x + dx / d * r; P.z = o.z + dz / d * r; } }
  const lim = R.sea - 1.8, l = hypot2(P.x, P.z); if (l > lim) { P.x *= lim / l; P.z *= lim / l; }
  P.speed = hypot2(P.vx, P.vz);
}

// ------------------------------------------------------------------ body. Everything below only looks; it never changes the rules.
const SC = 1.16;                                             // a touch larger than life, to be found at a glance
const v3 = (x, y, z) => [x, y, z], add = (a, b, k = 1) => [a[0]+b[0]*k, a[1]+b[1]*k, a[2]+b[2]*k], sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
function put(part, o, X, Y, Z, s = SC) { const m = R.parts[part]; m[0]=X[0]*s;m[1]=X[1]*s;m[2]=X[2]*s;m[3]=0;m[4]=Y[0]*s;m[5]=Y[1]*s;m[6]=Y[2]*s;m[7]=0;m[8]=Z[0]*s;m[9]=Z[1]*s;m[10]=Z[2]*s;m[11]=0;m[12]=o[0];m[13]=o[1];m[14]=o[2];m[15]=1; }
const loc = (o, X, Y, Z, x, y, z) => [o[0]+(X[0]*x+Y[0]*y+Z[0]*z)*SC, o[1]+(X[1]*x+Y[1]*y+Z[1]*z)*SC, o[2]+(X[2]*x+Y[2]*y+Z[2]*z)*SC];
function limb(p1, p2, a, b, l1, l2, pole) {                  // two bones from a to b; returns the end
  l1 *= SC; l2 *= SC; let d = sub(b, a), D = len(d), max = (l1 + l2) * 0.995; if (D > max) { d = d.map(v => v * max / D); D = max; } const u = norm(d), q = (l1*l1 - l2*l2 + D*D) / (2*D), h = Math.sqrt(Math.max(0, l1*l1 - q*q));
  let n = sub(pole, [u[0]*0,0,0]); const k = n[0]*u[0]+n[1]*u[1]+n[2]*u[2]; n = norm([n[0]-u[0]*k, n[1]-u[1]*k, n[2]-u[2]*k]); const m = add(add(a, u, q), n, h), e = add(a, d);
  for (const [pt, s, t] of [[p1, a, m], [p2, m, e]]) { const Y = norm(sub(s, t)), X = norm(cross(Y, n)), Z = cross(X, Y); put(pt, s, X, Y, Z); } return e;
}
let hips = -Math.PI / 2, lx = 0, lz = 0, run = 0, dashPose = 0, bodyY = 0, pvx = 0, pvz = 0, turn = 0, lastAim = 0, back = 1;
export function posePlayer(dt, time) {
  const sp = hypot2(P.vx, P.vz), rel = clamp(sp / TUNE.move.speed, 0, 1.2);
  dashPose = damp(dashPose, P.dashing ? 1 : 0, P.dashing ? 0.02 : 0.07, dt);
  // lean into changes of speed
  const axx = clamp((P.vx - pvx) / Math.max(dt, 1e-3) / 60, -1, 1), azz = clamp((P.vz - pvz) / Math.max(dt, 1e-3) / 60, -1, 1); pvx = P.vx; pvz = P.vz;
  lx = damp(lx, P.vx * 0.020 + axx * 0.16, 0.075, dt); lz = damp(lz, P.vz * 0.020 + azz * 0.16, 0.075, dt);
  // hips follow the feet, chest follows the gun
  if (sp > 0.8) { const mv = Math.atan2(P.vz, P.vx), off = angDiff(P.aim, mv); back = Math.abs(off) > (back < 0 ? 1.55 : 1.85) ? -1 : 1; const want = back < 0 ? mv + Math.PI : mv; hips += angDiff(hips, want) * (1 - Math.exp(-dt / 0.06)); }
  else hips += angDiff(hips, P.aim - 0.25) * (1 - Math.exp(-dt / 0.10));
  const tw = clamp(angDiff(hips, P.aim), -1.5, 1.5); if (Math.abs(angDiff(hips, P.aim)) > 1.5) hips = P.aim - tw;
  turn = damp(turn, angDiff(lastAim, P.aim) / Math.max(dt, 1e-3), 0.05, dt); lastAim = P.aim;

  const prev = run; run += (sp > 0.4 ? 1.25 + sp * 0.285 : 0) * dt * back; if (Math.floor(run * 2) !== Math.floor(prev * 2) && sp > 2 && !P.dashing) P.footfall++;
  const ph = run * TAU, rc = recoil.step(dt), ru = recoilUp.step(dt), sq = squash.step(dt);
  const bob = Math.abs(Math.sin(ph)) * 0.055 * rel, idle = Math.sin(time * 2.1) * 0.012 * (1 - rel);
  let H = 0.94 - 0.06 * rel + bob + idle - dashPose * 0.26 + sq * 0.06; if (P.dead) H = Math.max(0.3, H - P.deadT * 1.6); bodyY = H;
  const hF = [Math.cos(hips), 0, Math.sin(hips)], hX = [hF[2], 0, -hF[0]];                 // X = up x forward
  const O = [P.x, H * SC, P.z];
  const k = dashPose, dF = [P.dx, 0, P.dz];
  const hipU = norm([lx * 0.7 + k * P.dx * 0.5, 1, lz * 0.7 + k * P.dz * 0.5]);
  let Z = norm(sub(hF, hipU.map(v => v * (hF[0]*hipU[0]+hF[2]*hipU[2])))), X = cross(hipU, Z); put(PART.pelvis, O, X, hipU, Z);

  // chest
  const aF = [Math.cos(P.aim), 0, Math.sin(P.aim)], tip = -rc * 0.10;
  const fall = P.dead ? Math.min(1.5, P.deadT * 3.2) : 0; const U = norm([lx * 1.25 + aF[0] * (0.13 + tip + fall) + k * P.dx * 1.15, 1, lz * 1.25 + aF[2] * (0.13 + tip + fall) + k * P.dz * 1.15]);
  const bl = 0.30, cF = [aF[0]*Math.cos(bl)-aF[2]*Math.sin(bl), 0, aF[0]*Math.sin(bl)+aF[2]*Math.cos(bl)]; // bladed stance
  let tZ = norm(sub(cF, U.map(v => v * (cF[0]*U[0]+cF[2]*U[2])))), tX = cross(U, tZ);
  const tO = loc(O, X, hipU, Z, 0, 0.12, 0); put(PART.torso, tO, tX, U, tZ);
  const nO = loc(tO, tX, U, tZ, 0, 0.53, 0.01), hU = norm([U[0]*0.5, U[1], U[2]*0.5]), hZ = norm(sub(aF, hU.map(v => v * (aF[0]*hU[0]+aF[2]*hU[2])))); put(PART.head, nO, cross(hU, hZ), hU, hZ, SC * 1.12);
  P.lampP = loc(nO, cross(hU, hZ), hU, hZ, 0, 0.22, 0.30); const down = -0.42; P.lampD = norm([aF[0], down, aF[2]]);

  // gun: carried low on the right, level, kicked back by every shot
  const gx = -0.17, gy = 0.17 + ru * 0.05, gz = 0.36 - rc * 0.16 - k * 0.08, aX = [aF[2], 0, -aF[0]];
  const gO = [tO[0] + (aX[0]*gx + aF[0]*gz) * SC, tO[1] + gy * SC - k * 0.10, tO[2] + (aX[2]*gx + aF[2]*gz) * SC];
  const gF = norm([aF[0], ru * 0.11 - k * 0.15 + (P.dead ? -0.8 : 0) - 0.02, aF[2]]), gX = norm(cross([0,1,0], gF)), gU = cross(gF, gX); put(PART.gun, gO, gX, gU, gF, SC * 1.14);
  put(PART.barrel, add(gO, gF, -Math.max(0, rc) * 0.16 * SC), gX, gU, gF, SC * 1.14);
  const G = SC * 1.14; P.muzzle = add(add(gO, gF, 1.2 * G), gU, 0);
  // arms
  const sR = loc(tO, tX, U, tZ, -0.29, 0.36, 0), sL = loc(tO, tX, U, tZ, 0.29, 0.36, 0), pole = [0, -1, 0];
  limb(PART.armUR, PART.armLR, sR, add(add(gO, gU, -0.13 * G), gF, -0.14 * G), 0.28, 0.31, add(pole, aX, -0.6)); limb(PART.armUL, PART.armLL, sL, add(add(gO, gU, -0.10 * G), gF, 0.30 * G), 0.28, 0.31, add(pole, aX, 0.5));

  // legs
  const mv = sp > 0.3 ? [P.vx / sp, 0, P.vz / sp] : hF, st = 0.50 * Math.min(1, rel * 1.05);
  for (const s of [0, 1]) {
    const side = s ? 1 : -1, hp = loc(O, X, hipU, Z, side * 0.105, -0.06, 0), q = ph * back + s * Math.PI, c = Math.cos(q), l = Math.sin(q);
    const base = [P.x + hX[0]*side*0.13*SC, 0, P.z + hX[2]*side*0.13*SC], stand = (1 - Math.min(1, rel * 3));
    let f = [base[0] + mv[0]*c*st*SC + hF[0]*side*0.13*stand, (0.115 + Math.max(0, l) * 0.34 * Math.min(1, rel)) * SC, base[2] + mv[2]*c*st*SC + hF[2]*side*0.13*stand];
    if (k > 0.01) { const g = [P.x - dF[0]*(0.35 + s*0.45), (0.2 + s*0.18), P.z - dF[2]*(0.35 + s*0.45)]; f = [lerp(f[0],g[0],k), lerp(f[1],g[1],k), lerp(f[2],g[2],k)]; }
    const an = limb(s ? PART.thighL : PART.thighR, s ? PART.shinL : PART.shinR, hp, f, 0.43, 0.42, hF);
    const pitch = clamp(-l * 0.6 * rel, -0.7, 0.35) - k * 0.8, bF = norm([hF[0], pitch, hF[2]]), bX = norm(cross([0,1,0], bF)); put(s ? PART.bootL : PART.bootR, an, bX, cross(bF, bX), bF);
  }
  updateCloak(dt, time, tO, tX, U, tZ);
}

// ------------------------------------------------------------------ cloak: a small cloth, pinned to the shoulders
const CW = 13, CH = 15, NC = CW * CH, px = new Float32Array(NC*3), pp = new Float32Array(NC*3), nr = new Float32Array(NC*3); let ready = false;
const REST = 0.118 * SC, wAt = r => (0.082 + 0.040 * r / CH) * SC;
export function initCloak() { ready = false; }
function pin(c, tO, X, U, Z) { const a = (c / (CW - 1) - 0.5) * 3.7; return loc(tO, X, U, Z, Math.sin(a) * 0.32, 0.50 - Math.abs(a) * 0.05, -Math.cos(a) * 0.42 + 0.05); }
let acc = 0;
function updateCloak(dt, time, tO, X, U, Z) {
  if (!cloth.v) { cloth.v = new Float32Array(NC * 8); const idx = []; for (let r = 0; r < CH - 1; r++) for (let c = 0; c < CW - 1; c++) { const a = r*CW+c; idx.push(a, a+1, a+CW, a+1, a+CW+1, a+CW); } cloth.i = new Uint16Array(idx); }
  if (!ready) { for (let r = 0; r < CH; r++) for (let c = 0; c < CW; c++) { const q = pin(c, tO, X, U, Z), i = (r*CW+c)*3; px[i] = pp[i] = q[0] - Z[0]*r*0.03; px[i+1] = pp[i+1] = q[1] - r * REST; px[i+2] = pp[i+2] = q[2] - Z[2]*r*0.03; } ready = true; acc = 0; }
  acc = Math.min(acc + dt, 0.05); const h = 1 / 120; let steps = 0; while (acc >= h && steps < 6) { acc -= h; steps++; substep(h, time, tO, X, U, Z); }
  if (!steps) for (let c = 0; c < CW; c++) { const q = pin(c, tO, X, U, Z); px[c*3] = q[0]; px[c*3+1] = q[1]; px[c*3+2] = q[2]; }
  nr.fill(0);
  for (let r = 0; r < CH; r++) for (let c = 0; c < CW; c++) { const i = (r*CW+c)*3, l = (r*CW+Math.max(c-1,0))*3, q = (r*CW+Math.min(c+1,CW-1))*3, u = (Math.max(r-1,0)*CW+c)*3, d = (Math.min(r+1,CH-1)*CW+c)*3; const n = norm(cross([px[q]-px[l],px[q+1]-px[l+1],px[q+2]-px[l+2]],[px[d]-px[u],px[d+1]-px[u+1],px[d+2]-px[u+2]])); const o = (r*CW+c)*8, V = cloth.v; V[o]=px[i];V[o+1]=px[i+1];V[o+2]=px[i+2];V[o+3]=n[0];V[o+4]=n[1];V[o+5]=n[2];V[o+6]=c/(CW-1);V[o+7]=r/(CH-1); }
}
function substep(h, time, tO, X, U, Z) {
  const gx = 1.6 + noise1(time * 0.7, 1) * 1.6, gz = 0.5 + noise1(time * 0.6, 2) * 1.4, g = -9.5 * h * h;
  for (let r = 1; r < CH; r++) for (let c = 0; c < CW; c++) {
    const i = (r*CW+c)*3, fl = r / CH, n = noise1(time * 5.5 + r * 0.45 - c * 0.3, 3) * 3.2 * fl, vx = (px[i]-pp[i])/h, vy = (px[i+1]-pp[i+1])/h, vz = (px[i+2]-pp[i+2])/h;
    // air: the cloth is dragged toward the wind, so running and dashing make it stream
    const dr = 5.2 * h; const ax = (gx + n - vx) * dr * h, ay = (Math.abs(n) * 0.35 - vy) * dr * h * 0.8, az = (gz + n * 0.6 - vz) * dr * h;
    pp[i] = px[i]; pp[i+1] = px[i+1]; pp[i+2] = px[i+2]; px[i] += vx*h*0.997 + ax; px[i+1] += vy*h*0.997 + ay + g; px[i+2] += vz*h*0.997 + az;
  }
  for (let c = 0; c < CW; c++) { const q = pin(c, tO, X, U, Z); px[c*3] = pp[c*3] = q[0]; px[c*3+1] = pp[c*3+1] = q[1]; px[c*3+2] = pp[c*3+2] = q[2]; }
  for (let it = 0; it < 5; it++) {
    for (let r = 0; r < CH; r++) for (let c = 0; c < CW; c++) { const i = r*CW+c; if (r < CH-1) con(i, i+CW, REST, r === 0); if (c < CW-1) con(i, i+1, wAt(r) * 1.12, false, r === 0); if (r < CH-1 && c < CW-1) con(i, i+CW+1, Math.hypot(REST, wAt(r)*1.12), r === 0); if (r < CH-2) con(i, i+2*CW, REST*1.96, r === 0, false, 0.25); }
  }
  // keep it out of the body and off the ground
  const bx = P.x, bz = P.z, br = 0.27 * SC;
  for (let r = 1; r < CH; r++) for (let c = 0; c < CW; c++) { const i = (r*CW+c)*3, t = clamp((px[i+1] - 0.2) / (tO[1] + 0.4)), ox = lerp(bx, tO[0] + U[0]*0.3, t), oz = lerp(bz, tO[2] + U[2]*0.3, t), dx = px[i]-ox, dz = px[i+2]-oz, d = Math.hypot(dx, dz); if (d < br && px[i+1] < tO[1] + 0.55) { const k = br / (d + 1e-4); px[i] = ox + dx*k; px[i+2] = oz + dz*k; } { const qx = tO[0] - Z[0]*0.27*SC, qz = tO[2] - Z[2]*0.27*SC, ex = px[i]-qx, ez = px[i+2]-qz, e = Math.hypot(ex, ez), rr = 0.22*SC; if (e < rr && px[i+1] > tO[1] - 0.05 && px[i+1] < tO[1] + 0.62) { const k = rr / (e + 1e-4); px[i] = qx + ex*k; px[i+2] = qz + ez*k; } } if (px[i+1] < 0.04) { px[i+1] = 0.04; pp[i] = lerp(pp[i], px[i], 0.3); pp[i+2] = lerp(pp[i+2], px[i+2], 0.3); } }
}
function con(a, b, rest, fixA, skip, k = 1) { if (skip) return; a *= 3; b *= 3; const dx = px[b]-px[a], dy = px[b+1]-px[a+1], dz = px[b+2]-px[a+2], d = Math.sqrt(dx*dx+dy*dy+dz*dz) + 1e-6, e = (d - rest) / d * (fixA ? 1 : 0.5) * k; if (!fixA) { px[a] += dx*e; px[a+1] += dy*e; px[a+2] += dz*e; } px[b] -= dx*e; px[b+1] -= dy*e; px[b+2] -= dz*e; }
