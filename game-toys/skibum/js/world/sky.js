// Air and sky, worked out from how sunlight scatters: colour of sun and sky at any height of the sun, and the haze that gives depth. After Hillaire 2020 (method), own code.
import * as T from 'three';
import { AIR } from './look.js';
const QUAD = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), 3)), null); QUAD.frustumCulled = false; const QS = new T.Scene(); QS.add(QUAD); const QC = new T.Camera();
export function pass(renderer, material, target){ const m = QUAD.material; QUAD.material = material; const t = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(QS, QC); renderer.setRenderTarget(t); QUAD.material = m; }
export const FULL = `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }`;
export const quad = (uniforms, fragmentShader, more = {}) => new T.ShaderMaterial({ uniforms, vertexShader:FULL, fragmentShader:'varying vec2 vUv;\n' + fragmentShader, depthTest:false, depthWrite:false, toneMapped:false, ...more });
const rt = (w, h, more = {}) => new T.WebGLRenderTarget(w, h, { type:T.HalfFloatType, depthBuffer:false, minFilter:T.LinearFilter, magFilter:T.LinearFilter, ...more });

const MEDIUM = /* glsl */`
#define PI 3.14159265
const float RG = 6360., RT = 6460.; uniform vec4 uAir; // rayleigh, mie, g, mie height
void medium(float h, out vec3 ray, out float mie, out vec3 ext){ ray = vec3(5.802,13.558,33.1)*1e-3*uAir.x*exp(-h/8.); mie = 3.996e-3*uAir.y*exp(-h/uAir.w); float oz = max(0., 1.-abs(h-25.)/15.); ext = ray + mie*1.11 + vec3(.650,1.881,.085)*1e-3*oz; }
float hit(vec3 o, vec3 d, float r){ float b = dot(o,d), c = dot(o,o)-r*r, q = b*b-c; if (q < 0.) return -1.; q = sqrt(q); float t = -b-q; return t > 0. ? t : (-b+q > 0. ? -b+q : -1.); }
vec2 tuv(float r, float mu){ float H = sqrt(RT*RT-RG*RG), rho = sqrt(max(0., r*r-RG*RG)), q = r*r*(mu*mu-1.)+RT*RT, d = max(0., -r*mu+sqrt(max(q,0.))), a = RT-r, b = rho+H; return vec2((d-a)/(b-a), rho/H); }`;
const U = { uAir:{ value:new T.Vector4(AIR.rayleigh, AIR.mie, AIR.mieG, AIR.mieHeight) } };

