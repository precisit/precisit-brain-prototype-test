// The camera is both the giant's shoulder and the general's hill. One value, rise 0..1, slides between them.
import * as T from '../lib/three.module.js';
import {TUNE as Q} from './tune.js';
import {hAt} from './world.js';
import {Spring,wrap} from './giant.js';
const cl=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},D=Math.PI/180;
export class Cam{
  constructor(){this.c=new T.PerspectiveCamera(57,1,1,6000);this.yaw=Math.PI;this.pitch=-.20;this.rise=0;this.riseV=0;this.free=0;this.a=new T.Vector3();this.av=new T.Vector3();
    this.y=new Spring(13,.38);this.p=new Spring(15,.36);this.r=new Spring(12,.36);this.z=new Spring(9,.5);this.fov=new Spring(8,.7);this.tr=0;this.t=0;this.aim=new T.Vector3();this.dir=new T.Vector3();this.bank=0;this.first=true;this.intro=1;this.playing=false;}
  kick(y,p,r,z=0){const k=Q.camera.shake*(1-.72*this.rise);this.y.v+=y*k*1.5;this.p.v+=p*k*3.2;this.r.v+=r*k*2.4;this.z.v+=z*k;}
  trauma(x){this.tr=Math.min(1,this.tr+x*Q.camera.shake*(1-.6*this.rise));}
  blast(P,s){const d=this.c.position.distanceTo(P);const k=s/(1+d*d/9000);this.trauma(k*.5);this.kick(-k*5,k*.12*(Math.random()-.5),k*.1*(Math.random()-.5));}
  look(inp){const k=mix(1,.62,this.rise)*(this.slow||1);this.yaw=wrap(this.yaw-inp.lx*k);const was=this.pitch;this.pitch=cl(this.pitch-inp.ly*k*mix(1,.8,this.rise),-.66,.40);if(this.leash&&this.pitch>was&&this.reach(this.pitch,cl(this.rise,0,1),this.g)>this.leash)this.pitch=was;}
  tilt(p,e){return mix(p*.92,-(Q.camera.riseTilt*D)+(p+.2)*.32,ss(0,1,e));}
  rig(R,g,p){ // every distance of the camera as one smooth function of the rise. High up, looking up means looking further ahead
    const Qc=Q.camera,e=ss(0,1,R)*.35+R*.65,ahead=mix(-70,Qc.riseAhead,cl((p+.66)/1.06,0,1))*e*e,dist=Math.exp(mix(Math.log(Qc.dist+g.run*9),Math.log(Qc.riseDist),e))*(1+.5*e*e*cl((ahead-170)/400,0,1));
    const D=(this.duel||0)*(1-e);return{e,dist:dist+18*D,side:(Qc.side+15*D)*Math.sqrt(dist/Qc.dist)*(1-ss(.5,1,e)),ht:(Qc.height+7*D)*(1-e)+Qc.midLift*Math.sin(Math.PI*Math.min(1,e)),ahead};}
  reach(p,R,g){ // how far ahead of the giant the mark lies, on level ground
    const q=this.rig(R,g,p),t=this.tilt(p,q.e);if(t>-.02)return 1e4;return q.ahead-Math.cos(t)*q.dist+(25+q.ht-Math.sin(t)*q.dist)/Math.tan(-t);}
  update(dt,g,draw,wheel,hold){ this.g=g;
    const Qc=Q.camera; this.duel=(this.duel||0)+((this.duelT?1:0)-(this.duel||0))*Math.min(1,dt*1.8); this.free=cl(this.free+wheel*.0011,0,1);
    let tgt=Math.max(this.free,draw>.05?mix(.12,1,draw):0); if(this.cap!==undefined&&this.cap<tgt)tgt=this.cap; const r0=cl(this.rise,0,1);
    // rising is a breath in, dropping back is a fall
    const up=tgt>this.rise; const w=up?4.1/Qc.riseTime:3.6/Qc.fallTime; this.riseV+=(w*w*(tgt-this.rise)-2*1.0*w*this.riseV)*dt; this.rise=cl(this.rise+this.riseV*dt,0,1.02);
    const R=cl(this.rise,0,1); this.t+=dt;
    // anchor: the chest, filtered so the walk is felt but not suffered
    const ax=g.pos.x,az=g.pos.z,ay=g.gy+25+g.alt*.72; if(this.first){this.a.set(ax,ay,az);this.first=false;}
    const kx=1-Math.exp(-dt*9),ky=1-Math.exp(-dt*(g.alt>0?7:4.5)); this.a.x+=(ax-this.a.x)*kx;this.a.z+=(az-this.a.z)*kx;this.a.y+=(ay-this.a.y)*ky;
    // whatever you are looking at stays under the mark while the height changes
    if(Math.abs(R-r0)>1e-5){const h0=this.reach(this.pitch,r0,g);if(h0>20&&h0<900){let a=-.66,b=.40;for(let i=0;i<14;i++){const m=(a+b)/2;if(this.reach(m,R,g)<h0)a=m;else b=m;}this.pitch=(a+b)/2;}}
    const {e,dist,side,ht,ahead}=this.rig(R,g,this.pitch);
    const tilt=this.tilt(this.pitch,e); const cp=Math.cos(tilt),sp=Math.sin(tilt),sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
    this.dir.set(sy*cp,sp,cy*cp); 
    const shake=this.tr*this.tr; this.tr=Math.max(0,this.tr-dt*1.25); const n=(a,b)=>Math.sin(this.t*a+b)*Math.sin(this.t*a*.73+b*2.1); 
    for(const s of[this.y,this.p,this.r,this.z])s.step(dt);
    const P=this.c.position; const d2=dist+this.z.x;
    P.set(this.a.x+sy*ahead-this.dir.x*d2-cy*side,this.a.y+ht-this.dir.y*d2+this.y.x+shake*n(47,1)*2.4,this.a.z+cy*ahead-this.dir.z*d2+sy*side);
    // stay out of the snow
    const lo=hAt(P.x,P.z)+5; if(P.y<lo)P.y=lo;
    const target=(this.bank=this.bank+((-g.yawV*g.spd*.0011)-this.bank)*Math.min(1,dt*3)); 
    this.fov.t=mix(Qc.fov+g.run*7*Math.min(1,g.spd/35),Qc.riseFov,e);this.fov.step(dt); const f=cl(this.fov.x,20,95); if(Math.abs(this.c.fov-f)>.01){this.c.fov=f;}
    const up2=new T.Vector3(0,1,0); const m=new T.Matrix4().lookAt(P,new T.Vector3().copy(P).add(this.dir),up2); this.c.quaternion.setFromRotationMatrix(m);
    const q=new T.Quaternion().setFromEuler(new T.Euler(this.p.x+shake*n(53,3)*.02,shake*n(41,5)*.02,this.r.x+this.bank+shake*n(37,7)*.025)); this.c.quaternion.multiply(q);
    // the title is seen from among the soldiers; the first touch lifts you up to the shoulder
    if(this.playing)this.intro=Math.max(0,this.intro-dt/1.5);
    if(this.intro>0){const k=ss(0,1,this.intro),s2=Math.sin(this.t*.12)*3,rx=-cy,rz=sy;const lx=this.a.x-sy*55+rx*(18+s2),lz=this.a.z-cy*55+rz*(18+s2);const L=new T.Vector3(lx,hAt(lx,lz)+3.1,lz),at=new T.Vector3(this.a.x+rx*19+sy*20,g.gy+25,this.a.z+rz*19+cy*20);const qq=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(L,at,up2));const arc=Math.sin(k*Math.PI)*6;P.lerp(L,k);P.y+=arc;this.c.quaternion.slerp(qq,k);this.c.fov=mix(this.c.fov,64,k);}
    this.c.near=mix(this.intro>0?.6:2,40,e);this.c.far=mix(5200,6500,e);this.c.updateProjectionMatrix();this.c.updateMatrixWorld(true);
    // where the giant is looking: first ground hit along the undisturbed view
    let hit=null;const o=P,dv=this.dir; let t=dist*.6,prev=t; for(;t<1500;t+=6+t*.012){const y=o.y+dv.y*t;if(y<hAt(o.x+dv.x*t,o.z+dv.z*t)){let a=prev,b=t;for(let i=0;i<8;i++){const m=(a+b)/2;if(o.y+dv.y*m<hAt(o.x+dv.x*m,o.z+dv.z*m))b=m;else a=m;}t=b;hit=1;break;}prev=t;}
    if(!hit)t=1000; this.aim.copy(o).addScaledVector(dv,t); this.aimHit=!!hit; this.aimT=t;
  }
}
