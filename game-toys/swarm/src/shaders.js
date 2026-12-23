import { FS_VS } from './gl.js';

// ---------------------------------------------------------------- shared by everything that is lit
export const COMMON = `
#define NL 8
#ifndef SPECMAX
#define SPECMAX 14.
#endif
uniform mat4 uVP, uShadowVP;
uniform vec3 uCam, uSunDir, uSunCol, uSkyZen, uSkyHor, uSunGlow, uAmbDown, uFogCol, uPlayer, uAmb;
uniform float uTime, uFogDen, uFieldHalf, uLampPow;
uniform vec4 uLP[NL], uLC[NL];
uniform vec3 uLampP, uLampD, uLampC;
uniform sampler2DShadow uShadow;
uniform sampler2D uField;
const float PI = 3.14159265;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
vec3 sky(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uSkyHor,uSkyZen,pow(h,.5));
  float s=clamp(dot(d,uSunDir),0.,1.);
  c+=uSunGlow*(pow(s,5.)*.22+pow(s,40.)*.7);
  return c;
}
float shadowAt(vec3 P, vec3 N){
  vec4 q=uShadowVP*vec4(P+N*.05,1.); vec3 s=q.xyz*.5+.5;
  if(s.x<.002||s.x>.998||s.y<.002||s.y>.998||s.z>.999) return 1.;
  vec2 px=vec2(1./2048.); float a=0.;
  a+=texture(uShadow,vec3(s.xy+px*vec2(-.6,-1.2),s.z-.0009));
  a+=texture(uShadow,vec3(s.xy+px*vec2(1.2,-.6),s.z-.0009));
  a+=texture(uShadow,vec3(s.xy+px*vec2(-1.2,.6),s.z-.0009));
  a+=texture(uShadow,vec3(s.xy+px*vec2(.6,1.2),s.z-.0009));
  return a*.25;
}
vec4 fieldAt(vec3 P){ return texture(uField, P.xz/(2.*uFieldHalf)+.5); }
float crowdAO(vec4 f, float y){ float dens=min(f.r*255./90.*1.1,1.5), H=f.g*255./28.; return 1.-clamp(dens*.62,0.,.86)*clamp((H-y+.1)/.9,0.,1.); }
vec3 fog(vec3 c, vec3 P){
  vec3 v=P-uCam; float d=length(v); v/=d;
  float f=1.-exp(-pow(max(0.,d-14.)*uFogDen,1.5));
  float s=pow(max(dot(v,normalize(vec3(uSunDir.x,.0,uSunDir.z))),0.),3.);
  return mix(c, uFogCol+uSunGlow*s*.35, f);
}
struct Mat { vec3 alb; float rough, metal, sheen; };
float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
vec3 lightOne(Mat m, vec3 N, vec3 V, vec3 L, vec3 F0){
  float nl=dot(N,L); if(nl<=0.) return vec3(0.);
  vec3 H=normalize(L+V); float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.),nv=clamp(dot(N,V),.05,1.),a=max(m.rough*m.rough,.02);
  float k=(m.rough+1.)*(m.rough+1.)/8., g=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  return (m.alb*(1.-m.metal)*(1.-F)/PI + F*min(ggx(nh,a)*g,SPECMAX))*nl;
}
vec3 shade(Mat m, vec3 P, vec3 N, vec3 V, float sh, float ao){
  vec3 F0=mix(vec3(.04+.04*m.sheen),m.alb,m.metal);
  vec3 c=lightOne(m,N,V,uSunDir,F0)*uSunCol*sh;
  // sky above, warm bounce below
  vec3 amb=mix(uAmbDown,uAmb,N.y*.5+.5);
  c+=m.alb*(1.-m.metal)*amb*ao;
  vec3 R=reflect(-V,N); float fr=pow(1.-clamp(dot(N,V),0.,1.),5.);
  vec3 envc=R.y>0.?sky(R):mix(uSkyHor*.4,uAmbDown*.5,min(1.,-R.y*3.));
  c+=envc*(F0+(max(vec3(1.-m.rough),F0)-F0)*fr)*ao*(1.-m.rough*.55);
  for(int i=0;i<NL;i++){
    if(uLP[i].w<=0.) continue;
    vec3 L=uLP[i].xyz-P; float d=length(L); if(d>uLP[i].w) continue; L/=d;
    float w=1.-d/uLP[i].w; float at=w*w/(.25+d*d*.12);
    c+=lightOne(m,N,V,L,F0)*uLC[i].rgb*at*mix(1.,ao,.5);
  }
  if(uLampPow>0.){
    vec3 L=uLampP-P; float d=length(L); L/=d; float cs=dot(-L,uLampD);
    float cone=smoothstep(.80,.97,cs)+.10*smoothstep(.2,.9,cs);
    c+=lightOne(m,N,V,L,F0)*uLampC*uLampPow*cone/(1.+d*d*.018)*mix(1.,ao,.6);
  }
  return c;
}
`;

