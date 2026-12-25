import { gl, buffer } from './gl.js';
export async function loadModels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('models ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n, M = {};
  for (const k in head) { const h = head[k]; M[k] = { v: h.v, n: h.i, p: buffer(new Float32Array(b, base + h.p, h.v * 3)), nor: buffer(new Int8Array(b, base + h.n, h.v * 4)), info: buffer(new Uint8Array(b, base + h.a, h.v * 4)), i: buffer(new Uint16Array(b, base + h.x, h.i), gl.ELEMENT_ARRAY_BUFFER) }; }
  return M;
}
export const base = m => [{ buf: m.p, loc: 0, size: 3 }, { buf: m.nor, loc: 1, size: 3, type: gl.BYTE, norm: true, stride: 4 }, { buf: m.info, loc: 2, size: 4, type: gl.UNSIGNED_BYTE, stride: 4 }];
