// Frame pipeline: shadows -> solid world (msaa, hdr) -> smoke at half size -> glow -> bloom -> grade
import * as T from '../lib/three.module.js';
import {U,AIR,PREC} from './shade.js';
const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
const qs=new T.Scene(),qc=new T.Camera(),qm=new T.Mesh(tri);qm.frustumCulled=false;qs.add(qm);
const VS='out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export const pass=(fs,u,o={})=>new T.ShaderMaterial(Object.assign({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:PREC+'in vec2 v;layout(location=0) out vec4 o_;\n'+fs,uniforms:u,depthTest:false,depthWrite:false},o));
const HF=T.HalfFloatType,rt=(w,h,o={})=>new T.WebGLRenderTarget(w,h,Object.assign({type:HF,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false},o));
export class Pipe{
  constructor(r){this.r=r;r.autoClear=false;this.q=1;
    const sm=(n)=>{const d=new T.DepthTexture(n,n,T.UnsignedIntType);d.compareFunction=T.LessEqualCompare;d.minFilter=d.magFilter=T.LinearFilter;const t=new T.WebGLRenderTarget(n,n,{depthTexture:d,depthBuffer:true,format:T.RedFormat,type:T.UnsignedByteType});return t;};
    this.s0=sm(2560);this.s1=sm(2048);U.uSh0.value=this.s0.depthTexture;U.uSh1.value=this.s1.depthTexture;
    this.sc=[new T.OrthographicCamera(-1,1,1,-1,0,1),new T.OrthographicCamera(-1,1,1,-1,0,1)];
    this.comp=pass(`uniform sampler2D a,b;uniform float uHaze;void main(){vec3 c=texture(a,v).rgb;vec4 s=texture(b,v);o_=vec4(c*(1.-s.a)+s.rgb,1.);}`,{a:{value:null},b:{value:null}});
    this.down=pass(`uniform sampler2D a;uniform vec2 t;uniform float f;vec3 s(vec2 o){return min(texture(a,v+o*t).rgb,vec3(60.));}void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;
      if(f>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.8,3.2,l);} o_=vec4(c,1.);}`,{a:{value:null},t:{value:new T.Vector2()},f:{value:0}});
    this.up=pass(`uniform sampler2D a;uniform vec2 t;uniform float k;void main(){vec3 c=texture(a,v).rgb*.25;c+=(texture(a,v+vec2(t.x,0)).rgb+texture(a,v-vec2(t.x,0)).rgb+texture(a,v+vec2(0,t.y)).rgb+texture(a,v-vec2(0,t.y)).rgb)*.125;c+=(texture(a,v+t).rgb+texture(a,v-t).rgb+texture(a,v+vec2(t.x,-t.y)).rgb+texture(a,v+vec2(-t.x,t.y)).rgb)*.0625;o_=vec4(c*k,1.);}`,{a:{value:null},t:{value:new T.Vector2()},k:{value:1}},{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true});
    this.rays=pass(`uniform sampler2D a;uniform highp sampler2D dp;uniform vec2 s;uniform float k;void main(){vec2 d=(s-v)*.040;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 p=v+d*(.5+.5*j);vec3 c=vec3(0);float w=1.;for(int i=0;i<20;i++){vec2 u=clamp(p,.002,.998);float sky=step(.99999,texture(dp,u).r)*smoothstep(.42,.04,length((u-s)*vec2(1.6,1.)));c+=min(texture(a,u).rgb,vec3(5.))*w*sky;w*=.93;p+=d;}o_=vec4(c/20.*k,1.);}`,{a:{value:null},dp:{value:null},s:{value:new T.Vector2()},k:{value:0}});
    this.fin=pass(`uniform sampler2D a,b,ry;uniform vec2 px;uniform float uT,uExp,uCA,uVig,uBlur,uHurt,uFlash,uSat;uniform vec2 uC;uniform vec3 uTint;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      void main(){ vec2 d=v-uC; vec3 c; float r2=dot(v-.5,v-.5);
       if(uBlur>.001){ c=vec3(0);float w=0.;float j=h(v*1000.+uT);for(int i=0;i<10;i++){float f=(float(i)+j)/10.;vec2 p=v-d*uBlur*f;c+=texture(a,p).rgb;w+=1.;}c/=w; }
       else { vec2 o=(v-.5)*(uCA*r2*4.+.0006); c=vec3(texture(a,v+o).r,texture(a,v).g,texture(a,v-o).b); }
       // gentle sharpening keeps the little men crisp
       vec3 n=texture(a,v+vec2(px.x,0)).rgb+texture(a,v-vec2(px.x,0)).rgb+texture(a,v+vec2(0,px.y)).rgb+texture(a,v-vec2(0,px.y)).rgb; if(uBlur<.001)c=max(c+clamp((c*4.-n)*.10,-.12*c,.12*c),0.);
       c+=texture(b,v).rgb*.62+texture(ry,v).rgb; c*=uExp; c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),1.-uSat); c*=1.-uVig*smoothstep(.12,.85,r2*1.5);
       c=mix(c,c*vec3(1.5,.32,.25),uHurt*smoothstep(.08,.5,r2)); c+=uFlash*uTint;
       c=aces(c*1.12); c=pow(c,vec3(1./2.2)); 
       c=mix(c,c*c*(3.-2.*c),.22); float l=dot(c,vec3(.3,.6,.1)); c+=mix(vec3(-.012,.0,.022),vec3(.016,.004,-.016),smoothstep(.15,.75,l));
       c+=(h(v*1500.+uT)-.5)*.022; o_=vec4(c,1.); }`,
      {a:{value:null},b:{value:null},ry:{value:null},px:{value:new T.Vector2()},uT:{value:0},uExp:{value:1},uCA:{value:.004},uVig:{value:.55},uBlur:{value:0},uC:{value:new T.Vector2(.5,.5)},uHurt:{value:0},uFlash:{value:0},uSat:{value:1.06},uTint:{value:new T.Vector3(1,.9,.7)}});
  }
  size(w,h){ w=Math.max(320,w|0);h=Math.max(200,h|0); if(this.w===w&&this.h===h)return; this.w=w;this.h=h;
    for(const k of['main','smoke','hdr','ray'])this[k]&&this[k].dispose();(this.bl||[]).forEach(x=>x.dispose());
    const d=new T.DepthTexture(w,h,T.UnsignedIntType);d.minFilter=d.magFilter=T.NearestFilter;
    this.main=rt(w,h,{samples:4,depthBuffer:true,depthTexture:d}); this.smoke=rt(w>>1,h>>1);this.hdr=rt(w,h);this.bl=[];let a=w>>1,b=h>>1;for(let i=0;i<6;i++){this.bl.push(rt(a,b));a=Math.max(2,a>>1);b=Math.max(2,b>>1);}this.ray=rt(w>>2,h>>2);
    U.uDepth.value=d;U.uRes.value.set(w,h);}
  blit(m,t){qm.material=m;this.r.setRenderTarget(t);this.r.render(qs,qc);}
  shadows(world,focus,R0,R1){ // two maps around the point of interest, snapped to their own texels
    const s=U.uSun.value,r=this.r; const list=[];world.traverseVisible(o=>{if(o.isMesh&&o.userData.sm)list.push(o);});
    [[this.s0,R0,U.uShM0,0],[this.s1,R1,U.uShM1,1]].forEach(([t,R,M,i])=>{ if(i===1&&this.far&&(this.far=(this.far+1)%2))return; if(i===1)this.far=this.far||2;
      const c=this.sc[i],n=t.width; const up=Math.abs(s.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0); const m=new T.Matrix4().lookAt(s,new T.Vector3(),up); const q=new T.Quaternion().setFromRotationMatrix(m),qi=q.clone().invert(); const f=focus.clone().applyQuaternion(qi); const tx=2*R/n;f.x=Math.round(f.x/tx)*tx;f.y=Math.round(f.y/tx)*tx;f.applyQuaternion(q);
      const L=i?1500:900;c.left=-R;c.right=R;c.top=R*(i?.62:.75);c.bottom=-R*(i?.62:.75);c.near=0;c.far=L*2;c.position.copy(f).addScaledVector(s,L);c.quaternion.copy(q);c.updateProjectionMatrix();c.updateMatrixWorld(true);
      M.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); if(i===0){U.uShP.value.x=1/n;U.uShP.value.z=tx*1.6;}else{U.uShP.value.y=1/n;U.uShP.value.w=tx*1.6;}
      const vis=[];world.traverseVisible(o=>{if(o.isMesh)vis.push(o);}); const hid=[];
      for(const o of vis){ if(!o.userData.sm||(o.userData.farOnly&&i===0)||(o.userData.nearOnly&&i===1)){o.visible=false;hid.push(o);} else {o.userData.mm=o.material;o.material=o.userData.sm;} }
      const keep=[U.uSh0.value,U.uSh1.value];U.uSh0.value=null;U.uSh1.value=null; r.setRenderTarget(t);r.clear(true,true,false);r.render(world,c); U.uSh0.value=keep[0];U.uSh1.value=keep[1];
      for(const o of vis)if(o.userData.mm){o.material=o.userData.mm;o.userData.mm=null;} for(const o of hid)o.visible=true; });
  }
  frame(world,smoke,glow,cam,env){ const r=this.r;
    r.setRenderTarget(this.main);r.clear(true,true,true);r.render(world,cam);
    r.setRenderTarget(this.smoke);r.setClearColor(0,0);r.clear(true,false,false);r.render(smoke,cam);
    this.comp.uniforms.a.value=this.main.texture;this.comp.uniforms.b.value=this.smoke.texture;this.blit(this.comp,this.hdr);
    r.setRenderTarget(this.hdr);r.render(glow,cam);
    let src=this.hdr;this.down.uniforms.f.value=1;for(const b of this.bl){this.down.uniforms.a.value=src.texture;this.down.uniforms.t.value.set(1/src.width,1/src.height);this.blit(this.down,b);src=b;this.down.uniforms.f.value=0;}
    // sun shafts from the bright sky
    const s=U.uSun.value.clone().multiplyScalar(4000).add(cam.position).project(cam);const on=s.z<1&&Math.abs(s.x)<1.6&&Math.abs(s.y)<1.6?1:0; this.rays.uniforms.a.value=this.bl[1].texture;this.rays.uniforms.dp.value=this.main.depthTexture;this.rays.uniforms.s.value.set(s.x*.5+.5,s.y*.5+.5);const edge=Math.max(0,1-Math.max(0,Math.max(Math.abs(s.x),Math.abs(s.y))-.8)/.8);this.rays.uniforms.k.value=on*edge*.42*Math.max(0,U.uSun.value.dot(env.dir));this.blit(this.rays,this.ray);
    for(let i=this.bl.length-1;i>0;i--){this.up.uniforms.a.value=this.bl[i].texture;this.up.uniforms.t.value.set(1/this.bl[i].width,1/this.bl[i].height);this.up.uniforms.k.value=i>3?.75:.68;this.blit(this.up,this.bl[i-1]);}
    const f=this.fin.uniforms;f.a.value=this.hdr.texture;f.b.value=this.bl[0].texture;f.ry.value=this.ray.texture;f.px.value.set(1/this.w,1/this.h);f.uT.value=(env.t*7.3)%10;f.uExp.value=env.exp;f.uBlur.value=env.blur;f.uC.value.set(env.cx,env.cy);f.uHurt.value=env.hurt;f.uFlash.value=env.flash;f.uCA.value=env.ca;f.uVig.value=env.vig;
    this.blit(this.fin,null);
  }
}