// ---------------------------------------------------------------- the bodies
const SWARM_V = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aAux; // leg phase, swing weight, glow, kind
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3;
// i0 pos+scale, i1 fwd+phase, i2 up+lit, i3 gold, fear, cut(-1 front half gone,+1 back half gone), seed
mat3 basis(vec3 f, vec3 u){ f=normalize(f); vec3 r=cross(u,f); r=length(r)<.001?vec3(1,0,0):normalize(r); return mat3(r,cross(f,r),f); }
vec3 bend(vec3 p, out float glow){
  float sw=aAux.y, ph=i1.w+aAux.x; glow=aAux.z;
  float dead=step(.5,abs(i3.z));
  // gait: swing forward and lift
  p.z+=sin(ph)*sw*.17*(1.-dead); p.y+=max(0.,cos(ph))*sw*.15*(1.-dead);
  // dead legs curl under
  if(dead>.5 && sw>0.){ p.x*=1.-.55*sw; p.y-=.0; p.y=mix(p.y,.12,sw*.6); }
  // scythes and the front of the body rear up before a strike
  float rear=i2.w*(1.-dead)*(1.-i3.x);
  if(aAux.w>1.5){ float q=smoothstep(.3,.86,p.z); p.y+=rear*(.18+.55*q); p.z+=rear*.10*q-(1.-rear)*.16*q; p.x*=1.+rear*.75; }
  float fr=smoothstep(-.45,.5,p.z)*step(aAux.w,1.6); p.y+=rear*fr*.34;
  // panic: shell flares
  if(aAux.w<.5){ p.x*=1.+i3.y*.10; p.y+=i3.y*.10*step(.0,-p.z)*sin(i1.w*3.); }
  p.y+=sin(i1.w*2.)*.025*(1.-dead)*(1.-sw);
  if(i3.z>.5){ glow=max(glow,step(p.z,-.02)*1.5); p.z=max(p.z,0.02); }
  if(i3.z<-.5){ glow=max(glow,step(.02,p.z)*1.5); p.z=min(p.z,-.02); }
  return p;
}
`;
export const swarmVS = COMMON + SWARM_V + `
out vec3 vP, vN; out vec4 vI; out vec2 vG; out vec3 vL;
void main(){
  float g; vec3 p=bend(aPos,g); mat3 B=basis(i1.xyz,i2.xyz);
  vec3 W=i0.xyz+B*p*i0.w; vP=W; vN=B*aNor; vI=vec4(i2.w*(i0.w>2.?.5:1.),i3.x,i3.y,i3.w); vG=vec2(g,aAux.w); vL=p; if(abs(i3.z)>.5) vI.z=-1.;
  gl_Position=uVP*vec4(W,1.);
}`;
export const swarmFS = COMMON + `
in vec3 vP, vN; in vec4 vI; in vec2 vG; in vec3 vL; out vec4 o;
uniform float uFade;
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int b=q.x^q.y; int v=((b&1)<<3)|((q.y&1)<<2)|((b&2))|((q.y&2)>>1); return (float(v)+.5)/16.; }
void main(){
  // bodies between the lens and the player are thinned out, so you never lose yourself
#ifdef VEIL
  vec3 tc=uCam-uPlayer; float L=length(tc); tc/=L; vec3 q=vP-uPlayer; float al=dot(q,tc);
  if(al>1.1){ float pr=length(q-al*tc); float r=1.5+al*.10; float k=smoothstep(r,r*.55,pr)*smoothstep(1.1,2.2,al); if(k*.92>bayer(gl_FragCoord.xy)) discard; }
#endif
  vec3 V=normalize(uCam-vP), N=normalize(vN);
  float dead=step(vI.z,-.5), fear=max(vI.z,0.); float belly=0.; if(dot(N,V)<-.05){ N=-N; belly=1.; }
  vec4 f=fieldAt(vP); float ao=crowdAO(f,vP.y); if(dead>.5) ao=mix(ao,1.,.5);
  float sh=shadowAt(vP,N);
  float nv=clamp(dot(N,V),0.,1.);
  // obsidian: nearly black, a cold oil film where it turns away
  vec3 film=.5+.5*cos(6.283*(vec3(.52,.62,.72)+nv*.75+vI.w*.18));
  vec3 alb=mix(vec3(.012,.014,.02),vec3(.035,.032,.04),vI.w);
  alb=mix(alb,vec3(.20,.19,.20),fear*.35);                     // fear shows the pale underside
  alb=mix(alb,vec3(.05,.05,.055),dead); alb=mix(alb,vec3(.028,.020,.022),belly);
  float ridge=0.;
  float grain=vnoise(vL.xz*34.+vI.w*50.); N=normalize(N+(grain-.5)*.22*vec3(1.,0.,1.));
  Mat m=Mat(alb*(1.-.5*ridge),vG.y>.5?.42:.30+.12*vI.w+.12*grain+.25*dead,0.,.35);
  vec3 c=shade(m,vP,N,V,sh,ao);
  c+=film*pow(1.-nv,3.)*uAmb*.42*ao*(1.-.6*dead)*(1.-belly); c*=1.-.6*belly;
  // cold light: seams, eyes; blazes up before a strike
  float g=clamp(vG.x,0.,2.); vec3 cold=vec3(.06,.78,1.);
  c+=vec3(.30,.60,.72)*g*(.030+.11*step(1.4,g))*(1.-dead);
  float li=vI.x; vec3 hot=mix(cold,vec3(.75,1.,1.),li*li*.6);
  c+=hot*li*(g*6.+.22+1.5*pow(1.-nv,2.5))*(1.-dead);
  c+=vec3(.04,.5,.7)*f.b*.42*(.2+.8*pow(1.-nv,1.5))*(1.-dead);
  c+=vec3(1.7,.30,.035)*dead*step(1.2,vG.x)*1.9*vI.x*vI.x;
  // strung on the line
  float gd=vI.y; c=mix(c,vec3(1.7,.62,.12)*(.18+2.2*pow(1.-nv,1.6)+g*1.4),gd*.85);
  c+=vec3(.9,.42,.08)*f.a*.5;
  o=vec4(fog(c,vP),1.);
}`;
export const swarmShadowVS = `uniform mat4 uVP;` + SWARM_V + `void main(){ float g; vec3 p=bend(aPos,g); gl_Position=uVP*vec4(i0.xyz+basis(i1.xyz,i2.xyz)*p*i0.w,1.); }`;
export const nullFS = `void main(){}`;

// ---------------------------------------------------------------- player and props
export const solidVS = COMMON + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol; layout(location=3) in vec4 aMat; // rough, metal, emissive, part
uniform mat4 uPart[30]; out vec3 vP,vN,vC,vO; out vec3 vM;
void main(){ mat4 M=uPart[int(aMat.w)]; vec4 W=M*vec4(aPos,1.); vP=W.xyz; vN=mat3(M)*aNor; vC=aCol; vM=aMat.xyz; vO=aPos; gl_Position=uVP*W; }`;
export const solidFS = COMMON + `
in vec3 vP,vN,vC,vO; in vec3 vM; out vec4 o; uniform float uHeat, uHurt, uIsProp, uRim; uniform vec3 uGlow;
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int b=q.x^q.y; int v=((b&1)<<3)|((q.y&1)<<2)|((b&2))|((q.y&2)>>1); return (float(v)+.5)/16.; }
void main(){
  if(uIsProp>.5){ vec3 tc=uCam-uPlayer; float L=length(tc); tc/=L; vec3 q=vP-uPlayer; float al=dot(q,tc);
    if(al>1.){ float pr=length(q-al*tc); if(smoothstep(3.4,1.6,pr)*.85>bayer(gl_FragCoord.xy)) discard; } }
  vec3 V=normalize(uCam-vP), N=normalize(vN);
  vec3 alb=vC; float rough=vM.x;
  if(uIsProp>.5){                                    // weathering: grain, salt crust on top faces, tide line below
    vec3 w=abs(N); w/=w.x+w.y+w.z;
    float n=fbm(vP.xz*2.3)*w.y+fbm(vP.xy*2.3+9.)*w.z+fbm(vP.zy*2.3+4.)*w.x;
    float fine=vnoise(vP.xz*17.)*w.y+vnoise(vP.xy*17.)*w.z+vnoise(vP.zy*17.)*w.x;
    alb*=.55+.8*n+.25*(fine-.5); 
    float worm=0.; if(vC.r<.215&&vC.r>.205){ vec2 wq=(vP.xz*w.y+vP.xy*w.z+vP.zy*w.x)*2.1; float f1=fbm(wq*.55)*5.; worm=smoothstep(.35,.95,abs(sin(f1*3.14+vP.y*1.2))); alb=mix(vec3(.13,.060,.050),vec3(.50,.27,.19),worm)*(.55+.8*n)*(.8+.4*fine); rough=.85; }
    float crust=smoothstep(.50,.85,N.y*.6+n*.7); alb=mix(alb,vec3(.55,.52,.48),crust*.16); rough=mix(rough,.8,crust);
    alb*=mix(.45,1.,smoothstep(0.,1.1,vP.y+n*.5));
    N=normalize(N+(vec3(vnoise(vP.yz*9.),vnoise(vP.zx*9.),vnoise(vP.xy*9.))-.5)*.35);
  }
  vec4 f=fieldAt(vP); float ao=mix(crowdAO(f,vP.y),1.,uIsProp>.5?0.:.55);
  ao*=mix(.55,1.,smoothstep(0.,.7,vP.y));
  Mat m=Mat(alb,rough,vM.y,uIsProp>.5?0.:.6);
  vec3 c=shade(m,vP,N,V,shadowAt(vP,N),ao);
  float nv=clamp(dot(N,V),0.,1.);
  c+=uGlow*vM.z*(vM.z>1.5?1.+uHeat*3.:1.);
  c+=vec3(1.,.55,.25)*uRim*pow(1.-nv,3.);
  c=mix(c,vec3(3.,3.,3.2),uHurt*.7);
  c+=vec3(.05,.6,.8)*f.b*.6; c+=vec3(.9,.42,.08)*f.a*.25;
  o=vec4(fog(c,vP),1.);
}`;
export const solidShadowVS = `uniform mat4 uVP; uniform mat4 uPart[30]; layout(location=0) in vec3 aPos; layout(location=3) in vec4 aMat; void main(){ gl_Position=uVP*uPart[int(aMat.w)]*vec4(aPos,1.); }`;

