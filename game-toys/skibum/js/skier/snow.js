// The snow near people has a body: a fine surface (3 cm) that is really pressed down where skis, boots and poles are, and heaped up beside them. So legs stand IN the snow.
//  1. MAP: `world.tracks` (tracks.js) is a picture from above of how deep and how high. The ribbons of the skis are drawn into it, and here everything that is under somebody just now:
//     the exact underside of each ski, the bow wave before the shins, the bank a skid pushes, the hole of a pole; and small marks that stay when they have gone.
//  2. SURFACE: round discs of small squares that lie where the mountain is, plus the map. Same shader as the ground (world/terrain.js). The coarse ground dives down below them.
import * as T from 'three';
import { SNOW as K } from './tuning.js'; import { HEIGHT, CONST, swap } from '../world/glsl.js'; import { clamp, mix, ease } from './pose.js';
const { hypot, abs, min, max, sign, sin, cos, round } = Math, ST = 13, COL = 5, PEOPLE = 6, MARKS = 640, NOW = 72;
const skiHalf = u => u > .45 ? mix(.047, .060, min(1, (u - .45) / .35)) * (u > .86 ? Math.sqrt(max(.03, 1 - ((u - .86) / .15) ** 2)) : 1) : u > .1 ? mix(.040, .047, (u - .1) / .35) : mix(.051, .040, clamp((u + .6) / .7, 0, 1));

