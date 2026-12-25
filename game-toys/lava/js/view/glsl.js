// Shared light, air and shadow. One night, one place, used by everything that is drawn.
import * as T from 'three'; import { LOOK as L } from './look.js';
const v3 = a => new T.Vector3(...(a || [0, 0, 0])), k3 = (a, s) => v3(a).multiplyScalar(s);
export const U = {
  uTime: { value: 0 }, uMix: { value: 1 }, uCam: { value: v3() }, uRes: { value: new T.Vector2(1, 1) },
  uMoon: { value: v3(L.moon.from).normalize() }, uMoonC: { value: k3(L.moon.colour, L.moon.strength) }, uTop: { value: v3(L.sky.top) }, uHor: { value: v3(L.sky.horizon) }, uGnd: { value: v3(L.sky.ground) },
  uGlowD: { value: v3([.07, .36, -.93]).normalize() }, uGlowC: { value: k3(L.mountain.colour, L.mountain.strength) },
  uAir: { value: new T.Vector3(L.air.haze, L.air.height, L.air.low) },
  uLampP: { value: v3() }, uLampD: { value: v3([0, 0, 1]) }, uLampC: { value: v3() }, uLampK: { value: new T.Vector2(L.lamp.wide, L.lamp.soft) }, uLampR: { value: v3([1, 0, 0]) },
  uBackP: { value: v3() }, uBackD: { value: v3([0, -1, 0]) }, uBackC: { value: v3() },
  uFlashP: { value: new T.Vector4(0, -99, 0, 1) }, uFlashC: { value: v3() },
  uShA: { value: null }, uShRect: { value: Array.from({ length: 5 }, () => new T.Vector4()) }, uMV: { value: new T.Matrix4() }, uMW: { value: new T.Matrix4() }, uMM: { value: new T.Matrix4() }, uMF: { value: new T.Matrix4() }, uML: { value: new T.Matrix4() }, uShT: { value: new T.Vector4(1 / 4096, 1 / 3584, 1, .13) },
  uFire: { value: L.lava.strength }, uFine: { value: 1 }, uGlowOn: { value: 0 }, uVentP: { value: v3([0, 0, 0]) }, uVentC: { value: new T.Color(0, 0, 0) }, uVentK: { value: 0 }, uVentS: { value: 1 }, uDepth: { value: null }, uNear: { value: new T.Vector2(.5, 14000) }, uDay: { value: 0 }, uThrow: { value: L.lava.throws }, uGlowV: { value: null }, uGlowG: { value: null }, uGlowH: { value: null },
};
export const PREC = 'precision highp float;precision highp int;precision highp sampler2DShadow;\n';
export const HASH = /* glsl */`
uint hsh(ivec3 p){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u + uint(p.z)*1440662683u; h = (h^(h>>13))*1274126177u; h ^= h>>16; h *= 2246822519u; return h^(h>>13); }
float rnd(ivec3 p){ return float(hsh(p))/4294967296.; }
float vni(vec2 p, int s){ vec2 i = floor(p), f = p-i; f = f*f*f*(f*(f*6.-15.)+10.); ivec2 k = ivec2(i); return mix(mix(rnd(ivec3(k,s)),rnd(ivec3(k+ivec2(1,0),s)),f.x),mix(rnd(ivec3(k+ivec2(0,1),s)),rnd(ivec3(k+1,s)),f.x),f.y); }
float fbmi(vec2 p, int n, int s){ float a = .5, r = 0., t = 0.; for(int k=0;k<n;k++){ r += a*vni(p,s+k); t += a; p = vec2(p.x*1.62+p.y*1.18+7.3, p.y*1.62-p.x*1.18+3.1); a *= .5; } return r/t; }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vn(p); p = p*2.03+17.1; a *= .5; } return s/.9375; }
`;
export const AIR = /* glsl */`
uniform float uTime, uMix; uniform vec3 uCam, uMoon, uMoonC, uTop, uHor, uGnd, uGlowD, uGlowC, uAir; uniform vec2 uRes;
float sat(float x){ return clamp(x,0.,1.); } vec3 sat3(vec3 x){ return clamp(x,0.,1.); }
// The colour of the night in a direction: sky, haze, light from above and reflections all come from here
vec3 night(vec3 d){ float h = max(d.y,0.); vec2 m = normalize(uMoon.xz), g = normalize(uGlowD.xz), e = normalize(d.xz+1e-5); float a = dot(m,e)*.5+.5, b = sat(dot(g,e)*.5+.5);
  vec3 c = mix(uTop, uHor*(.62+.75*a*a), exp(-h*4.2)); float s = max(dot(d,uMoon),0.); c += uMoonC*(pow(s,9.)*.045+pow(s,90.)*.11+.014*exp(-h*7.)); /* the last: low mist that the moon shines on */ c += uGlowC*(pow(b,9.)*exp(-h*3.4)*1.5); return c; }
float through(vec3 P){ vec3 d = P-uCam; float L = length(d); d /= L; float k = 1./uAir.y, y0 = max(uCam.y,0.)*k, dy = d.y*L*k; return exp(-(uAir.x*L*exp(-y0)*(abs(dy)>1e-3?(1.-exp(-dy))/dy:1.)+uAir.x*.10*L)); }
vec3 air(vec3 c, vec3 P){ vec3 d = normalize(P-uCam); float f = through(P); return mix(night(normalize(vec3(d.x,max(d.y,0.)*.5+.02,d.z)))*.95, min(c,vec3(300.)), f); }
`;
import { GLOW } from './glowread.js';
export const LIGHT = AIR + /* glsl */`
uniform vec3 uVentP, uVentC;
uniform vec3 uLampP, uLampD, uLampC, uLampR, uBackP, uBackD, uBackC, uFlashC; uniform vec4 uFlashP; uniform vec2 uLampK; uniform sampler2DShadow uShA; uniform vec4 uShRect[5]; uniform mat4 uMM, uMF, uML, uMV, uMW; uniform vec4 uShT; ${GLOW}
// All shadows lie on one sheet: 0 moon near, 1 moon far, 2 lamps, 3 crater near, 4 crater far. (One picture instead of five: a shader may only read sixteen)
float shade(int i, vec3 q){ vec4 r = uShRect[i]; return texture(uShA,vec3(r.xy+clamp(q.xy,.002,.998)*r.zw,q.z)); }
float tap5(int i, vec3 q, float w){ vec4 r = uShRect[i]; vec2 u = r.xy+clamp(q.xy,.003,.997)*r.zw, t = uShT.xy*w; return (texture(uShA,vec3(u,q.z))*1.4+texture(uShA,vec3(u+vec2(-.9,-.4)*t,q.z))+texture(uShA,vec3(u+vec2(.9,-.55)*t,q.z))+texture(uShA,vec3(u+vec2(-.45,.95)*t,q.z))+texture(uShA,vec3(u+vec2(.6,.8)*t,q.z)))/5.4; }
float moonlight(vec3 P, vec3 N){ float nl = 1.-sat(dot(N,uMoon)); vec3 q = (uMM*vec4(P+N*uShT.w*(.7+1.6*nl),1.)).xyz; vec2 e = abs(q.xy-.5); float m = max(e.x,e.y); if(m<.44) return tap5(0,q,1.);
  vec3 r = (uMF*vec4(P+N*uShT.w*4.*(.6+2.*nl),1.)).xyz; vec2 g = abs(r.xy-.5); float far = max(g.x,g.y)<.49 ? tap5(1,r,1.) : 1.; return m<.495 ? mix(tap5(0,q,1.), far, smoothstep(.44,.495,m)) : far; }
uniform float uVentS;
#define VENTLOW 150. /* its light reaches the hill through the breach, lower than the top of the fire: so shadows are long */
float ventlight(vec3 P, vec3 N){ if(P.z<-60. || uVentS<.5) return 1.; vec4 h = uMV*vec4(P+N*.22,1.); vec3 q = h.xyz/h.w; vec2 e = abs(q.xy-.5); float m = max(e.x,e.y); if(m<.44) return tap5(3,q,2.6); vec4 k = uMW*vec4(P+N*1.6,1.); vec3 r = k.xyz/k.w; vec2 g = abs(r.xy-.5); float far = max(g.x,g.y)<.48 ? tap5(4,r,1.3) : 1.; return m<.495 ? mix(tap5(3,q,2.6),far,smoothstep(.44,.495,m)) : far; }
// The lamps on the roof: four bright cores side by side in one wide soft cone
float beam(vec3 l){ float c = dot(l,uLampD), s = dot(l,uLampR); vec3 up = cross(uLampD,uLampR); float dn = dot(l,up)*sign(up.y); float cone = smoothstep(uLampK.x,uLampK.y,c)*smoothstep(-.26,-.03,dn); float cores = 0.; for(int i=0;i<4;i++){ float a = (float(i)-1.5)*.23; cores += exp(-26.*(s-a)*(s-a)); } return cone*(.35+.55*cores*smoothstep(.62,.97,c)); }
vec3 lampRaw(vec3 P){ vec3 l = P-uLampP; float d2 = dot(l,l); return uLampC*beam(l*inversesqrt(d2))*smoothstep(2.,90.,d2)/(1.+d2*.0021); }
#ifdef VERTEX
#define SOFTTURN 0.
#else
#define SOFTTURN fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283
#endif
// Two pairs of lamps, each as wide as a man, two metres from each other: right behind the blade its shadow is sharp, twenty metres on it is a haze. No straight black edge on the ground
float lampShade(vec3 P, vec3 N){ vec4 h = uML*vec4(P+N*(.05+uShT.w*.6),1.); if(h.w<.1) return 0.; vec3 q = h.xyz/h.w; if(any(greaterThan(abs(q.xy-.5),vec2(.499)))) return 0.; float d = distance(P,uLampP), soft = max(0.,d-9.5)/9.5; if(soft<.12) return tap5(2,q,1.3); vec4 r = uShRect[2]; float R = min(soft*1.55,3.2)/(d*2.56); /* half a lamp's width, as a share of the sheet */ float s = 0., j = SOFTTURN; for(int i=0;i<10;i++){ float a = float(i)*2.399963+j, k = sqrt((float(i)+.5)/10.)*R; s += texture(uShA,vec3(r.xy+clamp(q.xy+vec2(cos(a),sin(a))*vec2(1.,.55)*k,.003,.997)*r.zw,q.z)); } return s*.1; }
float ggx(float nh, float r){ float a = r*r; a *= a; float d = nh*nh*(a-1.)+1.; return a/(3.1416*d*d); }
vec3 spec(vec3 f0, vec3 N, vec3 V, vec3 L, float r){ vec3 H = normalize(L+V); return (f0+(1.-f0)*pow(1.-sat(dot(V,H)),5.))*min(ggx(sat(dot(N,H)),max(r,.08)),40.)*.25; }
// alb colour, N normal, ao openness, met 0 or 1, soft = how much light wraps round loose grains
float lampK = 1., glowK = 1.;
vec3 lit(vec3 alb, vec3 N, vec3 G, vec3 P, vec3 V, float rough, float met, float ao, float soft){
  vec3 f0 = mix(vec3(.04),alb,met), da = alb*(1.-met); vec3 c = vec3(0.); float n;
  n = dot(N,uMoon); if(n>-soft){ float s = moonlight(P,G); c += uMoonC*s*(da*sat((n+soft)/(1.+soft))+spec(f0,N,V,uMoon,rough)*sat(n)); }
  vec3 l = uLampP-P; float dl = length(l); l /= dl; vec3 q = lampRaw(P)*lampK; if(q.x>.0008){ n = dot(N,l); c += q*lampShade(P,G)*(da*sat((n+soft)/(1.+soft))+spec(f0,N,V,l,rough)*sat(n)); }
  l = uBackP-P; float d2 = dot(l,l); l *= inversesqrt(d2+1e-4); q = uBackC*smoothstep(.05,.85,dot(-l,uBackD))/(1.+d2*.030); c += q*(da*sat((dot(N,l)+soft)/(1.+soft))+spec(f0,N,V,l,rough)*sat(dot(N,l)))*mix(ao,1.,.5);
  l = uFlashP.xyz-P; d2 = dot(l,l); l *= inversesqrt(d2+1e-4); c += uFlashC/(1.+d2/(uFlashP.w*uFlashP.w))*(da*sat(dot(N,l)*.8+.2)+spec(f0,N,V,l,rough)*sat(dot(N,l)));
  vec3 up = night(normalize(vec3(N.x*.5,.55+.45*N.y,N.z*.5)))*1.15, amb = mix(uGnd, up, N.y*.5+.5); amb += uGlowC*sat(dot(N,uGlowD)*.7+.3)*.8; c += da*amb*ao*1.5;
  vec3 R = reflect(-V,N); c += night(vec3(R.x,abs(R.y),R.z))*(f0+(1.-rough)*pow(1.-sat(dot(N,V)),5.)*.6)*ao*(1.-rough*.6);
  l = uVentP-vec3(0.,VENTLOW,0.)-P; d2 = dot(l,l); l *= inversesqrt(d2); q = uVentC*1.05/(d2+60000.); if(q.r>.0004){ n = dot(N,l); q *= ventlight(P,G); c += q*(da*sat((n+.10)/1.10)+spec(f0,N,V,l,rough)*sat(n)); } // the fire in the crater
  if(uGlowOn>.5){ vec4 g = lavaGlow(P); float a = length(g.xyz); vec3 dir = g.xyz/max(a,1e-4); vec3 lc = glowColour(g.w)*glowK/(1.+.30*g.w); /* close to a lot of fire the eye is dazzled: it does not see ten times as much light on steel */ float wrap = .25+.35*soft, face = smoothstep(.10,.55,1.-G.y); /* what stands up and looks the fire in the eye glows; flat ground beside it only gets it from the side */ n = dot(N,dir); lc.g *= 1.+.55*face; c += lc*(da*(max(g.w-a,0.)*.5*(.7+.9*face)+a*sat((n+wrap)/(1.+wrap))*(.7+2.6*face))*mix(ao,1.,.25)+spec(f0,N,V,dir,max(rough,.30))*sat(n+.15)*a); }
  return c; }
// The same light for small things that stand close together, grass and stones: each shadow is asked for once instead of five or ten times, and nothing shines. up: how far above the ground its shadow is asked for
float once_(int i, vec3 q){ vec2 e = abs(q.xy-.5); if(max(e.x,e.y)>.496) return -1.; vec4 r = uShRect[i]; return texture(uShA,vec3(r.xy+q.xy*r.zw,q.z)); }
vec3 litSmall(vec3 alb, vec3 N, vec3 P, float ao, float soft, float up, float through_){ vec3 Q = P+vec3(0.,up,0.), c = vec3(0.); float w = 1./(1.+soft);
  float s = once_(0,(uMM*vec4(Q+uMoon*.05,1.)).xyz); if(s<0.) s = abs(once_(1,(uMF*vec4(Q+uMoon*.5,1.)).xyz)); c += uMoonC*s*(sat((dot(N,uMoon)+soft)*w)+through_*pow(sat(dot(normalize(P-uCam),uMoon)),2.));
  vec3 l = uLampP-P; l *= inversesqrt(dot(l,l)); vec3 q = lampRaw(P)*lampK; if(q.x>.0008){ vec4 h = uML*vec4(Q,1.); s = h.w<.1 ? 0. : max(once_(2,h.xyz/h.w),0.); c += q*s*sat((dot(N,l)+soft)*w); }
  l = uBackP-P; float d2 = dot(l,l); l *= inversesqrt(d2+1e-4); c += uBackC*smoothstep(.05,.85,dot(-l,uBackD))/(1.+d2*.030)*sat((dot(N,l)+soft)*w)*mix(ao,1.,.5);
  l = uFlashP.xyz-P; d2 = dot(l,l); c += uFlashC/(1.+d2/(uFlashP.w*uFlashP.w))*sat(dot(N,l*inversesqrt(d2+1e-4))*.8+.2);
  vec3 amb = mix(uGnd,night(normalize(vec3(N.x*.5,.55+.45*N.y,N.z*.5)))*1.15,N.y*.5+.5)+uGlowC*sat(dot(N,uGlowD)*.7+.3)*.8; c += amb*ao*1.5;
  l = uVentP-vec3(0.,VENTLOW,0.)-P; d2 = dot(l,l); l *= inversesqrt(d2); q = uVentC*1.05/(d2+60000.); if(q.r>.0004){ s = 1.; if(uVentS>.5){ vec4 h = uMV*vec4(Q,1.); s = once_(3,h.xyz/h.w); if(s<0.){ h = uMW*vec4(Q+l*1.2,1.); s = abs(once_(4,h.xyz/h.w)); } } c += q*s*(sat((dot(N,l)+soft)*w)+through_*.5*pow(sat(dot(normalize(P-uCam),l)),2.)); }
  if(uGlowOn>.5){ vec4 g = lavaGlow(P); float a = length(g.xyz); c += glowColour(g.w)*glowK/(1.+.30*g.w)*(max(g.w-a,0.)*.5+a*sat((dot(N,g.xyz/max(a,1e-4))+.35)/1.35))*mix(ao,1.,.25); }
  return c*alb; }
`;
// Every shader that is made is noted, so that the graphics chip can begin on all of them at once while the rest of the game gets ready. One after the other, each at its first use, takes twice as long
let MADE = []; const note = m => { MADE?.push(m); return m; };
export function beginAll(r, target) { const S = new T.Scene(); for (const m of MADE) S.add(new T.Mesh(tri, m)); r.setRenderTarget(target); r.compile(S, qc); r.setRenderTarget(null); MADE = null; }
export function mat(vs, fs, uni = {}, o = {}) { return note(new T.ShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: PREC + 'layout(location=0) out vec4 o_;\n' + fs, uniforms: Object.assign({}, U, uni) }, o))); }
// A drawing over the whole picture
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const qs = new T.Scene(), qc = new T.Camera(), qm = new T.Mesh(tri); qm.frustumCulled = false; qs.add(qm);
export const full = (fs, u = {}, o = {}) => note(new T.ShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader: 'out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PREC + 'in vec2 v;layout(location=0) out vec4 o_;\n' + fs, uniforms: u, depthTest: false, depthWrite: false }, o)));
export function blit(r, m, t, layer = 0) { qm.material = m; r.setRenderTarget(t, layer); r.render(qs, qc); }
