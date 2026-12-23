// Draws one frame. Everything dynamic arrives in plain arrays filled by the game.
import { gl, Program, buffer, vao, texture, fbo, fullscreen, FS_VS } from './gl.js';
import * as SH from './shaders.js';
import { m4, clamp, lerp } from './math.js';
import { buildMite, buildBrute, buildDiver, buildWorld } from './meshes.js';
import * as S from './swarm.js';

export const STAIN_HALF = 47;
const VEIL = S.MAX + 1400, VEILN = 700, TOTAL = VEIL + VEILN;
const SHADOW = 2048, STAIN = 2048, INST = 16;
export const R = {
  w: 0, h: 0, scale: 1, msaa: 4, world: null,
  VP: m4.ident(), invVP: m4.ident(), view: m4.ident(), proj: m4.ident(), shadowVP: m4.ident(), cam: [0, 20, 20],
  lights: [],                 // {x,y,z,r,cr,cg,cb} strongest eight win
  parts: [], drawn: 0, tris: 0,
};
const P = {}, B = {}, A = {}, T = {}, F = {}, M = {};
const lp = new Float32Array(32), lc = new Float32Array(32);

// dynamic instance lists, 12 floats each
const mkList = (max) => ({ data: new Float32Array(max * 12), n: 0, max, push(a,b,c,d,e,f,g,h,i,j,k,l) { if (this.n >= this.max) return; const o = this.n++ * 12, D = this.data; D[o]=a;D[o+1]=b;D[o+2]=c;D[o+3]=d;D[o+4]=e;D[o+5]=f;D[o+6]=g;D[o+7]=h;D[o+8]=i;D[o+9]=j;D[o+10]=k;D[o+11]=l; } });
export const particles = mkList(9000), flats = mkList(900), splats = mkList(1400);
export const rib = { data: new Float32Array(8 * 6000), n: 0, tri(a) { } };          // triangles: pos3 u  rgb a
export const corpseData = new Float32Array(1400 * INST); export const corpses = { n: 0, data: corpseData };
export const cloth = { v: null, i: null, n: 0, dirty: true };
export const loopFill = { v: new Float32Array(900), n: 0, a: 0 };

