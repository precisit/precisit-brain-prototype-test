// Shader words shared by everything that touches the ground.
import { BUMP } from './land.js'; import { SNOW } from './look.js';
const f = n => Number(n).toFixed(5);
// One shader writes a line into another. If the line it looks for has been changed since, that must be heard, not only seen some day as a hole in the snow.
export const swap = (text, from, to) => { if (!text.includes(from)) console.error('SHADER: the line to be replaced is gone:', from.slice(0, 90)); return text.replace(from, () => to); };
// Height at any place, the same curve as land.js. Five sheets: the skied core (2 m), the ring round it (5 m), then 8 m, 32 m and 240 m.
export const HEIGHT = /* glsl */`
uniform highp sampler2D uHc; uniform vec3 uGc;   // corner x, z, 1/step
#ifndef CORE
uniform highp sampler2D uHr, uHm, uHw, uHz; uniform vec3 uGr, uGm, uGw, uGz; uniform vec4 uRectC, uRectR;   // rect: corner and size
#endif
float fetch(sampler2D t, ivec2 p, ivec2 n){ return texelFetch(t, clamp(p, ivec2(0), n-1), 0).r; }
vec4 bs(float t){ float s = 1.-t, a = t*t, b = a*t; return vec4(s*s*s, 3.*b-6.*a+4., -3.*b+3.*a+3.*t+1., b)/6.; }
vec4 bd(float t){ float s = 1.-t; return vec4(-s*s, 3.*t*t-4.*t, -3.*t*t+2.*t+1., t*t)*.5; }
float spl(sampler2D t, vec2 g){ ivec2 n = textureSize(t,0), i = ivec2(floor(g)); vec2 q = g-vec2(i); vec4 a = bs(q.x), b = bs(q.y); float h = 0.;
  for (int j=0;j<4;j++) h += b[j]*(a.x*fetch(t,i+ivec2(-1,j-1),n)+a.y*fetch(t,i+ivec2(0,j-1),n)+a.z*fetch(t,i+ivec2(1,j-1),n)+a.w*fetch(t,i+ivec2(2,j-1),n)); return h; }
vec3 spld(sampler2D t, vec2 g, float inv){ ivec2 n = textureSize(t,0), i = ivec2(floor(g)); vec2 q = g-vec2(i); vec4 a = bs(q.x), b = bs(q.y), c = bd(q.x), d = bd(q.y); vec3 h = vec3(0);
  for (int j=0;j<4;j++) { vec4 v = vec4(fetch(t,i+ivec2(-1,j-1),n),fetch(t,i+ivec2(0,j-1),n),fetch(t,i+ivec2(1,j-1),n),fetch(t,i+ivec2(2,j-1),n)); float l = dot(v,a); h += vec3(b[j]*l, b[j]*dot(v,c)*inv, d[j]*l*inv); } return h; }
float lin(sampler2D t, vec2 g){ ivec2 n = textureSize(t,0), i = ivec2(floor(g)); vec2 q = g-vec2(i); return mix(mix(fetch(t,i,n),fetch(t,i+ivec2(1,0),n),q.x), mix(fetch(t,i+ivec2(0,1),n),fetch(t,i+ivec2(1,1),n),q.x), q.y); }
float rimOf(vec2 p, vec3 g, sampler2D t, float w){ vec2 u = (p-g.xy)*g.z, n = vec2(textureSize(t,0)); vec2 e = min(u, n-1.-u)/g.z; return clamp(min(e.x,e.y)/w, 0., 1.); }
#ifdef CORE
float landH(vec2 p){ return spl(uHc,(p-uGc.xy)*uGc.z); } float landLin(vec2 p){ return lin(uHc,(p-uGc.xy)*uGc.z); }
#else
bool within(vec2 p, vec4 r){ return p.x >= r.x && p.y >= r.y && p.x <= r.x+r.z && p.y <= r.y+r.w; }
float farH(vec2 p){ float a = rimOf(p,uGm,uHm,700.); if (a >= 1.) return spl(uHm,(p-uGm.xy)*uGm.z); float b = rimOf(p,uGw,uHw,3000.), h = b > 0. ? spl(uHw,(p-uGw.xy)*uGw.z) : 0.; if (b < 1.) h = mix(lin(uHz,(p-uGz.xy)*uGz.z), h, b); return a > 0. ? mix(h, spl(uHm,(p-uGm.xy)*uGm.z), a) : h; }
float landH(vec2 p){ return within(p,uRectC) ? spl(uHc,(p-uGc.xy)*uGc.z) : within(p,uRectR) ? spl(uHr,(p-uGr.xy)*uGr.z) : farH(p); }
float landLin(vec2 p){ if (within(p,uRectC)) return lin(uHc,(p-uGc.xy)*uGc.z); if (within(p,uRectR)) return lin(uHr,(p-uGr.xy)*uGr.z); float a = rimOf(p,uGm,uHm,700.); if (a > .5) return lin(uHm,(p-uGm.xy)*uGm.z); float b = rimOf(p,uGw,uHw,3000.); return b > .5 ? lin(uHw,(p-uGw.xy)*uGw.z) : lin(uHz,(p-uGz.xy)*uGz.z); }
#endif
const float EARTH = 7.3e6; float bow(float d){ float e = max(0., d-4000.); return e*e/(2.*EARTH); }`;
export const HASH = /* glsl */`
vec3 hash3(uvec2 q){ uvec3 v = uvec3(q, q.x^q.y)*uvec3(1597334673U,3812015801U,2798796415U); uint n = (v.x^v.y^v.z)*1597334673U; uvec3 r = n*uvec3(1597334673U,3812015801U,2798796415U); r ^= r >> 15; return vec3(r & 0xffffffU)*(1./16777215.); }`;
// Light on snow. Sun and sky are light arriving on a surface; result is light leaving it.
export const LIGHT = /* glsl */`
uniform vec3 uSh[4]; uniform vec3 uBounce;
// green light falling on a surface that looks towards n: a soft look at that part of the sky
vec3 aurFall(vec3 n){ vec3 e = aurAt(normalize(n+vec3(0.,.35,0.)),4.5)*9.+aurAt(vec3(.2,.7,-.7),6.)*2.5; return e/(1.+e.g*1.15); }
vec3 skyLight(vec3 n){ return max(vec3(0), uSh[0]*.25 + .5*(uSh[1]*n.x + uSh[2]*n.y + uSh[3]*n.z)) + uBounce*(.5-.5*n.y) + (uAurora > 0. ? aurFall(n) : vec3(0.)); }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
float smith(float nl, float nv, float a){ float a2 = a*a; return .5/max(1e-4, nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)); }`;
export const CONST = `#define CHOP ${f(BUMP.chop)}\n#define WIND ${f(BUMP.wind)}\n#define TILE ${f(BUMP.tile*BUMP.cell)}\n#define CORD ${f(SNOW.cord)}\n#define CORDH ${f(SNOW.cordHeight)}\n#define COMB ${f(SNOW.comb)}\n#define SWATH ${f(SNOW.swath)}\n#define SPARKLE ${f(SNOW.sparkle)}\n#define GLOW ${f(SNOW.glow)}\n#define BLUE ${f(SNOW.blue)}\n#define MICRO ${f(SNOW.bump)}\n`;

// How much sun reaches a place, from the sheets that terrain.js works out for each light
export const SUNLIT = /* glsl */`
uniform sampler2D uBaked, uBakedR; uniform vec3 uGc, uGr; uniform vec4 uRectC, uRectR;
float sunAt(vec2 p){ vec2 a = (p-uRectC.xy)/uRectC.zw, b = (p-uRectR.xy)/uRectR.zw; if (all(lessThan(abs(a-.5),vec2(.5)))) return textureLod(uBaked, ((p-uGc.xy)*uGc.z+.5)/vec2(textureSize(uBaked,0)), 0.).r; if (all(lessThan(abs(b-.5),vec2(.5)))) return textureLod(uBakedR, ((p-uGr.xy)*uGr.z+.5)/vec2(textureSize(uBakedR,0)), 0.).r; return 1.; }`;
