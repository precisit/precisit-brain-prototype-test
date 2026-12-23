// Smoke, fire, earth, tracers, sparks, light and the marks they leave
import * as T from '../lib/three.module.js';
import {U,AIR,PREC,mat,NL} from './shade.js';
import {WU,W,D,hAt,dent} from './world.js';
import {pass} from './pipe.js';
const {random,min,max,sin,cos,PI,sqrt,hypot,exp,floor}=Math; const rr=(a,b)=>a+(b-a)*random();
export const KIND={blast:0,plume:1,puff:2,lance:3};
const NP=3600,NT=5000,NS=9000,NF=700,NC=700;
const quad=()=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);return g;};
const ia=(g,n,a,s)=>{const b=new T.InstancedBufferAttribute(new Float32Array(a*s),s);b.setUsage(T.DynamicDrawUsage);g.setAttribute(n,b);return b;};
const DEPTH=`uniform highp sampler2D uDepth;uniform vec2 uRes,uNF; float zAt(vec2 uv){float d=texture(uDepth,uv).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}`;
export class FX{
  constructor(R,world,smoke,glow,tex){ this.R=R;this.t=0;this.cam=null;
    // ---------------- smoke sprites, cpu driven, sorted
    this.P=[];this.pn=0;const F=k=>new Float32Array(NP*k);this.s={p:F(3),v:F(3),sz:F(1),f0:F(1),gr:F(1),rot:F(1),vr:F(1),fr:F(1),fv:F(1),k:new Uint8Array(NP),a:F(1),c:F(3),e:F(1),t:F(1),l:F(1),dr:F(1),up:F(1),fl:F(1),as:F(1)};this.live=0;
    const g=this.pg=quad();this.a0=ia(g,'a0',NP,4);this.a1=ia(g,'a1',NP,4);this.a2=ia(g,'a2',NP,4);this.a3=ia(g,'a3',NP,3);
    const pm=this.pm=mat(`in vec4 a0,a1,a2;in vec3 a3;uniform vec4 uLP[${NL}];uniform vec3 uLC[${NL}];uniform vec3 uLampP,uLampD,uLampC;uniform vec2 uLampK;
     out vec2 vU;flat out vec3 lR,lL,lT,lB,lF,lK;flat out vec4 vI;flat out vec3 vC,vFog;flat out float vFT,vE;out float vZ;
     `+AIR+`void add(vec3 d,vec3 c,vec3 R,vec3 Up,vec3 F){vec3 l=vec3(dot(d,R),dot(d,Up),dot(d,F));l*=abs(l);lR+=c*max(l.x,0.);lL+=c*max(-l.x,0.);lT+=c*max(l.y,0.);lB+=c*max(-l.y,0.);lF+=c*max(l.z,0.);lK+=c*max(-l.z,0.);}
     void main(){ vec3 R=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),Up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y),F=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      float c=cos(a1.x),s=sin(a1.x); vec3 r2=R*c+Up*s,u2=Up*c-R*s; vec2 q=position.xy; vec3 C=a0.xyz; if(a3.y>.5)C+=Up*a0.w*.96;
      vec3 P=C+(r2*q.x*sign(a3.x)+u2*q.y*abs(a3.x))*a0.w; vU=q*.5+.5; vI=vec4(a1.y,a1.z,a1.w,a0.w); vC=a2.rgb;
      lR=lL=lT=lB=lF=lK=vec3(0); vec3 rr=r2*sign(a3.x); add(uSun,uSunCol*1.25,rr,u2,F);
      lT+=uZen*.9+uHor*.25;lB+=uGnd*.55;lR+=uHor*.30+uZen*.2;lL+=uHor*.30+uZen*.2;lF+=uHor*.24+uZen*.25;lK+=uHor*.35;
      vec3 l=C-uLampP;float d=length(l);l/=d;float k=smoothstep(uLampK.y-.03,uLampK.x,dot(l,uLampD));add(-l,uLampC*k*k*.6/(1.+d*d*.000012),rr,u2,F);
      for(int i=0;i<${NL};i++){vec3 q3=uLP[i].xyz-C;float d2=dot(q3,q3),rd=uLP[i].w+a0.w*.4;if(d2>rd*rd*40.)continue;add(normalize(q3+vec3(0,.01,0)),uLC[i]*.17/(1.+d2/(rd*rd)),rr,u2,F);}
      vFT=fogT(C);vFog=air(normalize(vec3((C-uCam).x,.02+max((C-uCam).y,0.),(C-uCam).z))); vec4 v=viewMatrix*vec4(P,1.);vZ=-v.z;gl_Position=projectionMatrix*v; gl_Position.z=0.; vE=a3.z; }`,
     AIR+DEPTH+`uniform sampler2D f0,f1,f2,f3; in vec2 vU;flat in vec3 lR,lL,lT,lB,lF,lK;flat in vec4 vI;flat in vec3 vC,vFog;flat in float vFT,vE;in float vZ;
      void rd(sampler2D t,vec2 u,out vec3 a,out vec3 b,out vec3 c){a=texture(t,u).rgb;b=texture(t,u+vec2(1./3.,0.)).rgb;c=texture(t,u+vec2(2./3.,0.)).rgb;}
      void main(){ float z=zAt(gl_FragCoord.xy/(floor(uRes*.5))); float soft=sat((z-vZ)/(vI.w*.22+.5)); if(soft<=0.)discard; soft*=sat((vZ-8.)/(26.+vI.w*2.2));
       float f=clamp(vI.x,0.,62.99),i=floor(f),m=f-i; vec2 q=clamp(vU,.006,.994); q.y=1.-q.y; vec2 c0=vec2(mod(i,8.),floor(i/8.)),c1=vec2(mod(i+1.,8.),floor((i+1.)/8.));
       vec2 u0=(c0+q)/8.*vec2(1./3.,1.),u1=(c1+q)/8.*vec2(1./3.,1.); u0.y=1.-u0.y;u1.y=1.-u1.y; vec3 a,b,c,a2,b2,c2; int k=int(vI.y+.5);
       if(k==0){rd(f0,u0,a,b,c);rd(f0,u1,a2,b2,c2);}else if(k==1){rd(f1,u0,a,b,c);rd(f1,u1,a2,b2,c2);}else if(k==2){rd(f2,u0,a,b,c);rd(f2,u1,a2,b2,c2);}else{rd(f3,u0,a,b,c);rd(f3,u1,a2,b2,c2);}
       a=mix(a,a2,m);b=mix(b,b2,m);c=mix(c,c2,m); float al=c.r*soft*vI.z; if(al<.004)discard;
       vec3 L=lR*a.r+lT*a.g+lK*a.b+lL*b.r+lB*b.g+lF*b.b; vec3 col=vC*L*1.35;
       float e=pow(c.g,1.55); vec3 fire=(vec3(1.,.15,.018)*e*3.4+vec3(1.,.36,.06)*pow(e,2.4)*5.+vec3(1.,.66,.30)*pow(e,7.)*6.)*vE*.1;
       o_=vec4((mix(vFog*al,col*al,vFT)+fire*soft*vI.z*(.3+.7*vFT)),al); }`,
     Object.assign({f0:{value:tex[0]},f1:{value:tex[1]},f2:{value:tex[2]},f3:{value:tex[3]},uDepth:U.uDepth},{}),
     {transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor});
    const m=new T.Mesh(g,pm);m.frustumCulled=false;smoke.add(m);this.ord=new Uint32Array(NP);this.key=new Float32Array(NP);
    // ---------------- tracers
    const tg=this.tg=quad();this.t0=ia(tg,'a0',NT,4);this.t1=ia(tg,'a1',NT,4);this.t2=ia(tg,'a2',NT,4);this.ti=0;this.td=[NT,0];tg.instanceCount=NT;this.t0.array.fill(-999);
    const add={transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor};
    // width never drops below a pixel and a bit, so a rifle shot still reads from the top of the sky
    const line=`vec4 cp(vec3 p){return projectionMatrix*viewMatrix*vec4(p,1.);} vec4 streak(vec3 A,vec3 B,float w,out float k,out float z){vec4 a=cp(A),b=cp(B); if(a.w<1.||b.w<1.){k=0.;z=1.;return vec4(2,2,2,1);} vec2 sa=a.xy/a.w,sb=b.xy/b.w,asp=vec2(uRes.x/uRes.y,1.); vec2 d=(sb-sa)*asp;float L=length(d);d=L>1e-5?d/L:vec2(0,1);vec2 n=vec2(-d.y,d.x);
      vec4 q=position.x<0.?a:b; float pw=w*projectionMatrix[1][1]/q.w; float mn=1.6/uRes.y*2.; k=min(1.,pw/mn); pw=max(pw,mn); vec2 o=(n*position.y+d*position.x*.9)*pw/asp; z=q.w; return vec4((q.xy/q.w+o)*q.w,0.,q.w);}`;
    const tm=mat(`in vec4 a0,a1,a2;uniform vec2 uRes;out vec2 v;flat out vec3 vC;out float vZ;uniform float uTime;uniform mat4 uX;`+line+`
      void main(){ float t=uTime-a0.w,L=length(a1.xyz-a0.xyz),s=a1.w; float h=t*s; if(t<0.||h>L+a2.w){gl_Position=vec4(2,2,2,1);return;} vec3 d=(a1.xyz-a0.xyz)/L; vec3 A=a0.xyz+d*max(h-a2.w,0.),B=a0.xyz+d*min(h,L); float c=a2.x; float w=a2.y; float k;
       gl_Position=streak(A,B,w,k,vZ); v=vec2(position.x*.5+.5,position.y); vec3 col=c<.5?vec3(1.,.62,.22):c<1.5?vec3(1.,.13,.06):c<2.5?vec3(1.,.82,.5):vec3(1.,.3,.1); vC=col*a2.z*sqrt(k); }`,
      DEPTH+`in vec2 v;flat in vec3 vC;in float vZ;void main(){ if(zAt(gl_FragCoord.xy/uRes)<vZ-1.)discard; float a=(1.-v.y*v.y);a*=a;float t=v.x*v.x; o_=vec4(vC*a*t*(1.+3.*smoothstep(.86,1.,v.x)),0.); }`,{uDepth:U.uDepth},add);
    const tme=new T.Mesh(tg,tm);tme.frustumCulled=false;glow.add(tme);
    // ---------------- sparks: ballistic, all on the gpu
    const sg=this.sg=quad();this.s0=ia(sg,'a0',NS,4);this.s1=ia(sg,'a1',NS,4);this.s2=ia(sg,'a2',NS,4);this.si=0;this.sd=[NS,0];sg.instanceCount=NS;this.s0.array.fill(-999);
    const spm=mat(`in vec4 a0,a1,a2;uniform vec2 uRes;uniform float uTime;out vec2 v;flat out vec3 vC;out float vZ;`+line+`
      vec3 at(float t){float k=1.1;float e=(1.-exp(-k*t))/k;return a0.xyz+a1.xyz*e+vec3(4.,-1.,2.)*0.*t+vec3(0,-1.,0)*(t-e)/k*24.;}
      void main(){ float t=uTime-a0.w,l=a1.w; if(t<0.||t>l){gl_Position=vec4(2,2,2,1);return;} float k; float f=1.-t/l; gl_Position=streak(at(max(t-.035,0.)),at(t),a2.w*(.5+.5*f),k,vZ); v=vec2(position.x*.5+.5,position.y); vC=a2.rgb*f*(.6+.4*sin(uTime*60.+a0.x*9.))*sqrt(k); }`,
      DEPTH+`in vec2 v;flat in vec3 vC;in float vZ;void main(){ if(zAt(gl_FragCoord.xy/uRes)<vZ-.6)discard; float a=1.-v.y*v.y; o_=vec4(vC*a*a*(.25+v.x),0.); }`,{uDepth:U.uDepth},add);
    const sme=new T.Mesh(sg,spm);sme.frustumCulled=false;glow.add(sme);
    // ---------------- soft flares and muzzle stars
    const fg=this.fg=quad();this.f0=ia(fg,'a0',NF,4);this.f1=ia(fg,'a1',NF,4);this.fl=[];this.fn=0;
    const fm=mat(`in vec4 a0,a1;uniform vec2 uRes;out vec2 v;flat out vec3 vC;flat out float vK,vS;out float vZ;void main(){ vec4 c=viewMatrix*vec4(a0.xyz,1.); float k=floor(a1.w); float r=fract(a1.w)*6.283; vec2 q=position.xy; q=mat2(cos(r),sin(r),-sin(r),cos(r))*q; c.xyz*=1.-min(.9,a0.w*.35/max(length(c.xyz),1.)); vec4 p=projectionMatrix*c; float px=a0.w*projectionMatrix[1][1]/p.w*uRes.y*.5; float mn=2.2; float g=min(1.,px/mn); p.xy+=q*a0.w/g*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); v=position.xy;vC=a1.rgb*g*g;vK=k;vS=a0.w;vZ=-c.z;gl_Position=vec4(p.xy,0.,p.w); }`,
      DEPTH+`in vec2 v;flat in vec3 vC;flat in float vK,vS;in float vZ;void main(){ float d=length(v); if(d>1.)discard; float s=clamp((zAt(gl_FragCoord.xy/uRes)-vZ)/(vS*.5+.3)+.35,0.,1.); float a; if(vK<.5){a=pow(1.-d,2.6);a+=.5*pow(max(0.,1.-d*3.),2.);} else if(vK<1.5){float an=atan(v.y,v.x);float st=pow(abs(cos(an*2.5)),7.)*.75+pow(abs(sin(an*3.5+1.)),12.)*.5;a=pow(max(0.,1.-d*(1.25-st*.35)),2.)*(.35+st)+pow(max(0.,1.-d*2.6),2.)*1.5;} else {a=exp(-abs(v.y)*34.)*pow(1.-abs(v.x),2.2)*.9+pow(1.-d,6.);} o_=vec4(vC*a*s,0.); }`,{uDepth:U.uDepth},add);
    const fme=new T.Mesh(fg,fm);fme.frustumCulled=false;glow.add(fme);
    // ---------------- lights
    this.L=[];
    // ---------------- marks on the ground
    const rt=(w,h,t)=>{const r=new T.WebGLRenderTarget(w,h,{type:t,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});R.setRenderTarget(r);R.setClearColor(0,0);R.clear(true,false,false);return r;};
    this.gs=rt(2048,3277,T.UnsignedByteType);this.heat=rt(1024,1638,T.HalfFloatType);R.setRenderTarget(null);WU.uGS.value=this.gs.texture;WU.uHeat.value=this.heat.texture;
    const mg=this.mg=quad();const NM=512;this.m0=ia(mg,'a0',NM,4);this.m1=ia(mg,'a1',NM,4);this.m2=ia(mg,'a2',NM,4);this.mq=[];this.mh=[];
    const mvs=`in vec4 a0,a1,a2;out vec2 v;flat out vec4 vA,vB;void main(){ float c=cos(a1.x),s=sin(a1.x); vec2 q=position.xy*a0.zw; vec2 p=a0.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c); v=position.xy;vA=a1;vB=a2; gl_Position=vec4(p.x/${W/2}.,p.y/${D/2}.,0.,1.);}`;
    this.mm=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:mvs,fragmentShader:PREC+`uniform sampler2D uNoise;in vec2 v;flat in vec4 vA,vB;layout(location=0) out vec4 o_;
      float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
      void main(){ float d=length(v),a=0.; int k=int(vA.y+.5); vec4 n=texture(uNoise,v*.23+vA.zz); float an=atan(v.y,v.x);
       if(k==0){ float ry=texture(uNoise,vec2(an*.31+vA.z,.3+vA.z)).b*.6+texture(uNoise,vec2(an*1.1,vA.z)).r*.5; a=smoothstep(1.,.15,d/(.55+ry*.55)+(n.g-.5)*.3); a=max(a*a,smoothstep(.42,.2,d)); }
       else if(k==1){ float f=min(box(v-vec2(.30,.42),vec2(.26,.52),.14),box(v-vec2(-.30,.42),vec2(.26,.52),.14)); f=min(f,box(v-vec2(0,-.32),vec2(.60,.30),.2)); f=min(f,box(v-vec2(0,-.80),vec2(.18,.18),.1)); a=smoothstep(.07,-.05,f); }
       else if(k==2){ float e=max(abs(v.x)+(n.b-.5)*.5,0.); a=smoothstep(1.,.25,e)*smoothstep(1.,.86,abs(v.y)); }
       else { a=smoothstep(1.,.2,d+(n.g-.5)*.5); }
       o_=vB*a; }`,uniforms:{uNoise:WU.uNoise},depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneMinusDstColorFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneMinusDstAlphaFactor,blendDstAlpha:T.OneFactor});
    this.mhm=this.mm.clone();this.mhm.uniforms.uNoise=WU.uNoise;this.mhm.blendSrc=T.OneFactor;this.mhm.blendDst=T.OneFactor;this.mhm.blendEquation=T.MaxEquation;
    this.ms=new T.Scene();this.mme=new T.Mesh(mg,this.mm);this.mme.frustumCulled=false;this.ms.add(this.mme);this.mc=new T.Camera();
    this.cool=pass('uniform vec4 k;void main(){o_=k;}',{k:{value:new T.Vector4()}},{transparent:true,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor});this.fsS=new T.Scene();const t3=new T.BufferGeometry();t3.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));this.fsM=new T.Mesh(t3,this.cool);this.fsM.frustumCulled=false;this.fsS.add(this.fsM);this.hot=0;
    this.clr=pass('void main(){o_=vec4(0);}',{});
    // ---------------- chunks of things
    const cg=new T.InstancedBufferGeometry();const bx=new T.IcosahedronGeometry(1,0);const pp=bx.attributes.position;for(let i=0;i<pp.count;i++){const s=1+.35*Math.sin(pp.getX(i)*7+pp.getY(i)*13+pp.getZ(i)*5);pp.setXYZ(i,pp.getX(i)*s,pp.getY(i)*s*.8,pp.getZ(i)*s*1.2);}bx.computeVertexNormals();cg.setAttribute('position',pp);cg.setAttribute('normal',bx.attributes.normal);
    this.c0=ia(cg,'a0',NC,4);this.c1=ia(cg,'a1',NC,4);this.c2=ia(cg,'a2',NC,4);this.cg=cg;this.C=[];this.ci=0;
    const cvs=`in vec4 a0,a1,a2;out vec3 vP,vN;flat out vec4 vC;vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){vec3 p=qr(a1,position*a0.w)+a0.xyz;vP=p;vN=qr(a1,normal);vC=a2;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
    this.chunkMat={vs:cvs};this.world=world;this.glow=glow;
  }
  addChunks(LIGHT,depthFS){ const m=mat(this.chunkMat.vs,LIGHT+`in vec3 vP,vN;flat in vec4 vC;void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);o_=vec4(fogged(lit(vC.rgb,N,vP,V,.8,0.,.8,.1)+vec3(1.,.20,.03)*vC.a*1.7,vP),1.);}`);
    const me=new T.Mesh(this.cg,m);me.frustumCulled=false;me.userData.sm=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:this.chunkMat.vs,fragmentShader:depthFS,colorWrite:false});this.world.add(me);}
  // ------------------------------------------------------------ emitters
  puff(k,x,y,z,o={}){ let i=this.live; if(i>=NP){i=floor(random()*NP);}else this.live++; const s=this.s; s.k[i]=k;s.p[i*3]=x;s.p[i*3+1]=y;s.p[i*3+2]=z;s.v[i*3]=o.vx||0;s.v[i*3+1]=o.vy||0;s.v[i*3+2]=o.vz||0;s.sz[i]=o.size||5;s.gr[i]=o.grow||0;s.rot[i]=o.rot??0;s.vr[i]=o.spin||0;
    const l=o.life||2;s.l[i]=l;s.t[i]=-(o.delay||0);const f0=o.f0||0,f1=o.f1??63;s.fr[i]=s.f0[i]=f0;s.fv[i]=(f1-f0)/l;s.a[i]=o.alpha??1;const c=o.col||[.3,.3,.3];s.c[i*3]=c[0];s.c[i*3+1]=c[1];s.c[i*3+2]=c[2];s.e[i]=o.fire||0;s.dr[i]=o.drag??1;s.up[i]=(k===2||o.center)?0:1;s.fl[i]=random()<.5?-1:1;s.as[i]=o.asp||1; }
  tracer(ax,ay,az,bx,by,bz,c=0,w=.16,I=5,speed=420,len=16,delay=0){ const i=this.ti*4;this.ti=(this.ti+1)%NT;const a=this.t0.array,b=this.t1.array,d=this.t2.array;a[i]=ax;a[i+1]=ay;a[i+2]=az;a[i+3]=this.t+delay;b[i]=bx;b[i+1]=by;b[i+2]=bz;b[i+3]=speed;d[i]=c;d[i+1]=w;d[i+2]=I;d[i+3]=len;this.tdirty=true;}
  spark(x,y,z,vx,vy,vz,life=1,c=[8,3.2,.8],w=.18,delay=0){const i=this.si*4;this.si=(this.si+1)%NS;const a=this.s0.array,b=this.s1.array,d=this.s2.array;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=this.t+delay;b[i]=vx;b[i+1]=vy;b[i+2]=vz;b[i+3]=life;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=w;this.sdirty=true;}
  sparks(x,y,z,n,sp,up=.6,life=1.1,c,w,delay){for(let i=0;i<n;i++){const a=random()*PI*2,e=random()*(1-up)+up*random(),s=sp*(.25+.75*random()),h=sqrt(max(0,1-e*e));this.spark(x,y,z,cos(a)*h*s,e*s,sin(a)*h*s,life*(.4+random()*.8),c,w,delay);}}
  flare(x,y,z,size,r,g,b,k=0,rot=0){if(this.fn>=NF)return;const i=this.fn++*4,a=this.f0.array,c=this.f1.array;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=size;c[i]=r;c[i+1]=g;c[i+2]=b;c[i+3]=k+rot*.99;}
  flash(x,y,z,size,col,life=.09,k=0){this.fl.push({x,y,z,size,col,life,t:0,k,rot:random()});}
  light(x,y,z,r,c,I,life=.5,o={}){this.L.push({x,y,z,r,c,I,life,t:-(o.delay||0),hold:o.hold||0,tag:o.tag});return this.L[this.L.length-1];}
  mark(x,z,w,h,rot,k,r=0,g=0,b=0){this.mq.push([x,z,w,h,rot,k,random(),0,r,g,b,0]);}
  heatMark(x,z,w,h,rot,k,v){this.mh.push([x,z,w,h,rot,k,random(),0,v,v,v,v]);this.hot=30;}
  chunk(x,y,z,vx,vy,vz,s,c=[.05,.05,.06],hot=0,delay=0){const o=this.C[this.ci]||(this.C[this.ci]={q:new T.Quaternion(),w:new T.Vector3()});this.ci=(this.ci+1)%NC;Object.assign(o,{x,y,z,vx,vy,vz,s,c,hot,t:-delay,life:rr(5,9),rest:false});o.q.set(random()-.5,random()-.5,random()-.5,random()-.5).normalize();o.w.set(rr(-9,9),rr(-9,9),rr(-9,9));}
  // ------------------------------------------------------------ composed events
  blast(x,y,z,s=1,o={}){ // s=1 is about a tank shell
    const d=o.delay||0,snow=[.74,.78,.86]; this.puff(0,x,y-s*.8,z,{size:8.5*s*rr(.9,1.15),life:rr(1.9,2.5)*(.72+.28*s),fire:o.fire??9,col:o.col||[.115,.105,.105],vy:1.2,f1:60,delay:d,rot:rr(-.2,.2),alpha:.98});
    this.puff(1,x,y-s*.5,z,{size:7.5*s*rr(.9,1.2),life:rr(1.3,1.8)*(.8+.2*s),col:o.dirt?[.16,.13,.12]:snow,delay:d,rot:rr(-.12,.12),alpha:.95,f1:56});
    if(s>.8){this.flash2(x,y+s*2,z,s,d);this.sparks(x,y+1,z,floor(9*s),26*sqrt(s),.55,1.1,undefined,.15*sqrt(s),d);}
    for(let i=0;i<s*3;i++)this.chunk(x,y+.5,z,rr(-13,13)*sqrt(s),rr(12,27)*sqrt(s),rr(-13,13)*sqrt(s),rr(.18,.5)*sqrt(s),undefined,random()<.3?1:0,d);
    if(!o.nomark){this.mark(x,z,5.6*s,5.6*s,random()*6.28,0,.80,.32,.55);if(s>1.6)this.heatMark(x,z,3*s,3*s,random()*6,0,.55);} if(s>1.4&&!o.nomark)dent(x,z,3*s,1.0*s); }
  flash2(x,y,z,s,delay=0){this.light(x,y+2*s,z,9*s,[1,.40,.12],8*Math.min(1.5,s),.42+.1*s,{delay});if(!delay)this.flash(x,y,z,8*s,[5,2.4,.8],.09,0);}
  dustRing(x,y,z,r,s,n=16,col=[.80,.84,.92],a=.8,sp=1){for(let i=0;i<n;i++){const t=(i+random()*.7)/n*2*PI,c=cos(t),q=sin(t);this.puff(2,x+c*r,y+s*.25,z+q*r,{size:s*rr(.8,1.25),grow:s*.55,vx:c*22*sp*rr(.7,1.2),vz:q*22*sp*rr(.7,1.2),vy:rr(1,4),drag:3.1,life:rr(1.3,2.2),col,alpha:a*rr(.6,1),rot:random()*6.28,spin:rr(-.4,.4),f0:rr(0,8)});}}
  // ------------------------------------------------------------ frame
  update(dt,cam){ this.t=U.uTime.value; const s=this.s,wx=2.6,wz=1.2; let n=this.live;
    for(let i=0;i<n;i++){ s.t[i]+=dt; if(s.t[i]<0)continue; if(s.t[i]>=s.l[i]){ n--; if(i!==n){for(const k in s){const a=s[k];if(a.length===NP)a[i]=a[n];else{a[i*3]=a[n*3];a[i*3+1]=a[n*3+1];a[i*3+2]=a[n*3+2];}}i--;}continue; }
      const f=exp(-s.dr[i]*dt),a=i*3;s.v[a]=(s.v[a]-wx)*f+wx;s.v[a+1]*=f;s.v[a+2]=(s.v[a+2]-wz)*f+wz; if(s.up[i]<.5||s.dr[i]!==1){s.p[a]+=s.v[a]*dt;s.p[a+2]+=s.v[a+2]*dt;}else{s.p[a]+=wx*dt*.5;s.p[a+2]+=wz*dt*.5;} s.p[a+1]+=s.v[a+1]*dt; s.sz[i]+=s.gr[i]*dt*exp(-s.t[i]*.8);s.rot[i]+=s.vr[i]*dt;s.fr[i]=s.k[i]===2?s.fr[i]+s.fv[i]*dt:s.f0[i]+s.fv[i]*s.l[i]*Math.pow(s.t[i]/s.l[i],s.k[i]===1?.8:.60); }
    this.live=n; const e=cam.matrixWorldInverse.elements,key=this.key,ord=[]; const lim=cam.far;
    for(let i=0;i<n;i++){ if(s.t[i]<0)continue;const a=i*3,z=-(e[2]*s.p[a]+e[6]*s.p[a+1]+e[10]*s.p[a+2]+e[14]);if(z<-s.sz[i])continue;const x=Math.abs(e[0]*s.p[a]+e[4]*s.p[a+1]+e[8]*s.p[a+2]+e[12]);if(x>z*1.6+s.sz[i]*2)continue;key[i]=z;ord.push(i);}
    ord.sort((a,b)=>key[b]-key[a]); const A=this.a0.array,B=this.a1.array,C=this.a2.array,E=this.a3.array; let j=0;
    for(const i of ord){const a=i*3,o=j*4,u=s.t[i]/s.l[i]; const fd=Math.min(1,u*14)*(u>.62?1-(u-.62)/.38:1); A[o]=s.p[a];A[o+1]=s.p[a+1];A[o+2]=s.p[a+2];A[o+3]=s.sz[i];B[o]=s.rot[i];B[o+1]=s.fr[i];B[o+2]=s.k[i];B[o+3]=Math.min(1,s.a[i]*fd);C[o]=s.c[a];C[o+1]=s.c[a+1];C[o+2]=s.c[a+2];E[j*3]=s.fl[i]*s.as[i];E[j*3+1]=s.up[i];E[j*3+2]=s.e[i];j++;}
    this.pg.instanceCount=j;this.drawn=j; for(const b of[this.a0,this.a1,this.a2,this.a3]){b.clearUpdateRanges();b.addUpdateRange(0,j*b.itemSize);b.needsUpdate=true;}
    if(this.tdirty){this.t0.needsUpdate=this.t1.needsUpdate=this.t2.needsUpdate=true;this.tdirty=false;} if(this.sdirty){this.s0.needsUpdate=this.s1.needsUpdate=this.s2.needsUpdate=true;this.sdirty=false;}
    for(let i=this.fl.length-1;i>=0;i--){const f=this.fl[i];f.t+=dt;const k=1-f.t/f.life;if(k<=0){this.fl.splice(i,1);continue;}this.flare(f.x,f.y,f.z,f.size*(1.15-.3*k),f.col[0]*k,f.col[1]*k,f.col[2]*k,f.k,f.rot);}
    this.fg.instanceCount=this.fn;if(this.fn){this.f0.needsUpdate=this.f1.needsUpdate=true;}this.fn=0;
    // the strongest few lights win
    const cp=cam.position,Ls=this.L;for(let i=Ls.length-1;i>=0;i--){const l=Ls[i];l.t+=dt;if(l.t>l.life+l.hold){Ls.splice(i,1);continue;}const v=l.t<0?0:l.t<l.hold?1:Math.pow(1-(l.t-l.hold)/l.life,2);l.v=v*l.I;const d=hypot(l.x-cp.x,l.y-cp.y,l.z-cp.z);l.w=l.v*l.r*l.r/(400+d*d);}
    Ls.sort((a,b)=>b.w-a.w);for(let i=0;i<NL;i++){const l=Ls[i];if(l&&l.v>0){U.uLP.value[i].set(l.x,l.y,l.z,l.r);U.uLC.value[i].set(l.c[0]*l.v,l.c[1]*l.v,l.c[2]*l.v);}else{U.uLP.value[i].set(0,-9999,0,1);U.uLC.value[i].set(0,0,0);}}
    // chunks
    let cn=0;const c0=this.c0.array,c1=this.c1.array,c2=this.c2.array,dq=new T.Quaternion();for(const c of this.C){if(!c)continue;c.t+=dt;if(c.t<0||c.t>c.life)continue;if(!c.rest){c.vy-=30*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;const g=hAt(c.x,c.z)+c.s*.3;if(c.y<g){c.y=g;if(c.vy<-7){c.vy*=-.3;c.vx*=.55;c.vz*=.55;if(c.s>1.2)this.puff(1,c.x,g-.5,c.z,{size:c.s*2.6,life:.9,col:[.78,.82,.9],alpha:.8});}else c.rest=true;}dq.set(c.w.x*dt*.5,c.w.y*dt*.5,c.w.z*dt*.5,1).normalize();c.q.premultiply(dq);}
      const o=cn*4;c0[o]=c.x;c0[o+1]=c.y-(c.t>c.life-1.5?(c.t-c.life+1.5)*c.s:0);c0[o+2]=c.z;c0[o+3]=c.s;c1[o]=c.q.x;c1[o+1]=c.q.y;c1[o+2]=c.q.z;c1[o+3]=c.q.w;c2[o]=c.c[0];c2[o+1]=c.c[1];c2[o+2]=c.c[2];c2[o+3]=c.hot*Math.max(0,1-c.t/2.5);cn++;}
    this.cg.instanceCount=cn;if(cn){this.c0.needsUpdate=this.c1.needsUpdate=this.c2.needsUpdate=true;}
  }
  ground(dt){ const R=this.R; const run=(q,m,rt)=>{ while(q.length){const n=min(512,q.length);const a=this.m0.array,b=this.m1.array,c=this.m2.array;for(let i=0;i<n;i++){const e=q[i],o=i*4;for(let k=0;k<4;k++){a[o+k]=e[k];b[o+k]=e[4+k];c[o+k]=e[8+k];}}q.splice(0,n);this.mg.instanceCount=n;this.m0.needsUpdate=this.m1.needsUpdate=this.m2.needsUpdate=true;this.mme.material=m;R.setRenderTarget(rt);R.render(this.ms,this.mc);} };
    if(this.mq.length)run(this.mq,this.mm,this.gs);
    if(this.hot>0){this.hot-=dt;const k=exp(-dt*.16);this.cool.uniforms.k.value.set(k,k,k,k);this.fsM.material=this.cool;R.setRenderTarget(this.heat);R.render(this.fsS,this.mc);} if(this.mh.length)run(this.mh,this.mhm,this.heat); }
  wipe(){for(const r of[this.gs,this.heat]){this.R.setRenderTarget(r);this.R.setClearColor(0,0);this.R.clear(true,false,false);}this.live=0;this.C.length=0;this.ci=0;this.L.length=0;this.mq.length=this.mh.length=0;}
}
export async function loadTex(R){ const out=[];for(const k of['blast','plume','puff','lance']){const b=await createImageBitmap(await (await fetch(`assets/${k}.webp`)).blob(),{imageOrientation:'flipY',colorSpaceConversion:'none',premultiplyAlpha:'none'});const t=new T.Texture(b);t.flipY=false;t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=1;t.needsUpdate=true;out.push(t);}return out;}
