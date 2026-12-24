// The skier's signature: what the skis leave in the snow, all the way back up the mountain.
//
// Every ski draws a ribbon that lies on the ground. Across the ribbon runs a height profile (groove, scraped band or trench, with thrown edges), the same function for everybody:
//  1. LINES: the ribbon multiplies the light on whatever snow is beneath it by (light on the disturbed surface) / (light on the smooth one). So it fits any snow shader, any colour, any distance.
//  2. MAP: the same ribbons near the skier drawn from above into `world.tracks.map` (how deep, how high, how loose, how much sky is hidden). There the snow itself bends and shades (snow.js, world/terrain.js), and no ribbon is painted.
//     The deepest and the highest win, wherever lines cross.
import * as T from 'three';
import { TRACKS as K } from './tuning.js';

const ACROSS = [-1, -.45, 0, .45, 1], NV = ACROSS.length, CHUNK = 768, STRIDE = 15;

export const PROFILE = /* glsl */`
uniform sampler2D uNoise;
varying vec4 vA;   // v: metres to the right of the middle, s: metres along, half width, depth
varying vec4 vB;   // edge -1..1 (+ turning right), skid 0..1, loose 0..1, present 0..1
float gLod = 0.;   // how coarse the roughness may be here: set once per pixel, so that it can be read inside branches
float tn(vec2 p, float k){ return textureLod(uNoise, p, max(0., gLod + k)).r - .5; }
// Height of the surface, metres, relative to untouched snow. Reads only the roughness that matters at this place
float trackH(float v, float s){
  float w = max(vA.z, .004), d = vA.w, e = vB.x, skid = vB.y, loose = vB.z;
  float x = v, a = abs(v) - w; if (skid + loose > .03) { x += tn(vec2(s*.21, .3 + e*.1), -2.) * (.25*skid + .35*loose) * w; a = abs(x) - w; }                // walls that a hand could have broken
  float lie = loose*.75*d; float soft = mix(.35, .95, loose) * w, inside = 1. - smoothstep(-soft, .15*w + lie, a), h = 0.;                       // loose snow doesn't stand in walls, it slides in till it can lie
  if (inside > .004) {
    float lean = mix(1., .42 + .58*smoothstep(-1., 1., x/w*e*1.2), abs(e)*(1.-skid)*(1.-.6*loose)), floorN = 0.; // a carved line is deepest on the side of the turn
    if (skid > .03) { float wob = tn(vec2(s*.23, x*.19), .6)*.05; floorN += (tn(vec2((x + wob)*1.9, s*.17), .9)*.34 + tn(vec2((x + wob)*6.1, s*.61), 2.6)*.36 + tn(vec2(x*13., s*1.3), 3.6)*.40 + tn(vec2(x*2.3, s*2.6), 1.6)*.60)*skid*mix(1., .35, loose);
      float cr = textureLod(uNoise, vec2(x*3.3 + .2, s*2.9), max(0., gLod + 1.7)).b; floorN -= smoothstep(.62, .95, cr)*.75*skid*(1. - loose); }                        // scratches run with the slide, never far without a break
    if (loose > .03) floorN += tn(vec2(x*1.9, s*1.7), .9)*.30*loose;
    h = -d*inside*(lean + floorN); }
  a -= lie*.8; float bw = .012 + mix(.42, .60, loose)*d + mix(.16, .05, loose)*min(w, .5)*skid, outer = .5 + .5*smoothstep(-.6, .6, -x/w*e), q = (a - bw*.75)/bw;            // the snow goes out of the turn
  if (q*q < 4.5) { float n = tn(vec2(x*1.1 + .37, s*.83), .1 + loose)*1.5 + tn(vec2(x*3.7, s*3.1), 1.9 + loose)*mix(1.1, .5, loose); h += exp(-q*q) * min(d, .05 + .45*d) * BERM * (1. + .9*skid*(1. - .8*loose)) * mix(.35, 1.25, outer) * clamp(.8 + n*(.7 + .8*skid*(1. - loose) + .25*loose), 0., 1.7); }
  float c = max(a, 0.)/(bw*2.6); if (c < 2.1 && a > -.4*w) { float cl = textureLod(uNoise, vec2(x*2.3, s*2.1), max(0., gLod + 1.2)).b;                                                            // crumbs beside the line
    h += smoothstep(.5, .95, cl) * min(.5*d, .022) * exp(-c*c) * smoothstep(-.4*w, .1*w, a) * (.35 + .65*outer); }
  return h * vB.w;
}`;