export function makeSky(renderer){
  const trans = rt(256, 64), multi = rt(32, 32), view = rt(256, 192, { type:T.FloatType, wrapS:T.RepeatWrapping }), sun = { value:new T.Vector3() }, uH = { value:.6 };
  const mT = quad({ ...U }, MEDIUM + `void main(){ float H = sqrt(RT*RT-RG*RG), rho = H*vUv.y, r = sqrt(rho*rho+RG*RG), a = RT-r, b = rho+H, d = a+vUv.x*(b-a), mu = d == 0. ? 1. : clamp((H*H-rho*rho-d*d)/(2.*r*d), -1., 1.);
    vec3 o = vec3(0,r,0), v = vec3(sqrt(1.-mu*mu),mu,0), s = vec3(0); float L = hit(o,v,RT), dt = L/40.; for (int i=0;i<40;i++) { vec3 p = o+v*(float(i)+.5)*dt, ray, e; float m; medium(length(p)-RG, ray, m, e); s += e*dt; } gl_FragColor = vec4(exp(-s), 1.); }`);
  const SUNT = `uniform sampler2D uT, uM; vec3 sunT(float r, float mu){ float hz = -sqrt(max(0., 1.-RG*RG/(r*r))); return texture2D(uT, tuv(r, mu)).rgb * smoothstep(hz-.006, hz+.006, mu); }`;
  const mM = quad({ ...U, uT:{ value:trans.texture }, uM:{ value:null } }, MEDIUM + SUNT + `void main(){ float mu = vUv.x*2.-1., r = RG+.01+vUv.y*(RT-RG-.02); vec3 sd = vec3(sqrt(1.-mu*mu),mu,0), o = vec3(0,r,0), Ls = vec3(0), fm = vec3(0); const int N = 8;
    for (int a=0;a<N;a++) for (int b=0;b<N;b++) { float th = PI*(float(a)+.5)/float(N), c = 1.-2.*(float(b)+.5)/float(N), s = sqrt(1.-c*c); vec3 v = vec3(s*cos(th),c,s*sin(th)); float g = hit(o,v,RG), t = g > 0. ? g : hit(o,v,RT), dt = t/20.; vec3 T = vec3(1);
      for (int i=0;i<20;i++) { vec3 p = o+v*(float(i)+.5)*dt, ray, e; float m, R = length(p); medium(R-RG, ray, m, e); vec3 st = exp(-e*dt), sc = ray+m, k = (1.-st)/e*T; fm += k*sc; Ls += k*sc*sunT(R, dot(p,sd)/R)/(4.*PI); T *= st; }
      if (g > 0.) { vec3 p = o+v*g; Ls += T*sunT(RG+.01, dot(p,sd)/length(p))*max(0.,dot(p,sd)/length(p))*.6/PI; } }
    float n = float(N*N); gl_FragColor = vec4(Ls/n/(1.-fm/n), 1.); }`);
  // the sky seen from the mountain: u = direction round from the sun, v = height with most room near the horizon
  const mV = quad({ ...U, uT:{ value:trans.texture }, uM:{ value:multi.texture }, uSun:sun, uH }, MEDIUM + SUNT + `uniform vec3 uSun; uniform float uH; void main(){ float az = vUv.x*2.*PI, q = vUv.y*2.-1., el = sign(q)*q*q*PI*.5; vec3 v = vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az)), sd = vec3(sqrt(1.-uSun.y*uSun.y), uSun.y, 0.), o = vec3(0,RG+uH,0);
    float g = hit(o,v,RG), t = g > 0. ? g : hit(o,v,RT), c = dot(v,sd), pr = 3./(16.*PI)*(1.+c*c), G = uAir.z, pm = 3./(8.*PI)*(1.-G*G)*(1.+c*c)/((2.+G*G)*pow(1.+G*G-2.*G*c, 1.5)); vec3 L = vec3(0), T = vec3(1); float last = 0.;
    for (int i=0;i<40;i++) { float f = (float(i)+.4)/40.; f *= f; float x = f*t, dt = x-last; last = x; vec3 p = o+v*(x-dt*.4), ray, e; float m, R = length(p), mu = dot(p,sd)/R; medium(max(0.,R-RG), ray, m, e); vec3 st = exp(-e*dt), S = sunT(R,mu)*(ray*pr+m*pm) + texture2D(uM, vec2(mu*.5+.5, (R-RG)/(RT-RG))).rgb*(ray+m); L += T*(S-S*st)/e; T *= st; }
    if (g > 0.) { vec3 p = o+v*g; float mu = dot(p,sd)/length(p); L += T*.3*(sunT(RG+.01,mu)*max(0.,mu)/PI + texture2D(uM, vec2(mu*.5+.5, 0.)).rgb); } gl_FragColor = vec4(L, 1.); }`);
  pass(renderer, mT, trans); pass(renderer, mM, multi);
  const buf = new Float32Array(256*192*4), out = { view:view.texture, sun:sun.value, E:new T.Vector3(), sh:[0,1,2,3].map(() => new T.Vector3()), horizon:new T.Vector3() };
  // sunlight that reaches a height (km), by the same sums as above, done here so that everybody can use the number
  const sunAt = (hkm, sy) => { const t = [0,0,0], R0 = 6360+hkm, a = AIR; const b = R0*sy, L = -b+Math.sqrt(b*b-R0*R0+6460*6460); let last = 0; for (let i = 0; i < 80; i++) { const f = ((i+1)/80)**2*L, x = (f+last)/2, dt = f-last; last = f; const h = Math.max(0, Math.hypot(Math.sqrt(1-sy*sy)*x, R0+sy*x)-6360), r = Math.exp(-h/8)*1e-3*a.rayleigh, m = 3.996e-3*a.mie*1.11*Math.exp(-h/a.mieHeight), o = Math.max(0, 1-Math.abs(h-25)/15)*1e-3; t[0] += (5.802*r+m+.65*o)*dt; t[1] += (13.558*r+m+1.881*o)*dt; t[2] += (33.1*r+m+.085*o)*dt; } const below = sy < -.02 ? 0 : 1; return new T.Vector3(...t.map(x => Math.exp(-x)*below)); };
  out.set = (dir, power) => { sun.value.copy(dir); pass(renderer, mV, view); renderer.readRenderTargetPixels(view, 0, 0, 256, 192, buf); const sh = out.sh; sh.forEach(v => v.set(0,0,0)); out.horizon.set(0,0,0); let hn = 0;
    const saz = Math.atan2(dir.z, dir.x); for (let j = 96; j < 192; j++) { const q = (j+.5)/96-1, el = q*q*Math.PI/2, dw = 2*q/96*Math.PI/2*Math.cos(el)*2*Math.PI/256; for (let i = 0; i < 256; i++) { const az = (i+.5)/256*2*Math.PI + saz, k = (j*256+i)*4, d = [1, Math.cos(el)*Math.cos(az), Math.sin(el), Math.cos(el)*Math.sin(az)]; for (let s = 0; s < 4; s++) { sh[s].x += buf[k]*d[s]*dw; sh[s].y += buf[k+1]*d[s]*dw; sh[s].z += buf[k+2]*d[s]*dw; } if (j < 104) { out.horizon.x += buf[k]; out.horizon.y += buf[k+1]; out.horizon.z += buf[k+2]; hn++; } } }
    out.horizon.divideScalar(hn).multiplyScalar(power); sh.forEach(v => v.multiplyScalar(power)); out.power = power; out.E.copy(sunAt(.7, dir.y)).multiplyScalar(power); return out; };
  return out;
}
// Paste into shaders: skyAt(direction) and air(colour, metres, eye height, point height, direction)
export const SKY_GLSL = /* glsl */`
uniform sampler2D uSky; uniform float uAurora, uNight; uniform vec3 uSunDir, uSunE; uniform vec4 uSkyP; uniform vec4 uHaze; // power, sun azimuth, -, - | rayleigh, mie, sea haze, mie height (km)
vec3 skyBase(vec3 d){ float el = asin(clamp(d.y,-1.,1.)), az = atan(d.z,d.x)-uSkyP.y; float v = .5+.5*sign(el)*sqrt(abs(el)/1.5707963); return textureLod(uSky, vec2(az/6.2831853, v), 0.).rgb*uSkyP.x*mix(vec3(1.),vec3(.60,1.05,2.3),uNight) + uNight*vec3(.020,.045,.105)*(.45+.55*smoothstep(-.1,.7,d.y)) + uAurora*vec3(.004,.035,.026)*smoothstep(.02,.4,d.y); }
// the northern light in one small picture of the whole sky, made anew every frame; a higher lod is softer
uniform sampler2D uAurMap; vec3 aurAt(vec3 d, float lod){ return uAurora*textureLod(uAurMap, vec2(atan(d.z,d.x)/6.2831853, asin(clamp(d.y,0.,1.))/1.5707963), lod).rgb; }
vec3 skyAt(vec3 d){ return uAurora > 0. ? skyBase(d)+aurAt(d,1.5)*step(0.,d.y) : skyBase(d); }
float thick(float a, float b, float H){ float d = b-a; return abs(d) < .001 ? exp(-a/H) : H*(exp(-a/H)-exp(-b/H))/d; }
vec3 airT(float km, float a, float b){ return exp(-km*(vec3(5.802,13.558,33.1)*1e-3*uHaze.x*thick(a,b,8.) + 4.4e-3*uHaze.y*thick(a,b,uHaze.w) + uHaze.z*.045*thick(a,b,.16))); }
vec3 airGlow(vec3 dir){ return skyAt(normalize(vec3(dir.x, max(dir.y, .012)+.004, dir.z))); }
vec3 air(vec3 c, float m, float eyeY, float y, vec3 dir){ vec3 t = airT(m*.001, max(eyeY,0.)*.001, max(y,0.)*.001); return c*t + airGlow(dir)*(1.-t); }`;

