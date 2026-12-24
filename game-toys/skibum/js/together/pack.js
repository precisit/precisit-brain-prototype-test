// What goes over the wire: one skier at one moment, in about 60 to 80 bytes. Everything that arrives is checked here; what is not a skier becomes null.
// Whole numbers only, so nothing that arrives can be infinite or not a number.
export const WIRE = 1;                 // raise it when the layout changes: then old and new pages leave each other in peace
export const BASE = 55, EVENT = 5, MOST = 6; // bytes of a skier, bytes per event, most events in one parcel
const KIND = 1, HEAD = WIRE << 4 | KIND;
export const EVENTS = ['edge', 'bite', 'slip', 'pop', 'takeoff', 'land', 'save', 'brush']; // the short ones; start, crash, up, finish and home are read off the skier itself
export const CRASH = ['slide', 'landing', 'tree', 'spruce', 'birch', 'rock', 'pole', 'lantern', 'mast', 'house', 'cairn'];
export const FLAG = { air:1, crash:2, home:4, finished:8, safe:16, slow:32, typing:64, away:128 };
export const MAP = { x:7000, z:7000, speed:75 }; // m, m, m/s   nobody is outside this. The mountain that is skied is 4 by 3 km, but whoever insists can go further

const clamp = (v, a, b) => v > a ? v < b ? v : b : a; // (not a number -> a)
const int = (v, k, a, b) => Math.round(clamp(v * k, a, b)), u8 = (v, k = 255) => int(v, k, 0, 255), i8 = (v, k) => int(v, k, -127, 127), i16 = (v, k) => int(v, k, -32767, 32767);
const PI = Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// o: the moment as smooth.js takes it from the ride. Returns a new Uint8Array.
export function pack(o, events = []){
  const n = Math.min(MOST, events.length), b = new Uint8Array(BASE + n * EVENT), d = new DataView(b.buffer); let p = 0;
  const U8 = v => { b[p++] = v; }, I8 = v => { d.setInt8(p, v); p++; }, U16 = v => { d.setUint16(p, v); p += 2; }, I16 = v => { d.setInt16(p, v); p += 2; }, U24 = v => { d.setUint8(p, v >>> 16); d.setUint16(p + 1, v & 65535); p += 3; };
  U8(HEAD); U16(o.seq & 65535); d.setUint32(p, o.w >>> 0); p += 4; U16(o.lost & 65535); U8(o.run & 255); U8(o.flags & 255);
  U24(int(o.x + 8000, 1000, 0, 16777215)); U24(int(o.z + 8000, 1000, 0, 16777215)); U16(int(o.height, 1000, 0, 65535)); I16(i16(o.vx, 256)); I16(i16(o.vy, 256)); I16(i16(o.vz, 256));
  I16(i16(wrap(o.yaw), 10000)); I8(i8(o.yawRate, 8)); I16(i16(o.phi, 10000)); I8(i8(o.phiRate, 12)); U8(u8(o.leg - .35, 340)); I8(i8(o.legRate, 32)); I8(i8(o.edge, 90)); U8(u8(o.load, 40)); I8(i8(o.turnRate, 25)); U8(u8(o.sink, 400));
  I8(i8(o.fore, 127)); I8(i8(o.roll, 127)); U8(u8(o.press)); U8(u8(o.smear)); U8(u8(o.carve)); U8(u8(o.skid)); U8(u8(o.limit, 127)); U8(u8(o.chatter)); U8(u8(o.save)); U8(u8(o.bend)); U8(u8(o.flow)); U8(u8(o.pushing)); U8(u8(o.air, 50)); U16(int(o.t, 60, 0, 65535));
  if (o.crash) { U8((Math.max(0, CRASH.indexOf(o.crash.kind)) << 1) | (o.crash.side > 0 ? 1 : 0)); U8(u8(o.crash.t, 50)); U8(u8(o.crash.speed, 4)); } else if (o.home) { U8(o.home.side + 1); U8(u8(o.home.t, 10)); U8(o.home.still ? Math.max(1, u8(o.home.still, 10)) : 0); } else { U8(0); U8(0); U8(0); }
  // events: kind and three signs, number, how many steps ago, two amounts
  for (const e of events.slice(-n || events.length)) { const at = EVENTS.indexOf(e.n); U8(at << 4 | (e.side > 0 ? 1 : 0) | (e.side < 0 ? 2 : 0) | (e.mark ? 4 : 0)); U8(e.id & 255); U8(clamp(Math.round(o.w - e.w), 0, 255)); U8(u8(e.a)); U8(u8(e.b, 50)); }
  return b;
}