export function initRender() {
  P.swarm = new Program('swarm', SH.swarmVS, SH.swarmFS);
  P.veil = new Program('veil', SH.swarmVS, '#define VEIL\n' + SH.swarmFS);
  P.swarmSh = new Program('swarmShadow', SH.swarmShadowVS, SH.nullFS);
  P.solid = new Program('solid', SH.solidVS, SH.solidFS);
  P.solidSh = new Program('solidShadow', SH.solidShadowVS, SH.nullFS);
  P.cloth = new Program('cloth', SH.clothVS, SH.clothFS);
  P.clothSh = new Program('clothShadow', SH.clothShadowVS, SH.nullFS);
  P.ground = new Program('ground', SH.groundVS, '#define SPECMAX 4.\n' + SH.groundFS);
  P.sea = new Program('sea', SH.seaVS, SH.seaFS);
  P.sky = new Program('sky', SH.skyVS, SH.skyFS);
  P.splat = new Program('splat', SH.splatVS, SH.splatFS);
  P.fade = new Program('fade', FS_VS, SH.fadeFS);
  P.part = new Program('part', SH.partVS, SH.partFS);
  P.flat = new Program('flat', SH.flatVS, SH.flatFS);
  P.rib = new Program('rib', SH.ribVS, SH.ribFS);
  P.fill = new Program('fill', SH.fillVS, SH.fillFS);
  P.down = new Program('down', FS_VS, SH.downFS);
  P.up = new Program('up', FS_VS, SH.upFS);
  P.final = new Program('final', FS_VS, SH.finalFS);
  const bSalt = new Program('salt', FS_VS, SH.bakeSaltFS), bMacro = new Program('macro', FS_VS, SH.bakeMacroFS), bHide = new Program('hide', SH.hideVS, SH.hideFS);

  // bodies: one instance buffer, two levels of detail and the big one
  B.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); gl.bufferData(gl.ARRAY_BUFFER, TOTAL * INST * 4, gl.DYNAMIC_DRAW);
  M.instData = new Float32Array(TOTAL * INST);
  const bodyVao = (mesh, first) => { const v = buffer(mesh.v), i = buffer(mesh.i, gl.ELEMENT_ARRAY_BUFFER); const at = [{ buf: v, loc: 0, size: 3, stride: 40 }, { buf: v, loc: 1, size: 3, stride: 40, offset: 12 }, { buf: v, loc: 2, size: 4, stride: 40, offset: 24 }]; for (let k = 0; k < 4; k++) at.push({ buf: B.inst, loc: 4 + k, size: 4, stride: INST * 4, offset: k * 16 + first * INST * 4, div: 1 }); return { vao: vao(at, i), n: mesh.n, first }; };
  // sections of the instance buffer: [0..MAX) near bodies from the front, far bodies from the back; then corpses
  M.mite0 = buildMite(0); M.mite1 = buildMite(1); M.shade = buildMite(2); M.brute = buildBrute();
  A.near = bodyVao(M.mite0, 0); A.mkFar = first => bodyVao(M.mite1, first);
  A.far = bodyVao(M.mite1, 0); A.brute = bodyVao(M.brute, S.MAX - 24); A.corpse = bodyVao(M.mite1, S.MAX); A.veil = bodyVao(M.mite0, VEIL); A.shade = bodyVao(M.shade, 0); A.veilBrute = bodyVao(M.brute, S.MAX - 24);

  const solid = mesh => { const v = buffer(mesh.v), i = buffer(mesh.i, gl.ELEMENT_ARRAY_BUFFER); return { vao: vao([{ buf: v, loc: 0, size: 3, stride: 52 }, { buf: v, loc: 1, size: 3, stride: 52, offset: 12 }, { buf: v, loc: 2, size: 3, stride: 52, offset: 24 }, { buf: v, loc: 3, size: 4, stride: 52, offset: 36 }], i), n: mesh.n }; };
  A.diver = solid(buildDiver()); const world = buildWorld(); R.world = world; A.world = solid(world);

  { const g = []; const N = 24, H = 60; const idx = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) g.push((i / N * 2 - 1) * H, (j / N * 2 - 1) * H); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    A.ground = { vao: vao([{ buf: buffer(new Float32Array(g)), loc: 0, size: 2 }], buffer(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER)), n: idx.length }; }
  { const g = [], idx = [], NA = 160, NR = 44; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) g.push(i / NA * Math.PI * 2, j / NR); for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; idx.push(a, a + 1, a + NA + 1, a + 1, a + NA + 2, a + NA + 1); }
    A.sea = { vao: vao([{ buf: buffer(new Float32Array(g)), loc: 0, size: 2 }], buffer(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER)), n: idx.length }; }

  const listVao = list => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, list.data.byteLength, gl.DYNAMIC_DRAW); list.buf = b; list.vao = vao([0,1,2].map(k => ({ buf: b, loc: k, size: 4, stride: 48, offset: k * 16, div: 1 }))); };
  listVao(particles); listVao(flats); listVao(splats);
  B.rib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.rib); gl.bufferData(gl.ARRAY_BUFFER, rib.data.byteLength, gl.DYNAMIC_DRAW);
  A.rib = vao([{ buf: B.rib, loc: 0, size: 4, stride: 32 }, { buf: B.rib, loc: 1, size: 4, stride: 32, offset: 16 }]);
  B.fill = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.fill); gl.bufferData(gl.ARRAY_BUFFER, loopFill.v.byteLength, gl.DYNAMIC_DRAW); A.fill = vao([{ buf: B.fill, loc: 0, size: 3 }]);

  // baked textures
  const mip = { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT, aniso: 8 };
  T.salt = texture(1024, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mip); T.macro = texture(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mip); T.hide = texture(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mip);
  const bake = (prog, tex, u) => { const f = fbo(tex); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, tex.w, tex.h); prog.use().all(u || {}); fullscreen(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f); };
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  bake(bSalt, T.salt, { uPeriod: 7 }); bake(bMacro, T.macro);
  { const f = fbo(T.macro); gl.bindFramebuffer(gl.FRAMEBUFFER, f); M.macroCPU = new Uint8Array(512 * 512 * 4); gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, M.macroCPU); gl.deleteFramebuffer(f); }       // so feet know what they step in
  { // the far sea is made of the same bodies, seen from above, packed and tiled
    const dz = texture(512, 512, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, { filter: gl.NEAREST }), f = fbo(T.hide, dz); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 512, 512); gl.clearColor(0.5, 0.5, 0, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let n = 0; const D = M.instData; for (let k = 0; k < 190; k++) { const x = (k * 0.618034) % 1, z = (k * 0.754878 + 0.13) % 1, a = Math.sin(k * 12.9) * 1.1; D.set([x, 0.3 * Math.abs(Math.sin(k * 3.3)), z, 0.105, Math.sin(a), 0.1 * Math.sin(k), Math.cos(a), k, 0.1 * Math.sin(k * 5), 1, 0.1 * Math.cos(k * 7), 0, 0, 0, 0, 0], n++ * INST); }
    gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * INST); bHide.use(); gl.bindVertexArray(A.near.vao);
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) { bHide.set('uOff', [ox, oz]); gl.drawElementsInstanced(gl.TRIANGLES, A.near.n, gl.UNSIGNED_SHORT, 0, n); }
    gl.bindTexture(gl.TEXTURE_2D, T.hide); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f); gl.deleteTexture(dz);
  }
  T.stain = texture(STAIN, STAIN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, { min: gl.LINEAR_MIPMAP_LINEAR, aniso: 4 }); gl.generateMipmap(gl.TEXTURE_2D); F.stain = fbo(T.stain); clearStains();
  T.shadow = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, { compare: true }); F.shadow = fbo(null, T.shadow);
  T.field = texture(S.FIELD.G, S.FIELD.G, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, {});
  for (let i = 0; i < 30; i++) R.parts.push(m4.ident());
  M.partData = new Float32Array(30 * 16); M.identData = new Float32Array(30 * 16); for (let i = 0; i < 30; i++) M.identData.set(m4.ident(), i * 16);
}
export function clearStains() { gl.bindFramebuffer(gl.FRAMEBUFFER, F.stain); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
export function warm() { for (const k in P) P[k].ready(); }

export function resize(w, h, msaa) {
  w = Math.max(320, w | 0); h = Math.max(200, h | 0); if (w === R.w && h === R.h && msaa === R.msaaNow) return;
  R.w = w; R.h = h; R.msaaNow = msaa;
  for (const k of ['ms', 'hdr']) if (F[k]) gl.deleteFramebuffer(F[k]); if (B.msC) { gl.deleteRenderbuffer(B.msC); gl.deleteRenderbuffer(B.msD); } if (T.hdr) gl.deleteTexture(T.hdr);
  if (M.bloom) for (const b of M.bloom) { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); }
  B.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, B.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, msaa, gl.RGBA16F, w, h);
  B.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, B.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, msaa, gl.DEPTH_COMPONENT24, w, h);
  F.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, B.msC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, B.msD);
  T.hdr = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, {}); F.hdr = fbo(T.hdr);
  M.bloom = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 6 && bw > 6 && bh > 6; i++) { const t = texture(bw, bh, gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT, {}); M.bloom.push({ t, f: fbo(t), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
}

// ------------------------------------------------------------------ instances
let nearN = 0, farN = 0, bruteN = 0, veilN = 0;
function fillInstances(alpha, camX, camY, camZ, lodDist, pl) {
  const D = M.instData, n = S.sw.n, a = alpha, b = 1 - alpha; nearN = 0; farN = 0; bruteN = 0; veilN = 0; let far = S.MAX - 25; const l2 = lodDist * lodDist;
  let tx = camX - pl[0], ty = camY - pl[1], tz = camZ - pl[2]; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
  const { px, py, pz, ox, oy, oz, fx, fy, fz, ux, uy, uz, size, phase, lit, gold, fear, flash, seed, state, type } = S;
  for (let i = 0; i < n; i++) {
    if (state[i] === S.DEAD) continue;
    const x = ox[i] * b + px[i] * a, y = oy[i] * b + py[i] * a, z = oz[i] * b + pz[i] * a; let o;
    if (type[i] === S.BRUTE) { if (bruteN >= 24) continue; o = (S.MAX - 24 + bruteN++) * INST; }
    else {
      const qx = x - pl[0], qy = y - pl[1], qz = z - pl[2], al = qx * tx + qy * ty + qz * tz, r = 2.2 + al * 0.1;     // on the line of sight to the player?
      if (al > 0.3 && qx * qx + qy * qy + qz * qz - al * al < r * r && veilN < VEILN) o = (VEIL + veilN++) * INST;
      else { const dx = x - camX, dy = y - camY, dz = z - camZ; if (dx * dx + dy * dy + dz * dz < l2) o = nearN++ * INST; else { o = far-- * INST; farN++; } }
    }
    D[o] = x; D[o+1] = y; D[o+2] = z; D[o+3] = size[i]; D[o+4] = fx[i]; D[o+5] = fy[i]; D[o+6] = fz[i]; D[o+7] = phase[i];
    D[o+8] = ux[i]; D[o+9] = uy[i]; D[o+10] = uz[i]; D[o+11] = lit[i]; D[o+12] = Math.max(gold[i], flash[i]); D[o+13] = fear[i]; D[o+14] = 0; D[o+15] = seed[i];
  }
  M.farStart = far + 1;
  gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); const up = (at, n) => { if (n) gl.bufferSubData(gl.ARRAY_BUFFER, at * INST * 4, D, at * INST, n * INST); };
  up(0, nearN); up(M.farStart, farN); up(S.MAX - 24, bruteN); up(VEIL, veilN);
  if (corpses.n) gl.bufferSubData(gl.ARRAY_BUFFER, S.MAX * INST * 4, corpses.data, 0, corpses.n * INST);
}
const drawI = (A_, n) => { if (n) { gl.drawElementsInstanced(gl.TRIANGLES, A_.n, gl.UNSIGNED_SHORT, 0, n); R.tris += A_.n / 3 * n; } };
function drawFrom(A_, start, n) { if (!n) return; gl.bindVertexArray(A_.vao); gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); for (let k = 0; k < 4; k++) gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, INST * 4, start * INST * 4 + k * 16); drawI(A_, n); }
function drawShade() { drawFrom(A.shade, 0, nearN); drawFrom(A.shade, M.farStart, farN); drawFrom(A.shade, VEIL, veilN); drawFrom(A.shade, S.MAX, corpses.n); if (bruteN) { gl.bindVertexArray(A.brute.vao); drawI(A.brute, bruteN); } }
function drawBodies() { gl.bindVertexArray(A.near.vao); drawI(A.near, nearN); drawFrom(A.far, M.farStart, farN); if (corpses.n) { gl.bindVertexArray(A.corpse.vao); drawI(A.corpse, corpses.n); } }
function drawVeil() { if (veilN) { gl.bindVertexArray(A.veil.vao); drawI(A.veil, veilN); } if (bruteN) { gl.bindVertexArray(A.brute.vao); drawI(A.brute, bruteN); } }
const upload = list => { gl.bindBuffer(gl.ARRAY_BUFFER, list.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.data, 0, list.n * 12); };

