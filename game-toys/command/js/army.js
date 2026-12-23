// Three thousand little people. Nobody has orders in a list: they read the ground, the enemy, the giant and the horn.
import * as T from '../lib/three.module.js';
import {TUNE as Q} from './tune.js';
import {U,LIGHT,mat} from './shade.js';
import {WU,W,D,hAt,SITES} from './world.js';
const {random,min,max,sin,cos,PI,sqrt,hypot,exp,floor,abs,atan2}=Math;const rr=(a,b)=>a+(b-a)*random(),cl=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;
const FC=16,FW=W/FC,FD=D/FC;                 // the front lives on a coarse grid
const HC=10,HW=Math.ceil(W/HC),HD=Math.ceil(D/HC); // neighbours
export const ST={LIVE:0,AIR:1,DEAD:2};
export class Army{
  constructor(units,world,glow,fx){ this.fx=fx; const A=Q.army; const tk=[64,62]; this.n=A.men+A.foes+tk[0]+tk[1]; const n=this.n,F=()=>new Float32Array(n),B=()=>new Uint8Array(n);
    Object.assign(this,{x:F(),y:F(),z:F(),vx:F(),vy:F(),vz:F(),yaw:F(),tur:F(),hp:F(),cool:F(),ph:F(),tilt:F(),spin:F(),t:F(),surge:F(),dig:F(),panic:F(),flash:F(),seed:F(),spd:F(),lamp:F(),side:B(),type:B(),st:B(),ox:F(),oz:F(),sdx:F(),sdz:F(),fol:F()});
    let i=0;const add=(c,s,t)=>{for(let k=0;k<c;k++,i++){this.side[i]=s;this.type[i]=t;this.seed[i]=random();}};add(A.men,0,0);add(tk[0],0,1);add(A.foes,1,0);add(tk[1],1,1);
    this.head=new Int32Array(HW*HD);this.next=new Int32Array(n);
    this.s0=new Float32Array(FW*FD);this.s1=new Float32Array(FW*FD);this.tmp=new Float32Array(FW*FD);this.ctrl=new Float32Array(FW*FD);this.worn=new Float32Array(FW*FD);this.con=new Float32Array(FW*FD);
    this.fd=new Uint8Array(FW*FD*4);this.ft=new T.DataTexture(this.fd,FW,FD,T.RGBAFormat);this.ft.minFilter=this.ft.magFilter=T.LinearFilter;WU.uFront.value=this.ft;
    this.tick=0;this.kills=0;this.lost=0;this.front=200;this.ev={shot(){},shell(){},hitGiant(){},cheer(){},die(){}};this.frontX=new Float32Array(FW);this.pressure=1;
    this.build(units,world,glow);this.reset();
  }
  reset(front=330){ this.front0=front;this.F=this.frontX;this.push=new Float32Array(FW);this.breach=new Float32Array(FW).fill(1e9);this.brT=new Float32Array(FW);
    for(let i=0;i<FW;i++){const x=(i+.5)*FC-W/2;this.F[i]=front+26*sin(x*.013)+14*sin(x*.031+2);} for(let j=0;j<FD;j++)for(let i=0;i<FW;i++){const z=(j+.5)*FC-D/2;this.worn[j*FW+i]=exp(-(((z-this.F[i])/45)**2))*.7;}
    this.foesUp=0;this.foesMax=1e9;for(let i=0;i<this.n;i++)this.spawn(i,true); this.kills=this.lost=0;this.tick=0;this.field(.01); }
  spawn(i,first){ const s=this.side[i],t=this.type[i]; let x,z; const dirz=s?-1:1;
    for(let k=0;k<6;k++){ x=(random()+random()-1)*330;const col=cl(floor((x+W/2)/FC),0,FW-1);const f=first?this.front0:this.frontX[col]||this.front; 
      if(first){const r=random();z=f+dirz*(t?rr(40,150):r<.62?rr(14,75):r<.85?rr(75,190):rr(190,480));} else z=f+dirz*rr(190,330);
      z=cl(z,-960,960); if(first||!this.cam||hypot(x-this.cam.x,z-this.cam.z)>190||k>4)break; }
    this.x[i]=x;this.z[i]=z;this.y[i]=hAt(x,z);this.vx[i]=this.vz[i]=this.vy[i]=0;this.yaw[i]=s?0:PI;this.tur[i]=this.yaw[i];this.hp[i]=t?(s?11:12):1;this.cool[i]=rr(.2,3);this.st[i]=0;this.tilt[i]=0;this.t[i]=0;this.surge[i]=this.panic[i]=this.dig[i]=0;this.ph[i]=random()*6;this.lamp[i]=1;this.ox[i]=rr(-1,1);this.oz[i]=random();this.fol[i]=0;this.spin[i]=0;
  }
  // ------------------------------------------------------------ the front: a line that everybody leans on
  field(dt){ const {F,push,ctrl}=this,B=Q.battle,g=this.giant,a0=this.a0=this.a0||new Float32Array(FW),a1=this.a1=this.a1||new Float32Array(FW),t0=this.t0_=this.t0_||new Float32Array(FW);a0.fill(0);a1.fill(0);
    for(let i=0;i<this.n;i++){if(this.st[i])continue;const c=floor((this.x[i]+W/2)/FC);if(c<0||c>=FW)continue;const d=abs(this.z[i]-F[c]);if(d>95)continue;let w=this.type[i]?6:1;if(this.surge[i]>0)w*=3;else if(this.dig[i]>0)w*=1.4;if(this.panic[i]>0)w*=.1;(this.side[i]?a1:a0)[c]+=w*(1-d/130);}
    for(const f of[a0,a1]){t0.set(f);for(let i=0;i<FW;i++){let q=0,k=0;for(let o=-3;o<=3;o++){const u=i+o;if(u<0||u>=FW)continue;q+=t0[u];k++;}f[i]=q/k;}}
    let sum=0,cn=0;
    for(let i=0;i<FW;i++){ const x=(i+.5)*FC-W/2; let v=0; const t=a0[i]+a1[i]; if(t>1)v-=(a0[i]/t-.5)*B.ratio; v+=B.drift*this.pressure;
      if(this.brT[i]>0){this.brT[i]-=dt;if(F[i]>this.breach[i])v-=B.breach;}
      const near=(m,s)=>{ // a giant carries the line with it, as long as its own side can keep up
        const w=exp(-(((x-m.x)/B.reach)**2)),ahead=s*(F[i]-(m.z-s*B.lead)); if(ahead>0)v-=s*w*B.carry*min(1,ahead/25)*cl(1.35-(ahead-60)/170,.12,1)*(m.power===undefined?1:m.power); };
      if(g&&g.up)near(g,1); if(this.boss&&this.boss.up)near(this.boss,-1);
      push[i]+=(v-push[i])*min(1,dt*2.6); let z=F[i]+push[i]*dt; const l=F[max(0,i-1)],r=F[min(FW-1,i+1)];z+=((l+r)/2-F[i])*min(.45,dt*B.tension);
      for(const s of SITES)if(!s.dead&&abs(x-s.x)<70&&F[i]>s.z)z=max(z,s.z+52); // a standing tower cannot be walked past
      t0[i]=cl(z,-960,960); if(abs(x)<230){sum+=t0[i];cn++;} }
    F.set(t0);this.front=sum/cn;
    const d=this.fd;for(let j=0;j<FD;j++)for(let i=0;i<FW;i++){const k=j*FW+i,q=(j+.5)*FC-D/2-F[i];ctrl[k]=cl(.5+q/72,0,1);const act=exp(-((q/34)**2))*min(1,(a0[i]+a1[i])*.12);this.con[k]=act;this.worn[k]=min(1,this.worn[k]+act*dt*.045);d[k*4]=ctrl[k]*255;d[k*4+1]=this.worn[k]*255;d[k*4+2]=act*255;d[k*4+3]=255;}this.ft.needsUpdate=true;
  }
  // signed distance to the front, positive on our side; leaves the direction to our side in nx,nz
  sample(x,z){const u=cl((x+W/2)/FC-.5,0,FW-1.01),i=u|0,f=u-i,F=this.F,a=F[i],b=F[i+1];const m=(b-a)/FC,l=1/sqrt(1+m*m);this.nx=-m*l;this.nz=l;return (z-(a+(b-a)*f))*l;}
  frontAt(x){const u=cl((x+W/2)/FC-.5,0,FW-1.01),i=u|0;return this.F[i]+(this.F[i+1]-this.F[i])*(u-i);}
  open(pts,t){for(const p of pts){const c=floor((p.x+W/2)/FC);for(let o=-3;o<=3;o++){const i=c+o;if(i<0||i>=FW)continue;if(this.F[i]-p.z<190&&p.z<this.F[i]+10){const z=p.z+abs(o)*7;this.breach[i]=this.brT[i]>0?min(this.breach[i],z):z;this.brT[i]=t;}}}}
  // ------------------------------------------------------------ orders that are not orders
  horn(x,z,r,ax,az,dirx,dirz,spread){ let c=0;for(let i=0;i<this.n;i++){if(this.side[i]||this.st[i])continue;const dx=this.x[i]-x,dz=this.z[i]-z;if(dx*dx+dz*dz>r*r)continue;
      if(this.surge[i]<=0){this.lamp[i]=2.2;c++;}
      // everyone keeps his place in the crowd and runs along the beam
      const along=dx*dirx+dz*dirz,side=dx*-dirz+dz*dirx; const L=hypot(ax-x,az-z); const tx=x+dirx*(L+18)+(-dirz)*cl(side*.72,-spread,spread),tz=z+dirz*(L+18)+dirx*cl(side*.72,-spread,spread); let ux=tx-this.x[i],uz=tz-this.z[i];const l=hypot(ux,uz)||1;this.sdx[i]=l<10?0:ux/l;this.sdz[i]=l<10?0:uz/l;this.surge[i]=.55;this.dig[i]=10;}return c;}
  surgeInto(x,z,r,dirx,dirz,time){for(let i=0;i<this.n;i++){if(this.side[i]||this.st[i])continue;const dx=x-this.x[i],dz=z-this.z[i],d=hypot(dx,dz);if(d>r)continue;const k=cl(d/60,0,1);let ux=dirx*(1-k*.6)+dx/(d||1)*k*.9,uz=dirz*(1-k*.6)+dz/(d||1)*k*.9;const l=hypot(ux,uz)||1;this.sdx[i]=ux/l;this.sdz[i]=uz/l;this.surge[i]=time*rr(.7,1.1);this.dig[i]=11;this.lamp[i]=2;}}
  scare(x,z,r,t){for(let i=0;i<this.n;i++){if(!this.side[i]||this.st[i])continue;const dx=this.x[i]-x,dz=this.z[i]-z,d2=dx*dx+dz*dz;if(d2<r*r)this.panic[i]=max(this.panic[i],t*(1.2-sqrt(d2)/r)*rr(.6,1.2));}}
  // blast or stomp: whoever is close is gone, whoever is near flies. who: 0 only ours, 1 only theirs, 2 all
  hit(x,z,r,dmg,force,who=1,up=1){ let k=0;const c0=max(0,floor((x-r+W/2)/HC)),c1=min(HW-1,floor((x+r+W/2)/HC)),d0=max(0,floor((z-r+D/2)/HC)),d1=min(HD-1,floor((z+r+D/2)/HC));
    for(let b=d0;b<=d1;b++)for(let a=c0;a<=c1;a++)for(let i=this.head[b*HW+a];i>=0;i=this.next[i]){ if(this.st[i]===2||(who<2&&this.side[i]!==who))continue; const dx=this.x[i]-x,dz=this.z[i]-z,d=hypot(dx,dz);if(d>r)continue; const f=1-d/r; const q=dmg*(.35+f)*(this.type[i]?1:1);this.hp[i]-=q; if(this.hp[i]<=0&&this.st[i]===0){k++;this.kill(i,dx/(d+.5)*force*(.5+f),dz/(d+.5)*force*(.5+f),force*(.45+.7*f)*up*rr(.6,1.15));} else if(!this.type[i]&&force>9&&f>.25&&this.st[i]===0){this.toss(i,dx/(d+.5)*force*.5,dz/(d+.5)*force*.5,force*.4*up);} }
    return k; }
  toss(i,vx,vz,vy){this.st[i]=1;this.vx[i]=vx;this.vz[i]=vz;this.vy[i]=vy;this.spin[i]=rr(-6,6);}
  kill(i,vx=0,vz=0,vy=0){ if(this.side[i])this.kills++;else this.lost++; const x=this.x[i],y=this.y[i],z=this.z[i],fx=this.fx; this.hp[i]=0; this.lamp[i]=0;
    if(this.type[i]){ fx.blast(x,y+1.4,z,1.25,{nomark:random()<.4});fx.sparks(x,y+2,z,16,24);for(let k=0;k<5;k++)fx.chunk(x+rr(-1,1),y+2,z+rr(-1,1),rr(-14,14)+vx*.5,rr(14,30),rr(-14,14)+vz*.5,rr(.35,1.1),[.03,.03,.035],random()<.6?1:0);this.ev.die(x,y,z,1,this.side[i]);
      this.st[i]=2;this.t[i]=0;this.tilt[i]=rr(-.16,.16); if(vy>14){this.st[i]=1;this.vx[i]=vx*.6;this.vz[i]=vz*.6;this.vy[i]=vy*.75;this.spin[i]=rr(-2.4,2.4);} fx.smokes&&fx.smokes.push({x,y:y+2,z,t:rr(6,12),s:1,n:0}); return; }
    if(this.side[i]&&random()<.75){fx.sparks(x,y+1.5,z,4,12,.5,.6,[9,1.6,.6],.12);} if(vy>4){this.toss(i,vx,vz,vy);}else{this.st[i]=2;this.t[i]=0;this.spin[i]=random()<.5?1:-1;} this.ev.die(x,y,z,0,this.side[i]); }
  // ------------------------------------------------------------ one tick for everybody
  update(dt,g){ this.giant=g;this.tick++; const {x,y,z,vx,vy,vz,yaw,st,side,type,head,next}=this,n=this.n; head.fill(-1);
    for(let i=0;i<n;i++){const a=floor((x[i]+W/2)/HC),b=floor((z[i]+D/2)/HC);if(a<0||b<0||a>=HW||b>=HD){next[i]=-1;continue;}const k=b*HW+a;next[i]=head[k];head[k]=i;}
    this.ft_=(this.ft_||0)+dt;if(this.ft_>.12){let up=0;for(let i=0;i<n;i++)if(side[i]&&st[i]<2)up++;this.foesUp=up;this.field(this.ft_);this.ft_=0;}
    const par=this.tick&3,A=Q.army;
    for(let i=0;i<n;i++){ const tp=type[i],s=side[i];
      if(st[i]===1){ vy[i]-=26*dt;x[i]+=vx[i]*dt;y[i]+=vy[i]*dt;z[i]+=vz[i]*dt;this.tilt[i]+=this.spin[i]*dt;const h=hAt(x[i],z[i]);if(y[i]<h){y[i]=h;if(tp&&vy[i]<-8)this.fx.puff(1,x[i],h-1,z[i],{size:8,life:1.2,col:[.75,.8,.88]});if(this.hp[i]>0){st[i]=0;this.tilt[i]=0;this.panic[i]=s?2:0;this.dig[i]=0;}else{st[i]=2;this.t[i]=.5;this.tilt[i]=tp?this.tilt[i]:(cos(this.tilt[i])>0?1.5:-1.5);}}continue; }
      if(st[i]===2){ this.t[i]+=dt; if(!tp&&this.t[i]<.5)this.tilt[i]=this.spin[i]*1.52*min(1,(this.t[i]/.42)**2); const life=tp?26:13; if(this.t[i]>life-2)y[i]-=dt*(tp?1.6:.5); if(this.t[i]>life&&(!s||this.foesUp<this.foesMax)){this.spawn(i,false);if(s)this.foesUp++;} continue; }
      // ---- where to
      const ds=this.sample(x[i],z[i]),sg=s?1:-1,own=s?-ds:ds; let fx=sg*this.nx,fz=sg*this.nz;
      let wx=0,wz=0,sp=0; const hold=(tp?30:11)+this.oz[i]*(tp?46:44)+(this.dig[i]>0?-5:0);
      if(this.surge[i]>0){this.surge[i]-=dt;wx=this.sdx[i];wz=this.sdz[i];sp=tp?15:A.manRun*(1.05+.3*this.seed[i]);}
      else if(this.panic[i]>0){this.panic[i]-=dt;wx=-fx+this.ox[i]*.4;wz=-fz;sp=tp?8:A.manRun*1.15;}
      else { const e=own-hold; if(e>5){sp=mix(A.manWalk*.7,tp?14:A.manRun,cl((e-5)/45,0,1));wx=fx+this.ox[i]*.12;wz=fz;} else if(e<-6){sp=mix(A.manWalk*.6,A.manRun*.9,cl((-e-6)/40,0,1));wx=-fx;wz=-fz;} }
      if(this.dig[i]>0)this.dig[i]-=dt; if(this.lamp[i]>1)this.lamp[i]=max(1,this.lamp[i]-dt*.7);
      // ---- the giant: ours fall in behind it, theirs scatter from it
      if(g&&g.up){ const dx=x[i]-g.x,dz=z[i]-g.z,d2=dx*dx+dz*dz; 
        if(!s){ if(d2<120*120&&g.spd>5&&this.surge[i]<=0){const f=sin(g.yaw)*dx+cos(g.yaw)*dz;if(f<30){const tx=g.x-sin(g.yaw)*(14+this.oz[i]*46)+cos(g.yaw)*(this.ox[i]*58+(this.ox[i]>0?9:-9)),tz=g.z-cos(g.yaw)*(14+this.oz[i]*46)-sin(g.yaw)*(this.ox[i]*58+(this.ox[i]>0?9:-9));const l=hypot(tx-x[i],tz-z[i])||1;const k=.75;wx=wx*(1-k)+(tx-x[i])/l*k;wz=wz*(1-k)+(tz-z[i])/l*k;sp=max(sp,min(tp?17:12.5,l*.6));this.fol[i]=1;}}else this.fol[i]=max(0,this.fol[i]-dt);
          for(const f of g.feet){const ax=x[i]-f.x,az=z[i]-f.z,q=ax*ax+az*az;if(q<130){const l=sqrt(q)+.1,k=(11.4-l)*1.7;wx+=ax/l*k*.35;wz+=az/l*k*.35;sp=max(sp,9.5);}} }
        else if(d2<52*52){ const l=sqrt(d2)+.1;const ah=(sin(g.yaw)*dx+cos(g.yaw)*dz)/l; if(ah>-.3||l<24){if(this.panic[i]<=0&&random()<dt*3.2)this.panic[i]=rr(.8,2.2);wx+=dx/l*1.7;wz+=dz/l*1.7;sp=max(sp,A.manRun*(.75+.5*this.seed[i]));} } }
      const wl=hypot(wx,wz);if(wl>1){wx/=wl;wz/=wl;}
      // ---- elbow room
      if(((i&3)===par)||this.surge[i]>0&&((i&1)===(par&1))){ let ax=0,az=0;const R=tp?8.5:3.0,a=floor((x[i]+W/2)/HC),b=floor((z[i]+D/2)/HC);let k=0;for(let q=-1;q<=1&&k<14;q++)for(let p=-1;p<=1;p++){const u=a+p,v=b+q;if(u<0||v<0||u>=HW||v>=HD)continue;for(let j=head[v*HW+u];j>=0&&k<14;j=next[j]){if(j===i||st[j]===2&&!type[j]||st[j]===1)continue;const dx=x[i]-x[j],dz=z[i]-z[j],r=type[j]&&!tp?6:R,d2=dx*dx+dz*dz;if(d2<r*r){const d=sqrt(d2)+.01;ax+=dx/d*(1-d/r);az+=dz/d*(1-d/r);k++;}}} this.ph[i]+=0;this.px_=this.px_||new Float32Array(n);this.pz_=this.pz_||new Float32Array(n);this.px_[i]=ax;this.pz_[i]=az; }
      const px=this.px_?this.px_[i]:0,pz=this.pz_?this.pz_[i]:0; const tx=wx*sp+px*5.5,tz=wz*sp+pz*5.5; const ac=min(1,dt*(tp?1.8:5.5)); vx[i]+=(tx-vx[i])*ac;vz[i]+=(tz-vz[i])*ac;
      x[i]=cl(x[i]+vx[i]*dt,-W/2+90,W/2-90);z[i]=cl(z[i]+vz[i]*dt,-D/2+20,D/2-20); const v=hypot(vx[i],vz[i]);this.spd[i]=v; y[i]=hAt(x[i],z[i]);
      let ty=v>1.4?atan2(vx[i],vz[i]):atan2(fx,fz); if(this.panic[i]<=0&&own<hold-5&&v<A.manWalk*1.3)ty=atan2(fx,fz); let dy=ty-yaw[i];dy-=2*PI*floor((dy+PI)/(2*PI)); yaw[i]+=dy*min(1,dt*(tp?1.6:7)); this.ph[i]+=v*dt*(tp?.5:1.55);
      if(this.flash[i]>0)this.flash[i]-=dt;
      // ---- shoot
      this.cool[i]-=dt; if(this.cool[i]<=0){ this.cool[i]=tp?rr(3.2,6.5):rr(.9,3.2); if(this.panic[i]>0||own>(tp?170:95))continue; this.shoot(i,s,tp,fx,fz,g); }
    }
  }
  shoot(i,s,tp,fx,fz,g){ const {x,y,z,st,side,head,next}=this,F=this.fx; const X=x[i],Z=z[i],R=tp?150:78;
    const far=this.cam?hypot(X-this.cam.x,Z-this.cam.z):0;
    const mt=this.giantT(s); if(mt){ const dx=mt.x-X,dz=mt.z-Z,d=hypot(dx,dz);if(d<(tp?230:120)&&random()<(tp?.42:.34)){ const hy=mt.y+rr(8,34),hx=mt.x+rr(-6,6),hz=mt.z+rr(-6,6); this.tur[i]=atan2(dx,dz);
        if(tp){this.muzzle(i,s,1);F.tracer(X,y[i]+4,Z,hx,hy,hz,s?3:2,.30,9,260,11);const t=d/260;F.flash2(hx,hy,hz,.9,t);F.puff(0,hx,hy,hz,{size:6,center:true,life:1.1,fire:8,delay:t,col:[.1,.09,.09],f0:4});F.sparks(hx,hy,hz,10,20,.3,.8,undefined,.16,t);this.ev.hitGiant(s,.4,hx,hy,hz,t);this.ev.shell(X,y[i],Z,s);}
        else{this.muzzle(i,s,0);F.tracer(X,y[i]+1.6,Z,hx,hy,hz,s?1:0,.13,6,330,11);if(random()<.4)F.sparks(hx,hy,hz,2,9,.4,.5,[8,4,1.5],.09,d/330);this.ev.hitGiant(s,.006,hx,hy,hz,d/330);this.ev.shot(X,y[i],Z,s);} return; } }
    for(let k=0;k<6;k++){ const a=atan2(fx,fz)+rr(-.85,.85),r=rr(8,R),tx=X+sin(a)*r,tz=Z+cos(a)*r; const u=floor((tx+W/2)/HC),v=floor((tz+D/2)/HC);if(u<0||v<0||u>=HW||v>=HD)continue; let j=head[v*HW+u];while(j>=0&&(side[j]===s||st[j]!==0))j=next[j];if(j<0)continue;
      const dx=x[j]-X,dz=z[j]-Z,d=hypot(dx,dz); this.tur[i]=atan2(dx,dz); 
      if(tp){ this.muzzle(i,s,1); const ex=x[j]+rr(-5,5),ez=z[j]+rr(-5,5),ey=hAt(ex,ez);F.tracer(X,y[i]+3.6,Z,ex,ey+1,ez,s?3:2,.26,8,240,10);this.shells=this.shells||[];this.shells.push({t:d/240,x:ex,y:ey,z:ez,s:.72,who:s?0:1,f:14});this.ev.shell(X,y[i],Z,s); }
      else { const hit=random()<(s?.070:.060)*(this.surge[i]>0?1.6:1)*(this.dig[i]>0?1.25:1)*(this.surge[j]>0?.55:1)*(this.dig[j]>0?.6:1)*(this.panic[j]>0?1.9:1); const m=hit?.3:rr(1.2,4); this.muzzle(i,s,0);
        const ex=x[j]+rr(-m,m),ez=z[j]+rr(-m,m),ey=y[j]+rr(.3,2.2); const o=hit?4:26; F.tracer(X+sin(a)*1.2,y[i]+1.45,Z+cos(a)*1.2,ex+dx/d*o,ey,ez+dz/d*o,s?1:0,.11,5.5,rr(280,360),9);this.ev.shot(X,y[i],Z,s);
        if(hit){this.hp[j]-=type_dmg(this.type[j]);if(this.hp[j]<=0)this.kill(j);} else if(far<220&&random()<.35)F.puff(1,ex+dx/d*2,hAt(ex,ez)-.3,ez+dz/d*2,{size:1.5,life:.6,col:[.78,.82,.9],alpha:.8,delay:d/320,f1:48}); }
      return; }
  }
  giantT(s){const g=s?this.giant:this.boss;return g&&g.up?g:null;}
  muzzle(i,s,big){ this.flash[i]=big?.13:.06;const F=this.fx,a=big?this.tur[i]:this.yaw[i],l=big?6.4:1.7,X=this.x[i]+sin(a)*l,Y=this.y[i]+(big?(s?4.4:3.4):1.5),Z=this.z[i]+cos(a)*l; if(s)F.flash(X,Y,Z,big?5:1.1,big?[9,2.6,1.0]:[6,1.1,.5],big?.09:.05,1);else F.flash(X,Y,Z,big?5:1.1,big?[9,5.4,2.2]:[6,3.4,1.3],big?.09:.05,1); if(big){F.light(X,Y+1,Z,9,s?[1,.35,.15]:[1,.62,.3],7,.13);F.puff(2,X,Y,Z,{size:2.2,grow:3,life:1.3,vx:sin(a)*9,vz:cos(a)*9,col:[.55,.56,.6],alpha:.55,f0:10});} }
  landShells(dt,boom){ const S=this.shells;if(!S)return;for(let i=S.length-1;i>=0;i--){const q=S[i];q.t-=dt;if(q.t<=0){S.splice(i,1);boom(q);}} }
  // ------------------------------------------------------------ drawing
  build(units,world,glow){ this.models={}; const P=units.parts,off=units.extra.off; const mk=(base,parts,cap,kind)=>{ const pv=[];let V=0,I=0;parts.forEach(p=>{V+=P[p].count;I+=P[p].tris*3;}); const pos=new Float32Array(V*3),nr=new Int8Array(V*4),col=new Uint8Array(V*4),mt=new Uint8Array(V*4),bn=new Float32Array(V),ix=new Uint32Array(I);let v=0,k=0;
      parts.forEach((p,b)=>{const q=P[p],g=q.geo,a=g.attributes;pos.set(a.position.array,v*3);for(let i=0;i<q.count;i++)for(let c=0;c<3;c++)nr[(v+i)*4+c]=Math.round(a.normal.getComponent(i,c)*127);col.set(a.col.array,v*4);mt.set(a.mt.array,v*4);bn.fill(b,v,v+q.count);for(let i=0;i<g.index.count;i++)ix[k++]=g.index.array[i]+v;v+=q.count;pv.push(new T.Vector3(q.pivot[0]-off[p],q.pivot[1],q.pivot[2]));}); while(pv.length<4)pv.push(new T.Vector3());
      const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nr,4,true));g.setAttribute('col',new T.BufferAttribute(col,4,true));g.setAttribute('mt',new T.BufferAttribute(mt,4,true));g.setAttribute('bone',new T.BufferAttribute(bn,1));g.setIndex(new T.BufferAttribute(ix,1));
      const at=['i0','i1','i2'].map(n=>{const b=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);b.setUsage(T.DynamicDrawUsage);g.setAttribute(n,b);return b;});
      const uni={uPv:{value:pv},uKind:{value:kind},uLensC:{value:base[0]==='f'||base[0]==='c'?new T.Vector3(1,.10,.05):new T.Vector3(1,.72,.34)}};
      const VS=`in vec4 col,mt,i0,i1,i2;in float bone;uniform vec3 uPv[4];uniform int uKind;out vec3 vP,vN;out vec4 vC,vM;flat out vec4 vI;
       mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);} mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
       void main(){ int b=int(bone+.5); vec3 p=position,n=normal; float ph=i1.y,am=i1.z; mat3 M=mat3(1.);
        if(uKind==0){ float sw=sin(ph)*am; if(b==1)M=rx(-sw*.95);else if(b==2)M=rx(sw*.95);else if(b==3)M=rx(-.12*am+i1.w*-.35+sin(ph*2.)*.06*am); p=M*p+uPv[b]; n=M*n; float cr=i2.z; p.y-=cr*(b==1||b==2?.0:.5); if(b==1||b==2)p.y*=1.-cr*.5; if(b!=1&&b!=2){mat3 L=rx(.10*am+cr*.18);p=L*p;n=L*n;} p.y+=abs(cos(ph))*.12*am; }
        else { if(b==1){M=ry(i2.x);p.z-=i1.w*.9;} p=M*p+uPv[b];n=M*n; if(uKind==2){p.y+=sin(ph*1.7+(p.z>0.?1.:0.)*3.1)*.22*min(1.,am)*(1.-smoothstep(2.4,.4,p.y));p.x+=sin(ph*2.)*.1*am;} p.y+=sin(ph*3.)*.05*am; }
        mat3 R=ry(i0.w)*rx(i1.x); if(uKind==0){p=rx(i1.x)*p;p=ry(i0.w)*p;n=ry(i0.w)*(rx(i1.x)*n);}else{vec3 o=vec3(0,1.2,0);p=ry(i0.w)*(rx(i1.x)*(p-o)+o);n=ry(i0.w)*(rx(i1.x)*n);}
        vP=p+i0.xyz;vN=n;vC=col;vM=mt;vI=i2;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
      const m=mat(VS,LIGHT+`uniform vec3 uLensC;in vec3 vP,vN;in vec4 vC,vM;flat in vec4 vI;void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); vec3 a=pow(sat(vC.rgb),vec3(2.2))*(.75+.5*vI.y); int code=int(vM.z*255.+.5); vec3 e=vec3(0); float lp=vI.w; if(code==180)e=uLensC*9.*lp;else if(code==120)e=vec3(1.,.2,.04)*3.*min(lp,1.); a*=mix(.25,1.,min(1.,lp+.35)); float sn=smoothstep(.55,.9,N.y)*.35; a=mix(a,vec3(.8,.84,.9),sn*(1.-min(1.,lp*0.)));
        vec3 c=lit(a,N,vP,V,clamp(vM.x,.3,1.),sat(vM.y)*.6,.35+.65*vC.a,.1); c+=uLensC*lp*a*.55*sat(1.-abs(vP.y-uCam.y)*0.)*vC.a; float rim=pow(1.-sat(dot(N,V)),3.);c+=air(normalize(vec3(-V.x,.1,-V.z)))*rim*.35; o_=vec4(fogged(c+e,vP),1.); }`,uni);
      const me=new T.Mesh(g,m);me.frustumCulled=false;me.userData.sm=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:'precision highp float;out vec4 o;void main(){o=vec4(1.);}',colorWrite:false,uniforms:uni,side:T.DoubleSide});me.userData.nearOnly=1;world.add(me);return this.models[base]={g,at,n:0,cap,me}; };
    const A=Q.army,b4=n=>[n+'_body',n+'_legL',n+'_legR',n+'_arm'],b2=n=>[n+'_body',n+'_tur'];
    mk('man',b4('man'),A.men,0);mk('man1',b4('man1'),A.men,0);mk('foe',b4('foe'),A.foes,0);mk('foe1',b4('foe1'),A.foes,0);mk('tank',b2('tank'),70,1);mk('tank1',b2('tank1'),70,1);mk('craw',b2('craw'),70,2);mk('craw1',b2('craw1'),70,2);
    // a spark for every lantern, so the army is still there when you look down from the sky
    const lg=new T.InstancedBufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));lg.setIndex([0,1,2,0,2,3]);this.l0=new T.InstancedBufferAttribute(new Float32Array(this.n*4),4).setUsage(T.DynamicDrawUsage);this.l1=new T.InstancedBufferAttribute(new Float32Array(this.n),1).setUsage(T.DynamicDrawUsage);lg.setAttribute('a0',this.l0);lg.setAttribute('a1',this.l1);this.lg=lg;
    const lm=mat(`in vec4 a0;in float a1;uniform vec2 uRes;uniform float uRise;out vec2 v;flat out vec3 vC;out float vZ;void main(){vec4 c=viewMatrix*vec4(a0.xyz,1.);float s=mix(a1<.5||a1>1.5&&a1<2.5?.8:.55,2.4,uRise)*(a1>1.5?1.6:1.);c.z+=1.2;vec4 p=projectionMatrix*c;float px=s*projectionMatrix[1][1]/p.w*uRes.y*.5;float mn=mix(1.5,2.6,uRise)*uRes.y/900.;float g=min(1.,px/mn);p.xy+=position.xy*s/g*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);v=position.xy;vC=(a1<.5||a1>1.5&&a1<2.5?vec3(1.,.66,.28):vec3(1.,.10,.05))*a0.w*mix(1.,g*g,.8)*mix(1.15,3.2,uRise)*exp(-length(c.xyz)*.0004);vZ=-c.z;gl_Position=vec4(p.xy,0.,p.w);}`,
      `uniform highp sampler2D uDepth;uniform vec2 uRes,uNF;in vec2 v;flat in vec3 vC;in float vZ;void main(){float d=length(v);if(d>1.)discard;float z=texture(uDepth,gl_FragCoord.xy/uRes).r*2.-1.;z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));if(z<vZ-1.)discard;o_=vec4(vC*(pow(1.-d,3.)+smoothstep(.45,.0,d)*.9),0.);}`,{uDepth:U.uDepth,uRise:WU.uRise},{transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor});
    const lme=new T.Mesh(lg,lm);lme.frustumCulled=false;glow.add(lme);
  }
  draw(cam,rise){ const M=this.models;for(const k in M)M[k].n=0; const c=cam.position;this.cam=c; const e=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements; let ln=0;const l0=this.l0.array,l1=this.l1.array; const near=rise>.5?0:150,{x,y,z}=this;
    for(let i=0;i<this.n;i++){ const X=x[i],Y=y[i],Z=z[i],w=e[3]*X+e[7]*Y+e[11]*Z+e[15]; const d=hypot(X-c.x,Y-c.y,Z-c.z); const px=e[0]*X+e[4]*Y+e[8]*Z+e[12],py=e[1]*X+e[5]*Y+e[9]*Z+e[13]; const vis=w>0&&abs(px)<w*1.04+6&&abs(py)<w*1.04+8; const castNear=d<130; if(!vis&&!castNear)continue; const s=this.side[i],t=this.type[i];
      if(d<1150){ const m=M[(t?(s?'craw':'tank'):(s?'foe':'man'))+(d<(t?230:near)?'':'1')]; if(m.n<m.cap){const o=m.n++*4,a=m.at[0].array,b=m.at[1].array,q=m.at[2].array;a[o]=X;a[o+1]=Y;a[o+2]=Z;a[o+3]=this.yaw[i];b[o]=this.tilt[i];b[o+1]=this.ph[i];b[o+2]=this.st[i]?(this.st[i]===1?1.2:0):min(1.15,this.spd[i]/(t?6:7));b[o+3]=this.flash[i]>0?1:0;q[o]=t?this.tur[i]-this.yaw[i]:0;q[o+1]=this.seed[i];q[o+2]=!t&&this.st[i]===0&&this.spd[i]<1.6&&(this.dig[i]>0||this.seed[i]>.45)?1:0;q[o+3]=this.lamp[i];} }
      if(vis&&this.lamp[i]>.05&&this.st[i]<2){ const o=ln*4;const ya=this.yaw[i];if(s){l0[o]=X+sin(ya)*(t?4:.4);l0[o+1]=Y+(t?2.7:2.4);l0[o+2]=Z+cos(ya)*(t?4:.4);}else{const h=t?6:2.62;l0[o]=X+(t?-cos(ya)*-.9:cos(ya)*.2);l0[o+1]=Y+h;l0[o+2]=Z+(t?sin(ya)*-.9:-sin(ya)*.2);}l0[o+3]=this.lamp[i]*(t?1.7:1);l1[ln]=s+(t?2:0);ln++; }
    }
    for(const k in M){const m=M[k];m.g.instanceCount=m.n;m.me.visible=m.n>0;for(const a of m.at){a.clearUpdateRanges();a.addUpdateRange(0,m.n*4);a.needsUpdate=true;}} this.lg.instanceCount=ln;this.l0.needsUpdate=this.l1.needsUpdate=true; }
}
function type_dmg(t){return t?.18:1;}