export function makeSnow({ world, renderer, tracks, noise }){
  const top = tracks.top, max_ = { blending:T.CustomBlending, blendEquation:T.MaxEquation, blendSrc:T.OneFactor, blendDst:T.OneFactor, transparent:true, depthTest:false, depthWrite:false, side:T.DoubleSide, toneMapped:false };
  // ---- under the skis: a strip for each, as deep as the ski lies
  const g = new T.BufferGeometry(), nv = PEOPLE * 2 * ST * COL, P = new Float32Array(nv * 3), A = new Float32Array(nv * 4), B = new Float32Array(nv * 4), ix = []; for (let k = 0; k < PEOPLE * 2; k++) for (let i = 0; i < ST - 1; i++) for (let j = 0; j < COL - 1; j++) { const o = (k * ST + i) * COL + j; ix.push(o, o + COL, o + 1, o + 1, o + COL, o + COL + 1); }
  const at = (n, a, s) => { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }, bufs = [at('position', P, 3), at('aA', A, 4), at('aB', B, 4)]; g.setIndex(ix);
  const under = new T.Mesh(g, new T.ShaderMaterial({ ...max_, uniforms:{ uNoise:{ value:noise } }, vertexShader:`attribute vec4 aA, aB; varying vec4 vA, vB; varying vec2 vW; void main(){ vA = aA; vB = aB; vW = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader:`uniform sampler2D uNoise; varying vec4 vA, vB; varying vec2 vW;   // A: across (m), along, half width, depth here; B: loose, -, shade, lip
    void main(){ float lo = vB.x, n = texture2D(uNoise, vW*.9).r - .5, a = abs(vA.x) - vA.z + n*.07*lo, lie = lo*.7*max(vA.w, 0.), in_ = 1. - smoothstep(-.006 - .045*lo, .008 + .02*lo + lie, a), d = max(vA.w, 0.)*in_, q = (a - .022 - .03*lo - lie)/(.018 + .06*lo);
      gl_FragColor = vec4(d, vB.w*exp(-q*q)*max(0., .75 + .9*n), lo*.7*in_, vB.z*exp(-max(a, 0.)*max(a, 0.)/.0055)); }` })); under.frustumCulled = false; top.add(under);

  // ---- everything round: x z and direction, half sizes and height, kind
  const quad = new T.PlaneGeometry(2, 2), blobMat = new T.ShaderMaterial({ ...max_, uniforms:{ uNoise:{ value:noise } }, vertexShader:`attribute vec4 iA, iB, iC; varying vec2 vQ, vW; varying vec4 vB, vC; void main(){ vB = iB; vC = iC; vQ = position.xy*iB.xy; vec2 f = iA.zw, r = vec2(-f.y, f.x), p = iA.xy + r*vQ.x + f*vQ.y; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, 0., p.y, 1.); }`,
    fragmentShader:`uniform sampler2D uNoise; varying vec2 vQ, vW; varying vec4 vB, vC;   // Q: metres to the right, ahead. B: half sizes, height or depth, kind. C: loose, a number of its own, shade, how open
    float nz(vec2 p){ return texture2D(uNoise, p).r - .5; }
    void main(){ float k = vB.w, H = vB.z, x = vQ.x, y = vQ.y, d = 0., u = 0., lo = vC.x, sh = 0.; vec2 e = abs(vQ)/vB.xy; float rim = smoothstep(1., .8, max(e.x, e.y));
      float n = nz(vW*1.3 + vC.y), n2 = nz(vW*4.1 - vC.y);
      if (k < .5) { // bow wave: heaped before the shin, parting to both sides behind it. The unevenness belongs to the snow, so it runs through the wave
        float ax = abs(x + n*.05), f = exp(-pow((y - .10)/(y > .10 ? .20 : .17), 2.))*exp(-pow(ax/.20, 4.)), back = max(0., .12 - y), w = .13 + .34*back, s = exp(-pow((ax - w)/(.07 + .10*back), 2.))*exp(-back*2.4)*smoothstep(.18, .02, y); u = H*(1. - (1. - f)*(1. - .85*s))*max(0., .88 + n*.8 + n2*.35); lo *= smoothstep(0., .3*H + .004, u); }
      else if (k < 1.5) { // a pole: a hole as wide as the tip, wider in soft snow, and the print of the basket
        float r = length(vQ), R = mix(.012, .045, vC.x), b = .052; d = H*(1. - smoothstep(R*.6, R*1.5 + .004, r)); d = max(d, mix(.007, .035, vC.x)*(1. - smoothstep(b*.85, b*1.15, r + n2*.012))); u = mix(.006, .02, vC.x)*exp(-pow((r - b*1.35)/(.018 + .02*vC.x), 2.))*(.8 + 1.5*n2); lo *= step(r, b*2.); sh = vC.z*exp(-r*r/.004); }
      else if (k < 2.5) { // a bank pushed up by a skid: along the ski, steep to it, soft outwards, torn at the ends
        float en = 1. - smoothstep(.62, .98, e.y + n*.55), q = (x - .02 - n*.10)/(x > .02 + n*.10 ? .5*vB.x : .14*vB.x); u = H*exp(-q*q)*en*max(0., .75 + n*1.3 + n2*.8); float c = texture2D(uNoise, vW*2.7 + vC.y).b; u += H*.55*smoothstep(.55, .95, c)*exp(-pow(x/(.75*vB.x), 2.))*en; lo *= smoothstep(0., .2*H, u); }
      else if (k < 3.5) { float r = length(vQ/vB.xy); sh = vC.z*exp(-r*r*3.2); }          // less sky under a body
      else { // the print of a ski that stood here
        float a = abs(x) - .046 + n*.02; d = H*(1. - smoothstep(-.01, .012, a))*(1. - smoothstep(.80, .87, abs(y) + n*.05))*max(0., .8 + n2); u = H*.35*exp(-pow((a - .02)/.02, 2.))*(1. - smoothstep(.8, .9, abs(y)))*max(0., .7 + 2.*n); lo *= .6; }
      gl_FragColor = vec4(d*rim, u*rim, lo*rim*step(.0008, d + u), sh*rim); }` });
  const bag = n => { const q = new T.InstancedBufferGeometry(); q.setIndex(quad.index); q.setAttribute('position', quad.attributes.position); const a = ['iA', 'iB', 'iC'].map(k => { const b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(T.DynamicDrawUsage); q.setAttribute(k, b); return b; }); q.instanceCount = 0; const m = new T.Mesh(q, blobMat); m.frustumCulled = false; top.add(m); return { q, a, n:0, put(i, A, B, C){ a[0].array.set(A, i*4); a[1].array.set(B, i*4); a[2].array.set(C, i*4); } }; };
  const now = bag(NOW), marks = bag(MARKS); let nextMark = 0, fresh = [];
  const put = (x, z, fx, fz, a, l, h, kind, loose, own, shade = 0, open = 0) => { if (now.n < NOW) now.put(now.n++, [x, z, fx, fz], [a, l, h, kind], [loose, own, shade, open]); };
  function mark(x, z, fx, fz, a, l, h, kind, loose, own = 0){ marks.put(nextMark, [x, z, fx, fz], [a, l, h, kind], [loose, own, 0, 0]); fresh.push(nextMark); nextMark = (nextMark + 1) % MARKS; marks.q.instanceCount = max(marks.q.instanceCount, nextMark || MARKS); }

  // ---- the surface. One disc of squares, laid out up to five times: a wide one round the player and towards the eye, a middle one, and fine ones round the player and the nearest friends
  const N = K.squares, R0 = N / 2, disc = (() => { const v = [], id = new Map(), I = []; const at = (i, j) => { const k = j * (N + 1) + i; let q = id.get(k); if (q === undefined) { q = v.length / 3; v.push(i - R0, 0, j - R0); id.set(k, q); } return q; }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (hypot(i + .5 - R0, j + .5 - R0) > R0 - .8) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); I.push(a, c, b, b, c, d); } const G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); G.setIndex(new T.BufferAttribute(new Uint32Array(I), 1)); return G; })();
  const iP = new T.InstancedBufferAttribute(new Float32Array(20), 4); iP.setUsage(T.DynamicDrawUsage); disc.setAttribute('iP', iP); disc.instanceCount = 0;
  const holes = { value:[0,1,2,3,4].map(() => new T.Vector4(1e6, 1e6, 0, 0)) }; let surface = null; const DIVE = '3.';
  const GL = `uniform vec4 uHole[5]; bool diveAt(vec2 p, float cell, int from){ for (int i=from;i<5;i++) if (distance(p, uHole[i].xy) < uHole[i].z - 1.45*cell) return true; return false; }`;
  // called by the ground when it first meets our map: `mat` = its material for the near country
  tracks.out.surface = (mat, scene) => { mat.uniforms.uHole = holes; mat.vertexShader = swap(swap(mat.vertexShader, '//SNOW', GL), '//DENT', `if (diveAt(p, cell, 0)) h -= ${DIVE};`); mat.needsUpdate = true;
    const m = new T.ShaderMaterial({ defines:{ ...mat.defines }, uniforms:mat.uniforms, lights:true, toneMapped:false, fragmentShader:mat.fragmentShader, vertexShader:CONST + HEIGHT + /* glsl */`
      attribute vec4 iP; uniform vec3 uEye; varying vec3 vRel; varying vec2 vXZ; varying float vY; uniform sampler2D uBumpH, uKinds;
      #include <common>
      #include <shadowmap_pars_vertex>
      ${GL}
      ${tracks.out.glslV}
      void main(){ vec2 p = iP.xy + position.xz*iP.z; int me = int(iP.w + .5); float h = landH(p);
        vec4 k = texture2D(uKinds, (p+vec2(2048.,1536.)+1.)/vec2(4098.,3074.)); vec2 b = texture2D(uBumpH, p/TILE).rg; h += b.x*k.b*CHOP + b.y*(k.g+max(0.,1.-k.r-k.g-k.b)*.35)*WIND;
        float r = length(position.xz)/${R0.toFixed(1)}; h += trackV(p)*(me == 0 ? 1. - smoothstep(.72, .95, r) : 1.); h -= smoothstep(.95, 1., r)*.06; if (me < 2 && diveAt(p, iP.z, me + 1)) h -= ${DIVE};
        vY = h; vXZ = p; vRel = vec3(p.x, h, p.y) - uEye; vec4 mv = vec4(mat3(viewMatrix)*vRel, 1.); gl_Position = projectionMatrix*mv;
        vec4 worldPosition = vec4(p.x, h, p.y, 1.), mvPosition = mv; vec3 transformedNormal = vec3(0.);
        #include <shadowmap_vertex>
      }` });
    surface = new T.Mesh(disc, m); surface.name = 'snow'; surface.frustumCulled = false; surface.receiveShadow = true; surface.renderOrder = -11; surface.matrixAutoUpdate = false; scene.add(surface); };

  // ---- one person's feet, once a picture
  const F = {}, G2 = {}, own = o => o.snowy ||= { bank:[0, 0], was:[null, null], pole:[0, 0], tip:[[0, 0], [0, 0]], seed:Math.floor(world.start.x * 7 + (o.id || 0) * 13) % 17 };
  function feet(o, slot){ const s = o.s_, my = own(o), w = s.snow, loose = clamp(w.powder + .55 * w.chop, 0, 1), v = s.speed, dx = v > .15 ? s.vx / v : sin(s.yaw), dz = v > .15 ? s.vz / v : cos(s.yaw), gone = s.crash || s.air > .05;
    o.skis.forEach((k, i) => { const base = (slot * 2 + i) * ST * COL, rl = hypot(k.r.x, k.r.z) || 1, rx = k.r.x / rl, rz = k.r.z / rl, moving = loose * ease(.8, 4, v); let near = 9, most = 0, shut_ = 1; k.deep ??= 0;
      for (let a = 0; a < ST; a++) { const end = a === 0 ? -1 : a === ST - 1 ? 1 : 0, u = -.76 + 1.77 * clamp((a - 1) / (ST - 3), 0, 1), far = end * (.03 + loose * .8 * k.deep), b = k.bendAt(u), x = k.c.x + k.f.x * (u + far) + k.up.x * b, y = k.c.y + k.f.y * (u + far) + k.up.y * b, z = k.c.z + k.f.z * (u + far) + k.up.z * b, q = world.ground(x, z, F), wd = skiHalf(u), side = k.r.y / rl + (q.nx * rx + q.nz * rz) / q.ny, deep = q.y - y, shut = 1 - moving * ease(.0, .15, u); if (end) shut_ = 0; else { near = min(near, -deep); shut_ = 1; } if (!end && a !== 1) most = max(most, deep);
        for (let c = 0; c < COL; c++) { const e = [-1, -.5, 0, .5, 1][c], out = wd + .13 + loose * .85 * max(0, deep), vv = c === 0 ? -out : c === 4 ? out : e * 2 * wd, o_ = base + a * COL + c, D = gone ? 0 : (deep - side * clamp(vv, -wd, wd) + K.bite) * shut * shut_, open = gone ? 0 : 1; P[o_*3] = x + rx * vv; P[o_*3+1] = 0; P[o_*3+2] = z + rz * vv; A[o_*4] = vv; A[o_*4+1] = u; A[o_*4+2] = wd * rl; A[o_*4+3] = D; B[o_*4] = loose; B[o_*4+1] = 0; B[o_*4+2] = K.shade * Math.exp(-max(0, -deep) / .05) * shut * (a === 0 || a === ST - 1 ? 0 : 1); B[o_*4+3] = open * loose * max(0, D) * .22; } }
      k.deep = clamp(most, 0, .4); if (gone) { my.bank[i] = 0; my.was[i] = null; return; }
      const sk = s.skis[i], cx = k.c.x, cz = k.c.z, off = abs(dx * k.f.z - dz * k.f.x) / (hypot(k.f.x, k.f.z) || 1), skid = clamp((off - .12) * 1.6, 0, 1) * ease(.12, .9, v);
      // the bow wave: grows with depth and speed
      const wave = loose * (K.wave[0] * sk.sink + K.wave[1] * ease(2, 13, v) * w.powder) * ease(.25, 2.5, v) * mix(1, .8, off); if (wave > .006) put(cx + dx * .03, cz + dz * .03, dx, dz, .62, .72, wave, 0, loose, my.seed + i * 3.7);
      // the bank before a skidding ski: what it has scraped together. It stays where the ski stops
      const firm = 1 - loose * .5, goal = skid * mix(.9, .25, w.ice) * K.bank * mix(1, 1.7, loose) * ease(.2, 2.5, v) * (.6 + .4 * min(2, sk.load)); my.bank[i] += (max(goal, my.bank[i] * (v < 1.6 && v > .12 ? 1 : 0)) - my.bank[i]) * min(1, o.dt * (goal > my.bank[i] ? 9 : 5)); const H = my.bank[i], fx = k.f.x / (hypot(k.f.x, k.f.z) || 1), fz = k.f.z / (hypot(k.f.x, k.f.z) || 1), sd = sign(dx * -fz + dz * fx) || 1;
      if (H > .004) { const X = cx - fz * sd * .055 + fx * .1, Z = cz + fx * sd * .055 + fz * .1; if (v < .3) { if (o.dt > 0) { mark(X, Z, fx * sd, fz * sd, .20, .98, H, 2, .9 * firm, my.seed + cx); my.bank[i] = 0; } } else put(X, Z, fx * sd, fz * sd, .20, .98, H, 2, .9 * firm, my.seed + 1.3); }
      // turning on the spot, stepping, standing: a print for every little bit
      if (o.dt > 0 && v < 1.2 && near > .02) { const l = my.was[i]; if (l) mark(l[0] + l[2] * .12, l[1] + l[3] * .12, l[2], l[3], .11, .95, mix(.010, max(.02, sk.sink * .8), loose) * mix(1, .4, w.ice), 4, .3 + .6 * loose, cx * 3); my.was[i] = null; }          // lifted: what is left is its print
      else if (o.dt > 0 && v < 1.2) { const l = my.was[i]; if (!l || hypot(l[0] - cx, l[1] - cz) > .10 || abs(l[2] * fz - l[3] * fx) > .055) { if (l) mark(l[0] + l[2] * .12, l[1] + l[3] * .12, l[2], l[3], .11, .95, mix(.010, max(.02, sk.sink * .8), loose) * mix(1, .4, w.ice), 4, .3 + .6 * loose, cx * 3); my.was[i] = [cx, cz, fx, fz]; } } else if (v > 1.5) my.was[i] = null; });
    // poles
    for (let i = 0; i < 2; i++) { const t = o.tips[i], q = world.ground(t.x, t.z, G2), d = q.y - t.y; if (d > .012 && !gone) { my.pole[i] = max(my.pole[i], d); my.tip[i] = [t.x, t.z]; put(t.x, t.z, 0, 1, .16, .16, d + .01, 1, loose, i, .5); } else if (my.pole[i]) { if (o.dt > 0) { mark(my.tip[i][0], my.tip[i][1], 0, 1, .16, .16, my.pole[i], 1, loose, i); my.pole[i] = 0; } } }
    if (!gone) put(s.x, s.z, dx, dz, .75, .75, 0, 3, 0, 0, K.shadeBody * (1 - .5 * ease(1, 8, v))); }

  // ---- all of it, just before the picture is drawn
  // the wide discs are for deep snow only: how deep the player's way was in the last seconds
  const o_ = { clock:0, trail:Array.from({ length:12 }, () => [-9, 0]), at:0 }; function remember(s, dt){ o_.clock += dt; const d = (s.skis[0].sink || 0), k = Math.floor(o_.clock * 4) % 12, t = o_.trail[k]; if (t[0] < o_.clock - 1) t[1] = 0; t[0] = o_.clock; t[1] = max(t[1], s.crash && s.snow.powder > .3 ? .2 : d); }
  const eye = new T.Vector3(); let count = 0, slot = 0;
  function draw(cam, me, all){ if (!surface || !me?.s_) return; const s = me.s_; now.n = 0; count = 0; remember(s, me.dt); eye.setFromMatrixPosition(cam.matrixWorld);
    const near = all.filter(o => o !== me && o.s_ && o.skis && o.shown && hypot(o.s_.x - s.x, o.s_.z - s.z) < K.window * .44).map(o => [hypot(o.s_.x - eye.x, o.s_.y - eye.y, o.s_.z - eye.z), o]).sort((a, b) => a[0] - b[0]).slice(0, PEOPLE - 1).map(x => x[1]);
    for (const o of [me, ...near]) if (o.skis) feet(o, count++); g.setDrawRange(0, count * 2 * (ST - 1) * (COL - 1) * 6); for (const b of bufs) { b.clearUpdateRanges(); b.addUpdateRange(0, count * 2 * ST * COL * b.itemSize); b.needsUpdate = true; }
    now.q.instanceCount = now.n; for (const a of now.a) { a.clearUpdateRanges(); a.addUpdateRange(0, now.n * 4); a.needsUpdate = true; } if (fresh.length) { for (const a of marks.a) { a.clearUpdateRanges(); for (const i of fresh) a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } fresh = []; }
    // the finest is drawn first, before the ground itself: what lies under it is then never worked out
    // where the surface lies: corners stay on the same places of the mountain, or the snow would crawl
    const deep = api.only ? 0 : max(...o_.trail.map(t => t[0] > o_.clock - 3 ? t[1] : 0), 0), wideToo = deep > K.deep, total = (wideToo ? 3 : 1) + near.filter(o => hypot(o.s_.x - eye.x, o.s_.z - eye.z) <= K.friends).slice(0, 2).length, lay = (i, x, z, cell) => { const c2 = cell * 2, X = round(x / c2) * c2, Z = round(z / c2) * c2; iP.array.set([X, Z, cell, min(i, 2)], (total - 1 - slot++) * 4); holes.value[i].set(X, Z, (R0 - 1) * .95 * cell, 0); }, dx = eye.x - s.x, dz = eye.z - s.z, dl = hypot(dx, dz) || 1, back = min(K.back, dl * .5);
    slot = 0; if (wideToo) { lay(0, s.x + dx / dl * back, s.z + dz / dl * back, K.wide); lay(1, s.x + dx / dl * min(back, .7), s.z + dz / dl * min(back, .7), K.middle); } else { holes.value[0].set(1e6, 1e6, 0, 0); holes.value[1].set(1e6, 1e6, 0, 0); } lay(2, s.x, s.z, K.fine); let n = 3; for (const o of near) { if (n > 4) break; if (hypot(o.s_.x - eye.x, o.s_.z - eye.z) > K.friends) continue; lay(n++, o.s_.x, o.s_.z, K.fine); } for (let i = n; i < 5; i++) holes.value[i].set(1e6, 1e6, 0, 0); disc.instanceCount = slot; iP.needsUpdate = true; if (abs(s.x) > 2030 || abs(s.z) > 1520) { disc.instanceCount = 0; for (const h of holes.value) h.set(1e6, 1e6, 0, 0); } }
  const api = { only:0, draw, mark, get surface(){ return surface; }, show(v){ if (surface) surface.visible = v; if (!v) holes.value.forEach(h => h.set(1e6, 1e6, 0, 0)); },  get marks(){ return marks.q.instanceCount; } }; return api;
}