const VERT = /* glsl */`
attribute vec4 aA; attribute vec4 aB; attribute vec4 aN;   // aN: right.xz, ground normal.xz
uniform vec2 uView; uniform float uFat; uniform vec3 uGleam;
varying vec4 vA; varying vec4 vB; varying vec3 vP; varying vec3 vN; varying vec3 vR; varying vec3 vFar; varying float vSide;   // vSide > 0: belongs to the other of the two goes. vFar: 0 near .. 1 far away, across -1..1, how much of the drawn width is truly there
void main(){
  vA = aA; vB = aB; vN = vec3(aN.z, sqrt(max(.01, 1. - dot(aN.zw, aN.zw))), aN.w); vR = normalize(vec3(aN.x, -(aN.x*aN.z + aN.y*aN.w)/vN.y, aN.y)); vFar = vec3(0.); vSide = -1.;
  vec3 p = position; vec4 mv = modelViewMatrix * vec4(p, 1.);
#ifdef LINES
  float W = aA.z + .03 + 1.3*aA.w + .3*aA.z*aB.y + aB.z*1.2*aA.w, c = aA.x / W, far = max(length(mv.xyz), .1), t = smoothstep(FAR0, FAR1, far);        // c = place across the ribbon
  float farPass = step(100., projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.)); vSide = farPass > .5 ? SPLIT - far : far - SPLIT; if (vSide > 25.) { gl_Position = vec4(2., 2., 2., 1.); return; }   // only what is wholly in the other go is thrown away here; pieces across the border are cut in the fragments, or they would be drawn out to the corner of the picture
    // the world draws near and far country in two goes
  vec4 line = vec4(0.); vec4 here_ = projectionMatrix * mv; if (here_.w < .2*far) t = 0.;                 // beside or behind the eye there is no width on the screen to speak of: dividing by nearly nothing made bands across the sky
  if (t > 0.) { vec3 mid = position - vR*aA.x, along = cross(vR, vN); vec4 c0 = projectionMatrix * modelViewMatrix * vec4(mid, 1.), c1 = projectionMatrix * modelViewMatrix * vec4(mid + along, 1.), c2 = projectionMatrix * modelViewMatrix * vec4(mid + vR, 1.);
    vec2 px = uView*.5, o = c0.xy/c0.w, go = (c1.xy/c1.w - o)*px, si = (c2.xy/c2.w - o)*px; float l = length(go); go = l > 1e-5 ? go/l : vec2(0., 1.); vec2 ac = vec2(go.y, -go.x); if (dot(ac, si) < 0.) ac = -ac;
    float real = abs(dot(si, ac))*(aA.z + .02 + .5*aA.w), want = mix(LINE, BAND, smoothstep(.25, .75, aB.y*(1. - .5*aB.z))) * uFat * uView.y / 900., glow = (aA.y < uGleam.x ? exp((aA.y - uGleam.x)/(uGleam.y*.45)) : exp(-(aA.y - uGleam.x)*(aA.y - uGleam.x)/120.))*uGleam.z, half_ = max(real, want)*(1. + 1.9*glow);      // from afar: a carve is one fine line, a skid a broad band; never thinner than can be seen
    vFar = vec3(t, c, 0.); line = c0; line.xy += ac*c*half_/px*c0.w; }
  mv.xyz *= 1. - (.012 + mix(.0025*far, .006*far, t)) / max(far, .1);                                 // towards the eye, so that coarse far snow never covers it
#endif
  vP = p; gl_Position = projectionMatrix * mv;
#ifdef LINES
  if (t > 0.) { vec4 lv = modelViewMatrix * vec4(position - vR*aA.x, 1.); float lift = 1. - min(.35, (.012 + .006*far)/far); vec4 lc = projectionMatrix * vec4(lv.xyz*lift, 1.); line.z = lc.z/lc.w*line.w; gl_Position = mix(gl_Position, line*(gl_Position.w/line.w), t); }
#endif
}`;