export function noiseSheet(renderer){ const t = new T.WebGLRenderTarget(512, 512, { type:T.HalfFloatType, depthBuffer:false, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, minFilter:T.LinearMipmapLinearFilter, magFilter:T.LinearFilter, generateMipmaps:true, anisotropy:3 });
  const m = quad({}, `vec2 h2(ivec2 i, int s){ uvec2 q = uvec2(i+s*131)*uvec2(1597334673U,3812015801U); uint n = (q.x^q.y)*1597334673U; uvec2 r = n*uvec2(1597334673U,3812015801U); r ^= r>>15; return vec2(r&0xffffffU)/16777215.; }
    float gn(vec2 u, int n, int s){ vec2 p = u*float(n), i = floor(p), f = p-i, w = f*f*f*(f*(f*6.-15.)+10.); float v[4]; for (int k=0;k<4;k++) { ivec2 o = ivec2(k&1,k>>1), c = (ivec2(i)+o)%n; vec2 g = h2(c,s)*2.-1.; v[k] = dot(g, f-vec2(o)); } return mix(mix(v[0],v[1],w.x),mix(v[2],v[3],w.x),w.y); }
    float fb(vec2 u, int n, int s, int o){ float a = 1., r = 0.; for (int i=0;i<o;i++) { r += a*gn(u,n,s+i); n *= 2; a *= .52; } return r; }
    void main(){ vec2 u = vUv, wv = u+vec2(fb(u,4,40,3),fb(u,4,50,3))*.035; float r = .5+.62*fb(wv,4,1,6), g = .5+.62*fb(u,16,10,5), a = .5+.6*fb(u,96,20,2)+.25*(h2(ivec2(gl_FragCoord.xy),9).x-.5), c = 1.; vec2 p = u*24.; ivec2 ip = ivec2(floor(p)); for (int j=-1;j<2;j++) for (int i=-1;i<2;i++) { ivec2 q = ip+ivec2(i,j); vec2 o = vec2(q)+h2((q+24)%24,30)-p; c = min(c, dot(o,o)); } gl_FragColor = vec4(r, g, sqrt(c), a); }`); pass(renderer, m, t); return t.texture; }

