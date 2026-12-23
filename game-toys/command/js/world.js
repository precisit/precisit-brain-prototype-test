// The battlefield: height field that can be dented, snow, sky, woods. x is across, -z is toward the enemy and the dawn.
import * as T from '../lib/three.module.js';
import {U,AIR,LIGHT,mat} from './shade.js';
import {fbm,perlin,smooth,rng,makeTextures} from './noise.js';
export const W=1280,D=2048,TX=2,NX=W/TX,NZ=D/TX;
export const H=new Float32Array(NX*NZ);
export const SITES=[ // enemy strongholds along the valley, nearest first
 {x:-150,z:80,r:46},{x:170,z:-70,r:46},{x:-60,z:-270,r:52},{x:230,z:-420,r:46},{x:-210,z:-500,r:46},{x:20,z:-740,r:80,last:1}];
function base(x,z){
  let h=fbm(x*.0045+10,z*.0045+3,4)*15+perlin(x*.018,z*.018)*1.9+perlin(x*.05+7,z*.05)*.5;
  const s=Math.abs(x+perlin(z*.004,5.5)*90); h+=smooth(330,640,s)*78*(1+.5*perlin(x*.01,z*.01))+smooth(300,640,s)*fbm(x*.012,z*.012,4)*46;
  h+=smooth(860,1024,Math.abs(z))*20;
  // a frozen stream winding across the middle
  const c=perlin(x*.006,2.2)*70-95; h-=Math.exp(-(((z-c)/24)**2))*4.2;
  return h;
}
export function buildHeights(){
  for(const s of SITES)s.y=base(s.x,s.z)+(s.last?9:4.5);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=(i+.5)*TX-W/2,z=(j+.5)*TX-D/2;let h=base(x,z);
    for(const s of SITES){const d=Math.hypot(x-s.x,z-s.z);if(d<s.r*2.2)h+=(s.y-h)*smooth(s.r*2.1,s.r*.8,d);}
    H[j*NX+i]=h;}
  H0=H.slice();
}
let H0=null;export function resetHeights(){H.set(H0);rows=[0,NZ-1];}
export function hAt(x,z){
  let u=(x+W/2)/TX-.5,v=(z+D/2)/TX-.5;u=u<0?0:u>NX-1.001?NX-1.001:u;v=v<0?0:v>NZ-1.001?NZ-1.001:v;
  const i=u|0,j=v|0,f=u-i,g=v-j,k=j*NX+i;
  return (H[k]*(1-f)+H[k+1]*f)*(1-g)+(H[k+NX]*(1-f)+H[k+NX+1]*f)*g;
}
export function nAt(x,z,o){const e=3,a=(hAt(x-e,z)-hAt(x+e,z))/(2*e),b=(hAt(x,z-e)-hAt(x,z+e))/(2*e),l=1/Math.hypot(a,b,1);return o.set(a*l,l,b*l);}
const HGLSL=/*glsl*/`uniform highp sampler2D uH; uniform sampler2D uGS,uHeat,uFront,uNoise,uSnow;
vec2 fuv(vec2 p){return vec2(p.x/${W}.+.5,p.y/${D}.+.5);} float hgt(vec2 p){return texture(uH,fuv(p)).r;}`;
export const WU={uH:{value:null},uGS:{value:null},uHeat:{value:null},uFront:{value:null},uNoise:{value:null},uSnow:{value:null},uRise:{value:0},uHorn:{value:new T.Vector4(0,0,-1,0)}};
let hTex,rows=[NZ,0];
export function dent(x,z,r,depth,rim=.35){ // crater with a raised rim
  const R=r*1.7,i0=Math.max(0,Math.floor((x-R+W/2)/TX)),i1=Math.min(NX-1,Math.ceil((x+R+W/2)/TX)),j0=Math.max(0,Math.floor((z-R+D/2)/TX)),j1=Math.min(NZ-1,Math.ceil((z+R+D/2)/TX));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot((i+.5)*TX-W/2-x,(j+.5)*TX-D/2-z)/r;if(d>1.7)continue;
    const k=j*NX+i,q=H[k]+(d<1? -depth*(1-d*d)*(1-d*d*.3)+depth*rim*smooth(.6,1,d) : depth*rim*(1-smooth(1,1.7,d))),o=H0[k];H[k]=q<o-5.5?o-5.5:q>o+1.8?o+1.8:q;}
  rows[0]=Math.min(rows[0],j0);rows[1]=Math.max(rows[1],j1);
}
export function flushHeights(renderer){
  if(rows[1]<rows[0])return; const gl=renderer.getContext(),t=renderer.properties.get(hTex).__webglTexture; if(!t)return;
  renderer.state.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,rows[0],NX,rows[1]-rows[0]+1,gl.RED,gl.FLOAT,H.subarray(rows[0]*NX,(rows[1]+1)*NX));
  renderer.state.unbindTexture();rows=[NZ,0];
}
// ---------------------------------------------------------------- terrain mesh: nested grids that follow the view
export function terrain(){
  hTex=new T.DataTexture(H,NX,NZ,T.RedFormat,T.FloatType);hTex.minFilter=hTex.magFilter=T.LinearFilter;hTex.wrapS=hTex.wrapT=T.MirroredRepeatWrapping;hTex.needsUpdate=true;WU.uH.value=hTex;
  const n=96,geo=(hole)=>{const p=[],ix=[],id=(i,j)=>j*(n+1)+i;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)p.push(i-n/2,0,j-n/2);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){if(hole&&i>=n/4+1&&i<3*n/4-1&&j>=n/4+1&&j<3*n/4-1)continue;const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);((i+j)&1)?ix.push(a,c,b,b,c,d):ix.push(a,c,d,a,d,b);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);return g;};
  const g0=geo(false),g1=geo(true),grp=[];
  const vs=HGLSL+`uniform vec3 uO; uniform vec4 uRing[4]; out vec3 vP; out float vD;
   void main(){ vec2 g=position.xz; float s=uO.z; vec2 w=uO.xy+g*s; vec2 a=abs(g)/48.; float m=smoothstep(.72,.96,max(a.x,a.y));
    vec2 odd=mod(g,2.)*s; float h=hgt(w); vec2 w2=w-odd*m*step(.001,1.); w=mix(w,w2,1.); h=hgt(w);
    vec4 gs=textureLod(uGS,fuv(w),0.); float dep=gs.g*1.7; h-=dep; vD=dep;
    for(int i=0;i<4;i++){ float r=uRing[i].z; if(r<0.)continue; float d=length(w-uRing[i].xy); h+=uRing[i].w*exp(-pow((d-r)/7.,2.)); }
    float far=max(0.,length(w/vec2(640.,1024.))-1.); h+=far*30.;
    vP=vec3(w.x,h,w.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const fs=LIGHT+HGLSL+`uniform float uRise; uniform vec4 uHorn; uniform vec4 uRing[4]; in vec3 vP; in float vD;
   void main(){ vec2 p=vP.xz,uv=fuv(p); float L=length(vP-uCam); float e=2.;
    vec3 N=normalize(vec3(hgt(p-vec2(e,0))-hgt(p+vec2(e,0)),2.*e,hgt(p-vec2(0,e))-hgt(p+vec2(0,e))));
    vec4 gs=texture(uGS,uv); vec2 gt=vec2(1./2048.,1./3276.8); 
    float gx=texture(uGS,uv+vec2(gt.x,0)).g-texture(uGS,uv-vec2(gt.x,0)).g, gz=texture(uGS,uv+vec2(0,gt.y)).g-texture(uGS,uv-vec2(0,gt.y)).g;
    N=normalize(N+vec3(gx,0,gz)*1.5);
    float heat=texture(uHeat,uv).r; vec4 fr=texture(uFront,uv);
    // two scales of wind-carved snow, plus grain close by
    mat2 R=mat2(.87,.49,-.49,.87); vec2 q=R*p;
    float n1=texture(uNoise,p*.0021).r,n2=texture(uNoise,p*.013).g,n3=texture(uNoise,p*.061).b;
    vec3 a=texture(uSnow,q*.0125).xyz*2.-1., b=texture(uSnow,q*.052+.3).xyz*2.-1., c=texture(uSnow,p.yx*.21).xyz*2.-1.;
    float kA=mix(.35,1.,smoothstep(.3,.7,n1)),fA=exp(-L*.0012),fB=exp(-L*.006),fC=exp(-L*.02);
    vec2 dn=a.xy*.85*kA*fA+b.xy*.55*kA*fB+c.xy*.35*fC; dn=transpose(R)*dn; vec3 Nm=N;
    float rough=.62, ao=1.;
    float worn=sat(fr.g*1.2)*smoothstep(.25,.75,n2*.7+n3*.5+fr.g*.35);       // churned where men have fought
    float ash=smoothstep(.40,.60,1.-fr.r+(n1-.5)*.5+(n2-.5)*.22);              // ground the enemy holds is grey with soot
    float dirt=sat(gs.b*1.2+worn*.30), scor=sat(gs.r*(.75+n3*.6));
    N=normalize(N+vec3(dn.x,0,dn.y)*(1.-.4*gs.g));
    vec3 snow=mix(vec3(.80,.85,.93),vec3(.93,.95,.98),n1); snow*=mix(.90,1.,n2);
    snow=mix(snow,vec3(.36,.345,.39)*(0.8+.5*n2),ash*.72);
    float steep=smoothstep(.74,.58,Nm.y+(n3-.5)*.2); vec3 rock=mix(vec3(.13,.13,.16),vec3(.26,.24,.25),n3);
    vec3 alb=mix(snow,rock,steep);
    vec3 mud=mix(vec3(.070,.058,.052),vec3(.17,.14,.125),n3*n2*1.6); 
    alb=mix(alb,mix(snow*.55,mud,smoothstep(.15,.7,dirt)),smoothstep(.02,.35,dirt)*.93);
    alb=mix(alb,vec3(.022,.020,.022)*(1.+n3),smoothstep(.05,.9,scor)*.94);
    alb*=1.-gs.g*.22; ao*=1.-gs.g*.35; ao*=.82+.18*n2;
    vec3 V=normalize(uCam-vP);
    vec3 col=lit(alb,N,vP,V,rough,0.,ao,.18);
    // light bleeding through crests, and glitter
    float back=pow(sat(dot(-V,uSun)),6.)*sat(dot(N,uSun)+.35)*(1.-dirt)*(1.-ash*.8)*(1.-scor);
    float s=1.; col+=uSunCol*back*.10*alb;
    if(L<160.&&L>8.){ vec2 g=floor(p*7.); float k=h21(g); vec3 gn=normalize(vec3(h21(g+3.1)-.5,.55,h21(g+7.7)-.5)); float gl=pow(sat(dot(reflect(-V,gn),uSun)),220.)*step(.82,k); 
      vec3 ll=normalize(uLampP-vP); gl+=pow(sat(dot(reflect(-V,gn),ll)),200.)*step(.8,k)*length(lampAt(vP))*.15; col+=uSunCol*gl*9.*fC*smoothstep(8.,40.,L)*(1.-dirt)*(1.-ash)*(1.-scor); }
    // heat: molten where the lance has been
    float cr=texture(uNoise,p*.045).b*.6+texture(uNoise,p*.16).b*.45; float hh=heat*(.55+1.1*smoothstep(.45,.85,cr));
    vec3 bb=vec3(1.,.16,.018)*pow(hh,1.5)*1.7+vec3(1.,.36,.06)*pow(max(hh-.55,0.),2.)*4.5+vec3(1.,.62,.25)*pow(max(hh-1.2,0.),2.)*7.;
    col=col*(1.-sat(heat)*.6)+bb;
    // the front, as seen from high up: a seam of fire
    float seam=exp(-pow((fr.r-.5+(n2-.5)*.10)/(.028+.02*uRise),2.))*fr.b; float fl=.6+.4*sin(uTime*2.+n1*30.);
    col+=vec3(1.,.36,.08)*seam*fl*(.10+1.5*uRise*uRise)*smoothstep(.3,.7,n3+.2*n2);
    // a stomp throws a rim of loose snow outward
    for(int i=0;i<4;i++){float r=uRing[i].z;if(r<0.)continue;float d=length(p-uRing[i].xy);float k=exp(-pow((d-r)/(3.+r*.05),2.))*min(uRing[i].w,2.5);col+=(uSunCol*.10+uHorB*.9+uZen)*k*(.35+.9*n3)*.75;col*=1.-.22*exp(-pow((d-r+7.)/6.,2.))*min(uRing[i].w,1.);}
    // the horn: a ring of light running out through the snow
    if(uHorn.w>.01){float d=length(p-uHorn.xy);float r=exp(-pow((d-uHorn.z)/(5.+uHorn.z*.012),2.))+.28*exp(-max(uHorn.z-d,0.)*.035)*step(d,uHorn.z);col+=vec3(1.,.66,.28)*r*uHorn.w*(.55+.5*n3)*(.8+1.2*uRise);}
    o_=vec4(fogged(col,vP),1.); }`;
  const mats=[];
  for(let l=0;l<6;l++){const m=mat(vs,fs,Object.assign({uO:{value:new T.Vector3()},uRing:U.uRing},WU));const me=new T.Mesh(l?g1:g0,m);me.frustumCulled=false;me.userData.shadow=0;grp.push(me);mats.push(m);}
  // shadow version so hills shade the valley
  const sm=mats.map(m=>new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:vs,fragmentShader:'precision highp float;out vec4 o;void main(){o=vec4(1.);}',colorWrite:false,uniforms:m.uniforms,side:T.DoubleSide}));
  grp.forEach((g,i)=>{g.userData.sm=sm[i];g.userData.farOnly=1;});
  const update=(x,z,h)=>{const k=Math.max(0,Math.min(3,Math.floor(Math.log2(Math.max(1,h/110)))));const b=2**k;grp.forEach((g,l)=>{const s=b*2**l;const m=mats[l].uniforms.uO.value;const q=2*s;m.set(Math.round(x/q)*q,Math.round(z/q)*q,s);if(l){ }});
    // every ring must sit centred on the next finer one
    for(let l=0;l<6;l++){const s=b*2**l,q=2*s*1;const m=mats[l].uniforms.uO.value;m.x=Math.floor(x/q)*q;m.y=Math.floor(z/q)*q;}};
  return {meshes:grp,update};
}
// ---------------------------------------------------------------- sky
export function sky(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const m=mat(`out vec3 vD; uniform mat4 uIVP; void main(){vec4 a=uIVP*vec4(position.xy,1.,1.),b=uIVP*vec4(position.xy,-1.,1.); vD=a.xyz/a.w-b.xyz/b.w; gl_Position=vec4(position.xy,1.,1.);}`,
  AIR+`uniform sampler2D uNoise; uniform float uFire; in vec3 vD;
  float cl(vec2 p,float t){return texture(uNoise,p+t).r*.62+texture(uNoise,p*2.7+t*1.7).g*.30+texture(uNoise,p*7.3).r*.14;}
  float ridge(float a,float s,float o){return texture(uNoise,vec2(a*s+o,o*.37)).b*.7+texture(uNoise,vec2(a*s*3.1+o,.31+o)).r*.3;}
  void main(){ vec3 d=normalize(vD); vec3 c=air(d); float t=uTime*.00035;
   float sd=max(dot(d,uSun),0.); 
   vec2 s2=normalize(uSun.xz),e2=normalize(d.xz+1e-5); float az=dot(s2,e2)*.5+.5;
   if(d.y>-.02){ float y=max(d.y,.0)+.045;
    // stars before dawn
    vec3 q3=d*150.; vec3 iq=floor(q3); float sh_=h21(iq.xy+iq.z*17.3); float st=step(.9972,sh_)*smoothstep(.5,.0,length(fract(q3)-.5)); c+=st*vec3(.8,.9,1.)*.35*pow(1.-uDawn,2.)*smoothstep(.12,.5,d.y);
    // high streaks, lit from underneath
    vec2 p=d.xz/y; vec2 w=vec2(p.x*.032+p.y*.020,p.y*.085-p.x*.03); float n=cl(w,t); vec2 sh=s2*.02; float nl=cl(w+vec2(sh.x*.5,sh.y),t);
    float a=smoothstep(.50,.80,n)*smoothstep(.0,.10,d.y)*.85; float li=sat(.5+(n-nl)*5.);
    vec3 cc=mix(mix(uHorB,uHor,az*az)*.5+uZen*.5,uSunCol*.30+uGlow*.55*az,li*pow(az,1.6)*exp(-d.y*1.6)); c=mix(c,cc,a);
    // low heavy banks
    vec2 w2=p*vec2(.017,.017)+vec2(.31,.77); float m=cl(w2*1.6,t*2.); float ml=cl(w2*1.6+s2*.018,t*2.);
    float b=smoothstep(.56,.78,m+.10*(1.-az))*smoothstep(.015,.09,d.y)*smoothstep(.95,.35,d.y); float lb=sat(.42+(m-ml)*6.);
    vec3 c2=mix(uZen*.75+uHor*.10,uSunCol*.34+uGlow*.8*az,lb*pow(az,2.2)*exp(-d.y*2.2))+uHor*.12; c=mix(c,c2,b*.92);
    c+=uSunCol*smoothstep(.99955,.9998,sd)*14.*(1.-b*.9)*(.2+uDawn)+uSunCol*pow(sd,340.)*1.1*(1.-b*.6);
   }
   // far mountains in layers of air
   float an=atan(d.x,-d.z); 
   for(int i=0;i<3;i++){ float f=float(i); float hh=(.108-.030*f)*(.42+.95*ridge(an*.16,1.+f*.6,.13+f*.29))-.012+.028*smoothstep(.5,1.5,abs(an))*(1.-f*.2); float ms=smoothstep(.0012,-.0012,d.y-hh);
     float sn=ridge(an*.16+d.y*.5,7.+f*3.,f+.7); vec3 mc=mix(air(normalize(vec3(d.x,.012,d.z)))*(.90-.05*f),uZen*.75+uHor*.16+uSunCol*.030*smoothstep(.5,.7,sn),.50-.17*(2.-f)); c=mix(c,mc,ms); }
   // war beyond the horizon
   float ff=exp(-pow(an/.55,2.))*exp(-max(d.y,0.)*13.); c+=vec3(1.,.22,.06)*ff*(.20+.35*uFire)*(1.-uDawn*.7);
   o_=vec4(max(c,0.),1.); }`,{uNoise:WU.uNoise,uIVP:{value:new T.Matrix4()},uFire:{value:0}},{depthWrite:false,depthFunc:T.LessEqualDepth});
  const me=new T.Mesh(g,m);me.frustumCulled=false;me.renderOrder=10;return me;
}
export {makeTextures};
