// What the dash leaves behind: a burning line on the stones. One rule: an end that is held, by a wall, a burning lamp or another line, stays; a loose end burns away like a fuse.
// So from wall to wall it closes a street, and in the open it is gone in a breath. Lean on it hard enough and a knot gives way: then there are two loose ends, and the hole grows.
import { TUNE } from './tune.js';
export const KNOTS = 420;
export function makeLines(ground) {
  const T = TUNE.line, f = () => new Float32Array(KNOTS), K = { x: f(), z: f(), nx: f(), nz: f(), life: f(), age: f(), power: f(), fuse: f(), lean: f(), held: f(), tie: f(), prev: new Int16Array(KNOTS).fill(-1), next: new Int16Array(KNOTS).fill(-1), on: new Uint8Array(KNOTS), snapped: new Uint8Array(KNOTS), id: new Int32Array(KNOTS), n: 0, live: 0 };
  let free = 0, ids = 1, tail = -1, since = 9;
  const drop = i => { const p = K.prev[i], n = K.next[i]; if (p >= 0) { K.next[p] = -1; } if (n >= 0) { K.prev[n] = -1; } K.on[i] = 0; K.prev[i] = K.next[i] = -1; if (i === tail) tail = -1; };
  const add = (x, z, power) => { let i = free; for (let k = 0; k < KNOTS && K.on[i]; k++) i = (i + 1) % KNOTS; if (K.on[i]) { drop(i); } free = (i + 1) % KNOTS; K.x[i] = x; K.z[i] = z; K.life[i] = 1 + power * T.pressHold; K.power[i] = power; K.age[i] = 0; K.fuse[i] = 0; K.lean[i] = 0; K.held[i] = 0; K.tie[i] = 0; K.on[i] = 1; K.snapped[i] = 0; K.id[i] = ids; K.prev[i] = K.next[i] = -1; K.nx[i] = 0; K.nz[i] = 1; if (i >= K.n) K.n = i + 1; return i; };
  const link = (a, b) => { K.next[a] = b; K.prev[b] = a; const dx = K.x[b] - K.x[a], dz = K.z[b] - K.z[a], l = Math.sqrt(dx * dx + dz * dz) || 1; K.nx[b] = -dz / l; K.nz[b] = dx / l; if (K.prev[a] < 0) { K.nx[a] = K.nx[b]; K.nz[a] = K.nz[b]; } };
  const to = (x, z, power) => {                                                    // carry the line on to here, a knot every T.gap
    if (tail < 0) { tail = add(x, z, power); return; }
    for (let k = 0; k < 60; k++) { const dx = x - K.x[tail], dz = z - K.z[tail], d = Math.sqrt(dx * dx + dz * dz); if (d < T.gap) return; const i = add(K.x[tail] + dx / d * T.gap, K.z[tail] + dz / d * T.gap, power); link(tail, i); tail = i; }
  };
  const ahead = (x, z, dx, dz) => { const d = ground.ray(x, z, dx, dz, T.wallHold + 0.2); return d <= T.wallHold && d > 0.1 ? d : 0; };       // a wall close by, straight on
  return {
    K,
    // a line that begins or ends a short way from a wall runs on into it: a dash across a lane closes the lane
    begin(x, z, power, dx, dz) { if (tail >= 0 && since < T.chain && K.on[tail]) { const ex = x - K.x[tail], ez = z - K.z[tail]; if (ex * ex + ez * ez < 9) { to(x, z, power); return; } } ids++; tail = -1; const d = ahead(x, z, -dx, -dz); if (d) to(x - dx * (d + 0.1), z - dz * (d + 0.1), power); to(x, z, power); },
    to(x, z, power) { since = 0; to(x, z, power); },
    end(power, dx, dz) { since = 0; if (tail < 0) return; const x = K.x[tail], z = K.z[tail], d = ahead(x, z, dx, dz), keep = tail; if (d) { to(x + dx * (d + 0.1), z + dz * (d + 0.1), power); if (d > 1.2) tail = keep; } },
    // what a loose end holds on to: 1 = wall or burning lamp; a little less for each line it hangs on through another; 0 = nothing. A tangle in the open that touches no wall burns up
    grip(i, lamps) {
      if (ground.wall(K.x[i], K.z[i]) < 0.62) return 1; for (const l of lamps) if (l.fuel > 0) { const dx = l.x - K.x[i], dz = l.z - K.z[i]; if (dx * dx + dz * dz < T.lampHold * T.lampHold) return 1; }
      let best = 0; for (let j = 0; j < K.n; j++) if (K.on[j] && K.tie[j] - 0.12 > best && j !== i) { const dx = K.x[j] - K.x[i], dz = K.z[j] - K.z[i]; if (dx * dx + dz * dz > T.joinHold * T.joinHold) continue; let q = i, s = 0, own = false; while (s++ < 5 && q >= 0) { q = K.next[q]; if (q === j) own = true; } q = i; s = 0; while (s++ < 5 && q >= 0) { q = K.prev[q]; if (q === j) own = true; } if (!own) best = K.tie[j] - 0.12; }
      return best;
    },
    step(dt, lamps, emit, busy) {
      since += dt; let live = 0;
      for (let i = 0; i < K.n; i++) if (K.on[i]) {
        live++; K.age[i] += dt; const lean = K.lean[i] * T.lean * dt; K.life[i] -= dt / T.hold + lean; K.lean[i] = 0;
        const end = K.prev[i] < 0 || K.next[i] < 0, g = end ? this.grip(i, lamps) : 0; K.tie[i] = Math.max(g, (K.prev[i] >= 0 ? K.tie[K.prev[i]] : 0) - 0.003, (K.next[i] >= 0 ? K.tie[K.next[i]] : 0) - 0.003, 0);
        if (end && !(busy && i === tail)) { K.held[i] = g > 0.05 ? 1 : 0; if (!K.held[i] && K.age[i] > 0.12) { K.fuse[i] += dt * (K.snapped[i] ? T.snapFuse : T.fuse) / T.gap; if (K.fuse[i] >= 1) { const p = K.prev[i], n = K.next[i], s = K.snapped[i]; emit('fuse', K.x[i], K.z[i], K.power[i], 0); drop(i); if (p >= 0) K.snapped[p] = s; if (n >= 0) K.snapped[n] = s; continue; } } } else K.held[i] = 1;
        if (K.life[i] <= 0) { const p = K.prev[i], n = K.next[i]; emit('snap', K.x[i], K.z[i], K.power[i], lean > 0 ? 1 : 0); if (p >= 0) K.snapped[p] = 1; if (n >= 0) K.snapped[n] = 1; drop(i); }
      }
      while (K.n > 0 && !K.on[K.n - 1]) K.n--; K.live = live;
    },
    reset() { K.on.fill(0); K.n = 0; K.live = 0; tail = -1; free = 0; since = 9; },
    arrays: [K.x, K.z, K.life, K.fuse],
  };
}