// Northern light: four curtains, folded along lines, 95 to 260 km up. Three lie from east to west in the north, the fourth stands behind the mountain.
const AURORA = /* glsl */`
vec3 aurora(vec3 d, float j, int N){ vec3 au = vec3(0.); float T = uTime; for (int i=0;i<N;i++) { float f = (float(i)+j)/float(N), hgt = .95+1.65*f*f, k = hgt/(max(d.y,0.)+.045); vec2 w = vec2(d.x, -d.z)*k, w4 = vec2(w.x*.50+w.y*.866, w.x*.866-w.y*.50); vec4 a = textureLod(uNoise, vec2(w.x*.021+T*.0009, .13+T*.0006), 3.), b = textureLod(uNoise, vec2(w.x*.11-T*.0021, .57), 2.); float ray = textureLod(uNoise, vec2(w.x*1.15+T*.004+b.r*.6, .31), 0.).g; float s = 0.;
    for (int q=0;q<3;q++) { float Q = float(q), y = .75+Q*Q*1.5+Q*.9+(a[q]-.5)*(3.2+Q*2.4)+(b.r-.5)*1.5+.20*sin(w.x*(1.9-.4*Q)+T*.13+Q*2.+a.r*9.), x = (w.y-y)/(.050+.030*Q+.02*k*.2); s += exp(-x*x)*(1.-.22*Q)*smoothstep(.34,.60,textureLod(uNoise,vec2(w.x*.045+Q*.37-T*.0013,.83),3.).r); }
    { float c = textureLod(uNoise, vec2(w4.x*.030-T*.0011,.41), 3.).r, e = textureLod(uNoise, vec2(w4.x*.14+T*.0019,.77), 2.).r, y = 2.20+(c-.5)*1.5+(e-.5)*.8+.13*sin(w4.x*2.3+T*.16+c*8.), x = (w4.y-y)/(.075+.004*k), r4 = textureLod(uNoise, vec2(w4.x*1.05-T*.004+e*.5,.09), 0.).g; s += exp(-x*x)*.85*(.35+1.3*r4)*(1.-smoothstep(1.8,4.6,abs(w4.x))); }
    vec3 col = mix(vec3(.12,1.,.44), vec3(.62,.20,.95), smoothstep(.35,1.,f)); col = mix(vec3(.75,.35,.55), col, smoothstep(0.,.08,f)); au += col*s*(.25+1.6*ray*ray*1.6)*exp(-f*3.0)*smoothstep(0.,.05,f); }
  return au*(13.5/float(N))*smoothstep(.01,.10,d.y); }`;