const LV = m4.ident(), LPm = m4.ident();
let fadeClock = 0, mipClock = 0;

export function render(o) {        // o: everything about this frame (see main.js)
  R.tris = 0;
  // --- sun matrix, snapped to texels so shadows don't swim
  const sd = o.sky.sunDir, rad = o.shadowRadius, f = o.focus;
  m4.look(LV, [sd[0]*90, sd[1]*90, sd[2]*90], [0,0,0], [0,1,0]);
  let lx = LV[0]*f[0]+LV[4]*0+LV[8]*f[2], ly = LV[1]*f[0]+LV[9]*f[2], tx = rad * 2 / SHADOW; lx = Math.round(lx / tx) * tx; ly = Math.round(ly / tx) * tx;
  m4.ortho(LPm, lx - rad, lx + rad, ly - rad, ly + rad, 10, 190); m4.mul(R.shadowVP, LPm, LV);

  // --- lights: strongest first
  const L = R.lights; for (const l of L) l.k = (l.cr + l.cg + l.cb) * l.r / (6 + Math.hypot(l.x - f[0], l.z - f[2])); L.sort((a, b) => b.k - a.k); lp.fill(0); lc.fill(0);
  for (let i = 0; i < Math.min(8, L.length); i++) { const l = L[i]; lp[i*4] = l.x; lp[i*4+1] = l.y; lp[i*4+2] = l.z; lp[i*4+3] = l.r; lc[i*4] = l.cr; lc[i*4+1] = l.cg; lc[i*4+2] = l.cb; }

  gl.bindTexture(gl.TEXTURE_2D, T.field); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.FIELD.G, S.FIELD.G, gl.RGBA, gl.UNSIGNED_BYTE, S.field);
  fillInstances(o.alpha, R.cam[0], R.cam[1], R.cam[2], o.lod, o.cover ? [0, -900, 0] : o.player);
  for (let i = 0; i < R.parts.length; i++) M.partData.set(R.parts[i], i * 16);
  if (cloth.v) { if (!B.cloth) { B.cloth = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.cloth); gl.bufferData(gl.ARRAY_BUFFER, cloth.v.byteLength, gl.DYNAMIC_DRAW); A.cloth = { vao: vao([{ buf: B.cloth, loc: 0, size: 3, stride: 32 }, { buf: B.cloth, loc: 1, size: 3, stride: 32, offset: 12 }, { buf: B.cloth, loc: 2, size: 2, stride: 32, offset: 24 }], buffer(cloth.i, gl.ELEMENT_ARRAY_BUFFER)), n: cloth.i.length }; } gl.bindBuffer(gl.ARRAY_BUFFER, B.cloth); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.v); }

  // --- marks on the ground
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F.stain); gl.viewport(0, 0, STAIN, STAIN);
  fadeClock += o.dt; let touched = false;
  if (fadeClock > 0.1) { const t = fadeClock; fadeClock = 0; gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.SRC_ALPHA); P.fade.use().set('uMul', [Math.exp(-t / 6.5), Math.exp(-t / 14), Math.exp(-t / 0.55), Math.exp(-t / 22)]); fullscreen(); touched = true; }
  if (splats.n) { upload(splats); gl.blendFunc(gl.ONE, gl.ONE); P.splat.use().all({ uStainHalf: STAIN_HALF, uMacro: T.macro }); gl.bindVertexArray(splats.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, splats.n); splats.n = 0; touched = true; }
  if (touched) { gl.bindTexture(gl.TEXTURE_2D, T.stain); gl.generateMipmap(gl.TEXTURE_2D); }
  gl.disable(gl.BLEND);

  // --- shadow
  gl.bindFramebuffer(gl.FRAMEBUFFER, F.shadow); gl.viewport(0, 0, SHADOW, SHADOW); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  P.swarmSh.use().set('uVP', R.shadowVP); drawShade();
  P.solidSh.use().set('uVP', R.shadowVP); P.solidSh.set('uPart', M.identData); gl.bindVertexArray(A.world.vao); gl.drawElements(gl.TRIANGLES, A.world.n, gl.UNSIGNED_INT, 0);
  if (!o.hidePlayer) { P.solidSh.set('uPart', M.partData); gl.bindVertexArray(A.diver.vao); gl.drawElements(gl.TRIANGLES, A.diver.n, gl.UNSIGNED_INT, 0); if (cloth.v) { P.clothSh.use().set('uVP', R.shadowVP); gl.bindVertexArray(A.cloth.vao); gl.drawElements(gl.TRIANGLES, A.cloth.n, gl.UNSIGNED_SHORT, 0); } }
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // --- main
  const s = o.sky, C = { uVP: R.VP, uShadowVP: R.shadowVP, uCam: R.cam, uSunDir: s.sunDir, uSunCol: s.sunCol, uSkyZen: s.zen, uSkyHor: s.hor, uSunGlow: s.glow, uAmbDown: s.down, uAmb: s.amb, uFogCol: s.fog, uPlayer: o.player, uTime: o.time, uFogDen: s.fogDen, uFieldHalf: S.FIELD.HALF, uLampPow: o.lampPow, uLP: lp, uLC: lc, uLampP: o.lampP, uLampD: o.lampD, uLampC: [15, 8.0, 3.2], uShadow: T.shadow, uField: T.field };
  gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms); gl.viewport(0, 0, R.w, R.h); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (!o.hidePlayer) {
    P.solid.use().all(C).all({ uPart: M.partData, uHeat: o.heat, uHurt: o.hurtFlash, uIsProp: 0, uRim: o.rim, uGlow: [5.5 * o.lampGlow, 2.9 * o.lampGlow, 1.05 * o.lampGlow] }); gl.bindVertexArray(A.diver.vao); gl.drawElements(gl.TRIANGLES, A.diver.n, gl.UNSIGNED_INT, 0);
    if (cloth.v) { P.cloth.use().all(C).all({ uLife: o.life, uHurt: o.hurtFlash, uEmber: o.heat }); gl.bindVertexArray(A.cloth.vao); gl.drawElements(gl.TRIANGLES, A.cloth.n, gl.UNSIGNED_SHORT, 0); }
  }
  P.swarm.use().all(C); drawBodies(); P.veil.use().all(C); drawVeil();
  P.solid.use().all(C).all({ uPart: M.identData, uHeat: 0, uHurt: 0, uIsProp: 1, uRim: 0, uGlow: [0,0,0] }); gl.bindVertexArray(A.world.vao); gl.drawElements(gl.TRIANGLES, A.world.n, gl.UNSIGNED_INT, 0);
  P.ground.use().all(C).all({ uSalt: T.salt, uMacro: T.macro, uStain: T.stain, uStainHalf: STAIN_HALF, uSea: o.sea }); gl.bindVertexArray(A.ground.vao); gl.drawElements(gl.TRIANGLES, A.ground.n, gl.UNSIGNED_SHORT, 0);
  P.sea.use().all(C).all({ uSea: o.sea, uHide: T.hide }); gl.bindVertexArray(A.sea.vao); gl.drawElements(gl.TRIANGLES, A.sea.n, gl.UNSIGNED_SHORT, 0);
  if (o.seesSky) { P.sky.use().all(C).all({ uInvVP: R.invVP, uStars: s.stars, uDisc: s.disc }); fullscreen(); }
  // glowing and soft things
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (flats.n) { upload(flats); P.flat.use().all(C).set('uMacro', T.macro); gl.bindVertexArray(flats.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flats.n); }
  if (loopFill.n) { gl.bindBuffer(gl.ARRAY_BUFFER, B.fill); gl.bufferSubData(gl.ARRAY_BUFFER, 0, loopFill.v, 0, loopFill.n * 3); P.fill.use().all(C).all({ uA: loopFill.a, uMacro: T.macro }); gl.bindVertexArray(A.fill); gl.drawArrays(gl.TRIANGLES, 0, loopFill.n); }
  if (particles.n) { upload(particles); P.part.use().all(C).set('uMacro', T.macro); gl.bindVertexArray(particles.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, particles.n); }
  if (rib.n) {
    gl.bindBuffer(gl.ARRAY_BUFFER, B.rib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rib.data, 0, rib.n * 8); P.rib.use().all(C); gl.bindVertexArray(A.rib);
    P.rib.set('uMode', [0, 0]); gl.drawArrays(gl.TRIANGLES, 0, rib.n);
    gl.disable(gl.DEPTH_TEST); gl.blendColor(0.28, 0.28, 0.28, 0.28); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, rib.n); gl.enable(gl.DEPTH_TEST);   // a hint of the line through bodies
  }
  gl.disable(gl.BLEND); gl.depthMask(true);

  // --- resolve, bloom, develop
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.hdr); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.disable(gl.DEPTH_TEST);
  let src = T.hdr, sw_ = R.w, sh_ = R.h; P.down.use();
  M.bloom.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); P.down.all({ uTex: src, uPx: [1 / sw_, 1 / sh_], uFirst: i === 0 ? 1 : 0 }); fullscreen(); src = b.t; sw_ = b.w; sh_ = b.h; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P.up.use();
  for (let i = M.bloom.length - 1; i > 0; i--) { const a = M.bloom[i], b = M.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); P.up.all({ uTex: a.t, uPx: [1 / a.w, 1 / a.h], uK: 0.9 }); fullscreen(); }
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  P.final.use().all({ uTex: T.hdr, uBloom: M.bloom[0].t, uCenter: o.center, uExposure: s.exposure * (o.exposure || 1), uBloomK: 0.16 + 0.1 * (o.bloom || 0), uRadial: o.radial, uAberr: o.aberr, uVig: 0.42 + 0.35 * o.slow, uHurt: o.hurt, uTime: o.time, uSat: s.sat, uSlow: o.slow, uFadeIn: o.fadeIn, uAspect: R.w / R.h, uTintLo: s.lo, uTintHi: s.hi }); fullscreen();
}
export function drawnCount() { return { near: nearN, far: farN, veil: veilN, brutes: bruteN, tris: R.tris | 0, parts: particles.n }; }

export function wetness(x, z) {      // mirrors the ground shader: 0 dry .. 1 a film of water
  if (!M.macroCPU) return 0; const q = (u, v, c) => { const i = ((Math.floor(u * 512) % 512) + 512) % 512, j = ((Math.floor(v * 512) % 512) + 512) % 512; return M.macroCPU[(j * 512 + i) * 4 + c] / 255; };
  const w = q(x / 74 + 0.5, z / 74 + 0.5, 0) * 0.85 + q(x / 23 + 0.2, z / 23 + 0.2, 1) * 0.15; return clamp((w - 0.535) / 0.05);
}
