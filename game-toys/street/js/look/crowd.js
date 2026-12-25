// The tide as bodies: three weights of one shape, bent in the graphics chip while they run, leap, coil and tumble. Only those in sight are drawn.
import { gl, Program, buffer, vao } from './gl.js';
import { COMMON } from './glsl.js';
import { LOOK } from './look.js';
import { base } from './models.js';
const NI = 16;
const POSE = `layout(location=0) in vec3 aP; layout(location=3) in vec4 i0; layout(location=4) in vec4 i1; layout(location=5) in vec4 i2; layout(location=6) in vec4 i3;
// i0 place, size · i1 facing x z, stride, climb · i2 heat, rime, state, seed · i3 speed, timer, lit, -
mat3 RX(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }
void pose(vec3 p, vec3 n, float leg, out vec3 P, out vec3 N){
  float st=i2.z, ph=i1.z*6.28318, sp=clamp(i3.x/5.,0.,1.25), sd=i2.w; float run=st<.5||st>3.5?1.:0.; float amp=.95*sp*run; vec3 q=p, m=n;
  if(leg>.5){ bool front=leg<2.5; float side=mod(leg,2.)<.5?1.:0.; float f=ph+(front?0.:2.75)+side*.55; vec3 hip=vec3(0.,.44,front?.20:-.33); float w=smoothstep(.44,.26,p.y); float a=(st>1.5&&st<2.5)?(front?-1.15:1.05):st>.5&&st<1.5?(front?-.25:.35):amp*sin(f); float lift=st<.5?max(0.,cos(f))*.13*sp:0.; float kn=smoothstep(.24,.06,p.y)*max(0.,cos(f))*amp*(front?.9:-.8); mat3 R=RX(a*w); q=R*(p-hip)+hip; m=R*n; vec3 kp=vec3(0.,.24,hip.z); q.z-=kn*(.24-min(p.y,.24)); q.y+=lift*w; if(st>2.5&&st<3.5){ q=RX(sin(i3.y*19.+leg*1.7)*.9*w)*(p-hip)+hip; } }
  float flex=sin(ph+1.2)*.085*sp*run; q.y+=flex*(1.-4.*q.z*q.z)*.9; q.y+=smoothstep(-.45,-1.,p.z)*(sin(ph*1.+p.z*5.+sd*9.)*.07*sp+.05*sin(uTime*3.+sd*40.)); q.x+=smoothstep(-.35,-1.,p.z)*sin(uTime*(2.+3.*sd)+sd*50.+p.z*4.)*.10+smoothstep(.3,.8,p.z)*sin(uTime*(1.3+sd)+sd*31.)*.035*(1.-sp);
  if(st>.5&&st<1.5){ q.y=q.y*.78; q.z=q.z*.9-.06; q.x+=sin(uTime*90.+sd*60.)*.008; }
  float swell=1.+max(0.,i2.x-.55)*.16; q=(q-vec3(0.,.42,0.))*swell+vec3(0.,.42,0.);
  float pitch=clamp(-i1.w*.85,-1.1,1.1); if(st>2.5&&st<3.5){ pitch=i3.y*(7.+sd*8.)*(sd<.5?-1.:1.); } mat3 T=RX(pitch); vec3 c=vec3(0.,.40,0.); q=T*(q-c)+c; m=T*m; if(st>2.5&&st<3.5){ float r=i3.y*(3.+sd*5.); float cr=cos(r),sr=sin(r); mat3 Z=mat3(cr,sr,0.,-sr,cr,0.,0.,0.,1.); q=Z*(q-c)+c; m=Z*m; }
  vec3 F=vec3(i1.x,0.,i1.y), S=vec3(i1.y,0.,-i1.x); P=i0.xyz+(S*q.x+vec3(0.,q.y,0.)+F*q.z)*i0.w; N=S*m.x+vec3(0.,m.y,0.)+F*m.z; }`;
