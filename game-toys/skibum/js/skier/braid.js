// The braid: five links on a string, pulled by weight, wind and every turn of the head.
import * as T from 'three';
import { BRAID as K } from './tuning.js';
const V = () => new T.Vector3(), a = V(), b = V(), c = V(), off = V(), hd = V(), nk = V(), bk = V(), m = new T.Matrix4(), { hypot, sin, min, max } = Math;
export class Braid {
  constructor(poser){ this.P = poser; this.n = 5; this.len = poser.rig.braidLen; this.root = V().fromArray(poser.rig.braid); this.x = Array.from({ length:6 }, V); this.o = Array.from({ length:6 }, V); this.fresh = true; this.t = 0; this.q = Array.from({ length:5 }, () => new T.Quaternion()); this.p = Array.from({ length:5 }, V); }
  reset(){ this.fresh = true; }
  frame(dt, s){ const { P, x, o, n } = this, len = this.len * P.size * (this.long ?? 1), down = a.set(0, -1, 0); P.toWorld(b.copy(this.root).applyQuaternion(P.q.head).add(P.p.head), x[0]);
    if (this.fresh) { for (let i = 1; i <= n; i++) { x[i].copy(x[i-1]).addScaledVector(down, len); } o.forEach((p, i) => p.copy(x[i])); this.fresh = false; this.was = x[0].clone(); return this.#frames(); }
    const steps = dt > 0 ? max(1, Math.round(dt * 240)) : 0, h = dt / (steps || 1), sp = hypot(s.vx, s.vy, s.vz), root = x[0].clone(), from = this.was; const far = root.distanceTo(from), gone = steps ? far > hypot(s.vx, s.vy, s.vz) * dt * 1.6 + .6 : far > 1e-4; if (gone) { a.subVectors(root, from); for (let i = 0; i <= n; i++) { x[i].add(a); o[i].add(a); } from.copy(root); }   // not seen for a while: carried along, not dragged
    const head = P.toWorld(V().copy(P.p.head).add(V().set(0, .045, 0).applyQuaternion(P.q.head)), V()), neck = P.toWorld(P.p.neck, V()), back = P.toWorld(P.p.spine2, V()), bz = V().set(0, 0, -1).applyQuaternion(P.q.chest).applyQuaternion(P.basis);
    // the head and the back go along in the same small steps, or they would run into the braid from behind when pictures come slowly
    for (let k = 1; k <= steps; k++) { this.t += h; x[0].lerpVectors(from, root, k / steps); off.subVectors(x[0], root); hd.copy(head).add(off); nk.copy(neck).add(off); bk.copy(back).add(off); for (let i = 1; i <= n; i++) { const p = x[i], q = o[i]; let vx = (p.x - q.x) / h, vy = (p.y - q.y) / h, vz = (p.z - q.z) / h; q.copy(p); const w = hypot(vx, vy, vz), d = min(.5 / h, K.drag * w + K.damp), gust = K.flap * sp * sp * .01; const ts = this.t;
        p.x += (vx + (-vx * d + gust * sin(ts * 23 + i * 1.7)) * h) * h; p.y += (vy + (-9.81 - vy * d + gust * .7 * sin(ts * 31 + i * 1.3)) * h) * h; p.z += (vz + (-vz * d + gust * sin(ts * 19 + i * 2.1)) * h) * h; }
      
      for (let it = 0; it < 6; it++) for (let i = 1; i <= n; i++) { a.subVectors(x[i], x[i-1]); const d = a.length() || 1e-6, f = (d - len) / d; if (i === 1) x[1].addScaledVector(a, -f); else { x[i].addScaledVector(a, -f * .5); x[i-1].addScaledVector(a, f * .5); }
        if (i > 1) { a.subVectors(x[i], x[i-2]); const d2 = a.length() || 1e-6, lo = len * 1.72; if (d2 < lo) { const f2 = (d2 - lo) / d2 * K.stiff; x[i].addScaledVector(a, -f2); } }
        this.#out(x[i], hd, .155); b.copy(nk).addScaledVector(bz, .035); c.copy(bk).addScaledVector(bz, .010); this.#rod(x[i], b, c, .165); }
      for (let i = 1; i <= n; i++) { a.subVectors(x[i], x[i-1]); c.copy(x[i-1]).addScaledVector(a, len / (a.length() || 1e-6)); o[i].add(c).sub(x[i]); x[i].copy(c); } }          // hair doesn't stretch, and being set right gives it no push
    this.was.copy(root); x[0].copy(root); this.#frames(); }
  #out(p, c0, r){ const dx = p.x - c0.x, dy = p.y - c0.y, dz = p.z - c0.z, d = hypot(dx, dy, dz); if (d < r && d > 1e-5) { const k = r / d; p.set(c0.x + dx * k, c0.y + dy * k, c0.z + dz * k); } }
  #rod(p, u, v, r){ const wx = v.x - u.x, wy = v.y - u.y, wz = v.z - u.z, t = max(0, min(1, ((p.x-u.x)*wx + (p.y-u.y)*wy + (p.z-u.z)*wz) / (wx*wx + wy*wy + wz*wz))); this.#out(p, { x:u.x + wx*t, y:u.y + wy*t, z:u.z + wz*t }, r); }
  #frames(){ const { P, x } = this, inv = new T.Quaternion().copy(P.basis).invert(), left = V().set(1, 0, 0).applyQuaternion(P.q.head); for (let i = 0; i < 5; i++) { a.subVectors(x[i], x[i+1]).applyQuaternion(inv).normalize(); b.copy(left).addScaledVector(a, -left.dot(a)).normalize(); c.crossVectors(b, a); this.q[i].setFromRotationMatrix(m.makeBasis(b, a, c)); this.p[i].subVectors(x[i], P.at).applyQuaternion(inv).multiplyScalar(1 / P.size); } }
}