function noise(){ // three kinds of roughness in one small repeating picture. No Math.random: every run looks the same
  const n = 256, d = new Uint8Array(n*n*4); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const layer = f => { const g = Float32Array.from({ length:f*f }, r); return (x, y) => { const X = x/n*f, Y = y/n*f, i = X|0, j = Y|0, a = X-i, b = Y-j, u = a*a*(3-2*a), v = b*b*(3-2*b), G = (p, o) => g[(o%f)*f + p%f]; return (G(i,j)*(1-u) + G(i+1,j)*u)*(1-v) + (G(i,j+1)*(1-u) + G(i+1,j+1)*u)*v; }; };
  const L = [8,16,32,64,128].map(layer), F = [64,128].map(layer), c = 22, pts = Array.from({ length:c*c }, () => [r(), r(), .35 + .65*r()]);
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) { let v=0,a=.5; for (const l of L) { v += l(x,y)*a; a*=.55; } let w = 0; const X = x/n*c, Y = y/n*c, i0 = X|0, j0 = Y|0;
    for (let j=-1;j<2;j++) for (let i=-1;i<2;i++) { const P = pts[((j0+j+c)%c)*c + (i0+i+c)%c], dx = i0+i+P[0]-X, dy = j0+j+P[1]-Y; w = Math.max(w, 1 - Math.hypot(dx,dy)/(.75*P[2])); }
    const o = (y*n+x)*4; d[o] = 255*Math.min(1, v/1.05); d[o+1] = 255*(F[0](x,y)*.6 + F[1](x,y)*.4); d[o+2] = 255*Math.max(0,w); d[o+3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

export function makeTracks({ scene, world, renderer }){
  const tex = noise(), defines = { BERM: K.berm.toFixed(3) };
  const uni = { uNoise:{ value:tex }, uSun:{ value:world.sun.clone() }, uSunC:{ value:new T.Color(...K.sun) }, uSkyC:{ value:new T.Color(...K.sky) }, uView:{ value:new T.Vector2(1600, 900) }, uFat:{ value:1 }, uFarK:{ value:K.farStrength }, uAge:{ value:1 }, uGleam:{ value:new T.Vector3(0, K.gleamTail, 0) }, uGleamC:{ value:new T.Color(...K.gleamColour) }, uTint:{ value:new T.Vector4(0, 0, 0, 0) }, uK:{ value:K.contrast }, uHaze:{ value:K.haze }, uAt:{ value:new T.Vector4(0, 0, 1, 0) }, uHead:{ value:1e9 } };          // uHead: how far this line has come; deep snow opens only behind the boots, there the print of the ski itself is drawn (snow.js)
 
  const lines = new T.ShaderMaterial({ defines:{ ...defines, LINES:1, FAR0:K.farFrom[0].toFixed(1), FAR1:K.farFrom[1].toFixed(1), LINE:K.farLine.toFixed(3), BAND:K.farBand.toFixed(3), SPLIT:'2600.' }, uniforms:uni, transparent:true, depthWrite:false, side:T.DoubleSide, toneMapped:false, blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.DstColorFactor, blendDst:T.SrcColorFactor, blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor,
    vertexShader:VERT, fragmentShader:PROFILE + /* glsl */`
    uniform vec3 uSun, uSunC, uSkyC; uniform vec4 uAt; uniform float uK, uHaze, uFarK, uAge; uniform vec3 uGleam, uGleamC; uniform vec4 uTint; varying vec3 vP, vN, vR, vFar; varying float vSide;
    void main(){ if (vSide > 0.) discard; float mine = 1.; if (uAt.w > .5) { vec2 wn = smoothstep(.5, .46, abs(vP.xz - uAt.xy) / uAt.z); mine = 1. - wn.x*wn.y; if (mine <= 0.) discard; }           // inside the window the snow itself bends
      vec3 FF = vec3(1.); if (vFar.x > 0.) { float d = distance(cameraPosition, vP), body = 1. - smoothstep(.45, 1., abs(vFar.y));         // from afar the relief is too fine to see: what is left of a groove is the shade in it
        float skid = smoothstep(.25, .75, vB.y*(1. - .5*vB.z)), k = uFarK * vB.w * uAge * mix(1., .55, skid) * mix(.75, 1.1, smoothstep(.008, .035, vA.w)) * exp(-d*uHaze*.45); vec3 dark = (uSkyC*.62) / (uSunC*max(dot(normalize(vN), uSun), .10) + uSkyC);
        FF = mix(vec3(1.), mix(mix(dark, vec3(.36,.46,.66), .5), uTint.rgb, uTint.a), clamp(k*body, 0., .95));                       // seen together from the bottom, everybody's line takes their colour
        float g = vA.y - uGleam.x, gl = (g < 0. ? exp(g/uGleam.y) : exp(-g*g/60.)) * uGleam.z * body * vB.w * uAge; float sunny = smoothstep(.2, 1.2, dot(uSunC, vec3(.33))*uSun.y*3. / max(dot(uSkyC, vec3(.33)), 1e-3)); FF = mix(FF, uGleamC*mix(vec3(1.), vec3(.42,.36,.24), sunny), clamp(gl*1.3, 0., 1.));   // amber on bright snow, fire at night                                                       // the run, once more, as a gleam that follows its own track
        if (vFar.x >= 1.) { gl_FragColor = vec4(mix(vec3(1.), FF, mine)*.5, 1.); return; } }
      float px = max(fwidth(vA.x), .0015); gLod = log2(px*256.);
      vec3 n = normalize(vN), r = normalize(vR), f = cross(r, n), eye = cameraPosition - vP; float far = length(eye); eye /= far;
      vec2 q = vA.xy; vec3 E = vec3(dot(eye, r), -dot(eye, f), dot(eye, n));                        // eye and sun as seen from the ribbon: right, along, up
      vec3 S = vec3(dot(uSun, r), -dot(uSun, f), dot(uSun, n));
      float near = smoothstep(38., 12., far), deep = vA.w * vB.w;
      if (near > 0. && deep > .035) {                                                                 // look into the trench instead of at a picture of it
        vec2 st = -E.xy / max(E.z, .22) * (deep*1.1/5.) * near; float y = 0.; vec2 p = q; float hp = trackH(p.x, p.y), h = hp;
        for (int i=0;i<5;i++) { if (h >= y) break; p += st; y -= deep*1.1/5. * near; hp = h; h = trackH(p.x, p.y); }
        q = mix(p, p - st, clamp((h - y)/max(h - y + max(y + deep*1.1/5.*near - hp, 0.), 1e-5), 0., 1.)); }
      float e = max(px*.75, .003 + .02*vA.z);
      float h = trackH(q.x, q.y), hx = (trackH(q.x+e, q.y) - h) / e, hs = (trackH(q.x, q.y+e*1.5) - h) / (e*1.5);
      float broad = clamp(1.6*(vA.z + vA.w)/px, 0., 1.); hx *= broad; hs *= broad;
      vec3 N = normalize(vec3(-hx, -hs, 1.));
      float sh = 1., st = (vA.w*1.6 + .01) / max(S.z, .12) / 4.;                                      // the wall throws its shadow into the groove
      for (int i=1;i<=4;i++) { float t = (float(i) - .4) * st, H = trackH(q.x + S.x*t, q.y + S.y*t) - (h + S.z*t); sh = min(sh, 1. - smoothstep(-.1, .25, H / (vA.w + .004))); }
      sh = mix(1., sh, broad);
      float open = 1. - .55*smoothstep(0., 1., -h / (vA.z*.8 + .03)) ;
      float base = max(S.z, .04), lit = max(dot(N, S), 0.) * sh;
      float gloss = pow(max(dot(N, normalize(S + E)), 0.), 60.) * (1.-vB.z) * smoothstep(0., .004, -h) * .35 * sh; // pressed snow shines a little
      vec3 F = (uSunC*(lit + gloss) + uSkyC*open*(.55 + .45*N.z)) / (uSunC*base + uSkyC);
      float k = uK * exp(-far*uHaze) * vB.w * uAge;
      gl_FragColor = vec4(mix(vec3(1.), mix(mix(vec3(1.), F, clamp(k, 0., 1.)), FF, vFar.x), mine) * .5, 1.);
    }` });
  const flat = new T.ShaderMaterial({ defines:{ ...defines, TEXEL:Math.log2(K.window / K.texels * 256).toFixed(2) }, uniforms:uni, side:T.DoubleSide, depthTest:false, depthWrite:false, transparent:true, blending:T.CustomBlending, blendEquation:T.MaxEquation, blendSrc:T.OneFactor, blendDst:T.OneFactor, toneMapped:false,
    vertexShader:VERT, fragmentShader:PROFILE + /* glsl */`uniform float uHead; void main(){ gLod = TEXEL; float h = trackH(vA.x, vA.y)*mix(1., smoothstep(-.10, .75, uHead - vA.y), vB.z), rough = clamp(vB.z*.8 + smoothstep(.0, .6*vA.w, h), 0., 1.); gl_FragColor = vec4(max(-h, 0.), max(h, 0.), rough*vB.w*step(.0008, abs(h)), 0.); }` });

  // ---- ribbons, in pieces so that what is out of sight costs nothing
  // Everybody who leaves lines here. `runs` = when they were where along each of their runs, on the clock of this computer, so that all can be shown again in the same moment
  let clock = 0, together = 0; const people = new Set(), pieces = [], group = new T.Group(), top = new T.Scene(); scene.add(group);
  const person = (look = {}) => { const o = { look, run:1, runs:[{ run:1, diary:[] }], pens:[0,1,2].map(() => ({ at:null, last:null })), at:0, on:0, gRun:0, keep:K.keep * 2, gone:false }; people.add(o); return o; }, me = person({ gleam:K.gleamColour, line:K.lineColour }), gc = new T.Color();
  const today = o => o.runs[o.runs.length - 1].diary, since = () => today(me)[0]?.[0] ?? clock;
  const index = (() => { const a = []; for (let i=0;i<CHUNK;i++) for (let j=0;j<NV-1;j++) { const o = i*NV + j; a.push(o, o+NV, o+1, o+1, o+NV, o+NV+1); } return new T.BufferAttribute(new Uint16Array(a), 1); })();
  function piece(o){ const g = new T.BufferGeometry(), b = new T.InterleavedBuffer(new Float32Array((CHUNK+1)*NV*STRIDE), STRIDE); b.setUsage(T.DynamicDrawUsage); g.setIndex(index);
    g.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aA', new T.InterleavedBufferAttribute(b, 4, 3)); g.setAttribute('aB', new T.InterleavedBufferAttribute(b, 4, 7)); g.setAttribute('aN', new T.InterleavedBufferAttribute(b, 4, 11));
    g.boundingSphere = new T.Sphere(); const m = new T.Mesh(g, lines), f = new T.Mesh(g, flat); m.renderOrder = -5; m.layers.enable(1); m.onBeforeRender = (r, sc, c, geo, mat) => { const w = P_.who, R = w.runs.find(x => x.run === P_.run), fresh = P_.run === w.run || (R && R.diary.length && R.diary[R.diary.length-1][0] >= since()), g = w.on > 0 && w.gRun === P_.run;
      uni.uAge.value = fresh ? 1 : K.earlier; uni.uGleam.value.x = g ? w.at : 0; uni.uGleam.value.z = g ? w.on : 0; uni.uGleamC.value.setRGB(...w.look.gleam); const l = w.look.line; uni.uTint.value.set(l[0], l[1], l[2], people.size > 1 ? .82 * together : 0); mat.uniformsNeedUpdate = true; };   // first of all that is transparent
     f.onBeforeRender = (r, sc, c, geo, mat) => { uni.uHead.value = P_.head; mat.uniformsNeedUpdate = true; };
     m.matrixAutoUpdate = f.matrixAutoUpdate = false; group.add(m); top.add(f); const P_ = { who:o, run:o.run, g, b, m, f, n:0, head:1e9, lo:new T.Vector3(1e9,1e9,1e9), hi:new T.Vector3(-1e9,-1e9,-1e9) }; return P_; }
  function row(p, i, k){ // one cross section into piece p at row i
    const a = p.b.array; let o = i*NV*STRIDE; const W = k.w + .03 + 1.3*k.d + .3*k.w*k.skid + k.loose*1.2*k.d;
    for (const c of ACROSS) { const v = c*W, q = k.sh ? Math.max(-k.lim, Math.min(k.lim, v*k.sh)) : 0, x = k.x + k.rx*v + k.rz*q, z = k.z + k.rz*v - k.rx*q, g = world.ground(x, z);          // in a skid the row lies along the ski, so that the swept place ends just under it and not in a straight cut across
      a[o]=x; a[o+1]=g.y + .006; a[o+2]=z; a[o+3]=v; a[o+4]=k.s + q; a[o+5]=k.w; a[o+6]=k.d; a[o+7]=k.edge; a[o+8]=k.skid; a[o+9]=k.loose; a[o+10]=k.on; a[o+11]=k.rx; a[o+12]=k.rz; a[o+13]=g.nx; a[o+14]=g.nz; o += STRIDE;
      if (x<p.lo.x) p.lo.x=x; if (x>p.hi.x) p.hi.x=x; if (z<p.lo.z) p.lo.z=z; if (z>p.hi.z) p.hi.z=z; if (g.y<p.lo.y) p.lo.y=g.y; if (g.y>p.hi.y) p.hi.y=g.y; }
    p.b.addUpdateRange(i*NV*STRIDE, NV*STRIDE); p.b.needsUpdate = true; }
  function show(p){ p.g.setDrawRange(0, Math.max(0, p.n-1) * (NV-1) * 6); p.g.boundingSphere.center.addVectors(p.lo, p.hi).multiplyScalar(.5); p.g.boundingSphere.radius = p.lo.distanceTo(p.hi)*.5 + 1; }

  let play = null;
  const size = K.window, rt = new T.WebGLRenderTarget(K.texels, K.texels, { type:T.HalfFloatType, depthBuffer:false, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true, anisotropy:4 }); let wanted = false;
  const cam = new T.OrthographicCamera(-size/2, size/2, size/2, -size/2, 1, 3000); cam.up.set(0,0,-1); const here = new T.Vector3(), old = new T.Color();
  const out = { get map(){ wanted = true; return rt.texture; }, rect:new T.Vector4(0, 0, size, size / K.texels), renderer,
    // Paste into a snow shader (it must know gX, gY = how the place changes from pixel to pixel). `trackG(xz)`: height (m, below 0 = pressed down), pressed 0..1, loose 0..1, sky hidden 0..1. `trackNear(xz)`: 0 = nothing within half a metre. All 0 outside the window.
    glsl:/* glsl */`uniform sampler2D uTracks; uniform vec4 uTracksAt;
vec4 trackCut(vec4 t, vec2 u){ vec2 e = smoothstep(.5, .46, abs(u)); t = max(t, 0.); return vec4(t.g*(1. - .9*smoothstep(0., .035, t.r)) - min(t.r, .6), smoothstep(.002, .016, t.r), min(t.b, 1.), min(t.a, 1.)) * e.x * e.y; }
vec4 trackG(vec2 p){ vec2 u = (p - uTracksAt.xy) / uTracksAt.z; return trackCut(textureGrad(uTracks, vec2(u.x, -u.y) + .5, gX*vec2(1.,-1.)/uTracksAt.z, gY*vec2(1.,-1.)/uTracksAt.z), u); }
float trackL(vec2 p, float l){ vec2 u = (p - uTracksAt.xy) / uTracksAt.z; return trackCut(textureLod(uTracks, vec2(u.x, -u.y) + .5, l), u).r; }
float trackNear(vec2 p){ vec2 u = (p - uTracksAt.xy) / uTracksAt.z; if (max(abs(u.x), abs(u.y)) > .5) return 0.; vec4 t = textureLod(uTracks, vec2(u.x, -u.y) + .5, 5.); return t.r + t.g + t.a*.05; }`,
    glslV:/* glsl */`uniform sampler2D uTracks; uniform vec4 uTracksAt; float trackV(vec2 p){ vec2 u = (p - uTracksAt.xy) / uTracksAt.z, e = smoothstep(.5, .46, abs(u)); vec4 t = max(textureLod(uTracks, vec2(u.x, -u.y) + .5, 1.), 0.); return (t.g*(1. - .9*smoothstep(0., .035, t.r)) - min(t.r, .6)) * e.x * e.y; }`,
    lines:true };       // set to false when the world draws the near ones itself
  world.tracks = out;

  return { out, rt, top, material:lines, uniforms:uni, noise:tex,
    me, people, person, get clock(){ return clock; }, get playing(){ return !!play; },
    // i: 0 left ski, 1 right ski, 2 a body that slides.  { x, z, dirx, dirz (travel), edge, on, w, d, skid, loose }.  o = whose, rough = coarser for those far away
    // rows lie half a metre apart, closer in tight and slow turns, or those get corners
    lay(i, k, o = me, rough = 1){ const P = o.pens[i]; const L = Math.hypot(k.dirx, k.dirz) || 1; k.rx = -k.dirz / L; k.rz = k.dirx / L; if (k.yaw !== undefined) { const ax = Math.sin(k.yaw), az = Math.cos(k.yaw), sa = ax*k.rx + az*k.rz, ca = ax*k.rz - az*k.rx, m = Math.min(1, Math.max(0, (Math.abs(sa) - .10) / .22)); k.sh = m ? ca / sa * m*m*(3 - 2*m) : 0; k.lim = .85 * Math.abs(ca); } else k.sh = 0; const l = P.last; let fix = true;
      if (l) { const d = Math.hypot(k.x-l.x, k.z-l.z); if (d < .015) return; k.s = l.s + d; if (d > 6 * rough) { this.lift(i, o); k.on = 0; } const turn = Math.abs(Math.atan2(l.rx*k.rz - l.rz*k.rx, l.rx*k.rx + l.rz*k.rz)), same = Math.abs(l.w-k.w) < .02 && Math.abs(l.edge-k.edge) < .1 && Math.abs(l.d-k.d) < .02 && l.on === k.on; fix = d > K.spacing * rough * (same && turn < .02 ? 3 : 1) || (rough < 2 && d > .035 && (turn > .07 || Math.abs((l.sh || 0) - (k.sh || 0)) > .25)); if (!fix && rough > 1) return; }
      if (!P.at || P.at.n > CHUNK) { const old = P.at; if (old) old.head = 1e9; P.at = piece(o); pieces.push(P.at); if (old && l) { row(P.at, 0, l); P.at.n = 1; } }
      if (l) { row(P.at, P.at.n, k); P.at.n += 1; show(P.at); if (fix) P.last = { ...k }; else P.at.n -= 1; }
      else { k.s = 0; row(P.at, 0, k); P.at.n = 1; P.last = { ...k }; }
      P.at.head = i < 2 && o !== me && rough > 1.2 ? 1e9 : k.s; let mine = 0; if (P.at.n < 3) { for (const p of pieces) if (p.who === o) mine++; if (mine * CHUNK > o.keep + CHUNK * 3) { const j = pieces.findIndex(p => p.who === o), p = pieces.splice(j, 1)[0]; group.remove(p.m); top.remove(p.f); p.g.dispose(); } } },
    // The run once more, in `seconds`, as light along the lines: everybody's, in the same moment as they were skied. Called when the player is home; 0 stops it.
    gleam(seconds = K.gleam, wait = 0){ play = seconds && today(me).length > 2 ? { t:-wait, of:seconds, t0:0, t1:0 } : null; if (!play) for (const o of people) o.on = 0; },
    // a second set of pens for a run that somebody has already made when we first see them
    earlier(o){ const e = Object.create(o); e.run = 'before ' + o.run + '.' + o.runs.length; e.pens = [0,1,2].map(() => ({ at:null, last:null })); e.diary = []; o.runs.unshift({ run:e.run, diary:e.diary }); return e; },
    noteAt(e, t){ const l = e.pens[0].last, d = e.diary; if (l && (!d.length || t - d[d.length-1][0] > .25)) d.push([t, l.s]); },
    note(o = me){ const l = o.pens[0].last, d = today(o); if (l && (!d.length || clock - d[d.length-1][0] > .25)) d.push([clock, l.s]); },
    shine(dt, home = 0){ clock += dt; together += ((home ? 1 : 0) - together) * Math.min(1, dt * .9); if (!play) return; play.t += dt; const u = play.t / play.of; if (u > 1.15) { play = null; for (const o of people) o.on = 0; return; } if (u < 0) return; if (!play.t1) { const d = today(me); play.t0 = d[0][0]; play.t1 = d[d.length-1][0]; }
      const t = play.t0 + Math.min(1, u) * (play.t1 - play.t0), all = Math.min(1, u * 12) * (1 - Math.max(0, (u - 1) / .15)); for (const o of people) { o.on = 0; for (const { run, diary:D } of o.runs) { if (D.length < 3 || t < D[0][0] || t > D[D.length-1][0] + (o === me ? 1e9 : 6)) continue; let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; D[m][0] < t ? a = m : b = m; }
        const A = D[a], B = D[b]; o.at = A[1] + (B[1] - A[1]) * Math.min(1, (t - A[0]) / Math.max(1e-3, B[0] - A[0])); o.on = all * (o === me ? 1 : 1 - Math.min(1, Math.max(0, t - D[D.length-1][0]) / 6)); o.gRun = run; } } },
    lift(i, o = me){ const P = o.pens[i]; if (P.last && P.last.on) { P.last.on = 0; if (P.at.n) row(P.at, P.at.n-1, P.last); } },
    frame(x, y, z, eye){ if (eye) for (const p of pieces) { const c = p.g.boundingSphere, d = Math.hypot(c.center.x - eye.x, c.center.y - eye.y, c.center.z - eye.z); p.m.layers.mask = (d - c.radius < 2600 ? 1 : 0) | (d + c.radius > 2600 ? 2 : 0); }
      uni.uSun.value.copy(world.sun); if (world.light) { const a = world.light.sun, b = world.light.sky; a && uni.uSunC.value.setRGB(a.x ?? a.r, a.y ?? a.g, a.z ?? a.b); b && uni.uSkyC.value.setRGB(b.x ?? b.r, b.y ?? b.g, b.z ?? b.b); }
      uni.uAt.value.copy(out.rect); uni.uAt.value.w = out.lines === 'far' ? 1 : 0;
      uni.uView.value.set(renderer.domElement.width, renderer.domElement.height); here.set(x, y, z); },
    // the view from above, drawn when everybody has their skis where they will be seen
    map(){ if (!wanted) return; const t = size / K.texels, { x, y, z } = here, X = Math.round(x/t)*t, Z = Math.round(z/t)*t; out.rect.set(X, Z, size, t); uni.uAt.value.x = X; uni.uAt.value.y = Z; cam.position.set(X, y + 1500, Z); cam.lookAt(X, y, Z); cam.updateMatrixWorld(); for (const p of pieces) { const c = p.g.boundingSphere; p.f.visible = p.n > 1 && Math.hypot(c.center.x - X, c.center.z - Z) < c.radius + size*.71; }
      const was = renderer.getRenderTarget(), c = renderer.getClearColor(old), a = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(top, cam); renderer.setRenderTarget(was); renderer.setClearColor(c, a); },
    reset(o = me){ o.run++; o.runs.push({ run:o.run, diary:[] }); if (o.runs.length > 4) o.runs.shift(); if (o === me) { play = null; for (const x of people) x.on = 0; } for (const P of o.pens) { P.at = null; P.last = null; } },            // old lines stay: the mountain remembers
    leave(o){ o.gone = true; for (const P of o.pens) { P.at = null; } const gone = [...people].filter(x => x.gone); if (gone.length > 8) people.delete(gone[0]); },   // somebody went home; their lines stay
    clear(){ for (const p of pieces) { group.remove(p.m); top.remove(p.f); p.g.dispose(); } pieces.length = 0; this.reset(); },
    show(v){ group.visible = v; top.visible = v; }, get count(){ return pieces.length; } };
}
