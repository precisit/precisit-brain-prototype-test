// The collapse simulation runs on its own thread, so the picture stays smooth however much is falling.
import create from '../sim/wreck.js';
let m, PN = {}, H, H32; const q = []; let ready = false;
const url = new URL('../sim/wreck.wasm', import.meta.url);
(async () => { const wasmBinary = await (await fetch(url)).arrayBuffer(); m = await create({ wasmBinary }); H = m.HEAPF32; H32 = m.HEAP32; m._init(); for (let i = 0; i < m._paramCount(); i++) PN[m.UTF8ToString(m._paramName(i))] = i; ready = true; q.forEach(on); q.length = 0; postMessage({ t: 'ready' }); })();
const stage = () => m._stage() >> 2; let dk = 0;
function on(d) { switch (d.t) {
  case 'params': for (const k in d.p) if (k in PN) m._setParam(PN[k], d.p[k]); break;
  case 'terrain': { const s = stage(); H.set(d.cv, s); for (let i = 0; i < d.ci.length; i++) H[s + d.cv.length + i] = d.ci[i]; m._terrainMesh(d.cv.length / 3, d.ci.length, 0); H.set(d.wv, s); for (let i = 0; i < d.wi.length; i++) H[s + d.wv.length + i] = d.wi[i]; m._terrainMesh(d.wv.length / 3, d.wi.length, 1); m._terrainBox(0, -6, 0, 200, 6, 200, 0); m._basin(d.b[0], d.b[1], d.b[2]); break; }
  case 'spawn': { const s = stage(); H.set(d.P, s); H.set(d.B, s + d.P.length); m._spawnLot(d.lot, d.nP, d.nB, d.SF, d.settle, d.comp || 1, d.topple ?? 1); postMessage({ t: 'spawned', lot: d.lot }); break; }
  case 'sink': m._sinkLot(d.lot, d.speed); break; case 'clear': m._clear(d.lot); break; case 'kick': m._kickBall(...d.v); break; case 'ball': m._placeBall(...d.p, ...d.v); break;
  case 'step': { const i = d.i; m._input(i[0], i[1], i[2], i[3], i[4], i[5], i[6], i[7], d.b); const t0 = performance.now(); let n = 0; const n0 = m._step(d.dt); n = n0; const ms = performance.now() - t0; const a = m._outIdx() >> 2, x = m._outXf() >> 2, b = m._outBall() >> 2, r = m._outRope() >> 2, l = m._outLots() >> 2, e = m._outEvents() >> 2, ne = m._eventCount(), nd = m._deadCount(), dd = m._outDead() >> 2; const o = { t: 'state', k: d.k, n, idx: H32.slice(a, a + n), xf: H.slice(x, x + n * 8), ball: H.slice(b, b + 32), rope: H.slice(r, r + 128), lots: H.slice(l, l + 96), ev: H.slice(e, e + ne * 10), dead: H32.slice(dd, dd + nd), ms, tm: H.slice(m._timings() >> 2, (m._timings() >> 2) + 8) }; const tr = [o.idx.buffer, o.xf.buffer, o.ev.buffer]; if (++dk % 2 == 0) { const u = m._outDust() >> 2; o.dust = H.slice(u, u + 96 * 96 * 4); o.dustOn = m._dustActive(); tr.push(o.dust.buffer); } postMessage(o, tr); break; }
} }
onmessage = e => ready ? on(e.data) : q.push(e.data);