export const DOME = SKY_GLSL + /* glsl */`
uniform mat4 uUnview; uniform sampler2D uNoise, uAurScreen; uniform float uTime;
uniform float uClouds, uStars, uHalo; uniform vec3 uEye, uSh[4];
float hg(float c, float g){ return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5)); }
void main(){ vec4 q = uUnview*vec4(vUv*2.-1., 1., 1.); vec3 d = normalize(q.xyz/q.w); vec3 c = skyBase(d); float cs = dot(d,uSunDir);
  if (uClouds > 0. && d.y > -.02) {                                                                      // high ice clouds, combed by the wind
    float t = 8.5/(max(d.y,0.)+.055); vec2 p = d.xz*t+uEye.xz*.001; vec2 w = vec2(p.x*.93+p.y*.37, p.y*.93-p.x*.37); vec4 a = texture2D(uNoise, w*vec2(.0042,.0125)+uTime*vec2(.00006,0.)), b = texture2D(uNoise, w*vec2(.013,.052)+a.rg*.12), e = texture2D(uNoise, w*vec2(.05,.13)+b.rg*.1), f = texture2D(uNoise, p*.0021+.37);
    float m = smoothstep(.62-.26*uClouds,.95-.2*uClouds, a.r*.55+b.g*.30+e.g*.16+(f.r-.5)*.55); m *= smoothstep(-.005,.09,d.y); float k = 1.-exp(-m*1.5); vec3 lit = uSunE*(hg(cs,.72)*1.5+hg(cs,.2)*.55+.018)+uSh[0]*.09; float dist = min(t*1.0,160.); vec3 cl = lit*(.55+.45*e.r); vec3 T = airT(dist*.55, .9, 7.); cl = cl*T+c*(1.-T*.85); c = mix(c, cl, k*.82); }
  float sd = acos(clamp(cs,-1.,1.));
  if (uHalo > 0. && d.y > -.01) {                                                        // ice crystals in the air: ring, two mock suns, a pillar
    float az = abs(atan(d.z,d.x)-uSkyP.y); az = min(az, 6.2831853-az); float dy = asin(d.y)-asin(uSunDir.y); vec3 r = vec3(sd)-vec3(.376,.386,.396); vec3 ring = exp(-r*r*5200.)*step(.376,sd+.02)+exp(-max(vec3(0.),r)*9.)*.16*step(vec3(0.),r); vec3 pq = vec3(az)-vec3(.385,.396,.409)/max(.3,cos(asin(uSunDir.y))); vec3 dog = (exp(-pq*pq*2600.)+exp(-max(vec3(0),pq)*14.)*.30*step(vec3(0),pq))*exp(-dy*dy*900.); float pil = exp(-az*az*2600.)*exp(-abs(dy)*9.)*.35; c += uSunE*uHalo*(ring*.0060+dog*.055+pil*.020)*smoothstep(-.005,.03,d.y); } vec3 disc = uSunE/6.8e-5*.02; c += disc*smoothstep(.0062,.0046,sd)*step(-.004,d.y);
  if (uStars > 0. && d.y > 0.) {
    vec3 q3 = d*190.; vec3 i3 = floor(q3); vec3 h = fract(sin(vec3(dot(i3,vec3(12.99,78.23,37.72)),dot(i3,vec3(39.35,11.14,83.15)),dot(i3,vec3(73.16,52.24,9.15))))*43758.55); vec3 o = q3-i3-.5-(h-.5)*.6; float st = step(.965,h.x)*exp(-dot(o,o)*60.)*(.25+4.*pow(h.y,7.)); vec4 mw = texture2D(uNoise, vec2(d.x*.4+d.z*.3, d.y*.5+d.x*.1)); c += uStars*st*mix(vec3(1.,.82,.65),vec3(.75,.88,1.2),h.z)*(.7+.3*sin(uTime*(3.+5.*h.z)+h.y*60.))*1.6*smoothstep(0.,.25,d.y);
    if (uAurora > 0.) { vec2 e = 1.15/vec2(textureSize(uAurScreen,0)); vec3 a = texture2D(uAurScreen,vUv).rgb*.25; for (int i=0;i<4;i++) { vec2 o = vec2(i&1, i>>1)*2.-1.; a += texture2D(uAurScreen,vUv+o*e).rgb*.0625+texture2D(uAurScreen,vUv+vec2(i<2 ? o.x : 0., i<2 ? 0. : o.x)*e*1.4).rgb*.125; } c += uAurora*a; } }
  gl_FragColor = vec4(c, 1.); }`;