const VS = `uniform mat4 uVP; uniform float uTime; layout(location=1) in vec3 aN; layout(location=2) in vec4 aA; ${POSE}
out vec3 vP,vN,vL; flat out vec4 vI,vJ; flat out vec2 vF; out vec2 vM; void main(){ vec3 P,N; pose(aP,aN,aA.b,P,N); vP=P; vN=N; vL=aP; vI=i2; vJ=i3; vF=i1.xy; vM=vec2(aA.r/255.,aA.g); gl_Position=uVP*vec4(P,1.); }`;
const FS = `in vec3 vP,vN,vL; flat in vec4 vI,vJ; flat in vec2 vF; in vec2 vM; layout(location=0) out vec4 o; uniform float uMirror,uEyeD,uEyeL; uniform vec3 uHide,uQuill,uRimeC,uEye,uHot;
${COMMON}
void main(){ if(uMirror>.5&&vP.y<0.) discard; if(uMirror<.5){ float ne=length(vP-uCam); if(ne<2.6&&ne<1.1+1.5*hash(gl_FragCoord.xy)) discard; } vec3 N=normalize(vN), V=normalize(uCam-vP); int m=int(vM.y+.5); vec4 cr=texture(uCrowd,gridUV(vP.xz)); float top=cr.b*3.+.62; float ao=vM.x*mix(1.,mix(.16,1.,smoothstep(top-1.15,top-.05,vP.y)),smoothstep(.05,.45,cr.g)); ao*=mix(.6,1.,smoothstep(.0,.35,vP.y));
  float sd=vI.w; vec3 q=vL*6.+sd*20.; float ba=atan(vL.x,vL.y-.44); vec4 fur=texture(uNoise,vec2(ba*1.15+sd,vL.z*.42+sd*3.)), fu2=texture(uNoise,vec2(ba*2.9,vL.z*.9+sd)); vec3 side=normalize(cross(N,normalize(vec3(vF.x,.15,vF.y)))+1e-4); N=normalize(N+side*((fur.r-.5)*1.5+(fu2.g-.5)*.9)*(m==2?0.:1.)); vec4 n=texture(uNoise,q.zy*.12), n2=texture(uNoise,q.xz*.31+.3); vec3 alb=mix(uHide,uQuill,m==1?smoothstep(.55,.85,vL.y):0.)*mix(.55,1.45,fur.g)*mix(.75,1.25,n.r); float r=mix(.46,.26,fur.b);
  float w=vI.y, ice=smoothstep(.75-.75*w,1.02-.75*w,n.g*.55+.45*(N.y*.5+.5)+(m==1?.12:0.))*smoothstep(0.,.12,w); alb=mix(alb,uRimeC*mix(.35,1.,fur.g*.5+fu2.r*.5)*mix(.75,1.,n2.g),ice); r=mix(r,.38,ice); if(m==2) alb=vec3(.02);
  vec3 c=lit(vP,N,V,alb,r,vec3(mix(.05,.07,ice)),ao,.10);
  float fr=pow(1.-max(dot(N,V),0.),3.); c+=skyLow(reflect(-V,N))*fr*.75*ao; c+=uRimeC*ice*.030*ao;
  float d2; vec3 d=vP-uBeamP; float b=beamShape(d,d2)*uBeamK.z*.55/(d2+6.); vec3 th=uBeamC*b*pow(max(dot(-V,normalize(d)),0.),6.)*.0;
  if(m==2){ float dim=uEyeD*(.55+.45*sin(uTime*(.7+sd)+sd*50.)); float face=max(dot(normalize(vec3(vF.x,0.,vF.y)),normalize(uCam-vP)),0.); c+=uEye*(dim+uEyeL*min(b*.35,1.)*smoothstep(.15,.7,face)); if(vI.z>.5&&vI.z<2.5) c+=vec3(1.,.35,.16)*9.; }
  // it burns from inside: dull red in the cracks, then gold, then white all through
  float h=vI.x; if(h>.12){ vec4 nf=texture(uNoise,q.xy*1.15+q.z*.61), ng=texture(uNoise,q.zy*.42+.2); float cel=abs(nf.r*.55+ng.g*.45-.5)*2.; float vein=exp(-cel*(15.-10.*h)); float in_=.25+.75*max(dot(N,V),0.); vec3 hot=mix(uHot*vec3(1.,.22,.05),uHot*vec3(1.,.62,.26),smoothstep(.25,.75,h)); hot=mix(hot,uHot,smoothstep(.8,1.04,h)); c+=hot*(vein*smoothstep(.12,.8,h)*.75+in_*h*h*.10+smoothstep(.88,1.03,h)*(.30+.45*nf.g+.3*vein)); }
  if(uMirror>.5) c=airOver(c,vP); o=vec4(c,1.); }`;
