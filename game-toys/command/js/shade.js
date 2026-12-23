// Shared light, air and shadow for everything in the world. One look, one place.
import * as T from '../lib/three.module.js';
const v3=(x,y,z)=>new T.Vector3(x,y,z);
export const NL=10; // moving lights (blasts, muzzle, lance)
export const U={
  uTime:{value:0}, uDawn:{value:.3},
  uSun:{value:v3(0,.2,-1)}, uSunCol:{value:v3(1,1,1)},
  uZen:{value:v3()}, uHor:{value:v3()}, uHorB:{value:v3()}, uGlow:{value:v3()}, uGnd:{value:v3()},
  uFogD:{value:.0010}, uFogH:{value:70}, uCam:{value:v3()},
  uSh0:{value:null}, uSh1:{value:null}, uShM0:{value:new T.Matrix4()}, uShM1:{value:new T.Matrix4()}, uShP:{value:new T.Vector4(1/2048,1/2048,.1,.6)},
  uLP:{value:Array.from({length:NL},()=>new T.Vector4(0,-999,0,1))}, uLC:{value:Array.from({length:NL},()=>v3())},
  uLampP:{value:v3()}, uLampD:{value:v3(0,0,1)}, uLampC:{value:v3()}, uLampK:{value:new T.Vector2(.97,.92)},
  uRing:{value:Array.from({length:4},()=>new T.Vector4(0,0,-1,0))},  // ground shock rings x,z,radius,strength
  uRes:{value:new T.Vector2(1,1)}, uDepth:{value:null}, uNF:{value:new T.Vector2(1,4000)},
};
export const AIR=/*glsl*/`
uniform float uTime,uDawn,uFogD,uFogH; uniform vec3 uSun,uSunCol,uZen,uHor,uHorB,uGlow,uGnd,uCam;
float sat(float x){return clamp(x,0.,1.);} vec2 sat(vec2 x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
// the colour of the air in a direction: also used for fog, ambient and reflections, so everything sits in the same light
vec3 air(vec3 d){
  float h=max(d.y,0.); vec2 s=normalize(uSun.xz+1e-5),e=normalize(d.xz+1e-5); float a=dot(s,e)*.5+.5;
  float band=exp(-h*mix(5.5,3.2,a));
  vec3 c=mix(uZen,mix(uHorB,uHor,a*a*a),band);
  float sd=max(dot(d,uSun),0.);
  c+=uGlow*(pow(a,5.)*exp(-h*7.)*.85+pow(sd,14.)*.55);
  return c;
}
vec3 fogged(vec3 c,vec3 P){
  vec3 d=P-uCam; float L=length(d); d/=L;
  float k=1./uFogH, y0=uCam.y*k, dy=d.y*L*k;
  float od=uFogD*L*exp(-max(y0,-2.))*(abs(dy)>1e-3?(1.-exp(-dy))/dy:1.);
  od+=uFogD*.075*L; float f=exp(-od);
  vec3 fd=normalize(vec3(d.x,max(d.y,0.)*.6+.015,d.z));
  return mix(air(fd)*(.92+.08*uDawn),min(max(c,0.),vec3(400.)),f);
}
float fogT(vec3 P){vec3 d=P-uCam;float L=length(d);d/=L;float k=1./uFogH,y0=uCam.y*k,dy=d.y*L*k;
  return exp(-(uFogD*L*exp(-max(y0,-2.))*(abs(dy)>1e-3?(1.-exp(-dy))/dy:1.)+uFogD*.075*L));}
`;
export const LIGHT=AIR+/*glsl*/`
uniform highp sampler2DShadow uSh0,uSh1; uniform mat4 uShM0,uShM1; uniform vec4 uShP;
uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform vec3 uLampP,uLampD,uLampC; uniform vec2 uLampK;
float sh1(highp sampler2DShadow m,vec3 q,float t,float r){float s=0.;
  s+=texture(m,vec3(q.xy+vec2(-.6,-.35)*t*r,q.z));s+=texture(m,vec3(q.xy+vec2(.62,-.4)*t*r,q.z));
  s+=texture(m,vec3(q.xy+vec2(-.3,.66)*t*r,q.z));s+=texture(m,vec3(q.xy+vec2(.42,.55)*t*r,q.z));
  s+=texture(m,q);return s*.2;}
float shadow(vec3 P,vec3 N){
  float nl=1.-sat(dot(N,uSun));
  vec3 q=(uShM0*vec4(P+N*uShP.z*(1.+2.5*nl),1.)).xyz; vec2 e=abs(q.xy-.5);
  float m=max(e.x,e.y), s1=1.;
  if(m>.42){ vec3 r=(uShM1*vec4(P+N*uShP.w*(1.+2.*nl),1.)).xyz; vec2 g=abs(r.xy-.5); if(max(g.x,g.y)<.495) s1=sh1(uSh1,r,uShP.y,1.3); }
  if(m<.49){ float s0=sh1(uSh0,q,uShP.x,1.6); return mix(s0,s1,smoothstep(.42,.49,m)); }
  return s1;
}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
vec3 lampAt(vec3 P){vec3 l=P-uLampP;float d=length(l);l/=d;float c=smoothstep(uLampK.y,uLampK.x,dot(l,uLampD));return uLampC*c*c*(1./(1.+d*d*.000012));}
vec3 lit(vec3 alb,vec3 N,vec3 P,vec3 V,float rough,float metal,float ao,float wrap){
  float ndl=dot(N,uSun); float s=ndl>-wrap?shadow(P,N):0.;
  float dif=sat((ndl+wrap)/(1.+wrap)); vec3 H=normalize(uSun+V);
  vec3 f0=mix(vec3(.035),alb,metal); vec3 da=alb*(1.-metal);
  float nv=sat(dot(N,V)),fr=pow(1.-nv,5.);
  vec3 c=uSunCol*s*(da*dif+f0*ggx(sat(dot(N,H)),max(rough,.12))*sat(ndl)*(.25+.75*fr+.4)*.5);
  float up=N.y*.5+.5;
  vec3 amb=mix(uGnd,mix(mix(uHorB,uHor,.35)*.6+uZen*.5,uZen*1.25,sat(N.y)),up);
  float a=dot(normalize(N.xz+1e-4),normalize(uSun.xz)); amb+=uGlow*.16*sat(a*.5+.5)*(1.-abs(N.y)*.6);
  c+=da*amb*ao;
  vec3 R=reflect(-V,N); c+=mix(air(normalize(vec3(R.x,abs(R.y)*.8+.02,R.z))),uGnd,sat(.5-R.y*1.5))*(f0+(1.-rough)*fr*.6)*ao*(1.-rough*.55);
  vec3 L=lampAt(P); vec3 ld=normalize(uLampP-P); c+=L*(da+f0*.6)*sat(dot(N,ld)*.9+.1);
  for(int i=0;i<${NL};i++){ vec3 l=uLP[i].xyz-P; float d2=dot(l,l),r=uLP[i].w; if(d2>r*r*30.)continue; l*=inversesqrt(d2+1e-4);
    float at=1./(1.+d2/(r*r)); at*=sat(1.-d2/(r*r*30.)); vec3 q=uLC[i]*at;
    c+=q*(da*sat(dot(N,l)*.85+.15)+f0*pow(sat(dot(N,normalize(l+V))),mix(40.,6.,rough))*1.6)*mix(ao,1.,.4); }
  return c;
}
`;
export const PREC='precision highp float;precision highp int;\n';
export function mat(vs,fs,uni={},o={}){
  return new T.ShaderMaterial(Object.assign({glslVersion:T.GLSL3,vertexShader:vs,fragmentShader:PREC+'layout(location=0) out vec4 o_;\n'+fs,uniforms:Object.assign({},U,uni)},o));
}
const lerp=(a,b,t)=>a+(b-a)*t, L3=(o,a,b,t)=>o.set(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));
// key colours at night(0) / first light(.45) / full sunrise(1)
const K=[
 {t:0,  sun:[.42,.50,.85],zen:[.018,.030,.075],hor:[.090,.095,.165],hb:[.050,.075,.150],glow:[.30,.09,.07],gnd:[.045,.055,.10],el:.10,fog:.00155},
 {t:.22,sun:[1.15,.62,.55],zen:[.042,.074,.165],hor:[.235,.185,.235],hb:[.100,.150,.270],glow:[.95,.33,.17],gnd:[.09,.105,.17],el:.105,fog:.00118},
 {t:.5, sun:[2.7,1.22,.62],zen:[.058,.104,.225],hor:[.38,.255,.245],hb:[.155,.215,.350],glow:[1.65,.64,.26],gnd:[.115,.125,.19],el:.135,fog:.00100},
 {t:.8, sun:[3.9,1.95,.92],zen:[.085,.155,.32],hor:[.50,.35,.29],hb:[.23,.32,.47],glow:[1.9,.86,.34],gnd:[.155,.155,.215],el:.19,fog:.00086},
 {t:1,  sun:[5.2,3.0,1.55],zen:[.115,.225,.46],hor:[.74,.55,.43],hb:[.32,.44,.60],glow:[2.1,1.1,.48],gnd:[.20,.195,.25],el:.27,fog:.00080}];
export const SUN_AZ=2.62; // where dawn breaks: beyond the enemy, off to one side
export function setDawn(d){
  let i=0;while(i<K.length-2&&d>K[i+1].t)i++; const a=K[i],b=K[i+1],t=Math.min(1,Math.max(0,(d-a.t)/(b.t-a.t)));
  L3(U.uSunCol.value,a.sun,b.sun,t);L3(U.uZen.value,a.zen,b.zen,t);L3(U.uHor.value,a.hor,b.hor,t);L3(U.uHorB.value,a.hb,b.hb,t);L3(U.uGlow.value,a.glow,b.glow,t);L3(U.uGnd.value,a.gnd,b.gnd,t);
  const e=lerp(a.el,b.el,t); U.uSun.value.set(Math.sin(SUN_AZ)*Math.cos(e),Math.sin(e),Math.cos(SUN_AZ)*Math.cos(e)); U.uFogD.value=lerp(a.fog,b.fog,t); U.uDawn.value=d;
}