export function auroraMap(renderer, uniforms, unview){ const t = new T.WebGLRenderTarget(256, 64, { type:T.HalfFloatType, depthBuffer:false, wrapS:T.RepeatWrapping, minFilter:T.LinearMipmapLinearFilter, magFilter:T.LinearFilter, generateMipmaps:true }), m = quad(uniforms, 'uniform sampler2D uNoise; uniform float uTime;' + AURORA + 'void main(){ float az = vUv.x*6.2831853, el = vUv.y*1.5707963; gl_FragColor = vec4(aurora(vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az)), .5, 12), 1.); }'); const half = new T.WebGLRenderTarget(8, 8, { type:T.HalfFloatType, depthBuffer:false, minFilter:T.LinearFilter, magFilter:T.LinearFilter }), size = new T.Vector2();
  const ms = quad({ ...uniforms, uUnview:unview }, 'uniform sampler2D uNoise; uniform float uTime; uniform mat4 uUnview;' + AURORA + 'void main(){ vec4 q = uUnview*vec4(vUv*2.-1., 1., 1.); vec3 d = normalize(q.xyz/q.w); gl_FragColor = d.y > .005 ? vec4(aurora(d, fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), 24), 1.) : vec4(0.); }');
  return { texture:t.texture, screen:half.texture, draw(){ pass(renderer, m, t); renderer.getDrawingBufferSize(size); const w = size.x >> 1, h = size.y >> 1; if (half.width !== w || half.height !== h) half.setSize(w, h); pass(renderer, ms, half); } }; }
