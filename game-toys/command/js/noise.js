// Small deterministic noise kit + the textures the world is built from
import * as T from '../lib/three.module.js';
export function rng(s){let a=s>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const P=new Uint8Array(1024);{const r=rng(77);for(let i=0;i<256;i++)P[i]=i;for(let i=255;i>0;i--){const j=(r()*(i+1))|0;[P[i],P[j]]=[P[j],P[i]];}for(let i=256;i<1024;i++)P[i]=P[i&255];}
const G=[];for(let i=0;i<256;i++){const a=i/256*Math.PI*2*37;G.push(Math.cos(a),Math.sin(a));}
export function perlin(x,y,per=256){
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,m=(a)=>((a%per)+per)%per;
  const x0=m(xi)&255,x1=m(xi+1)&255,y0=m(yi)&255,y1=m(yi+1)&255;
  const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
  const g=(a,b,dx,dy)=>{const h=P[P[a]+b]*2;return G[h]*dx+G[h+1]*dy;};
  const a=g(x0,y0,fx,fy),b=g(x1,y0,fx-1,fy),c=g(x0,y1,fx,fy-1),d=g(x1,y1,fx-1,fy-1);
  return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*1.5;
}
export function fbm(x,y,o=5,per=256){let s=0,a=.5;for(let i=0;i<o;i++){s+=a*perlin(x,y,per);x*=2;y*=2;per*=2;a*=.5;x+=per>4096?0:0;}return s;}
export const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
function worley(x,y,per){const xi=Math.floor(x),yi=Math.floor(y);let d=9;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const cx=(((xi+i)%per)+per)%per,cy=(((yi+j)%per)+per)%per;const h=P[P[cx&255]+(cy&255)],h2=P[h+91];const px=xi+i+h/255-x,py=yi+j+h2/255-y;d=Math.min(d,px*px+py*py);}return Math.sqrt(d);}
export function makeTextures(){
  const n=512,a=new Uint8Array(n*n*4),h=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n,v=j/n,k=(j*n+i)*4;
    const f=fbm(u*4,v*4,7,4)*.5+.5;
    let w=0,am=.55,p=5;for(let o=0;o<4;o++){w+=am*(1-Math.min(1,worley(u*p,v*p,p)));p*=2;am*=.5;}
    let r=0;am=.5;p=4;for(let o=0;o<6;o++){r+=am*(1-Math.abs(perlin(u*p+3.3,v*p+9.1,p))*1.9);p*=2;am*=.5;}
    a[k]=Math.max(0,Math.min(255,f*255));a[k+1]=Math.max(0,Math.min(255,w*255));a[k+2]=Math.max(0,Math.min(255,r*255));a[k+3]=P[P[i&255]+(j&255)];
    // wind-carved snow: ridges stretched along the wind
    const wx=u*6+.5*perlin(u*4,v*4,4)*.5, wy=v*30+1.6*perlin(u*6,v*6,6);
    let s=1-Math.abs(perlin(wx,wy,0x7fff&30*6)); // main ridges
    s=.62*Math.pow(Math.max(0,1-Math.abs(perlin(u*6,v*24+0*wy,24*4)+.35*perlin(u*12,v*12,12))),3)+.30*(perlin(u*18,v*52,52*9)*.5+.5)+.12*(perlin(u*90,v*120,360)*.5+.5);
    h[j*n+i]=s;}
  const nm=new Uint8Array(n*n*4),H=(i,j)=>h[((j+n)%n)*n+((i+n)%n)];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const dx=(H(i+1,j)-H(i-1,j))*6,dy=(H(i,j+1)-H(i,j-1))*6,l=1/Math.hypot(dx,dy,1),k=(j*n+i)*4;
    nm[k]=(-dx*l*.5+.5)*255;nm[k+1]=(-dy*l*.5+.5)*255;nm[k+2]=l*255;nm[k+3]=H(i,j)*255;}
  const mk=(d)=>{const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;};
  return {noise:mk(a),snow:mk(nm)};
}