export const clothVS = COMMON + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUV; out vec3 vP,vN; out vec2 vT; void main(){ vP=aPos; vN=aNor; vT=aUV; gl_Position=uVP*vec4(aPos,1.); }`;
export const clothFS = COMMON + `in vec3 vP,vN; in vec2 vT; out vec4 o; uniform float uLife, uHurt, uEmber;
void main(){
  // ragged hem
  float hem=1.-vT.y; float n=vnoise(vec2(vT.x*9.,vT.y*5.)); if(vT.y>.86 && n*.16+.86<vT.y) discard;
  vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  // the cloak is your life: ash creeps up from the hem
  float edge=vT.y+(fbm(vT*vec2(7.,9.))-.5)*.35; float ash=smoothstep(uLife-.05,uLife+.05,edge);
  float w=.5+.5*sin(vT.x*260.)*sin(vT.y*330.);
  vec3 red=mix(vec3(.60,.016,.010),vec3(.78,.045,.016),w*.25+.25*vnoise(vT*20.)); vec3 alb=mix(red,vec3(.10,.095,.10),ash);
  float trim=smoothstep(.055,.04,min(vT.x,1.-vT.x)); alb=mix(alb,mix(vec3(.85,.52,.16),vec3(.16,.15,.15),ash),trim);
  float sh=shadowAt(vP,N); vec4 f=fieldAt(vP); float ao=mix(crowdAO(f,vP.y),1.,.5);
  Mat m=Mat(alb,.72,0.,.5); vec3 c=shade(m,vP,N,V,sh,ao);
  c+=alb*uSunCol*sh*max(dot(-N,uSunDir),0.)*.42;                         // light through the cloth
  float burn=smoothstep(.07,0.,abs(edge-uLife)); c+=vec3(3.2,.9,.12)*burn*step(uLife,.98)*(.6+.4*sin(uTime*9.+vT.x*20.));
  { float em=smoothstep(.45,.8,vnoise(vT*vec2(16.,22.)+vec2(0.,-uTime*1.6))*.7+vnoise(vT*vec2(41.,53.)+uTime*.7)*.35); c+=vec3(2.6,.42,.05)*ash*em*(.7+.3*sin(uTime*5.)); }   // it never stops glowing altogether
  c+=vec3(2.4,.7,.1)*uEmber*smoothstep(.6,1.,vT.y)*vnoise(vT*vec2(14.,8.)-vec2(0.,uTime*2.));
  c+=red*.16*(1.-ash); c=mix(c,vec3(3.),uHurt*.6);
  o=vec4(fog(c,vP),1.);
}`;
export const clothShadowVS = `uniform mat4 uVP; layout(location=0) in vec3 aPos; void main(){ gl_Position=uVP*vec4(aPos,1.); }`;

// ---------------------------------------------------------------- the ground: a dried sea bed
export const bakeSaltFS = `in vec2 vUV; out vec4 o; uniform float uPeriod;
vec2 h2(vec2 p){ p=mod(p,uPeriod); vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float h1(vec2 p,float per){ p=mod(p,per); vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x),mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x),f.y); }
float fb(vec2 u,float per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(u*per,per); per*=2.; a*=.5; } return s; }
float uPer(){return uPeriod;}
vec3 vor(vec2 x){ vec2 n=floor(x),f=fract(x); vec2 mg,mr; float md=8.; vec2 id;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 r=g+h2(n+g)*.86-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=n+g; } }
  md=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j); vec2 r=g+h2(n+g)*.86-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  return vec3(md,h2(id+3.)); }
