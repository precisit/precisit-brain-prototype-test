// What every surface and the fog share: where light comes from and what it does.
export const COMMON = `
uniform mat4 uVP, uMoonVP, uBeamVP; uniform vec3 uCam, uMoonDir, uMoonCol, uAmbUp, uAmbDn, uBeamP, uBeamF, uBeamR, uBeamU, uBeamC, uLampC, uZen, uHor, uSkyGlow, uFogC;
uniform vec4 uBeamK, uFog; uniform float uTime, uRings, uStars;            // uBeamK: tan sideways, tan up, strength, softness
uniform sampler2D uLampF, uGlow, uOpen, uCrowd, uNoise; uniform sampler2DShadow uMoonMap, uBeamMap;
const float HALF=102.4, PI=3.14159265;
vec2 gridUV(vec2 p){ return p/(2.*HALF)+.5; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
vec3 skyLow(vec3 d){ float h=max(d.y,0.); return mix(uHor,uZen,pow(h,.45)); }
float moonAt(vec3 P, vec3 N){ vec4 q=uMoonVP*vec4(P+N*.12,1.); vec3 s=q.xyz*.5+.5; if(s.x<.0||s.x>1.||s.y<0.||s.y>1.) return 1.; float a=0.; vec2 px=vec2(1./2048.);
  a+=texture(uMoonMap,vec3(s.xy+px*vec2(-.7,-1.3),s.z-.0006)); a+=texture(uMoonMap,vec3(s.xy+px*vec2(1.3,-.7),s.z-.0006)); a+=texture(uMoonMap,vec3(s.xy+px*vec2(-1.3,.7),s.z-.0006)); a+=texture(uMoonMap,vec3(s.xy+px*vec2(.7,1.3),s.z-.0006)); return a*.25; }
// how much of your beam arrives at P (shadows and all)
float beamShape(vec3 d, out float dist2){ float f=dot(d,uBeamF); dist2=dot(d,d); if(f<.02) return 0.; float x=dot(d,uBeamR)/f/uBeamK.x, y=dot(d,uBeamU)/f/uBeamK.y, r=sqrt(x*x+y*y);
  float body=1.-smoothstep(1.-uBeamK.w,1.06,r); float rim=exp(-pow((r-.93)*9.,2.))*.5; return max(0.,(body*(1.-.35*r*r)+rim*body)*(1.+uRings*sin(r*34.)*smoothstep(1.,.2,r))); }
float beamShadow(vec3 P, float bias){ vec4 q=uBeamVP*vec4(P,1.); if(q.w<.05) return 1.; vec3 s=q.xyz/q.w*.5+.5; if(s.x<.002||s.x>.998||s.y<.002||s.y>.998) return 0.; return texture(uBeamMap,vec3(s.xy,s.z-bias/q.w)); }
float beamSoft(vec3 P, float bias){ vec4 q=uBeamVP*vec4(P,1.); if(q.w<.05) return 1.; vec3 s=q.xyz/q.w*.5+.5; if(s.x<.002||s.x>.998||s.y<.002||s.y>.998) return 0.; float z=s.z-bias/q.w, a=0.; vec2 e=vec2(1./1024.);
  a+=texture(uBeamMap,vec3(s.xy+e*vec2(-.8,-1.4),z)); a+=texture(uBeamMap,vec3(s.xy+e*vec2(1.4,-.8),z)); a+=texture(uBeamMap,vec3(s.xy+e*vec2(-1.4,.8),z)); a+=texture(uBeamMap,vec3(s.xy+e*vec2(.8,1.4),z)); return a*.25; }
float ggx(float nh, float r){ float a=r*r, a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-5); }
float smithish(float nl, float nv, float r){ float k=(r+1.)*(r+1.)*.125; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 one(vec3 N, vec3 V, vec3 L, vec3 alb, float r, vec3 f0){ float nl=max(dot(N,L),0.); if(nl<=0.) return vec3(0.); vec3 H=normalize(V+L); float nv=max(dot(N,V),.04), nh=max(dot(N,H),0.), vh=max(dot(V,H),0.); vec3 F=f0+(1.-f0)*pow(1.-vh,5.); return (alb/PI*(1.-F)+F*min(ggx(nh,r)*smithish(nl,nv,r),30.))*nl; }
// all light on one point. ao = how much of the sky and of loose light it sees
vec3 lit(vec3 P, vec3 N, vec3 V, vec3 alb, float r, vec3 f0, float ao, float beamBias){
  vec4 op=texture(uOpen,gridUV(P.xz+N.xz*.7)); float open=mix(op.r,1.,smoothstep(0.,17.,P.y)); vec3 c=vec3(0.);
  c+=alb*mix(uAmbDn,uAmbUp,N.y*.5+.5)*open*ao;
  float m=moonAt(P,N); if(m>0.) c+=one(N,V,uMoonDir,alb,max(r,.12),f0)*uMoonCol*m*PI*.5;
  float d2; vec3 d=P-uBeamP; float b=beamShape(d,d2); if(b>.001){ float s=beamSoft(P+N*.02,beamBias); if(s>0.) c+=one(N,V,-normalize(d),alb,max(r,.10),f0)*uBeamC*(b*s*uBeamK.z/(d2*.45+14.)); }
  vec4 lf=texture(uLampF,gridUV(P.xz+N.xz*.35)); if(lf.x>.0005){ vec3 L=vec3(lf.y/lf.x, 3.75-P.y, lf.z/lf.x); float l=length(L); L/=max(l,.3); float up=clamp(1.5-max(P.y-3.6,0.)*.22,0.,1.); c+=(one(N,V,L,alb,max(r,.16),f0)*2.6+alb*.10*ao)*uLampC*lf.x*up; }
  vec3 g=texture(uGlow,gridUV(P.xz+N.xz*.6)).rgb; c+=alb*g*exp(-max(P.y-.4,0.)*.42)*(.65+.35*max(dot(N,vec3(0.,-.35,0.)),-.5))*ao+f0*g*.35*pow(1.-max(dot(N,V),0.),3.);
  return c;
}
vec3 airOver(vec3 c, vec3 P){ vec3 d=P-uCam; float l=length(d), h0=max(uCam.y,0.), h1=max(P.y,0.), H=uFog.z; float k=abs(h1-h0)<.05?exp(-h0/H):H*(exp(-h0/H)-exp(-h1/H))/(h1-h0); float t=exp(-l*(uFog.x+uFog.y*k)); return mix(uFogC,c,t); }
`;
export const FOG_T = `float airT(float l, float y0, float y1){ float H=uFog.z,h0=max(y0,0.),h1=max(y1,0.); float k=abs(h1-h0)<.05?exp(-h0/H):H*(exp(-h0/H)-exp(-h1/H))/(h1-h0); return exp(-l*(uFog.x+uFog.y*k)); }`;
