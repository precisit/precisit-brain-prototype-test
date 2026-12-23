// Loads the baked models and dresses the giant: painted metal, snow on the shoulders, a cloak in the wind
import * as T from '../lib/three.module.js';
import {U,LIGHT,PREC,mat} from './shade.js';
import {WU,hAt} from './world.js';
export async function loadBin(url){
  const b=await (await fetch(url)).arrayBuffer(),n=new DataView(b).getUint32(0,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n;
  for(const k in J.parts){const p=J.parts[k],g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(b,o+p.pos,p.count*3),3));
    const nr=new T.InterleavedBuffer(new Int8Array(b,o+p.nrm,p.count*4),4);g.setAttribute('normal',new T.InterleavedBufferAttribute(nr,3,0,true));
    g.setAttribute('col',new T.BufferAttribute(new Uint8Array(b,o+p.col,p.count*4),4,true));g.setAttribute('mt',new T.BufferAttribute(new Uint8Array(b,o+p.mat,p.count*4),4,true));
    g.setIndex(new T.BufferAttribute(new Uint32Array(b,o+p.idx,p.tris*3),1));p.geo=g;p.pivotV=new T.Vector3(...p.pivot);}
  return J;
}
export const VSH=`uniform mat4 lightVP;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const depthMat=()=>new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:VSH,fragmentShader:'precision highp float;out vec4 o;void main(){o=vec4(1.);}',colorWrite:false,side:T.DoubleSide});
export function hullMat(own){ // own: per-machine uniforms
  return mat(`in vec4 col,mt; out vec3 vP,vN,vL,vLN; out vec4 vC,vM; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vLN=normal;vN=normalize(mat3(modelMatrix)*normal);vC=col;vM=mt;gl_Position=projectionMatrix*viewMatrix*w;}`,
  LIGHT+`uniform sampler2D uNoise; uniform float uWin,uFurn,uLens,uCharge,uHeatT,uDmg,uSnowK; uniform vec3 uLensC,uPart,uWinC; in vec3 vP,vN,vL,vLN; in vec4 vC,vM;
   float tri(float s,int ch){vec3 a=abs(vLN);a/=a.x+a.y+a.z;vec3 q=vL*s+uPart;vec4 k=texture(uNoise,q.yz)*a.x+texture(uNoise,q.xz)*a.y+texture(uNoise,q.xy)*a.z;return ch==0?k.r:ch==1?k.g:k.b;}
   void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); vec3 alb=pow(sat(vC.rgb),vec3(2.2)); float ao=pow(sat(vC.a),.62); ao=.12+.88*ao;
    float n1=tri(.045,0),n2=tri(.17,1),n3=tri(.5,2); float rough=clamp(vM.x,.2,1.),metal=sat(vM.y); int code=int(vM.z*255.+.5);
    // grime runs downward, paint chips at random
    float run=texture(uNoise,vec2((vL.x+vL.z)*.22+uPart.x,vL.y*.018+uPart.y)).b; float gr=smoothstep(.35,.85,run*.6+n2*.5+(1.-ao)*.55);
    alb*=mix(1.,.42,gr*.75); alb=mix(alb,vec3(.085,.058,.045),smoothstep(.66,.95,n2*.7+run*.45)*(.25+.2*metal)); alb*=.82+.36*n1; rough=sat(rough+(n3-.5)*.30+gr*.12);
    alb=mix(alb,vec3(.03),uDmg*smoothstep(.45,.75,n1*.6+n2*.6)*.8);
    vec3 e=vec3(0);
    if(code==60){ float on=step(.18,h21(floor(vP.xz*0.)+floor(vL.xy*1.3+uPart.xy*9.))); e=uWinC*3.4*uWin*(.55+.45*on); }
    else if(code==120) e=mix(vec3(1.,.16,.02),vec3(1.,.42,.10),sat(n1+uFurn*.3))*(1.6+uFurn*7.)*(.6+.8*n2);
    else if(code==180) e=uLensC*uLens;
    else if(code==240){ float t=smoothstep(0.,.06,uCharge-(vL.y+12.)/34.); e=uLensC*(t*1.25+uHeatT*16.)*step(.001,uCharge); alb=vec3(.10,.09,.07); }
    // snow settles on whatever faces up
    float sn=smoothstep(.62,.86,N.y+(n2-.5)*.7)*uSnowK*smoothstep(.25,.6,ao); alb=mix(alb,vec3(.80,.84,.90),sn);rough=mix(rough,.8,sn);metal*=1.-sn;
    vec3 c=lit(alb,N,vP,V,rough,metal,ao,0.05);
    float rim=pow(1.-sat(dot(N,V)),3.5); c+=air(normalize(vec3(-V.x,.10,-V.z)))*rim*(.22+.5*sat(dot(-V,uSun)))*ao*.8;
    o_=vec4(fogged(c+e,vP),1.); }`,Object.assign({uNoise:WU.uNoise},own));
}
export function hullUniforms(o={}){return {uWin:{value:1},uFurn:{value:0},uLens:{value:1},uCharge:{value:1},uHeatT:{value:0},uDmg:{value:0},uSnowK:{value:o.snow??1},uWinC:{value:new T.Vector3(1,.60,.24)},uLensC:{value:new T.Vector3(...(o.lens||[1,.80,.46]))},uPart:{value:new T.Vector3()}};}
export function maker(own){ let i=0; const sm=depthMat(); return (geo,name)=>{const u=Object.assign({},own,{uPart:{value:new T.Vector3(i*.37,i*.71,i++*.13)}});const m=new T.Mesh(geo,hullMat(u));m.userData.sm=sm;m.frustumCulled=false;return m;}; }
// ---------------------------------------------------------------- cloak
export class Cloak{
  constructor(giant,color=[.60,.26,.045]){ const nx=this.nx=15,ny=this.ny=19;this.g=giant;const n=nx*ny;this.p=new Float32Array(n*3);this.q=new Float32Array(n*3);this.dx=16.5/(nx-1);this.dy=25/(ny-1);
    const A=[[17.6,8.6,-1.2],[15.8,11.6,-3.6],[11,12.6,-5.4],[5.5,12.0,-6.0],[1.2,12.2,-4.8]].map(a=>new T.Vector3(...a));const cv=new T.CatmullRomCurve3(A);this.anc=Array.from({length:nx},(_,i)=>cv.getPointAt(i/(nx-1)));
    const g=this.geo=new T.BufferGeometry();const uv=[],ix=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)uv.push(i/(nx-1),j/(ny-1));for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;ix.push(a,a+1,a+nx,a+1,a+nx+1,a+nx);}
    g.setAttribute('position',new T.BufferAttribute(this.p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));this.nr=new Float32Array(n*3);g.setAttribute('normal',new T.BufferAttribute(this.nr,3).setUsage(T.DynamicDrawUsage));g.setIndex(ix);
    const cut=`uniform sampler2D uNoise; bool torn(vec2 u){float n=texture(uNoise,vec2(u.x*1.7,u.y*.35)).b*.6+texture(uNoise,u*vec2(4.,1.4)).r*.55; float e=(1.-u.y)*3.2; float s=min(u.x,1.-u.x)*7.+(1.-u.y)*.8; return n>.38+e*.8+.12||n*.7>.22+s||texture(uNoise,u*2.3+.4).g>.80&&u.y>.62;}`;
    const m=mat(`out vec3 vP,vN;out vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    LIGHT+cut+`uniform vec3 uCol;in vec3 vP,vN;in vec2 vU;void main(){ if(torn(vU))discard; vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
     float w=texture(uNoise,vU*vec2(9.,14.)).g,f=texture(uNoise,vU*vec2(1.3,2.)).r; vec3 a=uCol*(.62+.6*f)*(.82+.3*w);
     vec2 c=(vU-vec2(.50,.36))*vec2(1.,1.5); float r=length(c),an=atan(c.y,c.x); float em=smoothstep(.092,.086,r)*(1.-smoothstep(.066,.060,r))+smoothstep(.046,.040,r); float ray=abs(fract(an/6.2832*16.)-.5); em+=step(.105,r)*step(r,.155+.02*step(.25,ray))*step(ray,.16);
     a=mix(a,vec3(.80,.74,.60),sat(em)*.85*smoothstep(.1,.4,w+f*.5)); float b=step(abs(vU.y-.90),.012)+step(abs(vU.y-.865),.005)+step(abs(vU.x-.045),.012)+step(abs(vU.x-.955),.012); a=mix(a,vec3(.80,.74,.60),sat(b)*.7);
     a*=mix(1.,.45,smoothstep(.55,1.,vU.y+f*.3-.15));
     vec3 col=lit(a,N,vP,V,.86,0.,.85,.25); float th=sat(dot(-N,uSun)); float s=shadow(vP+uSun*1.6,-N); col+=uSunCol*a*(.10+.62*th)*(.62+.38*s)*(.5+.6*pow(sat(dot(-V,uSun)),2.)); 
     o_=vec4(fogged(col,vP),1.); }`,{uNoise:WU.uNoise,uCol:{value:new T.Vector3(...color)}},{side:T.DoubleSide});
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.userData.sm=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:'out vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'precision highp float;in vec2 vU;out vec4 o;'+cut+'void main(){if(torn(vU))discard;o=vec4(1.);}',colorWrite:false,uniforms:{uNoise:WU.uNoise},side:T.DoubleSide});
    this.t=0;this.gust=0;this.ready=false;this.w=new T.Vector3(); }
  reset(){this.ready=false;}
  step(dt){ const {nx,ny,p,q,g}=this,TM=g.p.torso.matrixWorld,w=this.w; this.t+=dt; const n=nx*ny;
    const caps=[]; for(const S of['L','R']){const h=new T.Vector3().setFromMatrixPosition(g.p['thigh'+S].matrixWorld),k=new T.Vector3().setFromMatrixPosition(g.p['shin'+S].matrixWorld),a=new T.Vector3().setFromMatrixPosition(g.p['foot'+S].matrixWorld);caps.push([h,k,3.1],[k,a,3.3]);}
    const inv=new T.Matrix4().copy(TM).invert(),e=inv.elements,m=TM.elements;
    for(let i=0;i<nx;i++){w.copy(this.anc[i]);w.z-=.55*Math.sin(i*2.1)*Math.sin(i/(nx-1)*Math.PI);w.applyMatrix4(TM);p[i*3]=w.x;p[i*3+1]=w.y;p[i*3+2]=w.z;}
    if(!this.ready){for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const a=(j*nx+i)*3;const b=Math.min(1,j/4)*6;p[a]=p[i*3]-m[8]*b;p[a+1]=p[i*3+1]-j*this.dy;p[a+2]=p[i*3+2]-m[10]*b;}q.set(p);this.ready=true;for(let k=0;k<100;k++){this.step(1/60);for(let a=0;a<n*3;a++)q[a]=p[a]-(p[a]-q[a])*.7;}}
    const sub=2,h=Math.min(dt,.033)/sub,h2=h*h; this.gust+=( (0.5+.5*Math.sin(this.t*.37)*Math.sin(this.t*.83+1))-this.gust)*Math.min(1,dt);
    for(let s=0;s<sub;s++){
      const wt=this.t,wx=6+12*this.gust+(this.bx||0),wz=1.5+(this.bz||0),wy=(this.by||0);
      for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const a=(j*nx+i)*3; const N=this.nr; const vx=(p[a]-q[a]),vy=(p[a+1]-q[a+1]),vz=(p[a+2]-q[a+2]); q[a]=p[a];q[a+1]=p[a+1];q[a+2]=p[a+2];
        const f1=Math.sin(wt*3.1+j*.42+i*.31)*Math.sin(wt*1.7+i*.5),f2=Math.sin(wt*4.3-j*.55+i*.2); const ax=wx*(1+.5*f1)-vx/h*.9,ay=wy-vy/h*.5,az=wz*(1+.8*f2)-vz/h*.9; const d=ax*N[a]+ay*N[a+1]+az*N[a+2];
        const dr=.992; p[a]+=vx*dr+(ax*.13+d*N[a]*.62)*h2;p[a+1]+=vy*dr+(-31+ay*.13+d*N[a+1]*.62)*h2;p[a+2]+=vz*dr+(az*.13+d*N[a+2]*.62)*h2; }
      const bend=(a,b,L)=>{const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.sqrt(x*x+y*y+z*z)+1e-6;if(l<L){const f=(l-L)/l*.22;if(a>=nx*3){p[a]+=x*f;p[a+1]+=y*f;p[a+2]+=z*f;}p[b]-=x*f;p[b+1]-=y*f;p[b+2]-=z*f;}};
      for(let j=0;j<ny-2;j++)for(let i=0;i<nx;i++){const a=(j*nx+i)*3;bend(a,a+nx*6,this.dy*1.82);if(j<ny-4)bend(a,a+nx*12,this.dy*3.2);} for(let j=1;j<ny;j++)for(let i=0;i<nx-2;i++){const a=(j*nx+i)*3;bend(a,a+6,this.dx*1.35);}
      for(let it=0;it<5;it++){ const con=(a,b,L,k)=>{const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.sqrt(x*x+y*y+z*z)+1e-6,f=(l-L)/l*k;const fa=a<nx*3?0:.5,fb=a<nx*3?1:.5;p[a]+=x*f*fa;p[a+1]+=y*f*fa;p[a+2]+=z*f*fa;p[b]-=x*f*fb;p[b+1]-=y*f*fb;p[b+2]-=z*f*fb;};
        for(let j=0;j<ny-1;j++)for(let i=0;i<nx;i++){const a=(j*nx+i)*3;con(a,a+nx*3,this.dy,1);} for(let j=1;j<ny;j++)for(let i=0;i<nx-1;i++){const a=(j*nx+i)*3;con(a,a+3,this.dx*(1.06+.020*j),.85);} for(let j=1;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=(j*nx+i)*3;con(a,a+nx*3+3,Math.hypot(this.dx,this.dy),.35);} }
      // keep it off the machine's back and legs, and out of the snow
      for(let k=nx;k<n;k++){const a=k*3;const x=p[a],y=p[a+1],z=p[a+2];const lx=e[0]*x+e[4]*y+e[8]*z+e[12],ly=e[1]*x+e[5]*y+e[9]*z+e[13],lz=e[2]*x+e[6]*y+e[10]*z+e[14];
        if(ly>-7&&lx<18&&lx>-9){const lim=Math.abs(lx)<6.2?-7.1:lx>6?-4.6-1.2*Math.max(0,1-Math.abs(lx-12)/5):-5;{const X=lx-11.2,Y=ly-9.2,Z=lz+.2,L=Math.sqrt(X*X+Y*Y+Z*Z);if(L<6.9){const o=(6.9-L)/L,a1=X*o,b1=Y*o,c1=Z*o;p[a]+=m[0]*a1+m[4]*b1+m[8]*c1;p[a+1]+=m[1]*a1+m[5]*b1+m[9]*c1;p[a+2]+=m[2]*a1+m[6]*b1+m[10]*c1;}}if(lz>lim){const o=lim-lz;p[a]+=m[8]*o;p[a+1]+=m[9]*o;p[a+2]+=m[10]*o;}}
        for(const c of caps){const A=c[0],B=c[1],bx=B.x-A.x,by=B.y-A.y,bz=B.z-A.z;let t=((p[a]-A.x)*bx+(p[a+1]-A.y)*by+(p[a+2]-A.z)*bz)/(bx*bx+by*by+bz*bz);t=t<0?0:t>1?1:t;const X=p[a]-A.x-bx*t,Y=p[a+1]-A.y-by*t,Z=p[a+2]-A.z-bz*t,l=Math.sqrt(X*X+Y*Y+Z*Z);if(l<c[2]&&l>1e-3){const o=(c[2]-l)/l;p[a]+=X*o;p[a+1]+=Y*o;p[a+2]+=Z*o;}}
        const gy=g.gy+.4;if(p[a+1]<gy)p[a+1]=gy; }
    }
    if(this.bx)this.bx*=Math.exp(-dt*3);if(this.bz)this.bz*=Math.exp(-dt*3);if(this.by)this.by*=Math.exp(-dt*3);
    const N=this.nr;N.fill(0);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=(j*nx+i)*3,l=(j*nx+Math.max(0,i-1))*3,r=(j*nx+Math.min(nx-1,i+1))*3,u=(Math.max(0,j-1)*nx+i)*3,d=(Math.min(ny-1,j+1)*nx+i)*3;
      const x1=p[r]-p[l],y1=p[r+1]-p[l+1],z1=p[r+2]-p[l+2],x2=p[d]-p[u],y2=p[d+1]-p[u+1],z2=p[d+2]-p[u+2];const x=y1*z2-z1*y2,y=z1*x2-x1*z2,z=x1*y2-y1*x2,L=1/(Math.sqrt(x*x+y*y+z*z)+1e-6);N[a]=x*L;N[a+1]=y*L;N[a+2]=z*L;}
    this.geo.attributes.position.needsUpdate=true;this.geo.attributes.normal.needsUpdate=true; }
}
