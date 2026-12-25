// The stones: rounded cobbles with a strip of flat slabs along the houses, wet, with a true mirror picture of the street in the wet, and rime where the tide has been.
import { gl, Program, buffer, vao, texture, fbo, fullscreen, FS_VS } from './gl.js';
import { COMMON } from './glsl.js';
import { LOOK } from './look.js';
export function makeNoise() {                                                        // four soft noises that repeat without a seam
  const S = 256, d = new Uint8Array(S * S * 4), H = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  for (let c = 0; c < 4; c++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = 0.5, w = 0; for (let o = 0; o < 6; o++) { const n = 4 << o, u = x / S * n, t = y / S * n, i = u | 0, j = t | 0; let f = u - i, g = t - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const s = c * 17 + o; v += a * ((H(i, j, s) * (1 - f) + H((i + 1) % n, j, s) * f) * (1 - g) + (H(i, (j + 1) % n, s) * (1 - f) + H((i + 1) % n, (j + 1) % n, s) * f) * g); w += a; a *= 0.55; } d[(y * S + x) * 4 + c] = Math.max(0, Math.min(255, ((v / w - 0.5) * 1.9 + 0.5) * 255)); }
  const t = texture(S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { data: d, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR, aniso: 4 }); gl.generateMipmap(gl.TEXTURE_2D); return t;
}
export function makeCobble() {
  const S = 1024, t = texture(S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR, aniso: 8 }), f = fbo(t), P = new Program('cobble', FS_VS, `in vec2 vUV; out vec4 o; const float N=26.; float h1(vec2 p){ p=mod(p,N); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float H(vec2 u, out float id){ u*=N; float a=9.,b=9.; id=0.; vec2 c=floor(u); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=c+vec2(i,j); vec2 s=g+.5+vec2(mod(g.y,2.)*.5-.25,0.)+(vec2(h1(g),h1(g+7.7))-.5)*.42; vec2 d=u-s; float k=.9+.25*h1(g+3.1); float l=length(d*vec2(1.,1.12))*k; if(l<a){ b=a; a=l; id=h1(g+1.3); } else if(l<b) b=l; } float e=b-a; return smoothstep(.02,.34,e)*(.72+.28*id)+.10*(1.-a); }
    void main(){ float id,q; float e=1./1024.; float h=H(vUV,id), hx=H(vUV+vec2(e,0.),q), hy=H(vUV+vec2(0.,e),q); vec2 n=clamp((vec2(h-hx,h-hy))*4.2,-1.,1.); o=vec4(n*.5+.5,h,id); }`);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); P.use(); fullscreen(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); return t;
}
export function makeStones(half) {
  const R = half + 40, q = new Float32Array([-R, 0, -R, R, 0, -R, R, 0, R, -R, 0, R]), v = vao([{ buf: buffer(q), loc: 0, size: 3 }], buffer(new Uint16Array([0, 2, 1, 0, 3, 2]), gl.ELEMENT_ARRAY_BUFFER)), cobble = makeCobble();
  const P = new Program('stones', `layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP=aP; gl_Position=uVP*vec4(aP,1.); }`, `in vec3 vP; layout(location=0) out vec4 o; uniform sampler2D uCobble,uMirrorT; uniform vec2 uRes; uniform vec3 uCob,uSlab,uRimeC; uniform float uWet,uMirrorK;
${COMMON}
void main(){ vec3 P=vP, V=normalize(uCam-P); float dist=length(uCam-P); vec4 op=texture(uOpen,gridUV(P.xz)), cr=texture(uCrowd,gridUV(P.xz)); float wd=op.g*3.19; bool inside=abs(P.x)<HALF-1.&&abs(P.z)<HALF-1.; if(!inside) wd=3.;
  vec4 n1=texture(uNoise,P.xz*.023), n2=texture(uNoise,P.xz*.19), n3=texture(uNoise,P.xz*1.7);
  vec2 uv=P.xz/3.3; uv+=(n1.rg-.5)*.35; vec4 c=texture(uCobble,uv); float h=c.b, id=c.a; vec2 b=(c.rg*2.-1.)*1.05; vec3 alb=uCob*mix(.55,1.45,id)*mix(.45,1.,smoothstep(.0,.5,h))*mix(.75,1.15,n2.r);
  // flat slabs along the walls, and the gutter outside them
  vec2 e=vec2(1.1/(2.*HALF)); vec2 gr=vec2(texture(uOpen,gridUV(P.xz)+vec2(e.x,0.)).g-texture(uOpen,gridUV(P.xz)-vec2(e.x,0.)).g,texture(uOpen,gridUV(P.xz)+vec2(0.,e.y)).g-texture(uOpen,gridUV(P.xz)-vec2(0.,e.y)).g); float gln=length(gr); vec2 t=gln>.001?vec2(-gr.y,gr.x)/gln:vec2(1.,0.); float sl=smoothstep(.86,.82,wd)*step(.001,gln); float qa=floor(atan(t.y,t.x)/.12+.5)*.12; t=vec2(cos(qa),sin(qa)); float s=dot(P.xz,t); float jt=min(fract(s/.92),1.-fract(s/.92))*.92; float joint=smoothstep(.0,.022,jt); float sid=hash(vec2(floor(s/.92),3.));
  vec3 salb=uSlab*mix(.72,1.12,sid)*mix(.75,1.12,n2.g)*mix(.35,1.,joint); alb=mix(alb,salb,sl); b=mix(b,(n3.rg-.5)*.16,sl); h=mix(h,.75*joint,sl); float gut=smoothstep(.17,.05,abs(wd-1.02))*(1.-step(3.,wd)); h-=gut*.35; alb*=1.-.35*gut;
  float fade=exp(-dist*.045); b*=mix(.25,1.,fade);
  float pool=smoothstep(.50,.66,n1.b*.62+n2.b*.30+(1.-h)*.26+gut*.22-sl*.10); float wet=uWet; float r=mix(mix(.62,.36,wet),.045,pool); b*=1.-.93*pool; alb*=mix(1.,.52,wet); alb*=mix(1.,.55,pool);
  float cold=cr.r; float fr=smoothstep(.10,.75,cold*1.25+(n2.r-.5)*.55+(h-.5)*.35-(1.-cold)*.3)*step(.02,cold); alb=mix(alb,uRimeC*mix(.55,.95,n3.r),fr*.80); r=mix(r,.55,fr); b=mix(b,b*.55+(n3.rg-.5)*.35,fr); pool*=1.-fr*.75;
  vec3 N=normalize(vec3(b.x,1.,b.y)); float ao=mix(.55,1.,smoothstep(0.,.9,wd))*mix(.55,1.,smoothstep(-.1,.45,h)); ao*=1.-.62*smoothstep(.05,.75,cr.g);
  vec3 col=lit(P,N,V,alb,r,vec3(.028),ao,.04);
  float nv=max(dot(N,V),0.), F=.03+.97*pow(1.-nv,5.); vec2 su=gl_FragCoord.xy/uRes; vec2 off=N.xz*vec2(.055,.085)*(1.-pool*.7)*min(1.,6./dist); vec3 m=textureLod(uMirrorT,clamp(su+off,0.,1.),mix(3.4,.3,pool)+r*1.5).rgb; col+=m*F*uMirrorK*mix(.62,1.,pool)*(1.-fr*.72)*(1.-.75*smoothstep(.1,.8,cr.g)); o=vec4(col,1.); }`);
  return U => { const S = LOOK.stone; P.use().all(U).all({ uCobble: cobble, uCob: S.cobble, uSlab: S.slab, uRimeC: S.rime, uWet: S.wet, uMirrorK: S.mirror }); gl.bindVertexArray(v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); };
}
