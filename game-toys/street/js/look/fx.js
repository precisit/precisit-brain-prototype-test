// What flies and burns: ice in splinters, frost like breath, sparks, falling snow, and the curtain of light on a burning line. A piece is thrown once and then flies by a formula in the graphics chip.
import { gl, Program, buffer, vao } from './gl.js';
import { COMMON, FOG_T } from './glsl.js';
import { LOOK } from './look.js';
const MAX = 14000, NF = 12; export const SHARD = 0, PUFF = 1, SPARK = 2, GLINT = 3, STEAM = 4;
export function makeFx(max = MAX) {
  const A = new Float32Array(max * NF), q = buffer(max * NF * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), v = vao([0, 1, 2].map(i => ({ buf: q, loc: i, size: 4, stride: NF * 4, offset: i * 16, div: 1 }))); let head = 0, dirty = [], used = 0; let R = 7; const rnd = () => { R = Math.imul(R ^ R >>> 15, 1 | R) + 0x6D2B79F5 | 0; let t = Math.imul(R ^ R >>> 7, 61 | R); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let from = 0, count = 0;
  const put = (kind, x, y, z, vx, vy, vz, life, size, t, extra = 0) => { const o = head * NF; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t; A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life; A[o + 8] = size; A[o + 9] = kind; A[o + 10] = rnd(); A[o + 11] = extra; head = (head + 1) % max; count++; used = Math.min(max, used + 1); };
  const P = new Program('fx', `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; uniform vec3 uRight,uUp,uIce,uLineC; uniform float uKindA; out vec2 vQ; flat out vec4 vK; out vec3 vL; out float vD; out vec3 vP;
${COMMON}
void main(){ float t=uTime-a0.w, life=a1.w, k=t/life; int kind=int(a2.y+.5); float sd=a2.z; if(k<0.||k>=1.||t<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float drag=kind==0?.9:kind==1||kind==4?2.6:kind==2?2.2:1.6, g=kind==0?-13.:kind==2?-9.:kind==3?-2.2:kind==4?.9:.25; float e=(1.-exp(-drag*t))/drag; vec3 P=a0.xyz+a1.xyz*e; P.y+=.5*g*t*t; float rest=0.; if(kind==0||kind==2){ if(P.y<.03){ P.y=.03+max(0.,abs(sin(t*9.+sd*6.))*.10*(1.-t*1.6)); rest=1.; } } if(kind==1||kind==4) P.y=max(P.y,.12);
  float s=a2.x; vec2 c=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1); vQ=c; vec3 X=uRight,Y=uUp; float r=sd*6.28;
  if(kind==0){ r+=rest>.5?0.:t*(9.+sd*14.)*(sd<.5?-1.:1.); s*=smoothstep(1.,.75,k); vec3 a=vec3(cos(r),sin(r*1.3)*.8,sin(r)); a=normalize(a+uRight*.2); X=normalize(cross(a,uCam-P)); Y=a*(1.7+sd); if(rest>.5){ Y=vec3(cos(r),.12,sin(r))*(1.7+sd); X=vec3(-sin(r),0.,cos(r)); } }
  else if(kind==2){ vec3 vel=a1.xyz*exp(-drag*t)+vec3(0.,g*t,0.); float sp=length(vel); Y=vel/max(sp,.01)*(1.+sp*.55); X=normalize(cross(vel+vec3(1e-3,2e-3,0.),uCam-P))*.35; s*=1.-k; }
  else if(kind==1||kind==4){ if(length(P-uCam)<1.3+s){ gl_Position=vec4(2.,2.,2.,1.); return; } s*=(.45+1.5*sqrt(k)); r+=t*(sd-.5)*1.2; float co=cos(r),si=sin(r); X=uRight*co+uUp*si; Y=-uRight*si+uUp*co; }
  P+=(X*c.x+Y*c.y)*s; vP=P; vD=length(P-uCam); gl_Position=uVP*vec4(P,1.);
  // light on it
  vec3 M=P; float d2; vec3 d=M-uBeamP; float b=beamShape(d,d2); if(b>0.) b*=beamShadow(M,.12)*uBeamK.z*.55/(d2*.5+10.); vec4 lf=texture(uLampF,gridUV(M.xz)); vec3 gl3=texture(uGlow,gridUV(M.xz)).rgb*exp(-max(M.y-.5,0.)*.35);
  vL=uBeamC*min(b*.10,2.2)+uLampC*lf.x*.42+gl3*.42+uAmbUp*.55; vK=vec4(float(kind),k,sd,a2.w); }`, `in vec2 vQ; flat in vec4 vK; in vec3 vL,vP; in float vD; layout(location=0) out vec4 o; uniform sampler2D uDepth; uniform vec2 uRes,uNF; uniform vec3 uIce,uLineC;
${COMMON}${FOG_T}
void main(){ int kind=int(vK.x+.5); float k=vK.y, sd=vK.z; vec3 c; float a; float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; float n=uNF.x,f=uNF.y, dz=2.*n*f/(f+n-(z*2.-1.)*(f-n)), my=2.*n*f/(f+n-(gl_FragCoord.z*2.-1.)*(f-n)); float soft=kind==1||kind==4?clamp((dz-my)*1.6,0.,1.):step(my,dz+.02); if(soft<=0.) discard; soft*=kind==1||kind==4?smoothstep(1.2,3.6,vD):smoothstep(.35,1.1,vD);
  if(kind==0){ float w=1.-abs(vQ.y); if(abs(vQ.x)>w*(.55+.35*sd)) discard; float fac=step(0.,vQ.x+(sd-.5)*.3); c=uIce*vL*(.5+1.2*fac)+uIce*.03; c+=uLineC*exp(-k*9.)*2.6*vK.w; a=.92; c*=a; }
  else if(kind==1||kind==4){ float r=length(vQ); vec2 u=vQ*.33+sd*7.+k*.12; float n1=texture(uNoise,u).r, n2=texture(uNoise,u*2.3+.4).g; float m=smoothstep(1.,.25,r+(n1-.5)*.9); a=m*(.35+.65*n2)*(1.-k)*(1.-k)*(kind==4?.30:.42)*smoothstep(0.,.06,k); c=vL*1.5*a+uLineC*exp(-k*14.)*vK.w*a*3.; }
  else if(kind==2){ float r=max(0.,1.-abs(vQ.x))*max(0.,1.-abs(vQ.y)); c=mix(uLineC,vec3(1.),.35)*r*(10.*(1.-k)+1.); a=0.; }
  else { float r=max(0.,1.-length(vQ)); float tw=.5+.5*sin(uTime*(22.+sd*30.)+sd*90.); c=(vL*7.+uIce*.12)*pow(r,2.5)*tw*tw*(1.-k); a=0.; }
  float T=airT(vD,uCam.y,vP.y); o=vec4(c*T,a*T)*soft; }`);
  const S = new Program('snowfall', `uniform mat4 uVP2; uniform vec3 uRight,uUp; uniform float uN,uSz; out vec2 vQ; out vec3 vL; out float vD;
${COMMON}
void main(){ float i=float(gl_InstanceID); vec3 s=vec3(hash1(i*.713+1.),hash1(i*.377+5.),hash1(i*.917+9.)), B=vec3(26.,13.,26.); vec3 p=s*B+vec3(uTime*.45+sin(uTime*.6+i)*.35,-uTime*(.75+s.x*.5),uTime*.22+cos(uTime*.5+i*1.7)*.35); p=mod(p-uCam,B)-B*.5+vec3(uCam.x,uCam.y+2.,uCam.z); vec2 c=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1); vQ=c; float d=length(p-uCam); vec3 P=p+(uRight*c.x+uUp*c.y)*max(uSz*(.6+.8*s.z),d*.0011); vD=d; gl_Position=p.y<0.?vec4(2.,2.,2.,1.):uVP*vec4(P,1.);
  float d2; vec3 q=p-uBeamP; float b=beamShape(q,d2); if(b>0.) b*=beamShadow(p,.1)*uBeamK.z*.5/(d2*.6+8.); vec4 lf=texture(uLampF,gridUV(p.xz)); float in_=texture(uOpen,gridUV(p.xz)).g; vL=(uBeamC*b*.7+uLampC*lf.x*.9*exp(-abs(p.y-3.)*.25)+texture(uGlow,gridUV(p.xz)).rgb*.6*exp(-p.y*.35)+uAmbUp*.55)*smoothstep(1.,3.2,d)*step(.004,in_); }`, `in vec2 vQ; in vec3 vL; in float vD; layout(location=0) out vec4 o; uniform sampler2D uDepth; uniform vec2 uNF; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z) discard; float a=1.-r; o=vec4(vL*a*1.5,a*.06); }`);
  // burning lines: a low curtain of light, and its glow on the stones
  const LM = 420, lv = new Float32Array(LM * 6 * 2 * 10), lb = buffer(lv.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), lva = vao([{ buf: lb, loc: 0, size: 3, stride: 40 }, { buf: lb, loc: 1, size: 3, stride: 40, offset: 12 }, { buf: lb, loc: 2, size: 4, stride: 40, offset: 24 }]);
  const L = new Program('line', `layout(location=0) in vec3 aP; layout(location=1) in vec3 aU; layout(location=2) in vec4 aK; uniform mat4 uVP; out vec3 vP,vU; out vec4 vK; void main(){ vP=aP; vU=aU; vK=aK; gl_Position=uVP*vec4(aP,1.); }`, `in vec3 vP,vU; in vec4 vK; layout(location=0) out vec4 o; uniform sampler2D uDepth; uniform vec2 uNF; uniform vec3 uLineC; uniform float uCore;
${COMMON}${FOG_T}
void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z+.00002) discard; float life=vK.x, age=vK.y, pw=vK.z, held=vK.w; float hot=exp(-age*5.); vec3 c; float u=vU.x, v=vU.y;
  if(vU.z<.5){ float n=texture(uNoise,vec2(u*.55,v*.22-uTime*.85)).r, n2=texture(uNoise,vec2(u*1.9+.3,v*.5-uTime*1.7)).g; float h=v*(1.25-.30*pw)-(n-.5)*.75-(n2-.5)*.4; float fl=smoothstep(.85,.0,h)*smoothstep(1.,.75,v); float strands=.35+.9*pow(texture(uNoise,vec2(u*2.7,uTime*.10+v*.05)).b,2.)*1.6; float foot=exp(-v*7.); c=uLineC*(fl*fl*strands*(1.1+.9*held)+foot*1.6)*(1.+hot*3.)+vec3(1.,.95,.85)*foot*foot*2.2*(.6+held*.6); }
  else { float r=abs(v*2.-1.); c=mix(uLineC,vec3(1.),.55)*(exp(-r*r*240.)*uCore*.8+exp(-r*r*26.)*1.3)*(1.+hot*2.5); c*=.8+.4*texture(uNoise,vec2(u*1.3,uTime*.4)).r; }
  float weak=life<.35?.55+.45*sin(uTime*46.+u*9.):1.; c*=min(1.,life*4.)*weak; o=vec4(c*airT(length(vP-uCam),uCam.y,vP.y),0.); }`);
  return {
    put, rnd, get used() { return used; },
    flush() { if (!count) return; gl.bindBuffer(gl.ARRAY_BUFFER, q); if (count >= max) gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); else if (from + count <= max) gl.bufferSubData(gl.ARRAY_BUFFER, from * NF * 4, A, from * NF, count * NF); else { gl.bufferSubData(gl.ARRAY_BUFFER, from * NF * 4, A, from * NF, (max - from) * NF); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, (from + count - max) * NF); } from = head; count = 0; void dirty; },
    reset() { A.fill(0); for (let i = 0; i < max; i++) A[i * NF + 3] = -999; gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); head = from = count = used = 0; },
    draw(U, flakes) { P.use().all(U).all({ uIce: LOOK.tide.rime, uLineC: LOOK.line.colour }); if (used) { gl.bindVertexArray(v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used); } S.use().all(U).all({ uSz: LOOK.snow.size }); gl.bindVertexArray(null); gl.bindVertexArray(empty()); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flakes); },
    lines(U, K) {
      let n = 0; const V = (x, y, z, u, v, w, i) => { const o = n++ * 10; lv[o] = x; lv[o + 1] = y; lv[o + 2] = z; lv[o + 3] = u; lv[o + 4] = v; lv[o + 5] = w; lv[o + 6] = K.life[i] * Math.min(1, (1 - K.fuse[i]) * 1.5); lv[o + 7] = K.age[i]; lv[o + 8] = K.power[i]; lv[o + 9] = K.held[i]; };
      for (let i = 0; i < K.n; i++) if (K.on[i] && K.prev[i] >= 0) { const j = K.prev[i], H = 0.95 + 0.75 * Math.max(K.power[i], 0.0), hi = H * (K.held[i] ? 1.12 : 0.85), w = 0.55, a = [K.x[j], K.z[j]], b = [K.x[i], K.z[i]], u0 = a[0] * 0.8 + a[1] * 0.8, u1 = u0 + Math.hypot(b[0] - a[0], b[1] - a[1]); if (n + 12 > LM * 12) break; const q = [[a, 0, u0, j], [b, 0, u1, i], [b, 1, u1, i], [a, 0, u0, j], [b, 1, u1, i], [a, 1, u0, j]]; for (const [p, v, u, k] of q) V(p[0], v * hi + 0.01, p[1], u, v, 0, k); for (const [p, v, u, k] of q) V(p[0] + K.nx[k] * (v * 2 - 1) * w, 0.025, p[1] + K.nz[k] * (v * 2 - 1) * w, u, v, 1, k); }
      if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lv, 0, n * 10); L.use().all(U).all({ uLineC: LOOK.line.colour, uCore: LOOK.line.core }); gl.disable(gl.CULL_FACE); gl.bindVertexArray(lva); gl.drawArrays(gl.TRIANGLES, 0, n); gl.enable(gl.CULL_FACE);
    },
  };
}
let e_ = null; const empty = () => e_ ??= gl.createVertexArray();
