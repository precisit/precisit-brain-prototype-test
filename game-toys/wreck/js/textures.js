// All surfaces are painted by the graphics card at start: no image files.
import { gl, Prog, tex, fbo, bind, FSQ, fsq } from './gl.js';
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} 
vec2 hh(vec2 p){ return vec2(h1(p),h1(p+17.3)); }
float vnoise(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); 
 #define W(o) h1(mod(i+o,per))
 return mix(mix(W(vec2(0,0)),W(vec2(1,0)),f.x),mix(W(vec2(0,1)),W(vec2(1,1)),f.x),f.y);} 
float fbm(vec2 p,float per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p+float(i)*vec2(3.,7.),per); p*=2.; per*=2.; a*=.5;} return s; }
vec3 voro(vec2 p,float per){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 o=hh(c); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;id=h1(c+5.1);} else if(d<d2)d2=d; } return vec3(d1,d2,id);} `;
const MATS = `
uniform int uL; in vec2 uv; out vec4 o;
float ln(float x,float w){ return smoothstep(w,0.,abs(x)); }
void main(){ vec2 p=uv; vec3 c=vec3(1); float h=.5; float f1=fbm(p*8.,8.), f2=fbm(p*32.,32.), f3=vnoise(p*160.,160.);
 if(uL==0){ // cast concrete
  float st=fbm(vec2(p.x*24.,p.y*3.),24.); vec3 v=voro(p*22.,22.); float pore=smoothstep(.1,.0,v.x)*step(.72,v.z); c=vec3(.8)+(f1-.5)*.22+(f2-.5)*.14+(st-.5)*.10; float jl=ln(fract(p.y*4.)-.5,.012)*.5; h=.6+(f2-.5)*.2+f3*.05-pore*.5-jl*.25; c*=1.-pore*.35-jl*.1; }
 else if(uL==1){ // broken concrete with stones
  vec3 v=voro(p*14.,14.), w=voro(p*34.+3.,34.); float s=smoothstep(.42,.2,v.x)*step(.35,v.z); h=.35+s*.4+(f2-.5)*.7+w.x*.25; c=mix(vec3(.72,.69,.65),mix(vec3(.62,.55,.48),vec3(.86,.83,.78),v.z),s)+(f2-.5)*.3; }
 else if(uL==2||uL==3){ float r=floor(p.y*8.); vec2 b=vec2(p.x*4.+mod(r,2.)*.5,p.y*8.); vec2 id=mod(floor(b),vec2(4.,8.)); vec2 f=fract(b); vec2 e=vec2(.5)-abs(f-.5); e*=vec2(.5,.25)*1.; float wob=(f2-.5)*.012; float m=smoothstep(.010,.022,min(e.x,e.y)+wob); float k=h1(id+3.), k2=h1(id+9.); vec3 bc=mix(vec3(.82,.78,.76),vec3(1.12,1.04,1.),k); bc*=k2>.88?.62:1.; bc+= (f2-.5)*.25;
  if(uL==2){ c=mix(vec3(.92,.86,.78)*(.8+f1*.4),bc,m); h=mix(.2,.62+k*.12,m)+(f2-.5)*.18+f3*.06; } else { vec3 v=voro(p*12.,12.); c=bc*(.85+.3*v.z)*(.75+f2*.5); h=.3+v.x*.5+(f2-.5)*.8; } }
 else if(uL==4){ float st=fbm(vec2(p.x*18.,p.y*2.),18.); c=vec3(.93)+(f1-.5)*.10-(max(0.,st-.55))*.35; h=.5+(f2-.5)*.35+(f3-.5)*.22; }
 else if(uL==5){ c=vec3(.97)+(f1-.5)*.06; h=.5+(f2-.5)*.06; }
 else if(uL==6){ float s=abs(fract(p.x*8.)-.5); float t=ln(fract(p.x*8.)-.5,.03); c=mix(vec3(1.),vec3(.74,.78,.80),smoothstep(.24,.26,s)); c=mix(c,vec3(1.18),t); c*=.96+f1*.08; }
 else if(uL==7){ vec2 q=p*vec2(6.,4.); float r=floor(q.y); q.x+=mod(r,2.)*.5; vec2 f=fract(q)-.5; float a=atan(f.x,f.y); float d=length(f*vec2(1.25,.9)); float pet=.26+.10*cos(a*4.)+.05*cos(a*8.); float m=smoothstep(.02,.0,d-pet)-smoothstep(.02,0.,d-pet*.62)+smoothstep(.02,0.,d-pet*.3); c=mix(vec3(.82),vec3(1.22,1.18,1.05),clamp(m,0.,1.)); }
 else if(uL==8){ vec3 v=voro(p*9.,9.); vec2 q=p*9.; float d=v.x; float m=smoothstep(.30,.27,d); float ce=smoothstep(.1,.08,d); c=mix(vec3(1.),v.z>.5?vec3(1.05,.62,.55):vec3(.62,.86,.7),m*step(.3,v.z)); c=mix(c,vec3(1.25,1.15,.7),ce*step(.3,v.z)); }
 else if(uL==9){ vec2 q=p*5.; vec2 i=floor(q),f=fract(q)-.5; float d=length(f); c=mix(vec3(1.),vec3(.66,.5,.42),smoothstep(.46,.44,d)); c=mix(c,vec3(1.3,1.2,.95),smoothstep(.33,.31,d)); c=mix(c,mod(i.x+i.y,2.)<.5?vec3(.85,.55,.4):vec3(.55,.75,.75),smoothstep(.19,.17,d)); }
 else if(uL==10){ float r=floor(p.y*14.); float x=p.x*2.+h1(vec2(r,2.))*2.; vec2 f=vec2(fract(x),fract(p.y*14.)); float id=h1(vec2(mod(floor(x),2.),r)); float g=fbm(vec2(p.x*6.+id*9.,p.y*110.),6.*16.); float gap=min(smoothstep(.0,.05,min(f.y,1.-f.y)),smoothstep(0.,.006,min(f.x,1.-f.x))); c=vec3(.78+.34*id)*(.8+.4*g); c*=mix(.35,1.,gap); h=.2+.4*gap+g*.1; }
 else if(uL==11){ vec2 f=fract(p*8.); vec2 e=min(f,1.-f); float m=smoothstep(.02,.05,min(e.x,e.y)); c=mix(vec3(.62,.6,.56),vec3(1.)*(.95+.07*h1(mod(floor(p*8.),8.))),m); h=.2+m*.5; }
 else if(uL==12){ vec2 i=floor(p*6.); vec2 f=fract(p*6.); vec2 e=min(f,1.-f); float m=smoothstep(.0,.02,min(e.x,e.y)); c=mod(i.x+i.y,2.)<.5?vec3(1.):vec3(.2,.21,.23); c*=.6+.4*m; h=.3+m*.3; }
 else if(uL==13){ c=vec3(.9)+(f3-.5)*.25+(f1-.5)*.1; h=.5+(f3-.5)*.5; }
 else if(uL==14){ vec3 v=voro(p*46.,46.); c=vec3(.68+.4*v.z)*(1.-.5*smoothstep(.3,.6,v.x)); h=1.-v.x; c*=.85+f1*.3; }
 else if(uL==15){ vec3 v=voro(p*70.,70.); vec3 w=voro(p*3.,3.); c=vec3(.62)+(v.z-.5)*.32+(f1-.5)*.25; h=.55+(1.-v.x)*.3; float cr=smoothstep(.022,.0,(w.y-w.x)+(f2-.5)*.08)*step(.45,f1+.05); c*=1.-cr*.5; h-=cr*.4; }
 else if(uL==16){ vec2 f=fract(p*4.); vec2 e=min(f,1.-f); float id=h1(mod(floor(p*4.),4.)); float m=smoothstep(.008,.025,min(e.x,e.y)); c=vec3(.8+.2*id)+(f2-.5)*.14; c*=mix(.45,1.,m); h=.2+m*(.42+.1*id)+(f3-.5)*.08; }
 else if(uL==17){ vec3 v=voro(p*17.,17.); c=vec3(.85,.8,.74)*(.65+f1*.6)+(f2-.5)*.3; float s=smoothstep(.3,.12,v.x)*step(.62,v.z); c=mix(c,vec3(1.05,1.,.95)*(.7+.4*h1(vec2(v.z,1.))),s); h=.35+f1*.4+s*.35+(f2-.5)*.4; }
 else if(uL==18){ c=vec3(.96)+(f1-.5)*.06; float s=fbm(vec2(p.x*64.,p.y*4.),64.); h=.5; c+=(s-.5)*.04; }
 else if(uL==19){ float r=smoothstep(.42,.62,f1+(f2-.5)*.5); c=mix(vec3(1.05,.85,.7),vec3(.75,.55,.42),r)*(.8+f2*.4); h=.5+r*.2+(f2-.5)*.4; }
 else if(uL==20){ float r=floor(p.y*7.); vec2 f=vec2(p.x,fract(p.y*7.)); float id=h1(vec2(r,4.)); float g=fbm(vec2(p.x*5.+id*7.,p.y*70.),80.); float gap=smoothstep(0.,.05,min(f.y,1.-f.y)); c=vec3(.75+.4*id)*(.7+.6*g)*mix(.2,1.,gap); float n=smoothstep(.012,.008,length(vec2(fract(p.x*2.)-.06,(f.y-.5)/7.))); c*=1.-n*.7; h=.2+.5*gap+g*.2; }
 else if(uL==21){ float s=.5+.5*sin(p.x*6.28318*16.); h=s; c=vec3(.82+.18*s)*(.92+f1*.16); }
 else if(uL==22){ float w=.5+.25*sin(p.x*6.28318*60.)+.25*sin(p.y*6.28318*60.); c=vec3(.88+.14*w)*(.92+.16*f1); h=w; }
 else if(uL==23){ c=vec3(1.); }
 else if(uL==24){ vec2 q=(p-.5)*2.; float r=length(q),a=atan(q.x,q.y); c=vec3(1.); float t=a/6.28318*12.; float tk=abs(fract(t+.5)-.5)/12.*6.28318*r; float dk=smoothstep(.05,.04,tk)*step(.68,r)*step(r,.86); float ring=smoothstep(.02,.01,abs(r-.94)); vec2 q1=mat2(cos(.9),sin(.9),-sin(.9),cos(.9))*q,q2=mat2(cos(-1.1),sin(-1.1),-sin(-1.1),cos(-1.1))*q; float hd=step(abs(q1.x),.035)*step(0.,q1.y)*step(q1.y,.72)+step(abs(q2.x),.05)*step(0.,q2.y)*step(q2.y,.48)+step(r,.08); c=mix(c,vec3(.10,.09,.10),clamp(dk+ring+hd,0.,1.)); }
 else if(uL==25){ c=vec3(1.); }
 else if(uL==26){ float r=floor(p.y*3.); vec2 b=vec2(p.x*2.+mod(r,2.)*.5,p.y*3.); vec2 f=fract(b); vec2 e=(vec2(.5)-abs(f-.5))*vec2(1.,.66); float m=smoothstep(.012,.035,min(e.x,e.y)); c=vec3(.88+.12*h1(mod(floor(b),vec2(2.,3.))))+(f2-.5)*.14; c*=mix(.6,1.,m); h=.2+m*.5+(f2-.5)*.2; }
 else if(uL==27){ h=0.; c=vec3(.6); for(int i=0;i<64;i++){ vec2 q=hh(vec2(float(i),3.7)); float a=q.x*6.28318,r=sqrt(q.y)*.40; vec2 o=vec2(.5)+vec2(cos(a),sin(a))*r; float b=h1(vec2(float(i),9.1))*6.28318; vec2 d=p-o; d=mat2(cos(b),sin(b),-sin(b),cos(b))*d; float L=.075+.03*h1(vec2(float(i),2.2)); float w=L*.46*(1.-pow(abs(d.x/L),1.6)); if(abs(d.x)<L&&abs(d.y)<w){ float v=h1(vec2(float(i),5.5)); h=1.; c=vec3(.62+.75*v)*(1.-.35*smoothstep(.006,.0,abs(d.y)))*(.8+.35*(d.x/L*.5+.5)); } } }
 else if(uL==28){ // cast steel, scuffed by everything it has been through
  float sc=0.; for(int i=0;i<26;i++){ vec2 q=hh(vec2(float(i),7.3)); float a=h1(vec2(float(i),1.9))*3.14159; vec2 d=p-q; d-=floor(d+.5); d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; float L=.06+.22*h1(vec2(float(i),4.4)); sc=max(sc,smoothstep(.0035,.0008,abs(d.y+.02*sin(d.x*9.)))*smoothstep(L,L*.5,abs(d.x))); } vec3 v=voro(p*26.,26.); float pit=smoothstep(.16,.04,v.x)*step(.55,v.z); float ch=smoothstep(.60,.68,f1+(f2-.5)*.35); c=mix(vec3(.62),vec3(1.5),max(sc,ch*.55))*(.85+f2*.3)*(1.-pit*.5); h=.6-pit*.45-sc*.25+ch*.12+(f2-.5)*.18; }
 o=vec4(clamp(c*.5,0.,1.),clamp(h,0.,1.)); }`;
export const NLAY = 29;
export function makeMaterials(size = 512) {
  const lv = Math.log2(size) + 1; const A = tex(size, size, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { depth3: NLAY, levels: lv, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT }), N = tex(size, size, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { depth3: NLAY, levels: lv, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT });
  const p = new Prog(FSQ, NOISE + MATS, 'materials'), q = new Prog(FSQ, `in vec2 uv; out vec4 o; uniform sampler2DArray tA; uniform int uL; uniform float uS; float H(vec2 d){ return texture(tA,vec3(uv+d*uS,float(uL))).a; } void main(){ float x=H(vec2(1,0))-H(vec2(-1,0)), y=H(vec2(0,1))-H(vec2(0,-1)); float k=3.2; float c=H(vec2(0)); float bl=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; bl+=H(vec2(cos(a),sin(a))*5.);} bl/=8.; float ao=clamp(1.-(bl-c)*1.6,.35,1.); float r[29]=float[29](.85,.95,.9,.95,.9,.8,.78,.6,.75,.7,.45,.18,.25,.98,.95,.82,.8,.95,.36,.85,.8,.45,.95,.55,.3,.5,.75,.8,.38); vec3 n=normalize(vec3(-x*k,-y*k,1.)); o=vec4(n.xy*.5+.5,clamp(r[uL]+(c-.5)*.12,.04,1.),ao); }`, 'normals');
  const fa = [], fn = []; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); for (let l = 0; l < NLAY; l++) { fa.push(fbo([A], null, l)); p.use({ uL: l }); bind(fa[l]); fsq(); } gl.bindTexture(A.target, A.t); gl.generateMipmap(A.target); for (let l = 0; l < NLAY; l++) { fn.push(fbo([N], null, l)); q.use({ uL: l, tA: A, uS: 1 / size }); bind(fn[l]); fsq(); } gl.bindTexture(N.target, N.t); gl.generateMipmap(N.target); [...fa, ...fn].forEach(f => gl.deleteFramebuffer(f.f)); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) for (const t of [A, N]) { gl.bindTexture(t.target, t.t); gl.texParameterf(t.target, e.TEXTURE_MAX_ANISOTROPY_EXT, 6); } return { A, N };
}
/* Smoke puffs lit from six sides: each puff is a lump of noise, marched once at start for light from the
   right, left, above, below, front and back. The renderer then mixes these for any sun direction. */
export function makePuffs() {
  const S = 1024, G = 4; const A = tex(S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { levels: 6, min: gl.LINEAR_MIPMAP_LINEAR }), B = tex(S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { levels: 6, min: gl.LINEAR_MIPMAP_LINEAR });
  const p = new Prog(FSQ, `in vec2 uv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);} 
   float id; float dlo(vec3 p){ float r=length(p); if(r>1.) return 0.; vec3 q=p*2.1+id*13.7; float f=n3(q)*.55+n3(q*2.1+3.)*.35+.06; float d=(1.-r*1.05)*1.25+(f-.5)*1.7; return clamp(d*2.6,0.,1.); }
   float dens(vec3 p){ float r=length(p); if(r>1.) return 0.; vec3 q=p*2.1+id*13.7; float f=n3(q)*.5+n3(q*2.1+3.)*.27+n3(q*4.3+7.)*.15+n3(q*8.7+1.)*.08; float bil=1.-abs(n3(q*1.7+9.)*2.-1.); float d=(1.-r*1.05)*1.25+(f-.5)*1.7+(bil-.5)*.35; return clamp(d*2.6,0.,1.)*smoothstep(1.,.86,r); }
   float sh(vec3 p,vec3 d){ float s=0.; for(int i=1;i<=5;i++) s+=dlo(p+d*(float(i)*.17)); return exp(-s*.17*4.2); }
   void main(){ vec2 g=uv*${G}.; vec2 c=floor(g); id=c.x+c.y*${G}.+1.; vec2 q=fract(g)*2.-1.; q*=1.06; float T=1.; vec3 L=vec3(0),M=vec3(0); const int N=26; for(int i=0;i<N;i++){ vec3 p=vec3(q,1.-2.*(float(i)+.5)/float(N)); float d=dens(p); if(d<=.001) continue; float al=1.-exp(-d*2./float(N)*5.5); vec3 x=vec3(sh(p,vec3(1,0,0)),sh(p,vec3(0,1,0)),sh(p,vec3(0,0,1))), y=vec3(sh(p,vec3(-1,0,0)),sh(p,vec3(0,-1,0)),sh(p,vec3(0,0,-1))); L+=T*al*x; M+=T*al*y; T*=1.-al; } float A=1.-T; vec3 l=A>.001?L/A:vec3(0), m=A>.001?M/A:vec3(0); a=vec4(l,A); b=vec4(m,A); }`, 'puffs');
  const f = fbo([A, B]); bind(f); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); p.use({}); gl.enable(gl.SCISSOR_TEST); for (let k = 0; k < G * G; k++) { gl.scissor((k % G) * S / G, (k / G | 0) * S / G, S / G, S / G); fsq(); gl.flush(); } gl.disable(gl.SCISSOR_TEST); for (const t of [A, B]) { gl.bindTexture(t.target, t.t); gl.generateMipmap(t.target); } gl.deleteFramebuffer(f.f); return { A, B, G };
}