const EVS = `uniform mat4 uVP; uniform float uTime,uPix,uEyeD; uniform vec3 uCam; ${POSE.replace('layout(location=0) in vec3 aP;', '')}
out vec3 vC; uniform vec3 uEye; void main(){ vec3 e=vec3(gl_VertexID==0?.052:-.052,.522,.640), P,N; pose(e,vec3(0.,0.,1.),0.,P,N); vec3 to=uCam-P; float d=length(to), f=dot(N,to/d); gl_Position=uVP*vec4(P+to/d*.05,1.); float s=.052*i0.w*uPix/d; gl_PointSize=clamp(s,1.35,9.); float k=min(1.,s*s/1.8); vC=uEye*(uEyeD*1.6*(.6+.4*sin(uTime*(.7+i2.w)+i2.w*50.))+i3.z*3.)*(.25+.75*k)*smoothstep(-.1,.45,f)*step(i2.x,.95)*step(.02,fract(uTime*.21+i2.w*17.)); if(f<-.1) gl_Position=vec4(2.,2.,2.,1.); }`;
const EFS = `in vec3 vC; layout(location=0) out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(vC*(1.-r*.6),1.); }`;
export function makeCrowd(models, max) {
  const lods = ['tide0', 'tide1', 'tide2'].map(k => { const m = models[k], q = buffer(max * NI * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), a = [3, 4, 5, 6].map((loc, i) => ({ buf: q, loc, size: 4, stride: NI * 4, offset: i * 16, div: 1 })); return { q, n: m.n, tris: m.n / 3, vao: vao([...base(m), ...a], m.i), eyes: vao(a), low: (() => { const w = models[k === 'tide0' ? 'tide1' : 'tide2']; return { n: w.n, vao: vao([...base(w), ...a], w.i) }; })(), data: new Float32Array(max * NI), count: 0 }; });
  const near = { q: buffer(max * NI * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), data: new Float32Array(max * NI), count: 0 }; { const m = models.tide1; near.n = m.n; near.vao = vao([...base(m), ...[3, 4, 5, 6].map((loc, i) => ({ buf: near.q, loc, size: 4, stride: NI * 4, offset: i * 16, div: 1 }))], m.i); }
  const nearFar = { q: buffer(max * NI * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), data: new Float32Array(max * NI), count: 0 }; { const m = models.tide2; nearFar.n = m.n; nearFar.vao = vao([...base(m), ...[3, 4, 5, 6].map((loc, i) => ({ buf: nearFar.q, loc, size: 4, stride: NI * 4, offset: i * 16, div: 1 }))], m.i); }
  const P = new Program('tide', VS, FS), D = new Program('tideDepth', `uniform mat4 uVP; uniform float uTime; layout(location=2) in vec4 aA; ${POSE} void main(){ vec3 P,N; pose(aP,vec3(0.,1.,0.),aA.b,P,N); gl_Position=uVP*vec4(P,1.); }`, `void main(){}`), E = new Program('tideEyes', EVS, EFS); const stats = { drawn: 0, tris: 0 };
  return {
    stats, lods,
    // al = how far between the last two steps of the game the picture is taken
    gather(b, al, vp, bvp, limits, beamLen) {
      const [l0, l1] = limits, L = lods; for (const l of L) l.count = 0; near.count = nearFar.count = 0; const n = b.n, { x, y, z, px, py, pz, vx, vy, vz, fx, fz, heat, rime, size, seed, timer, gait, lit, state } = b;
      const V = vp, B = bvp; for (let i = 0; i < n; i++) {
        if (state[i] === 5) continue; const X = px[i] + (x[i] - px[i]) * al, Y = py[i] + (y[i] - py[i]) * al, Z = pz[i] + (z[i] - pz[i]) * al, w = V[3] * X + V[7] * (Y + 0.4) + V[11] * Z + V[15], sp = Math.sqrt(vx[i] * vx[i] + vz[i] * vz[i]); let t = null;
        if (w > -1) { const cx = V[0] * X + V[4] * (Y + 0.4) + V[8] * Z + V[12], cy = V[1] * X + V[5] * (Y + 0.4) + V[9] * Z + V[13], m = w + 1.5; if (cx < m && cx > -m && cy < m && cy > -m) t = w < l0 ? L[0] : w < l1 ? L[1] : L[2]; }
        const bw = B[3] * X + B[7] * (Y + 0.4) + B[11] * Z + B[15]; let u = null; if (bw > 0.1 && bw < beamLen) { const cx = B[0] * X + B[4] * (Y + 0.4) + B[8] * Z + B[12], cy = B[1] * X + B[5] * (Y + 0.4) + B[9] * Z + B[13], m = bw + 1; if (cx < m && cx > -m && cy < m && cy > -m) u = bw < 13 ? near : nearFar; }
        for (let k = 0; k < 2; k++) { const o = k ? u : t; if (!o) continue; const q = o.count++ * NI, d = o.data; d[q] = X; d[q + 1] = Y; d[q + 2] = Z; d[q + 3] = size[i]; d[q + 4] = fx[i]; d[q + 5] = fz[i]; d[q + 6] = gait[i] + (al - 1) * sp * 0.0103; d[q + 7] = vy[i] / (sp + 2.2); d[q + 8] = state[i] === 4 ? 1.05 : heat[i]; d[q + 9] = rime[i]; d[q + 10] = state[i]; d[q + 11] = seed[i]; d[q + 12] = sp; d[q + 13] = timer[i] + (al - 1) / 60; d[q + 14] = lit[i]; d[q + 15] = 0; }
      }
      stats.drawn = 0; stats.tris = 0; for (const o of [...L, near, nearFar]) if (o.count) { gl.bindBuffer(gl.ARRAY_BUFFER, o.q); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.data, 0, o.count * NI); if (o !== near && o !== nearFar) { stats.drawn += o.count; stats.tris += o.count * o.tris; } }
    },
    depth(vp, time) { D.use().set('uVP', vp).set('uTime', time); for (const o of [near, nearFar]) if (o.count) { gl.bindVertexArray(o.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0, o.count); } },
    draw(U) { const T = LOOK.tide; P.use().all(U).all({ uEyeD: T.eyeDark, uEyeL: T.eyeLit, uHide: T.hide, uQuill: T.quill, uRimeC: T.rime, uEye: T.eye, uHot: T.hot }); for (const l of lods) if (l.count && !(U.uMirror && l === lods[2])) { const m = U.uMirror ? l.low : l; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, l.count); } },
    eyes(U, pix) { if (U.uMirror && lods[2].count > 1500) return; const T = LOOK.tide; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); E.use().all(U).all({ uPix: pix, uEyeD: T.eyeDark, uEye: T.eye }); for (const l of lods) if (l.count) { gl.bindVertexArray(l.eyes); gl.drawArraysInstanced(gl.POINTS, 0, 2, l.count); } gl.disable(gl.BLEND); gl.depthMask(true); },
  };
}