vec4 H(vec2 u){
  vec2 w=u+ (vec2(fb(u+.3,6.),fb(u+.7,6.))-.5)*.035;
  vec3 v=vor(w*uPeriod); float d=v.x+ (fb(u,24.)-.5)*.05;
  float ww=.045+.10*fb(u+.21,8.); float ridge=smoothstep(ww,.0,d)*(.35+.9*fb(u+.55,10.)); float lip=smoothstep(.0,.03,d);
  float inner=fb(u+v.yz,16.); vec3 v2=vor(w*uPeriod*3.); inner+=smoothstep(.10,.0,v2.x)*.16*(fb(u+.8,6.)*2.); float crack=smoothstep(.018,.0,abs(d-.005))*.8;
  float h=ridge*.75*lip+inner*.32+v.y*.12 - crack*.5; return vec4(h,ridge,v.y,inner);
}
void main(){ float e=1./1024.; vec4 c=H(vUV); float hx=H(vUV+vec2(e,0)).x-H(vUV-vec2(e,0)).x, hy=H(vUV+vec2(0,e)).x-H(vUV-vec2(0,e)).x;
  vec2 n=vec2(-hx,-hy)*2.4; o=vec4(clamp(n*.5+.5,0.,1.),clamp(c.x*.7+.2,0.,1.),c.z*.5+c.w*.5); }`;
export const bakeMacroFS = `in vec2 vUV; out vec4 o;
float h1(vec2 p,float per){ p=mod(p,per); vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x),mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x),f.y); }
float fb(vec2 u,float per){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(u*per,per); per*=2.; a*=.5; } return s; }
void main(){ vec2 w=vUV+(vec2(fb(vUV+.1,4.),fb(vUV+.6,4.))-.5)*.16; o=vec4(fb(w,4.),fb(w+.37,9.),fb(w+.71,20.),fb(vUV+.5,64.)); }`;
export const groundVS = COMMON + `layout(location=0) in vec2 aPos; out vec3 vP; void main(){ vP=vec3(aPos.x,0.,aPos.y); gl_Position=uVP*vec4(vP,1.); }`;
export const groundFS = COMMON + `in vec3 vP; out vec4 o; uniform sampler2D uSalt,uMacro,uStain; uniform float uStainHalf,uSea; uniform vec4 uThread;
void main(){
  vec2 p=vP.xz; float dist=length(uCam-vP);
  vec4 mac=texture(uMacro,p/74.+.5), mac2=texture(uMacro,p/23.+.2);
  vec4 s=texture(uSalt,p/9.), s2=texture(uSalt,p.yx/3.1+.37);
  vec4 st=texture(uStain,p/(2.*uStainHalf)+.5);
  // three materials: crust, bare mud, wet film
  float vein=smoothstep(.35,.62,mac.b);
  float wet=smoothstep(.535,.585,mac.r*.85+mac2.g*.15+(s.z-.4)*-.16);
  float mud=smoothstep(.46,.60,mac.g+(mac2.b-.5)*.35)*(1.-wet);
  vec2 n2=(s.xy*2.-1.)*mix(mix(.45,1.,vein),.35,mud)+(s2.xy*2.-1.)*.30;
  float h=mix(.45+(s.z-.45)*.6,s.z,vein);
  vec2 rp=p+vec2(mac2.r,mac2.g)*3.4; float ra=rp.x*2.6+rp.y*5.4, rs=sin(ra+sin(ra*.31)*1.2); n2+=vec2(2.6,5.4)*.05*cos(ra+sin(ra*.31)*1.2)*mud; h=mix(h,.42+.13*rs,mud*.8);
  vec3 crust=mix(vec3(.330,.325,.330),mix(vec3(.43,.42,.42),vec3(.66,.655,.65),vein),smoothstep(.26,.86,h));
  crust*=.62+.70*mac2.r; crust*=.86+.28*texture(uMacro,p*.31).b; crust=mix(crust,crust*vec3(1.08,.86,.78),smoothstep(.42,.62,mac2.g)*.7);
  vec3 mudc=mix(vec3(.20,.150,.125),vec3(.40,.325,.275),h+.2*s.w);
  vec3 alb=mix(crust,mudc,mud*.8);
  float ink=clamp(st.r,0.,1.6), burn=clamp(st.g,0.,1.), hot=st.b, track=clamp(st.a,0.,1.);
  alb=mix(alb,alb*vec3(.66,.60,.84),smoothstep(0.,1.2,track)*.62); n2*=1.-.45*track;
  float rough=mix(.82,.62,mud);
  alb=mix(alb,alb*.34,wet); rough=mix(rough,.21,wet); n2*=1.-.86*wet;
  // ink: what they are filled with
  float im=smoothstep(.12,.42,ink+(h-.45)*-.35); vec3 inkc=mix(vec3(.040,.042,.125),vec3(.007,.008,.030),smoothstep(.25,1.1,ink));
  alb=mix(alb,inkc,im*.93); rough=mix(rough,mix(.42,.16,smoothstep(.4,1.,ink)),im); n2*=1.-.6*im;
  alb=mix(alb,vec3(.035,.03,.028),burn*.85*smoothstep(.1,.5,burn+h*.3)); 
  vec3 N=normalize(vec3(n2.x*.55,1.,n2.y*.55)), V=normalize(uCam-vP);
  vec4 f=fieldAt(vP); float ao=crowdAO(f,.0);
  float pd=length(p-uPlayer.xz); ao*=mix(.62,1.,smoothstep(.15,.95,pd));
  float sh=shadowAt(vP,vec3(0,1,0));
  Mat m=Mat(alb,rough,0.,wet*.5+im*.4);
  vec3 c=shade(m,vP,N,V,sh,ao);
  // salt glitter
  vec2 gp=floor(p*46.); float gl=hash12(gp); vec3 gn=normalize(vec3(hash22(gp)-.5,.9).xzy); float sp=pow(max(dot(reflect(-V,gn),uSunDir),0.),50.);
  c+=uSunCol*sp*step(.86,gl)*sh*(1.-wet)*(1.-im)*(1.-mud)*.5*smoothstep(46.,16.,dist);
    c+=vec3(3.4,1.15,.18)*hot*hot*2.2+vec3(.9,.16,.02)*hot;              // the cut in the ground cools down
  c+=vec3(.03,.55,.78)*f.b*(.25+alb*1.8)*.9; c+=vec3(1.,.5,.12)*f.a*(.1+alb)*.7;
  float ga=texture(uMacro,vec2(p.x*.021-uTime*.085+p.y*.010,p.y*.085-uTime*.010)).r, gb=texture(uMacro,vec2(p.x*.05-uTime*.19,p.y*.21+uTime*.013)).g; float gust=smoothstep(.50,.72,ga*.65+gb*.42)*(.5+.5*sin(uTime*.23+p.x*.03));
  c+=(uSunCol*.014*sh+uAmb*.09)*gust*vec3(1.,.95,.88)*(1.-.7*im);
  o=vec4(fog(c,vP),1.);
}`;
export const splatVS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; // xz, half size xy | rot, seed, shape, stretch | rgba amount
uniform float uStainHalf; out vec2 vU; out vec4 vA; out vec2 vS;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=q; float c=cos(a1.x),s=sin(a1.x); vec2 r=q*a0.zw; r=vec2(r.x*c-r.y*s,r.x*s+r.y*c); vA=a2; vS=a1.yz; gl_Position=vec4((a0.xy+r)/uStainHalf,0.,1.); }`;
export const splatFS = `in vec2 vU; in vec4 vA; in vec2 vS; out vec4 o; uniform sampler2D uMacro;
void main(){ float r=length(vU), a=atan(vU.y,vU.x); vec4 n=texture(uMacro,vU*.13+vS.x*vec2(7.1,3.7)), n2=texture(uMacro,vec2(a*.12+vS.x*5.,vS.x*9.)); float m;
  if(vS.y<.5){ float R=.42+.5*(n2.r-.25)*1.1+.25*(n.b-.5); m=smoothstep(R+.05,R-.08,r); float d=smoothstep(.62,.68,n.b+.10*(1.-r))*smoothstep(1.,.6,r); m=max(m,d); }   // splash with satellites
  else if(vS.y<1.5){ m=pow(max(0.,1.-r),1.6)*(.55+.9*n.g); }                                            // soot
  else if(vS.y<2.5){ float w=abs(vU.y); m=smoothstep(1.,.0,w)*smoothstep(1.,.93,abs(vU.x)); m*=m; }        // cut
  else if(vS.y<3.5){ m=smoothstep(1.,.3,r)*(.4+n.b); }
  else { float k=0.; for(int i=0;i<9;i++){ float a0=float(i)*.698+vS.x*6.+sin(float(i)*7.+vS.x*20.)*.25; float d=abs(sin((a-a0)*.5))*2.*r+ (n.g-.5)*.10*r; float L=.55+.45*fract(sin(float(i)*12.9+vS.x*78.)*43758.5); float w=.030*(1.-r/L); k=max(k,smoothstep(w,w*.3,d)*step(r,L)); }
    float ringc=smoothstep(.018,.0,abs(r-.42-(n2.r-.5)*.25))*step(.45,n.b); m=max(k,ringc*.8); }   // cracks
  o=vA*m; }`;
