// The light every surface shares: sun with shadows, sky from above, the bright sea of mist from below.
import * as T from 'three'; import { makeSky, SKY_GLSL } from './sky.js'; import { AIR, LIGHT, MIST } from './look.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const LIGHT_GLSL = SKY_GLSL + /* glsl */`
#define PI 3.14159265
uniform vec3 uSh[4], uBounce, uEye; uniform float uTime; uniform highp sampler2DShadow uNearMap, uFarMap; uniform mat4 uNearM, uFarM; uniform vec4 uShade; // 1/size near, 1/size far, soft near, soft far
float sat(float x){ return clamp(x, 0., 1.); }
vec3 skyLight(vec3 n){ return max(vec3(0), uSh[0]*.25 + .5*(uSh[1]*n.x + uSh[2]*n.y + uSh[3]*n.z)) + uBounce*(.5-.5*n.y); }
float dither(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
const vec2 RING[8] = vec2[8](vec2(.35,.1),vec2(-.28,.42),vec2(-.62,-.22),vec2(.12,-.68),vec2(.78,.45),vec2(-.1,.95),vec2(-.9,.35),vec2(.7,-.72));
float far1(vec3 p){ vec3 s = (uFarM*vec4(p,1.)).xyz, e = abs(s-.5); float o = max(e.x,e.y); if (o > .5 || e.z > .5) return 1.; return mix(textureLod(uFarMap, s, 0.), 1., smoothstep(.40,.495,o)); }
float sunAt(vec3 p, vec3 n, float r){ float a = r*6.2831853, c = cos(a), d = sin(a); mat2 m = mat2(c,d,-d,c); vec3 q = p+n*.05+uSunDir*.045, s = (uNearM*vec4(q,1.)).xyz; vec2 e = abs(s.xy-.5); float edge = max(e.x,e.y), near = 0., fr = 0., w = smoothstep(.49,.42,edge)*step(abs(s.z-.5),.5);
  if (w > 0.) { for (int i=0;i<8;i++) near += textureLod(uNearMap, vec3(s.xy+m*RING[i]*uShade.x*uShade.z, s.z), 0.); near *= .125; }
  q = p+n*.42+uSunDir*.25; s = (uFarM*vec4(q,1.)).xyz; if (any(greaterThan(abs(s-.5),vec3(.5)))) fr = 1.; else { for (int i=0;i<4;i++) fr += textureLod(uFarMap, vec3(s.xy+m*RING[i*2]*uShade.y*uShade.w, s.z), 0.); fr *= .25; } return mix(fr, min(near, max(fr, step(.5,w)*near)), w); }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float smith(float nl, float nv, float a){ float a2 = a*a; return .5/max(1e-4, nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)); }
// what a smooth surface mirrors: the sky, a line of hills, the bright mist below
vec3 mirror(vec3 r, float rough){ float y = r.y+.02; vec3 up = skyAt(normalize(vec3(r.x, max(r.y,.0)+.02+rough*.35, r.z))), low = uBounce*(1./PI)*mix(.75,1.25,sat(dot(normalize(r.xz+1e-4),normalize(uSunDir.xz))*.5+.5)); return mix(low, up, smoothstep(-.10-rough*.6, .06+rough*.6, y)); }
vec3 gloss(vec3 n, vec3 v, float rough, vec3 f0, float sun, float open){ float a = rough*rough, nv = max(.02,dot(n,v)), nl = sat(dot(n,uSunDir)); vec3 h = normalize(v+uSunDir); float vh = sat(dot(v,h)); vec3 F = f0+(1.-f0)*pow(1.-vh,5.); vec3 s = uSunE*nl*sun*F*min(60.,ggx(sat(dot(n,h)),a)*smith(nl,nv,a)); vec3 R = reflect(-v,n), Fe = f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.); return s+mirror(R,rough)*Fe*open; }`;
export function makeLight(renderer){
  const sky = makeSky(renderer), D = Math.PI/180, sun = V(), E = V(); { const a = LIGHT.sun[0]*D, e = LIGHT.sun[1]*D; sun.set(Math.sin(a)*Math.cos(e), Math.sin(e), -Math.cos(a)*Math.cos(e)); } sky.set(sun, AIR.sunPower); E.copy(sky.E); const up = sky.sh[0].clone().multiplyScalar(.25).addScaledVector(sky.sh[2], .5);
  const map = n => { const t = new T.WebGLRenderTarget(n, n, { depthBuffer:true, colorSpace:T.NoColorSpace, format:T.RedFormat, type:T.UnsignedByteType }); t.depthTexture = new T.DepthTexture(n, n, T.UnsignedIntType); t.depthTexture.compareFunction = T.LessEqualCompare; t.depthTexture.magFilter = t.depthTexture.minFilter = T.LinearFilter; return t; };
  const near = map(2048), far = map(2048), cam = () => { const c = new T.OrthographicCamera(-1, 1, 1, -1, .1, 400); c.matrixAutoUpdate = true; return c; }, cn = cam(), cf = cam(), bias = new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  const U = { uSky:{ value:sky.view }, uSunDir:{ value:sun }, uSunE:{ value:E }, uSkyP:{ value:new T.Vector4(AIR.sunPower, Math.atan2(sun.z, sun.x), 0, 0) }, uHaze:{ value:new T.Vector4(AIR.rayleigh, AIR.mie, AIR.lowHaze, AIR.mieHeight) }, uSh:{ value:sky.sh }, uBounce:{ value:up.clone().addScaledVector(E, Math.max(.05, sun.y)).multiplyScalar(LIGHT.bounce) }, uEye:{ value:V() }, uTime:{ value:0 },
    uNearMap:{ value:near.depthTexture }, uFarMap:{ value:far.depthTexture }, uNearM:{ value:new T.Matrix4() }, uFarM:{ value:new T.Matrix4() }, uShade:{ value:new T.Vector4(1/2048, 1/2048, 2.2, 1.6) } };
  const side = V().crossVectors(V(0,1,0), sun).normalize(), top = V().crossVectors(sun, side); const place = (c, at, r, deep, size, m) => { const x = at.dot(side), y = at.dot(top), s = 2*r/size, X = Math.round(x/s)*s, Y = Math.round(y/s)*s; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = deep*2+(r > 50 ? 320 : 0); c.position.copy(at).addScaledVector(side, X-x).addScaledVector(top, Y-y).addScaledVector(sun, deep); c.up.copy(top); c.lookAt(V().copy(c.position).sub(sun)); c.updateProjectionMatrix(); c.updateMatrixWorld(); m.multiplyMatrices(bias, c.projectionMatrix).multiply(c.matrixWorldInverse); };
  const gl = renderer; return { U, sky, sun, near, far, cn, cf, casters:{ near:new T.Scene(), far:new T.Scene() }, reach:15,
    aim(at, whole){ place(cn, at, this.reach, 90, 2048, U.uNearM.value); place(cf, whole, 112, 200, 2048, U.uFarM.value); },
    draw(){ const was = gl.getRenderTarget(); for (const [m, c, s] of [[near, cn, this.casters.near], [far, cf, this.casters.far]]) { gl.setRenderTarget(m); gl.clear(true, true, false); gl.render(s, c); } gl.setRenderTarget(was); } };
}
