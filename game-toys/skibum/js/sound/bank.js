// Real snow, packed: two mp3 files and where in them each piece lies. Used by sound.js in the browser and by the tools.
// x = a decoded file. Decoders put a little silence in front, not all the same: the tick at the beginning says where to count from.
export function unpack(x, file, head) {
  let at = 0, top = 0; const n = Math.min(x.length, head.tick * 2 - 600); for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > top) { top = a; at = i; } }
  const out = {}; for (const k in file.parts) { const [s, len] = file.parts[k], p = out[k] = new Float32Array(len); for (let i = 0; i < len; i++) p[i] = (x[at + s + i] || 0) * head.gain; } return out;
}