export const fadeFS = `out vec4 o; uniform vec4 uMul; void main(){ o=uMul; }`;

// ---------------------------------------------------------------- the sea of them, and the sky
export const seaVS = COMMON + `layout(location=0) in vec2 aPos; out vec3 vP; out float vH; uniform float uSea;
float swell(vec2 p){ return sin(p.x*.09+uTime*.7)*cos(p.y*.075-uTime*.5)*.9+sin(p.x*.21-p.y*.17+uTime*1.1)*.42+vnoise(p*.35+uTime*.35)*.7; }
void main(){ float ang=aPos.x, t=aPos.y; float wob=sin(ang*5.+uTime*.35)*1.6+sin(ang*11.-uTime*.5)*.9; float r=uSea+wob+pow(t,2.6)*430.; vec2 p=vec2(cos(ang),sin(ang))*r;
  float rise=smoothstep(0.,7.,r-uSea-wob); float h=(1.15+swell(p))*rise+.10*(1.-rise); vP=vec3(p.x,h,p.y); vH=rise; gl_Position=uVP*vec4(vP,1.); }`;
export const seaFS = COMMON + `in vec3 vP; in float vH; out vec4 o; uniform sampler2D uHide;
void main(){
  float d=length(uCam-vP); vec3 V=(uCam-vP)/d; vec3 G=normalize(cross(dFdx(vP),dFdy(vP))); if(G.y<0.) G=-G;
  vec2 dir=normalize(vP.xz); vec2 fl=-dir*uTime*1.5+vec2(-dir.y,dir.x)*uTime*.4;
  vec4 a=texture(uHide,(vP.xz-fl)/7.); vec4 b=texture(uHide,(vP.zx+fl*.7)/8.3+.4); float k=smoothstep(.35,.65,vnoise(vP.xz*.5+uTime*.3)); vec4 t=mix(a,b,k);
  if(t.z<1.02-vH*3.2) discard;                                     // the shore is made of stragglers, not of an edge
  float lod=smoothstep(75.,26.,d); vec3 N=normalize(G+vec3(t.x*2.-1.,0.,t.y*2.-1.)*mix(.5,1.6,lod));
  float sh=shadowAt(vP,N); Mat m=Mat(vec3(.014,.015,.022),.32,0.,1.); vec3 c=shade(m,vP,N,V,sh,mix(.35,1.,t.z));
  c*=mix(.4,1.,t.z);
  float e=step(.90,hash12(floor(vP.xz*1.4)))*smoothstep(.2,.9,sin(uTime*1.3+hash12(floor(vP.xz*1.4)+4.)*40.)); vec2 ec=fract(vP.xz*1.4)-.5-(hash22(floor(vP.xz*1.4))-.5)*.6; float e2=smoothstep(.11,.03,min(length(ec-vec2(.09,0.)),length(ec+vec2(.09,0.)))); c+=vec3(.05,.75,1.)*e*e2*2.2*smoothstep(120.,40.,d);
  o=vec4(fog(c,vP),1.);
}`;
export const skyVS = COMMON + `uniform mat4 uInvVP; out vec3 vD; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 a=uInvVP*vec4(p,1.,1.); vD=a.xyz/a.w-uCam; gl_Position=vec4(p,.99999,1.); }`;
export const skyFS = COMMON + `in vec3 vD; out vec4 o; uniform float uStars; uniform vec3 uDisc;
void main(){ vec3 d=normalize(vD); vec3 c=sky(d); 
  float s=dot(d,uSunDir); c+=uDisc*smoothstep(.9994,.99965,s);
  if(d.y>.0){ vec2 q=d.xz/(d.y+.12); float n=fbm(q*vec2(.7,1.9)+uTime*.012), n2=fbm(q*vec2(1.6,5.)+3.+uTime*.02); float cl=smoothstep(.46,.78,n*.7+n2*.36)*smoothstep(0.,.10,d.y);
    vec3 lit=mix(uSkyHor*1.15,uSunGlow*.55+uSkyHor*.6,pow(max(s,0.),2.)); c=mix(c,lit,cl*.7);
    vec2 sp=floor(q*70.); float st=step(.994,hash12(sp)); c+=st*uStars*(1.-cl)*smoothstep(.02,.25,d.y)*(.5+.5*sin(uTime*3.+hash12(sp+2.)*30.)); }
  vec3 f=uFogCol+uSunGlow*pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSunDir.x,0.,uSunDir.z))),0.),3.)*.35; c=mix(f,c,smoothstep(-.01,.09,d.y));
  o=vec4(c,1.); }`;
