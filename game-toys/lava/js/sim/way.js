// The way down: from a place always to the lowest ground beside it; a hollow is filled until it runs over its lowest edge. The brook asks it once, the forecast many times.
// It works in small portions, so that no step of the clock is heavy. Net of one metre: k = z * 256 + x
export const WW = 256, WD = 416; const NN = WW * WD, HEAP = 8192, MOST = 24000;
export class Way {
  // height(k): the ground at a metre, in metres. sea(k): is this the end?
  constructor(height, sea) { this.height = height; this.sea = sea; this.seen = new Int32Array(NN); this.hz = new Float64Array(NN); this.hs = new Int32Array(NN); this.heap = new Int32Array(HEAP); this.path = new Int32Array(MOST); this.time = new Float32Array(MOST); this.level = new Float32Array(MOST); this.pool = new Uint8Array(MOST); this.stamp = 0; this.w = null; }
  at(k) { if (this.hs[k] === this.stamp) return this.hz[k]; this.hs[k] = this.stamp; return this.hz[k] = this.height(k); }
  push(k) { const h = this.heap; let i = this.heapN; if (i >= HEAP - 1) return; this.heapN++; const y = this.at(k); while (i > 0) { const p = i - 1 >> 1; if (this.hz[h[p]] <= y) break; h[i] = h[p]; i = p; } h[i] = k; }
  pop() { const h = this.heap, r = h[0], k = h[--this.heapN], y = this.hz[k], n = this.heapN; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.hz[h[c + 1]] < this.hz[h[c]]) c++; if (this.hz[h[c]] >= y) break; h[i] = h[c]; i = c; } h[i] = k; return r; }
  // flow: cubic metres a second (how fast hollows fill), holds: a hollow bigger than this ends the way, speed: metres a second on a middling slope
  begin(x, z, flow, holds, speed) { const k = Math.max(1, Math.min(WD - 3, Math.floor(z))) * WW + Math.max(2, Math.min(WW - 3, Math.floor(x))); this.stamp++; this.heapN = 0; this.seen[k] = this.stamp; this.path[0] = k; this.time[0] = 0; this.level[0] = this.at(k); this.pool[0] = 0; this.w = { k, t: 0, n: 1, flow, holds, speed, pool: 0, level: 0, vol: 0, t0: 0, size: 0, x256: -1 }; this.how = ''; }
  add(k, t, y, pool) { const w = this.w; if (w.n >= MOST) return; this.path[w.n] = k; this.time[w.n] = t; this.level[w.n] = y; this.pool[w.n++] = pool; }
  // walks on, looking at so many places at most. Returns how many it looked at. When it has arrived, how = 'sea' or 'held'
  walk(most) { const w = this.w, { seen, stamp } = this; let looked = 0; if (this.how) return 0;
    while (looked < most) { const k = w.k, x = k & 255, z = k >> 8; if (x < 2 || x > WW - 3 || z < 1 || z > WD - 3 || w.n >= MOST - 4) { this.how = z > WD - 4 ? 'sea' : 'held'; return looked; } if (this.sea(k)) { this.how = 'sea'; return looked; } if (z === 256 && !w.pool) w.x256 = x; looked++;
      if (!w.pool) { let b = -1, y = this.at(k); const y0 = y; for (let q = 0; q < 8; q++) { const j = k + (q === 0 ? WW : q === 1 ? WW + 1 : q === 2 ? WW - 1 : q === 3 ? 1 : q === 4 ? -1 : q === 5 ? -WW : q === 6 ? 1 - WW : -1 - WW); if (seen[j] === stamp) continue; const h = this.at(j), e = q === 1 || q === 2 || q > 5 ? y0 - (y0 - h) * .7071 : h; if (e < y) { y = e; b = j; } } if (b >= 0) { const drop = y0 - y; w.t += 1.2 / (w.speed * Math.max(.4, Math.min(1.8, .4 + drop * 5))); w.k = b; seen[b] = stamp; this.add(b, w.t, this.at(b), 0); continue; } w.pool = 1; w.level = y0; w.vol = 0; w.t0 = w.t; w.size = 1; this.around(k); continue; }
      if (!this.heapN) { this.how = 'held'; return looked; } const j = this.pop(), h = this.at(j); if (h < w.level - .02) { w.t = w.t0 + w.vol / w.flow; w.pool = 0; w.k = j; this.add(j, w.t, h, 0); continue; }
      if (h > w.level) { w.vol += (h - w.level) * w.size; w.level = h; if (w.vol > w.holds) { this.how = 'held'; return looked; } } w.size++; this.add(j, w.t0 + w.vol / w.flow, h, 1); this.around(j); }
    return looked; }
  around(k) { const { seen, stamp } = this, x = k & 255, z = k >> 8; if (x < 2 || x > WW - 3 || z < 2 || z > WD - 3) return; for (let q = 0; q < 4; q++) { const j = k + (q === 0 ? 1 : q === 1 ? -1 : q === 2 ? WW : -WW); if (seen[j] === stamp) continue; seen[j] = stamp; this.push(j); } }
}
