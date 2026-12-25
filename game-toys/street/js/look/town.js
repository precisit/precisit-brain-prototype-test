// Houses, windows, doors, lanterns and the well: how they are drawn.
import { gl, Program, buffer, vao } from './gl.js';
import { COMMON } from './glsl.js';
import { LOOK } from './look.js';
import { buildTown, openingMesh } from './town_mesh.js';
const CUT = `uniform vec4 uCut; uniform float uInside; void cut(vec3 P){  vec3 d=P-uCam; float l=length(d), a=dot(d/l,uCut.xyz); if(l<uCut.w){ float r=l*sqrt(max(0.,1.-a*a)); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(a>0.&&r<mix(1.5,2.1,n)||l<.20+.12*n) discard; } }`;
const VS = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in vec3 aC; layout(location=4) in vec3 aM; uniform mat4 uVP; out vec3 vP,vN,vC; out vec2 vU; flat out vec3 vM; void main(){ vP=aP; vN=aN; vU=aU; vC=aC; vM=aM; gl_Position=uVP*vec4(aP,1.); }`;
const FS = `in vec3 vP,vN,vC; in vec2 vU; flat in vec3 vM; layout(location=0) out vec4 o; uniform float uMirror;
${COMMON}${CUT}
void main(){ if(uMirror>.5&&vP.y<0.) discard; if(uMirror<.5) cut(vP); int m=int(vM.x+.5); if(uInside>.5&&abs(vN.y)>.5&&(m==1||m==2||m==6)) discard; vec3 N=normalize(vN), V=normalize(uCam-vP), alb=vC; float r=.82, ao=1.; vec3 T=normalize(vec3(-N.z,0.,N.x)+vec3(1e-4,0.,0.)); vec2 u=vU; float seed=vM.y*37.;
  vec4 n1=texture(uNoise,u*vec2(.11,.09)+seed), n2=texture(uNoise,u*.73+seed*.3), n3=texture(uNoise,u*3.1); vec2 b=vec2(0.);
  if(m==0){ float low=smoothstep(2.6,.1,vP.y+n1.r*1.6), run=texture(uNoise,vec2(u.x*.9+seed,u.y*.035)).g; alb*=mix(.74,1.12,n1.r)*mix(.90,1.07,n2.g); alb=mix(alb,alb*vec3(.55,.56,.60),low*.75); alb*=1.-.34*smoothstep(.50,.80,run)*smoothstep(0.,7.,vM.z-vP.y+4.);
    float worn=smoothstep(.66,.72,n1.g+n2.b*.16); alb=mix(alb,vec3(.23,.20,.17),worn*.6); vec4 n4=texture(uNoise,mat2(.83,.56,-.56,.83)*u*1.63+seed), cr=texture(uNoise,u*.36+seed*1.7); float near=exp(-length(uCam-vP)*.10);
    alb*=1.+(n4.g-.5)*.20*near; float crack=smoothstep(.030,.004,abs(cr.r*.6+n2.a*.4-.5))*smoothstep(.52,.62,n1.a); alb*=1.-.45*crack*near; b=(n3.rg-.5)*.16+(n2.rb-.5)*.20+(n4.rb-.5)*.22*near;
    // some ground floors are cut like stone, some have a painted foot
    if(seed>25.&&vP.y<3.55){ float g=fract(vP.y/.46), e=smoothstep(.0,.045,g)*smoothstep(1.,.955,g); float row=floor(vP.y/.46); float gx=fract(u.x/1.1+.5*mod(row,2.)); e*=smoothstep(.0,.02,gx)*smoothstep(1.,.98,gx); alb*=mix(.42,1.,e)*mix(.92,1.06,hash(vec2(row,floor(u.x/1.1+.5*mod(row,2.))))); b.y+=(smoothstep(.09,.0,g)-smoothstep(.91,1.,g))*.8; }
    else if(seed<9.&&vP.y<1.35) alb*=vec3(.55,.52,.50); r=mix(.86,.62,low); ao*=mix(.62,1.,smoothstep(0.,1.1,vP.y)); ao*=1.-.45*smoothstep(1.1,.0,vM.z-vP.y); }
  else if(m==7){ vec2 q=u*vec2(4.,13.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float id=hash(floor(q)+seed), j=smoothstep(.0,.05,f.x)*smoothstep(1.,.95,f.x)*smoothstep(0.,.13,f.y)*smoothstep(1.,.87,f.y); alb*=mix(.55,1.2,id)*mix(.75,1.1,n1.r); alb=mix(vec3(.20,.18,.16),alb,j); b=(n3.rg-.5)*.2; r=.85; }
  else if(m==1){ vec2 q=u*vec2(.9,1.8); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float j=smoothstep(.0,.025,f.x)*smoothstep(0.,.05,f.y); alb*=mix(.7,1.15,hash(floor(q)))*mix(.7,1.2,n2.r)*mix(.45,1.,j); b=(n3.rg-.5)*.35; r=.60; ao*=mix(.55,1.,smoothstep(0.,.5,vP.y)); }
  else if(m==2){ alb*=mix(.72,1.08,n1.r); alb*=mix(.75,1.05,n2.g); r=.75; ao*=N.y<-.5?.45:1.; }
  else if(m==3){ vec2 q=u*vec2(4.6,2.9); vec2 f=fract(q); float id=hash(floor(q)+seed); float ridge=sin(f.x*6.2832); b=vec2(cos(f.x*6.2832)*.75,(f.y-.5)*.5); alb*=mix(.6,1.35,id)*mix(.55,1.1,n1.g)*(.75+.25*ridge); alb*=mix(.45,1.,smoothstep(0.,.16,f.y)); r=.6; }
  else if(m==4||m==5){ float s=fract(u.x*1.7), seam=smoothstep(.07,.0,abs(s-.5)); b=vec2((s<.5?-1.:1.)*seam*.9,0.)+(n2.rg-.5)*.12; alb*=mix(.6,1.25,n1.g); if(m==5) alb=mix(alb,vec3(.10,.09,.07),smoothstep(.45,.75,n2.r)*.5); r=m==5?.55:.42; }
  else { r=.45; alb*=mix(.7,1.2,n2.r); }
  vec3 B=normalize(cross(N,T)); float fade=exp(-length(uCam-vP)*.035); N=normalize(N+(T*b.x+B*b.y)*fade);
  float rime=(m>=3&&m<=5?.62:N.y>.7?.8:0.)*smoothstep(.30,.62,n1.b+n2.r*.35); alb=mix(alb,uRimeC,rime); r=mix(r,.7,rime);
  vec3 c=lit(vP,N,V,alb,r,vec3(.035),ao,.05); if(uMirror>.5) c=airOver(c,vP); o=vec4(c,1.); }`.replace('uniform float uMirror;', 'uniform float uMirror; uniform vec3 uRimeC;');
const WVS = `layout(location=0) in vec2 aE; layout(location=1) in vec3 aO; layout(location=2) in vec3 aN; layout(location=3) in float aPart; layout(location=4) in vec3 iP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB;
uniform mat4 uVP; uniform sampler2D uLampS; uniform float uDoor; out vec3 vP,vN; out vec2 vQ; flat out vec4 vI; flat out vec4 vS; flat out float vPart; flat out vec3 vNw;
void main(){ vec3 N=vec3(iA.x,0.,iA.y), T=vec3(iA.y,0.,-iA.x); T=vec3(N.z,0.,-N.x); vec2 h=iA.zw*.5; vec2 q=uDoor>.5?vec2(aE.x*h.x,aE.y*iA.w)+aO.xy:aE*h+aO.xy; vP=iP+T*q.x+vec3(0.,q.y,0.)+N*(aO.z+.004); vN=T*aN.x+vec3(0.,aN.y,0.)+N*aN.z; vNw=N; vQ=q; vPart=aPart; vI=vec4(iB.x,iB.z,iB.w,iB.y); vec4 L=iB.y<-.5?vec4(1.,0.,0.,0.):texelFetch(uLampS,ivec2(int(iB.y+.5),0),0); vS=vec4(L.x,L.y,iA.z,iA.w); gl_Position=uVP*vec4(vP,1.); }`;
const WFS = `in vec3 vP,vN; in vec2 vQ; flat in vec4 vI,vS; flat in float vPart; flat in vec3 vNw; layout(location=0) out vec4 o; uniform float uMirror,uDoor,uShare,uCandles,uWin; uniform vec3 uFrames[5],uDoors[4],uWarm[4],uTrim; uniform vec3 uRimeC;
${COMMON}${CUT}
void main(){ if(uMirror>.5&&vP.y<0.) discard; if(uMirror<.5) cut(vP); vec3 N=normalize(vN), V=normalize(uCam-vP), alb=uTrim, e=vec3(0.); int part=int(vPart+.5); float r=.7, ao=1.; float sd=vI.x; vec3 f0=vec3(.035); vec2 h=vS.zw*.5; vec4 nz=texture(uNoise,vP.xz*.4+vP.y*.7);
  // the lamp outside and the people inside belong together: when it goes out, the windows follow one by one
  float on=vS.x>0.?step(sd*2.6,vS.y+(vS.y>90.?9.:0.)):1.-step(hash1(sd*91.)*2.2+.15,vS.y); on*=step(hash1(sd*17.+3.),uShare);
  bool glass=part==1||(part==5&&vQ.y>vS.w*.74+.02);
  if(part==6){ vec2 a=uDoor>.5?abs(vec2(vQ.x,vQ.y-vS.w*.5)):abs(vQ); glass=uDoor>.5?(vQ.y>vS.w*.78&&vQ.y<vS.w-.04&&a.x<h.x-.05):(a.x<h.x-.055&&a.y<h.y-.055&&a.x>.03&&abs(vQ.y-h.y*.36)>.025); bool out_=a.x>h.x+.02||a.y>h.y+.02; if(!glass){ if(out_) alb=uTrim; else { alb=uDoor>.5?uDoors[int(vI.z+.5)]:uFrames[int(vI.z+.5)]; r=.45; } } }
  if(part==0) { alb=uDoor>.5?uDoors[int(vI.z+.5)]*.8:uFrames[int(vI.z+.5)]; r=.45; } else if(part==3) alb=uTrim*mix(.75,1.05,nz.r); else if(part==2){ alb=uTrim*.62*mix(.6,1.1,nz.g); r=.6; if(N.y>.6) alb=mix(alb,uRimeC,.55*smoothstep(.35,.65,nz.b+.25*nz.r)); }
  else if(part==5&&!glass){ alb=uDoors[int(vI.z+.5)]; vec2 q=vec2(abs(vQ.x)/h.x,fract(vQ.y/vS.w*2.6)); float pnl=smoothstep(.12,.15,q.x)*smoothstep(.90,.86,q.x)*smoothstep(.10,.14,q.y)*smoothstep(.92,.88,q.y); alb*=mix(.62,1.05,pnl)*mix(.8,1.1,texture(uNoise,vec2(vQ.x*3.,vQ.y*.2)).r); r=.42; }
  if(uDoor<.5&&vI.y>.5&&vI.y<1.5&&part<=1){ float top=h.y-h.x*.0; }
  if(glass){ alb=vec3(.012); r=.07; f0=vec3(.06); vec3 R=reflect(-V,N); vec2 wob=(texture(uNoise,vQ*.6+sd*9.).rg-.5)*.05; vec3 sk=skyLow(normalize(R+vec3(wob.x,wob.y,0.)))*.5; float F=.05+.95*pow(1.-max(dot(N,V),0.),5.); e+=sk*F;
    if(on>.01){ // a room behind the glass
      vec3 T=vec3(vNw.z,0.,-vNw.x), d=-V; vec3 l=vec3(dot(d,T),d.y,-dot(d,vNw)); l.z=max(l.z,.04); vec2 q=vQ-(uDoor>.5?vec2(0.,vS.w*.87):vec2(0.)); float D=1.9; vec3 t=vec3((sign(l.x)*(h.x+.7)-q.x)/(abs(l.x)<1e-4?1e-4:l.x),(sign(l.y)*(h.y+.55)-q.y)/(abs(l.y)<1e-4?1e-4:l.y),D/l.z); float k=min(t.x,min(t.y,t.z)); vec3 Q=vec3(q,0.)+l*k; vec3 warm=uWarm[int(hash1(sd*7.7)*3.99)]; float glow=exp(-length(Q-vec3((hash1(sd*5.)-.5)*1.2,.4,1.1))*.85); vec3 room=warm*(.22+1.5*glow)*(k==t.z?.9+.1*step(.5,fract(Q.x*3.)):k==t.y&&l.y>0.?1.25:.6);
      float hang=smoothstep(h.x*(.62+.12*sin(vQ.y*2.+sd*20.)),h.x*.80,abs(vQ.x))*step(.3,hash1(sd*31.)); room=mix(room,warm*(.34+.10*sin(vQ.x*70.)),hang); float pot=smoothstep(.02,.0,length((vQ-vec2((hash1(sd*13.)-.5)*h.x,-h.y+.17))*vec2(1.,.8))-.09)*step(.55,hash1(sd*41.)); room*=1.-.85*pot;
      if(uDoor<.5&&hash1(sd*53.)<uCandles){ float s=0.; for(int i=0;i<7;i++){ float x=(float(i)-3.)*.085; vec2 c=vQ-vec2(x,-h.y+.40-abs(float(i)-3.)*.062); s+=exp(-dot(c,c)*9000.)*9.+exp(-dot(c,c)*260.)*.5; } room+=vec3(1.,.72,.36)*s*1.2; room*=.8; float wd=smoothstep(.012,.006,abs(vQ.y-(-h.y+.375-abs(vQ.x)*.73)))*step(abs(vQ.x),.27); room*=1.-.7*wd; }
      e+=room*uWin*on*(1.-F)*(.94+.06*sin(uTime*9.*hash1(sd)+sd*40.)*hash1(sd*3.)); } }
  if(part==0) e+=vec3(0.); vec3 c=lit(vP,N,V,alb,r,f0,ao,.06)+e; if(uMirror>.5) c=airOver(c,vP); o=vec4(c,1.); }`;
export function makeTown(town, ground, models) {
  const t = buildTown(town, ground), P = new Program('town', VS, FS), W = new Program('window', WVS, WFS), D = new Program('townDepth', `layout(location=0) in vec3 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP,1.); }`, `void main(){}`), S = 56, b = buffer(t.v), ib = buffer(t.i, gl.ELEMENT_ARRAY_BUFFER);
  const at = (loc, size, off, B = b, stride = S, div = 0) => ({ buf: B, loc, size, stride, offset: off, div }), wallVao = vao([at(0, 3, 0), at(1, 3, 12), at(2, 2, 24), at(3, 3, 32), at(4, 3, 44)], ib);
  const open = (m, inst) => { const mb = buffer(m.v), mi = buffer(m.i, gl.ELEMENT_ARRAY_BUFFER), q = buffer(inst, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); return { vao: vao([at(0, 2, 0, mb, 36), at(1, 3, 8, mb, 36), at(2, 3, 20, mb, 36), at(3, 1, 32, mb, 36), at(4, 3, 0, q, 44, 1), at(5, 4, 12, q, 44, 1), at(6, 4, 28, q, 44, 1)], mi), n: m.i.length, count: inst.length / 11, buf: q, show: 0 }; };
  const near = [open(openingMesh(false), t.windows), open(openingMesh(true), t.doors)], farther = [open(openingMesh(false, true), t.windows), open(openingMesh(true, true), t.doors)], data = [t.windows, t.doors], wins = near[0], doors = near[1], flat = a => new Float32Array(a.flat()), pick = new Float32Array(Math.max(t.windows.length, t.doors.length)), pick2 = new Float32Array(pick.length);
  // only those in sight, and the nearest ones with all their parts
  const choose = (vp, eye, closeBy) => { for (let k = 0; k < 2; k++) { const d = data[k]; let a = 0, b = 0; for (let i = 0; i < d.length; i += 11) { const x = d[i], y = d[i + 1], z = d[i + 2], nx = d[i + 3], nz = d[i + 4]; if ((eye[0] - x) * nx + (eye[2] - z) * nz < 0) continue; const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < -2) continue; const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], m = w + 3; if (cx > m || cx < -m || cy > m || cy < -m || w > 190) continue; if (w < closeBy) { pick.set(d.subarray(i, i + 11), a); a += 11; } else { pick2.set(d.subarray(i, i + 11), b); b += 11; } } for (const [o, src, n] of [[near[k], pick, a], [farther[k], pick2, b]]) { o.show = n / 11; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, src, 0, n); } } } };
  return {
    tris: t.i.length / 3 | 0, windows: wins.count, doors: doors.count,
    depth(vp) { D.use().set('uVP', vp); gl.bindVertexArray(wallVao); gl.drawElements(gl.TRIANGLES, t.i.length, gl.UNSIGNED_INT, 0); },
    draw(U, closeBy = 34) {
      choose(U.uVP, U.uEye || U.uCam, closeBy);
      const L = LOOK; P.use().all(U).set('uRimeC', L.stone.rime); gl.bindVertexArray(wallVao); gl.drawElements(gl.TRIANGLES, t.i.length, gl.UNSIGNED_INT, 0);
      W.use().all(U).all({ uFrames: flat(L.frames), uDoors: flat(L.door), uWarm: flat(L.window.warm), uTrim: L.trim, uShare: L.window.share, uCandles: L.window.candles, uWin: L.window.light, uRimeC: L.stone.rime });
      for (let d = 0; d < 2; d++) for (const o of [near[d], farther[d]]) if (o.show) { W.set('uDoor', d); gl.bindVertexArray(o.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0, o.show); }
    },
  };
}
