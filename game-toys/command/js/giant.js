// The machine. Feet are planted in the world and everything above them has to deal with it.
import * as T from '../lib/three.module.js';
import {TUNE as Q} from './tune.js';
import {hAt,nAt} from './world.js';
const {sin,cos,abs,min,max,PI,atan2,sqrt,hypot,exp}=Math; const D=PI/180;
const cl=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
export const wrap=a=>{a=(a+PI)%(2*PI);if(a<0)a+=2*PI;return a-PI;};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export class Spring{constructor(w,z,x=0){this.w=w;this.z=z;this.x=x;this.v=0;this.t=x;}
  step(dt){const n=dt>.012?2:1,h=dt/n;for(let i=0;i<n;i++){this.v+=(this.w*this.w*(this.t-this.x)-2*this.z*this.w*this.v)*h;this.x+=this.v*h;}return this.x;}}
const L1=9.2,L2=8.95,LM=L1+L2-.12;
const v1=V(),v2=V(),v3=V(),v4=V(),v5=V(),m1=new T.Matrix4(),q1=new T.Quaternion(),q2=new T.Quaternion(),e1=new T.Euler();
function basis(obj,o,down,fwd){ // place a limb: its -Y runs along `down`, its +Z leans toward fwd
  const y=v3.copy(down).negate().normalize(),z=v4.copy(fwd).addScaledVector(y,-fwd.dot(y)).normalize(),x=v5.crossVectors(y,z);
  m1.makeBasis(x,y,z);obj.quaternion.setFromRotationMatrix(m1);obj.position.copy(o);}