export function unpack(b){
  if (!(b instanceof Uint8Array) || b.length < BASE || b[0] !== HEAD || (b.length - BASE) % EVENT || (b.length - BASE) / EVENT > MOST) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.length); let p = 1; const U8 = () => b[p++], I8 = () => d.getInt8(p++), U16 = () => { p += 2; return d.getUint16(p - 2); }, I16 = () => { p += 2; return d.getInt16(p - 2); }, U24 = () => { p += 3; return b[p - 3] << 16 | b[p - 2] << 8 | b[p - 1]; };
  const o = { seq:U16() }; o.w = d.getUint32(p); p += 4; o.lost = U16(); o.run = U8(); o.flags = U8(); o.x = U24() / 1000 - 8000; o.z = U24() / 1000 - 8000; o.height = U16() / 1000; o.vx = I16() / 256; o.vy = I16() / 256; o.vz = I16() / 256;
  o.yaw = I16() / 10000; o.yawRate = I8() / 8; o.phi = clamp(I16() / 10000, -1.5, 1.5); o.phiRate = I8() / 12; o.leg = .35 + U8() / 340; o.legRate = I8() / 32; o.edge = I8() / 90; o.load = U8() / 40; o.turnRate = I8() / 25; o.sink = U8() / 400;
  o.fore = I8() / 127; o.roll = I8() / 127; for (const k of ['press', 'smear', 'carve', 'skid']) o[k] = U8() / 255; o.limit = U8() / 127; for (const k of ['chatter', 'save', 'bend', 'flow', 'pushing']) o[k] = U8() / 255; o.air = U8() / 50; o.t = U16() / 60;
  if (Math.abs(o.x) > MAP.x || Math.abs(o.z) > MAP.z || Math.hypot(o.vx, o.vy, o.vz) > MAP.speed || Math.abs(o.yaw) > 3.2) return null;
  const a = U8(), b1 = U8(), c = U8(); o.crash = o.flags & FLAG.crash ? { kind:CRASH[a >> 1] || 'slide', side:a & 1 ? 1 : -1, t:b1 / 50, speed:c / 4 } : null; o.home = !o.crash && o.flags & FLAG.home ? { side:clamp(a - 1, -1, 1), t:b1 / 10, still:c / 10 } : null; if (!(o.flags & FLAG.air)) o.air = 0; else if (!o.air) o.air = .01;
  o.events = []; while (p < b.length) { const h = U8(), n = EVENTS[h >> 4], id = U8(), ago = U8(), a_ = U8() / 255, b_ = U8() / 50; if (n) o.events.push({ n, id, w:o.w - ago, side:h & 1 ? 1 : h & 2 ? -1 : 0, mark:!!(h & 4), a:a_, b:b_ }); }
  return o;
}

// ---- words. Whatever others write is only ever shown as text; this makes it short and tame as well.
export const SAY = { most:80, bytes:480, name:16 }; // characters as people count them, bytes, characters in a name
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null, cut = (s, n) => { if (seg) { let out = '', i = 0; for (const { segment } of seg.segment(s)) { if (i++ >= n) break; out += segment.length > 28 ? '' : segment; } return out; } return [...s].slice(0, n).join(''); };
export function tame(v, most = SAY.most){
  if (typeof v !== 'string') return ''; let s = v.slice(0, 2000);
  s = s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u00ad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\u3164\ufeff\uffa0\ufff0-\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, ''); // no control signs, no turning the reading direction, no broken halves
  s = s.replace(/(\p{Mn}{3})\p{Mn}+/gu, '$1').replace(/\s+/g, ' ').trim(); // no towers of accents
  return cut(s, most).trim();
}
export const enc = o => new TextEncoder().encode(JSON.stringify(o));
export function dec(b, most = 2048){ if (!(b instanceof Uint8Array) || b.length > most) return null; try { const o = JSON.parse(new TextDecoder().decode(b)); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } }

// ---- a run so far, for whoever comes later: one place about every 1.5 to 6 metres, 14 bytes each. Enough to lay the track again.
const LINE = 14, TWO = WIRE << 4 | 2; export const LINEMOST = 4500;
export function packLine(list, run){ const L = list.slice(-LINEMOST), b = new Uint8Array(4 + L.length * LINE), d = new DataView(b.buffer); b[0] = TWO; b[1] = run & 255; d.setUint16(2, L.length); let p = 4, x = 0, z = 0, far = true;
  for (const o of L) { const dx = Math.round((o.x - x) * 1000), dz = Math.round((o.z - z) * 1000); far ||= Math.max(Math.abs(dx), Math.abs(dz)) > 32000; // a place is told as millimetres from the last one, or roughly but by itself after a leap
    if (far) { const X = int(o.x + 8000, 4, 0, 65535), Z = int(o.z + 8000, 4, 0, 65535); d.setUint16(p, X); d.setUint16(p + 2, Z); x = X / 4 - 8000; z = Z / 4 - 8000; } else { d.setInt16(p, dx); d.setInt16(p + 2, dz); x += dx / 1000; z += dz / 1000; }
    d.setInt16(p + 4, i16(wrap(o.yaw), 10000)); d.setInt16(p + 6, i16(wrap(o.go), 10000)); d.setInt8(p + 8, i8(o.edge, 90)); b[p + 9] = u8(o.load, 40); b[p + 10] = u8(o.skid); b[p + 11] = u8(o.sink, 400); b[p + 12] = u8(o.v, 5); b[p + 13] = (o.on ? 1 : 0) | (far ? 2 : 0); p += LINE; far = false; } return b; }
export function unpackLine(b){ if (!(b instanceof Uint8Array) || b.length < 4 || b[0] !== TWO) return null; const d = new DataView(b.buffer, b.byteOffset, b.length), n = d.getUint16(2); if (n > LINEMOST || b.length !== 4 + n * LINE) return null; const list = []; let p = 4, x = 0, z = 0;
  for (let i = 0; i < n; i++, p += LINE) { const f = b[p + 13], far = !!(f & 2) || !i; if (far) { x = d.getUint16(p) / 4 - 8000; z = d.getUint16(p + 2) / 4 - 8000; } else { x += d.getInt16(p) / 1000; z += d.getInt16(p + 2) / 1000; } if (Math.abs(x) > MAP.x || Math.abs(z) > MAP.z) return null;
    list.push({ x, z, yaw:d.getInt16(p + 4) / 10000, go:d.getInt16(p + 6) / 10000, edge:d.getInt8(p + 8) / 90, load:b[p + 9] / 40, skid:b[p + 10] / 255, sink:b[p + 11] / 400, v:b[p + 12] / 5, on:!!(f & 1) && !far }); } return { run:b[1], list }; }