// carapace tile for the far sea: the real body mesh seen from above
export const hideVS = SWARM_V + `out vec3 vN; out float vY; uniform vec2 uOff; void main(){ float g; vec3 p=bend(aPos,g); mat3 B=basis(i1.xyz,i2.xyz); vec3 W=i0.xyz+B*p*i0.w; vN=B*aNor; vY=W.y; gl_Position=vec4((W.xz+uOff)*2.-1.,-(W.y)*.3,1.); }`;
export const hideFS = `in vec3 vN; in float vY; out vec4 o; void main(){ vec3 n=normalize(vN); o=vec4(n.x*.5+.5,n.z*.5+.5,clamp(.35+vY*1.6,0.,1.),1.); }`;

// ---------------------------------------------------------------- particles, flat marks, ribbons
export const partVS = COMMON + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; // pos,size | vel (stretch) , kind | rgb, alpha/age
out vec2 vU; out vec4 vC; flat out float vK; out vec3 vP; out float vAge; flat out float vSeed;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 F=normalize(uCam-a0.xyz), R=normalize(cross(vec3(0,1,0),F)), U=cross(F,R); vec3 P=a0.xyz; float k=a1.w; vK=floor(k); vAge=fract(k); vSeed=a1.y*.159;
  float sp=length(a1.xyz);
  if(vK==1.||vK==0.){ vec3 A=sp>.01?a1.xyz/sp:U; vec3 S=normalize(cross(A,F)); float len=a0.w*(1.+sp*(vK==1.?.10:.16)); P+=S*q.x*a0.w+A*q.y*len; }
  else { float an=a1.x; float c=cos(an),s=sin(an); vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c); P+=(R*r.x+U*r.y)*a0.w; }
  vU=q; vC=a2; vP=P; gl_Position=uVP*vec4(P,1.);
}`;
export const partFS = COMMON + `in vec2 vU; in vec4 vC; flat in float vK; in vec3 vP; in float vAge; flat in float vSeed; out vec4 o; uniform sampler2D uMacro;
void main(){
  float r=length(vU); float ground=smoothstep(0.,.35,vP.y);
  if(vK==0.){ // ink drop: dark, glossy, cold edge
    float a=smoothstep(1.,.7,length(vec2(vU.x*(1.35-.5*vU.y),vU.y))); if(a<.01) discard; vec3 n=normalize(vec3(vU,sqrt(max(0.,1.-r*r)))); vec3 c=vC.rgb*(.4+.6*n.y)+uAmb*pow(1.-n.z,2.)*.5+uSunCol*.25*pow(max(dot(n,normalize(vec3(-.5,.6,.5))),0.),24.);
    o=vec4(fog(c,vP)*a*vC.a,a*vC.a); }
  else if(vK==1.){ // spark
    float a=pow(max(0.,1.-abs(vU.x)),2.)*pow(max(0.,1.-abs(vU.y)),.8); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(vK==2.){ // dust and smoke, lit
    float n=texture(uMacro,vU*.16+vC.a*.05+vec2(vSeed*5.3,vSeed*3.1+vAge*.12)).r; float a=smoothstep(1.,.1,r+(n-.5)*1.1)*vC.a*mix(.3,1.,ground); if(a<.004) discard;
    vec3 amb=mix(uSkyHor,uSkyZen,.35); float sh=shadowAt(vP,vec3(0.)); vec3 c=vC.rgb*(amb*.9+uSunCol*.30*(.35+.65*sh));
    for(int i=0;i<NL;i++){ if(uLP[i].w<=0.) continue; vec3 L=uLP[i].xyz-vP; float d=length(L); float w=max(0.,1.-d/uLP[i].w); c+=vC.rgb*uLC[i].rgb*w*w/(.8+d*d*.12)*.10; }
    o=vec4(fog(c,vP)*a,a); }
  else if(vK==3.){ // fire puff: white core to ember to smoke
    vec2 fu=vU*.17+vec2(vSeed*7.7,vSeed*3.3+vAge*.16); float n=texture(uMacro,fu).g*.62+texture(uMacro,fu*2.7+.3).b*.38; float b=smoothstep(.95,.05,r*.9+(n-.5)*2.6+vAge*.5); vec3 c=mix(vec3(1.6,.22,.02),vec3(5.,2.6,.9),b*b*(1.-vAge)); float a=b*vC.a; float smoke=smoothstep(.35,.9,vAge);
    o=vec4(mix(c*a*vC.rgb,vec3(.05,.045,.045)*a,smoke),a*mix(.35,.75,smoke)); }
  else if(vK==4.){ // soft glow
    float a=pow(max(0.,1.-r),2.2); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(vK==5.){ // muzzle star
    float an=atan(vU.y,vU.x); float st=pow(abs(cos(an*2.5+vAge*9.)),6.)*.7+.35; float a=smoothstep(st,st*.1,r); o=vec4(vC.rgb*(a*2.+pow(max(0.,1.-r),4.)*3.)*vC.a,0.); }
}`;
export const flatVS = COMMON + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; // xyz, radius | rot, kind, p, q | rgb,a
out vec2 vU; out vec4 vC; flat out vec3 vK; out vec3 vP;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=q; float c=cos(a1.x),s=sin(a1.x); vec2 r=q*a0.w; if(a1.y==3.||a1.y==5.) r=vec2((q.x*.5+.5)*a1.z,q.y*a0.w); r=vec2(r.x*c-r.y*s,r.x*s+r.y*c); vP=a0.xyz+vec3(r.x,0.,r.y); vC=a2; vK=a1.yzw; gl_Position=uVP*vec4(vP,1.); gl_Position.z-=.0006*gl_Position.w; }`;
export const flatFS = COMMON + `in vec2 vU; in vec4 vC; flat in vec3 vK; in vec3 vP; out vec4 o; uniform sampler2D uMacro;
void main(){ float r=length(vU), an=atan(vU.y,vU.x), aa=fwidth(r)*1.3, m=0.; float k=vK.x;
  if(k==0.){ float w=vK.y; float n=texture(uMacro,vec2(an*.9+vC.r,r*.35)).g; float e=(r-(1.-w))/w; m=e>0.?smoothstep(1.,0.,e*2.2):pow(max(0.,1.+e),2.4); m*=smoothstep(.30,.62,n+.12*(1.-abs(e))); }   // shock: hard front, torn trail
  else if(k==1.){ m=pow(max(0.,1.-r),1.5); }                                                                        // glow disc
  else if(k==2.){ float w=vK.z; float seg=smoothstep(w+aa,w-aa,abs(r-(1.-w-aa))); float hw=vK.y; float d=(hw-abs(an))*r; m=seg*smoothstep(-aa,aa,d); }   // arc of half-angle p
  else if(k==3.){ float x=vU.x*.5+.5, a=abs(vU.y); float b=smoothstep(1.,.6,a), rim=smoothstep(.62,.92,a)*smoothstep(1.,.95,a); float p=fract(vK.z*1.6); float pu=smoothstep(.30,0.,abs(x-p*1.2+.1))*1.4; m=(b*(.20+pu*.55)+rim*(.55+pu))*smoothstep(1.,.86,x)*smoothstep(0.,.05,x)*(.55+.45*(1.-x)); }   // a lane: edges, and a pulse running out along it
  else if(k==5.){ float x=vU.x*.5+.5, d=x*vK.y; float e=smoothstep(1.,.72,abs(vU.y)); float n=texture(uMacro,vP.xz*.045).r; float ln=pow(.5+.5*sin(d*2.4-vK.z*9.+n*16.),6.); float y=clamp(1.-x,0.,1.); m=e*pow(y,1.6)*(.55+.8*ln*y)*smoothstep(0.,.16,x); } // light running ahead of the wave
  else if(k==4.){ float w=.10; float ring=smoothstep(w,0.,abs(r-.86)); float t=smoothstep(.10,.0,abs(fract(an/6.28318*vK.y+vK.z)-.5)-.36); m=ring*t; }
  o=vec4(vC.rgb*m*vC.a,0.); if(k==1.&&vK.y>.5) o=vec4(vC.rgb*m*vC.a,m*vC.a); }`;
export const ribVS = COMMON + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; out vec2 vU; out vec4 vC; uniform vec2 uMode; void main(){ vU=vec2(aP.w,aC.w); vC=vec4(aC.rgb,1.); gl_Position=uVP*vec4(aP.xyz,1.); }`;
export const ribFS = `in vec2 vU; in vec4 vC; out vec4 o; uniform float uTime; uniform vec2 uMode;
void main(){ float x=abs(vU.x); float core=smoothstep(.22,.05,x), glow=pow(max(0.,1.-x),2.6); o=vec4(vC.rgb*(core*3.2+glow*.75)*vU.y,0.); if(uMode.x>.5) o=vec4(vC.rgb*pow(max(0.,1.-x),1.4)*vU.y,0.); }`;
export const fillVS = COMMON + `layout(location=0) in vec3 aP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); gl_Position.z-=.0008*gl_Position.w; }`;
export const fillFS = COMMON + `in vec3 vP; out vec4 o; uniform float uA; uniform sampler2D uMacro; void main(){ float n=texture(uMacro,vP.xz*.09+uTime*.05).g; float l=smoothstep(.42,.5,n)*smoothstep(.62,.5,n); o=vec4(vec3(2.2,.95,.22)*(uA*uA*.75+uA*l*1.6),0.); }`;

// ---------------------------------------------------------------- post
export const downFS = `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 d){ vec3 c=texture(uTex,vUV+d*uPx).rgb; if(uFirst>.5){ if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); c=min(c,vec3(24.)); c/=1.+max(c.r,max(c.g,c.b))*.12; } return c; }
void main(){ vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)); vec3 c=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));
  vec3 r=a*.125+b*.03125+c*.0625+s(vec2(0))*.125; if(uFirst>.5){ float l=max(r.r,max(r.g,r.b)); r*=smoothstep(1.3,4.,l)*.96+.04; } o=vec4(r,1.); }`;
export const upFS = `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=texture(uTex,vUV).rgb*4.; c+=texture(uTex,vUV+uPx*vec2(1,0)).rgb*2.+texture(uTex,vUV-uPx*vec2(1,0)).rgb*2.+texture(uTex,vUV+uPx*vec2(0,1)).rgb*2.+texture(uTex,vUV-uPx*vec2(0,1)).rgb*2.;
  c+=texture(uTex,vUV+uPx).rgb+texture(uTex,vUV-uPx).rgb+texture(uTex,vUV+uPx*vec2(1,-1)).rgb+texture(uTex,vUV+uPx*vec2(-1,1)).rgb; o=vec4(c/16.*uK,1.); }`;
export const finalFS = `in vec2 vUV; out vec4 o; uniform sampler2D uTex,uBloom; uniform vec2 uCenter; uniform float uExposure,uBloomK,uRadial,uAberr,uVig,uHurt,uTime,uSat,uSlow,uFadeIn,uAspect; uniform vec3 uTintLo,uTintHi;
vec3 filmic(vec3 x){ // Hable-like shoulder with a firm toe; keeps fire orange instead of yellow
  x=max(vec3(0.),x); mat3 m=mat3(.86,.05,.02,.10,.90,.08,.04,.05,.90); x=m*x; vec3 a=x*(2.51*x+.03),b=x*(2.43*x+.59)+.14; return clamp(a/b,0.,1.); }