export class Giant{
  constructor(rig,mk,o={}){ // rig: parsed giant.bin ; mk(partGeometry,name)->mesh
    this.o=o;this.g=new T.Group();this.p={};const R=rig.parts;
    const par={torso:'pelvis',head:'torso',padL:'torso',padR:'torso',armL:'torso',armR:'torso',foreL:'armL',foreR:'armR',barrelR:'foreR',hand:'foreL',index:'hand',lance:'torso',lanceB:'lance',finL:'lance',finR:'lance',turret:'padR'};
    for(const n in R){const ob=new T.Group();ob.name=n;const m=mk(R[n].geo,n);ob.add(m);this.p[n]=ob;ob.userData.rest=V(...R[n].pivot);}
    for(const n in par)if(!this.p[n]){const ob=new T.Group();ob.name=n;this.p[n]=ob;} // the other giant has fewer parts
    for(const n in par)if(!R[n]){(this.p[par[n]]).add(this.p[n]);this.p[n].userData.p0=new T.Vector3();}
    for(const n in R){const b=par[n];if(b&&this.p[b]){this.p[b].add(this.p[n]);this.p[n].position.copy(R[n].pivotV).sub(R[b].pivotV);}else this.g.add(this.p[n]);this.p[n].userData.p0=this.p[n].position.clone();}
    this.pos=V(o.x||0,0,o.z||0);this.yaw=o.yaw||0;this.vel=V();this.spd=0;this.yawV=0;this.run=0;
    this.aimYaw=this.yaw;this.aimPitch=0;this.aim=V();
    this.torsoYaw=this.yaw;this.torsoV=0;this.headYaw=this.yaw;this.headPitch=0;
    this.hip=new Spring(Q.body.spring,Q.body.damp,20);this.lean=new Spring(7,.55);this.roll=new Spring(6.5,.6);this.sway=new Spring(7,.8);this.twist=new Spring(8,.7);
    this.tp=new Spring(9,.45);this.tr=new Spring(8,.45);this.tk=new Spring(13,.42); // torso pitch, roll, kick
    this.swL=new Spring(6,.4);this.swR=new Spring(6,.4);this.ankleLift=0;
    this.armAim=0;this.point=0;this.draw=0;this.kick=[0,0];this.barrel=0;this.lanceKick=new Spring(9,.35);this.slide=0;
    this.last=1;this.dwell=0;this.air=0;this.vy=0;this.alt=0;this.act=null;this.actT=0;this.skid=0;this.stepN=0;this.hold=0;
    this.feet=[1,-1].map(s=>({s,p:V(),yaw:this.yaw,sw:false,t:0,dur:1,from:V(),to:V(),fy:0,lift:0,roll:0,n:V(0,1,0),slide:0}));
    this.ev={step(){},stomp(){},land(){},launch(){},skid(){},clunk(){}};
    this.reset(o.x||0,o.z||0,o.yaw||0);
  }
  reset(x,z,yaw){this.pos.set(x,hAt(x,z),z);this.yaw=this.torsoYaw=this.headYaw=this.aimYaw=yaw;this.vel.set(0,0,0);this.spd=0;this.act=null;this.alt=0;this.vy=0;this.hip.x=20;this.hip.v=0;
    for(const f of this.feet){this.rest(f,f.p);f.yaw=yaw;f.sw=false;}this.gy=this.pos.y;}
  rest(f,out,x=this.pos.x,z=this.pos.z,yaw=this.yaw,w=Q.walk.stance){out.set(x+cos(yaw)*f.s*w,0,z-sin(yaw)*f.s*w);out.y=hAt(out.x,out.z);return out;}
  busy(){return this.act!==null;}
  update(dt,inp){
    const q=Q.walk,r=Q.run; this.time=(this.time||0)+dt;
    let mx=inp.mx,my=inp.my,m=min(1,hypot(mx,my));
    const act=this.act; if(act)this.actT+=dt;
    // ---- where does the player want to go
    let want=0,dir=this.yaw,back=false;
    if(m>.08){dir=this.aimYaw+atan2(-mx,my);const rel=wrap(dir-this.torsoYaw);if(abs(rel)>112*D&&!(this.run>.3)){back=true;dir=wrap(dir+PI);}want=m*(back?-q.backSpeed:q.speed);}
    const wantRun=inp.run&&m>.5&&!back&&!act&&this.draw<.3;
    this.run+=cl((wantRun?1:0)-this.run,-dt*1.8,dt*1.1); if(want>0)want=mix(want,r.speed*m,this.run);
    if(this.draw>.2||inp.firing)want*=1; if(this.burning)want*=.25;
    // ---- turning is work
    let yt=m>.08?dir:this.yaw; const tw=wrap(this.torsoYaw-this.yaw);
    if(m<=.08&&(abs(tw)>58*D||(this.turning&&abs(tw)>10*D))){yt=this.torsoYaw;this.turning=true;}else this.turning=false;
    let dy=wrap(yt-this.yaw); const maxT=mix(q.turn,r.turn,this.run)*D*(this.alt>0?.35:1)*(m<=.08?.8:1);
    const vt=cl(dy*3.2,-maxT,maxT); this.yawV+=cl(vt-this.yawV,-dt*3.4,dt*3.4); if(abs(dy)<.002&&abs(this.yawV)<.02)this.yawV=0; this.yaw=wrap(this.yaw+this.yawV*dt);
    // ---- speed
    const face=max(0,cos(dy)); want*=mix(.18,1,face*face);
    let acc=0;
    if(act==='stomp')want*=.15; if(act==='land')want*=this.actT<.25?.1:.55; if(act==='crouch')want=this.spd;
    if(this.alt<=0){
      const up=abs(want)>abs(this.spd)&&want*this.spd>=0; const a=up?mix(q.accel*(2.1-1.1*min(1,abs(this.spd)/11)),r.accel,ss(.2,1,this.run)*ss(12,20,this.spd)):q.brake;
      const old=this.spd; 
      if(this.spd>24&&want<this.spd*.45&&!act&&this.skid<=0){this.skid=.01;this.ev.skid(this,0);}
      if(this.skid>0){this.skid+=dt;this.spd-=r.skid*dt;if(this.spd<7||want>this.spd*.8){this.skid=0;}}
      else this.spd+=cl(want-this.spd,-a*dt,a*dt);
      acc=(this.spd-old)/max(dt,1e-4);
    }
    // the body surges and hesitates inside every step
    let pulse=1; const sf=this.feet.find(f=>f.sw); if(sf&&!act&&this.skid<=0)pulse=1+q.pulse*sin((sf.t-.18)*PI*1.6)*min(1,abs(this.spd)/8);
    const fx=sin(this.yaw),fz=cos(this.yaw);
    this.vel.set(fx*this.spd*pulse,0,fz*this.spd*pulse); if(this.push){this.vel.x+=this.push.x;this.vel.z+=this.push.z;this.push.multiplyScalar(exp(-dt*3.5));}
    this.pos.x=cl(this.pos.x+this.vel.x*dt,-420,420);this.pos.z=cl(this.pos.z+this.vel.z*dt,-850,900);
    // ---- special moves
    if(inp.stomp&&!act&&!this.burning){ if(this.spd>Q.leap.minSpeed){this.act='crouch';this.actT=0;} else {this.act='stomp';this.actT=0;this.stompFoot=this.feet[this.last?0:1];this.stompFoot.sw=false;this.stomped=false;} }
    if(this.act==='crouch'){this.hip.t=14.5;if(this.actT>Q.leap.crouch){this.act='leap';this.actT=0;this.vy=Q.leap.up;this.alt=.01;this.spd*=Q.leap.push;this.lx=this.spd;this.ev.launch(this);}}
    if(this.act==='leap'){this.vy-=Q.leap.gravity*dt;this.alt+=this.vy*dt;
      if(this.alt<=0&&this.vy<0){this.alt=0;this.act='land';this.actT=0;this.hip.v=-46;this.spd*=.32;this.tp.v+=2.6;this.ev.land(this,this.pos);for(const f of this.feet){f.sw=false;}}}
    if(this.act==='land'&&this.actT>Q.leap.recover)this.act=null;
    this.gait(dt,m,want);
    // ---- hips
    const A=this.feet[0],B=this.feet[1]; const gyt=this.alt>0?hAt(this.pos.x,this.pos.z):(A.sw?B.p.y:B.sw?A.p.y:(A.p.y+B.p.y)/2)*.6+hAt(this.pos.x,this.pos.z)*.4;
    this.gy+=(gyt-this.gy)*min(1,dt*7);
    if(this.act!=='crouch'){ let h=20.15-this.run*1.1-ss(0,1,this.draw)*1.1-(this.burning?1.2:0);
      for(const f of this.feet)if(!f.sw&&this.alt<=0){const ahead=(f.p.x-this.pos.x)*fx+(f.p.z-this.pos.z)*fz;const dx=f.p.x-this.pos.x-cos(this.yaw)*4.7*f.s,dz=f.p.z-this.pos.z+sin(this.yaw)*4.7*f.s;const d2=dx*dx+dz*dz;const reach=sqrt(max(30,LM*LM-d2*(ahead>0?1:.45)))+2.75+(f.p.y-this.gy);h=min(h,reach);}
      if(this.skid>0)h-=2.4; if(this.act==='land')h=mix(12.5,h,ss(.12,Q.leap.recover,this.actT)); if(this.act==='leap')h=18.5; this.hip.t=max(11.5,h)+(abs(this.spd)<2?.22*sin(this.time*1.15):0);}
    this.hip.step(dt); this.hip.x=cl(this.hip.x,9.5,21.6);
    const al=cl(acc,-30,30); this.lean.t=(al*Q.body.leanPerAccel*.62+Q.body.leanRun*this.run*min(1,this.spd/r.speed)+(this.skid>0?-13:0)+(this.act==='leap'?mix(12,-9,ss(.2,1.3,this.actT)):0)+(this.act==='stomp'&&this.actT<Q.stomp.wind?-8:0))*D; this.lean.step(dt);
    this.roll.t=(sf?-sf.s*2.6*D*min(1,abs(this.spd)/9+.3):0)-this.yawV*this.spd*.0055; this.roll.step(dt);
    this.sway.t=sf?-sf.s*Q.body.sway:0; this.sway.step(dt);
    const lf=((A.p.x-B.p.x)*fx+(A.p.z-B.p.z)*fz); this.twist.t=cl(-lf*.011,-.2,.2); this.twist.step(dt);
    const P=this.p.pelvis; P.position.set(this.pos.x+cos(this.yaw)*this.sway.x,this.gy+this.hip.x+this.alt+1.0,this.pos.z-sin(this.yaw)*this.sway.x);
    e1.set(this.lean.x*.45,this.yaw+this.twist.x,this.roll.x,'YXZ');P.quaternion.setFromEuler(e1);
    // ---- eyes first, then shoulders; hips come last
    const hd=wrap(this.aimYaw-this.headYaw);this.headYaw=wrap(this.headYaw+cl(hd*14*dt,-Q.body.headTurn*D*dt,Q.body.headTurn*D*dt));
    const td=wrap(this.aimYaw-this.torsoYaw);const tmax=Q.body.torsoTurn*D*(this.burning?Q.lance.aimSlow*1.4:1);const w=Q.body.torsoSpring;this.torsoV+=(w*w*td-2*.72*w*this.torsoV)*dt;this.torsoV=cl(this.torsoV,-tmax,tmax);this.torsoYaw=wrap(this.torsoYaw+this.torsoV*dt);
    let rel=wrap(this.torsoYaw-this.yaw); if(abs(rel)>125*D){rel=cl(rel,-125*D,125*D);this.torsoYaw=wrap(this.yaw+rel);}
    this.tp.t=(abs(this.spd)<2?.010*sin(this.time*1.15-.7):0)+this.lean.x*.55-cl(this.aimPitch,-.5,.35)*.22*(1-this.draw); this.tp.step(dt);this.tr.t=-this.roll.x*.8-this.torsoV*.035;this.tr.step(dt);this.tk.t=0;this.tk.step(dt);
    const t=this.p.torso;e1.set(this.tp.x,rel-this.twist.x+this.tk.x,this.tr.x,'YXZ');t.quaternion.setFromEuler(e1);
    this.headPitch+=(-this.aimPitch-this.headPitch)*min(1,dt*12);
    e1.set(this.headPitch*.85-this.tp.x-this.lean.x*.4,cl(wrap(this.headYaw-this.torsoYaw),-1.5,1.5),0,'YXZ');this.p.head.quaternion.setFromEuler(e1);
    this.arms(dt,inp,sf); this.legs(); this.g.updateMatrixWorld(true);
  }
  gait(dt,m,want){
    const q=Q.walk,r=Q.run,F=this.feet,sp=abs(this.spd); const fx=sin(this.yaw),fz=cos(this.yaw);
    const T0=mix(q.stepTime*(sp<4?.86:1),r.stepTime,ss(.15,.9,this.run*min(1,sp/24)));
    if(this.act==='stomp'){const f=this.stompFoot,W=Q.stomp.wind,S=Q.stomp.slam,t=this.actT;
      if(!f.base){f.base=f.p.clone();}
      const tx=this.pos.x+fx*5.5+cos(this.yaw)*f.s*4.2,tz=this.pos.z+fz*5.5-sin(this.yaw)*f.s*4.2,gy=hAt(tx,tz);
      if(t<W){const k=ss(0,W,t);f.p.set(mix(f.base.x,tx,k),mix(f.base.y,gy+Q.stomp.height,sin(k*PI/2)),mix(f.base.z,tz,k));f.roll=-.25*k;f.sw=true;f.t=.4;}
      else if(t<W+S){const k=(t-W)/S;f.p.y=mix(gy+Q.stomp.height,gy,k*k);f.roll=-.25*(1-k);}
      else{ if(!this.stomped){this.stomped=true;f.p.set(tx,gy,tz);f.roll=0;f.sw=false;f.yaw=this.yaw;this.last=F.indexOf(f);this.hip.v-=30;this.tp.v+=1.9;this.dwell=.25;this.ev.stomp(this,f);} if(t>W+S+Q.stomp.recover){this.act=null;f.base=null;} }
      return;}
    if(this.alt>0){ // tucked legs in the air, reaching out for the ground
      const k=this.actT/(2*Q.leap.up/Q.leap.gravity);for(const f of F){const s=f.s;const a=s>0?mix(9,3,k):mix(-10,2,k);const out=this.rest(f,v1);const lift=mix(3,0,ss(.6,1,k))+(s>0?3.5:1.5)*sin(min(1,k)*PI);
        f.p.x=mix(f.p.x,out.x+fx*a,min(1,dt*9));f.p.z=mix(f.p.z,out.z+fz*a,min(1,dt*9));f.p.y=this.gy+this.alt+lift;f.yaw=this.yaw;f.roll=mix(.5,-.15,ss(.3,.9,k));f.sw=false;}
      return;}
    if(this.act==='land'){for(const f of F){if(this.actT<dt*1.5){f.p.y=hAt(f.p.x,f.p.z);f.roll=0;}}if(this.actT<.3)return;}
    if(this.skid>0){for(const f of F){f.sw=false;const out=this.rest(f,v1);const a=f.s>0?6:-1.5;f.p.x+=(out.x+fx*a-f.p.x)*min(1,dt*10);f.p.z+=(out.z+fz*a-f.p.z)*min(1,dt*10);f.p.y=hAt(f.p.x,f.p.z);f.roll=-.06;f.yaw=this.yaw;}this.ev.skid(this,this.skid);return;}
    let sw=F.find(f=>f.sw);
    if(!sw){ this.dwell-=dt;
      if(this.dwell<=0||(sp<2&&m>.15&&this.dwell<.2)){ const f=F[1-this.last]; const lead=this.spd*T0*.5; const e=this.rest(f,v1);e.x+=fx*lead;e.z+=fz*lead; const other=F[this.last];
        const err=hypot(e.x-f.p.x,e.z-f.p.z),ey=abs(wrap(this.yaw-f.yaw)),eo=abs(wrap(this.yaw-other.yaw));
        if(sp>1.2||m>.15&&abs(want)>1||err>2.2||ey>14*D||eo>14*D){ f.sw=true;f.t=0;f.from.copy(f.p);f.fy=f.yaw;f.dur=T0*(sp<4?.80:1);f.lift=mix(q.lift*mix(.8,1,min(1,sp/12)),r.lift,this.run);f.r0=f.roll;sw=f; } } }
    if(sw){ const f=sw;f.t+=dt/f.dur; const left=max(0,1-f.t)*f.dur; const cy=mix(q.dwell,0.0,this.run);
      if(f.t<.82){const yl=this.yaw+this.yawV*left; const lead=cl(this.spd*(f.dur+cy)*.5,-8,11.5); this.rest(f,f.to,this.pos.x+fx*this.spd*left,this.pos.z+fz*this.spd*left,yl);f.to.x+=sin(yl)*lead;f.to.z+=cos(yl)*lead;f.to.y=hAt(f.to.x,f.to.z);f.ty=yl;}
      const t=min(1,f.t),s=ss(.03,.97,t); const up=t<.5?sin(t/.5*PI/2):1-Math.pow((t-.5)/.5,2.3);
      f.p.lerpVectors(f.from,f.to,s);f.p.y+=f.lift*up; f.yaw=f.fy+wrap(f.ty-f.fy)*s;
      const go=Math.sign(this.spd||1); f.roll=t<.3?mix(f.r0,.62*go,ss(0,.3,t)):mix(.62*go,-.16*go,ss(.3,.8,t))*(t>.92?(1-t)/.08:1);
      if(f.t>=1){f.sw=false;f.p.copy(f.to);f.yaw=f.ty;f.roll=0;this.last=F.indexOf(f);this.dwell=cy; const k=cl(.55+sp/q.speed*.35+this.run*.55,.4,1.6);
        this.hip.v-=Q.body.drop*k;this.tp.v+=.36*k;this.tr.v+=f.s*.22*k;this.stepN++;this.ev.step(this,f,k);} }
  }
  legs(){
    const P=this.p.pelvis; P.updateMatrixWorld(true); const fw=v2.set(sin(this.yaw),0,cos(this.yaw)).clone();
    for(const f of this.feet){ const S=f.s>0?'L':'R'; const H=V(4.7*f.s,-.8,0).applyMatrix4(P.matrixWorld);
      nAt(f.p.x,f.p.z,f.n); const ff=V(sin(f.yaw),0,cos(f.yaw)); let roll=f.sw||this.alt>0||this.act==='stomp'&&f===this.stompFoot?f.roll:0; const A=V();
      const ank=(ro)=>{ // rolling over the toes lifts the ankle
        const c=cos(ro),s=sin(ro),px=ro>0?3.6:-3.4; const y=2.7*c+px*s, z=px-px*c+2.7*s; A.copy(f.p).addScaledVector(ff,z);A.y+=y;return A;};
      ank(roll); if(!f.sw&&this.alt<=0){ let lo=0,hi=1.0; if(A.distanceTo(H)>LM){for(let i=0;i<7;i++){const mid=(lo+hi)/2;ank(mid);if(A.distanceTo(H)>LM)lo=mid;else hi=mid;}roll=hi;ank(roll);} f.roll=roll; }
      const d=v1.subVectors(A,H);let L=d.length(); if(L>LM){A.copy(H).addScaledVector(d,LM/L);L=LM;} d.normalize();
      const bend=ff.clone().multiplyScalar(.6).add(fw).addScaledVector(v3.set(cos(this.yaw),0,-sin(this.yaw)),f.s*.22); bend.addScaledVector(d,-bend.dot(d)).normalize();
      const a=(L1*L1-L2*L2+L*L)/(2*L),h=sqrt(max(0,L1*L1-a*a)); const K=H.clone().addScaledVector(d,a).addScaledVector(bend,h);
      basis(this.p['thigh'+S],H,v1.subVectors(K,H),bend);basis(this.p['shin'+S],K,v1.subVectors(A,K),bend);
      const ft=this.p['foot'+S]; q1.setFromUnitVectors(v3.set(0,1,0),f.sw||this.alt>0?v4.set(0,1,0):f.n);e1.set(roll,f.yaw,0,'YXZ');ft.quaternion.setFromEuler(e1).premultiply(q1);ft.position.copy(A);
    }
  }
  arms(dt,inp,sf){
    const p=this.p; const aimT=inp.firing?1:(this.gunHeat>0?1:.0); this.gunHeat=max(0,(this.gunHeat||0)-dt); this.armAim+=(aimT-this.armAim)*min(1,dt*(aimT>this.armAim?16:3));
    this.point+=((inp.horn?1:0)-this.point)*min(1,dt*(inp.horn?9:4));
    const st=this.feet[0].p,sr=this.feet[1].p,fx=sin(this.yaw),fz=cos(this.yaw); const lf=cl(((st.x-sr.x)*fx+(st.z-sr.z)*fz)/16,-1,1);
    this.swL.t=-lf*.34-this.lean.x*.6+(this.act==='leap'?-.7:0);this.swR.t=lf*.30-this.lean.x*.5+(this.act==='leap'?-.5:0);this.swL.step(dt);this.swR.step(dt);
    // right arm: cannon follows the aim point
    const R=p.armR,FR=p.foreR; const T=p.torso; T.updateMatrixWorld(true);
    const rest=-.12+this.swR.x, up=mix(rest,-.55,this.armAim); e1.set(up,0,-.07,'YXZ');R.quaternion.setFromEuler(e1);
    e1.set(-.42+min(0,this.swR.x)*.5,0,0);q1.setFromEuler(e1);
    if(this.armAim>.01){R.updateMatrixWorld(true);const el=v1.setFromMatrixPosition(FR.matrixWorld);const d=v2.subVectors(this.aim,el).normalize();
      R.getWorldQuaternion(q2).invert();d.applyQuaternion(q2); // direction in upper-arm space; forearm points along -Y
      const z=v3.set(0,.8,.6);const y=v4.copy(d).negate();const x=v5.crossVectors(y,z).normalize();z.crossVectors(x,y);m1.makeBasis(x,y,z);q2.setFromRotationMatrix(m1);q1.slerp(q2,ss(0,1,this.armAim));}
    FR.quaternion.copy(q1); this.barrel*=exp(-dt*11); p.barrelR.position.copy(p.barrelR.userData.p0);p.barrelR.position.y+=this.barrel*3.4;
    if(this.pose){const P=this.pose,w=P.w;e1.set(P.a[0],P.a[1],P.a[2],'YXZ');q2.setFromEuler(e1);R.quaternion.slerp(q2,w);e1.set(P.f,0,0);q2.setFromEuler(e1);FR.quaternion.slerp(q2,w);e1.set(P.a[0]*.4,0,0);q2.setFromEuler(e1);p.padR.quaternion.slerp(q2,w);}
    else{e1.set(up*.45,0,-.02);p.padR.quaternion.setFromEuler(e1);}
    // left arm: a general points
    const lw=this.point,L=p.armL,FL=p.foreL; const relPitch=-this.aimPitch-this.tp.x-this.lean.x*.45;
    e1.set(mix(-.08+this.swL.x,-1.46+relPitch,ss(0,1,lw)),mix(0,-.10,lw),mix(.09,.05,lw),'YXZ');L.quaternion.setFromEuler(e1);
    e1.set(mix(-.50+min(0,this.swL.x)*.6,-.07,ss(0,1,lw)),0,0);FL.quaternion.setFromEuler(e1); e1.set(mix(-.08+this.swL.x,-1.0,lw)*.45,0,.02);p.padL.quaternion.setFromEuler(e1);
    e1.set(0,mix(0,1.2,lw),0);p.hand.quaternion.setFromEuler(e1);e1.set(mix(0,0,lw),0,mix(-1.15,0,ss(.2,.8,lw)));p.index.quaternion.setFromEuler(e1);
    // the lance swings over the right shoulder
    const LQ=Q.lance; const dT=inp.draw>.12?1:0; const o=this.draw; this.draw=cl(this.draw+(dT?dt/LQ.draw:-dt/(LQ.draw*1.35)),0,1);
    if(this.burning)this.draw=1; if((o<.02&&this.draw>=.02&&dT)||(o<.93&&this.draw>=.93))this.ev.clunk(this,o<.1?0:1);
    const s=this.draw,sw=s<.72?ss(0,.72,s)*1.035:1.035-.035*ss(.72,.9,s); this.lanceKick.t=0;this.lanceKick.step(dt); const N=p.lance;
    const targ=PI/2+relPitch+this.lancePitch(); N.position.copy(N.userData.p0);N.position.y+=3.3*ss(0,.5,s);N.position.z+=1.5*ss(0,.6,s)-this.lanceKick.x*2.2; 
    e1.set(mix(-.03,targ,sw),mix(0,this.lanceYaw(),ss(.6,1,s)),0,'YXZ');N.quaternion.setFromEuler(e1);
    this.slide=ss(.70,.95,s);p.lanceB.position.copy(p.lanceB.userData.p0);p.lanceB.position.y+=this.slide*9.5-9.5*.0;
    const fo=ss(.75,1,s)*.95;e1.set(0,0,-fo);p.finL.quaternion.setFromEuler(e1);e1.set(0,0,fo);p.finR.quaternion.setFromEuler(e1);
    e1.set(0,cl(wrap(this.turYaw-this.torsoYaw||0),-2.4,2.4),0);p.turret.quaternion.setFromEuler(e1);
  }
  lancePitch(){ // exact line from the pivot to the mark
    return this._lp||0;}
  lanceYaw(){return this._ly||0;}
  solveLance(){ const N=this.p.lance;const w=v1.setFromMatrixPosition(N.matrixWorld);const d=v2.subVectors(this.aim,w);const T=this.p.torso;T.getWorldQuaternion(q1).invert();d.applyQuaternion(q1).normalize();
    const pitch=Math.asin(cl(-d.y,-1,1)),yaw=atan2(d.x,d.z); const base=-this.aimPitch-this.tp.x-this.lean.x*.45; this._lp=cl(pitch-base,-.9,.9);this._ly=cl(yaw,-.6,.6); }
  muzzle(out,i=0){return out.set((i?1.25:-1.25)*0,-12,(i?1.25:-1.25)+.2).applyMatrix4(this.p.barrelR.matrixWorld);}
  lanceTip(out){return out.set(0,20.4,0).applyMatrix4(this.p.lanceB.matrixWorld);}
  lampPos(out){return out.set(0,2.7,3.2).applyMatrix4(this.p.head.matrixWorld);}
}