float h(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){
  vec2 d=vUV-uCenter; float r=length(d*vec2(uAspect,1.)); vec3 c;
  float ab=(uAberr+uSlow*.35)*r*r*.004; 
  if(uRadial>.002){ c=vec3(0.); float w=0.; float j=h(gl_FragCoord.xy); for(int i=0;i<9;i++){ float t=(float(i)+j)/9.; float k=t*uRadial*smoothstep(.16,.85,r); vec2 u=vUV-d*k; c+=vec3(texture(uTex,u-d*ab*4.).r,texture(uTex,u).g,texture(uTex,u+d*ab*4.).b); w+=1.; } c/=w; }
  else c=vec3(texture(uTex,vUV-d*ab*4.).r,texture(uTex,vUV).g,texture(uTex,vUV+d*ab*4.).b);
  if(!(c.r+c.g+c.b<1e5)) c=vec3(0.); vec3 b=texture(uBloom,vUV).rgb; c+=b*uBloomK;
  c*=uExposure;
  float v=1.-uVig*smoothstep(.35,1.15,r); c*=v;
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.75,.95,1.15),uHurt*.65*smoothstep(.1,.8,r)+uHurt*.15);
  c=filmic(c);
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat*(1.-.25*uSlow));
  c=mix(c*uTintLo,c*uTintHi,smoothstep(0.,.75,l));
  c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.28);
  c+=(h(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016; c*=uFadeIn; o=vec4(c,1.);
}`;
export { FS_VS };
