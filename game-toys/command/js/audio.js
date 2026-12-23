// The mix. Far things are late and dull, near things are loud and sharp, and the lance takes the air out of everything.
import {U} from './shade.js';
const {min,max,abs,random,hypot,exp,floor}=Math,cl=(x,a,b)=>x<a?a:x>b?b:x,rr=(a,b)=>a+(b-a)*random(),mix=(a,b,t)=>a+(b-a)*t;
const N={step:4,stomp:2,gun:3,boom:4,far:4,rifle:4,foe:3,tank:2,clang:4,clunk:2,clat:3,erupt:3,cheer:3};
const ONE=['skid','launch','inhale','burn','hush','tower','horn','hornend','ready','down','ignite','stab'],LOOP=['wind','bed','engine','servo','mus_a','mus_b','mus_c'];
export const MIX={master:.50,step:.95,gun:.55,boom:.50,rifle:.15,horn:.80,music:.30,bed:.20,wind:.12,engine:.085,servo:.07,cheer:.5,erupt:1.1};
const ROOT=[0,0,-4,-4,3,3,-2,-5],BAR=3;
export class Snd{
  constructor(){this.b={};this.on=false;this.last={};this.cnt={};this.cam=null;this.g=null;this.rise=0;this.heat=0;this.adv=0;}
  async start(){ if(this.ctx){this.ctx.resume();return;} const C=this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    const lim=C.createDynamicsCompressor();lim.threshold.value=-7;lim.ratio.value=14;lim.knee.value=5;lim.attack.value=.002;lim.release.value=.16;const m=this.master=C.createGain();m.gain.value=MIX.master;m.connect(lim);lim.connect(C.destination);this.out=lim;
    const bus=()=>{const g=C.createGain();g.connect(m);return g;};this.self=bus();this.duck=bus();this.world=C.createBiquadFilter();this.world.type='lowpass';this.world.frequency.value=18000;this.world.Q.value=.3;this.world.connect(this.duck);this.mus=bus();this.mus.gain.value=0;
    const names=[...ONE,...LOOP];for(const k in N)for(let i=0;i<N[k];i++)names.push(k+i);
    await Promise.all(names.map(async n=>{try{const a=await (await fetch(`assets/snd/${n}.mp3`)).arrayBuffer();this.b[n]=await C.decodeAudioData(a);}catch(e){console.warn('sound',n,e);}}));
    const loop=(n,to,g)=>{if(!this.b[n])return null;const s=C.createBufferSource(),v=C.createGain(),f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=20000;s.buffer=this.b[n];s.loop=true;const L=n.startsWith('mus')?24:n==='wind'?9:n==='bed'?14:n==='engine'?4:2;s.loopStart=.15;s.loopEnd=.15+L;v.gain.value=g;s.connect(f);f.connect(v);v.connect(to);return{s,v,f};};
    this.L={wind:loop('wind',this.self,0),bed:loop('bed',this.world,0),engine:loop('engine',this.self,0),servo:loop('servo',this.self,0),a:loop('mus_a',this.mus,.8),b:loop('mus_b',this.mus,0),c:loop('mus_c',this.mus,0)}; const t=C.currentTime+.08;this.t0=t;for(const k in this.L)if(this.L[k])this.L[k].s.start(t,.15); this.mus.gain.setTargetAtTime(MIX.music,t,2.5);this.on=true; }
  wake(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});}
  play(n,g=1,o={}){ if(!this.on||g<.004)return null;const b=this.b[n];if(!b)return null;const C=this.ctx,t=C.currentTime+(o.delay||0),s=C.createBufferSource();s.buffer=b;s.playbackRate.value=o.rate||1;const v=C.createGain();v.gain.value=g;let x=s;if(o.lp&&o.lp<15000){const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;f.Q.value=.4;x.connect(f);x=f;}x.connect(v);x=v;if(o.pan&&C.createStereoPanner){const p=C.createStereoPanner();p.pan.value=cl(o.pan,-1,1);x.connect(p);x=p;}x.connect(o.bus||this.world);s.start(t);return{s,v}; }
  // where is it, seen from an ear halfway between the camera and the giant
  pos(x,y,z){ const c=this.cam,g=this.g;if(!c)return{d:50,pan:0};const p=c.position,k=.55,ex=mix(p.x,g.pos.x,k),ey=mix(p.y,g.gy+30,k),ez=mix(p.z,g.pos.z,k);const dx=x-ex,dy=y-ey,dz=z-ez,d=hypot(dx,dy,dz),e=c.matrixWorld.elements;return{d,pan:cl((dx*e[0]+dy*e[1]+dz*e[2])/(d+25),-1,1)*.8}; }
  ok(k,gap,n=99){const t=this.ctx?this.ctx.currentTime:0;if(t-(this.last[k]||-9)<gap)return false;this.last[k]=t;return true;}
  v(k){return k+floor(random()*N[k]);}
  at(k,x,y,z,g,ref=60,o={}){ if(!this.on)return;const q=this.pos(x,y,z),a=g*ref*ref/(ref*ref+q.d*q.d);return this.play(this.v(k),a,Object.assign({pan:q.pan,lp:mix(16000,700,cl(q.d/650,0,1)**.6),rate:rr(.92,1.08),delay:min(.9,q.d/600)},o)); }
  step(x,y,z,k,run,s){ if(!this.on)return;const g=MIX.step*mix(.62,1.05,cl(k-.5,0,1));this.play(this.v('step'),g*mix(1,.5,this.rise),{bus:this.self,rate:rr(.93,1.03)*(1-.07*(k-.8)),pan:s*.12,lp:mix(16000,1600,this.rise)});
    const bar=floor(((this.ctx.currentTime-this.t0)%24)/BAR),semi=ROOT[(bar+8)%8];this.play('stab',(.16+.34*run)*mix(1,.7,this.rise),{bus:this.self,rate:2**(semi/12)}); }
  stomp(x,y,z,p,c){this.play(this.v('stomp'),min(1.25,1.0*p),{bus:this.self,rate:p>1?.86:1});if(c>3)this.play(this.v('clat'),.4,{bus:this.self,delay:.06});this.heat+=.25;}
  gun(){this.play(this.v('gun'),MIX.gun,{bus:this.self,rate:rr(.95,1.05),pan:.18});this.heat+=.04;}
  boom(x,y,z,s=1){ if(!this.ok('boom',.03))return;const q=this.pos(x,y,z);const near=exp(-q.d/170);this.at('boom',x,y,z,MIX.boom*min(1.4,.5+.4*s)*1.2,75,{rate:rr(.85,1.12)/(1+.12*(s-1)),delay:q.d/620});if(q.d>120&&this.ok('far',.07))this.play(this.v('far'),.42*(1-near)*min(1,s*.6)*200/(200+q.d),{pan:q.pan,rate:rr(.85,1.15),delay:q.d/560});this.heat+=.02; }
  rifle(x,y,z,s){ if(!this.ok('r'+s,.035))return;const q=this.pos(x,y,z);if(q.d>260)return;this.at(s?'foe':'rifle',x,y,z,MIX.rifle*rr(.6,1.1),70,{delay:q.d/700}); }
  tank(x,y,z,s,k=1){ if(!this.ok('tank',.06))return;this.at('tank',x,y,z,.55*k,80,{rate:rr(.9,1.1)*(s?.84:1)}); }
  clang(x,y,z,d){ if(this.ok('clang',.09))this.at('clang',x,y,z,min(.8,.22+d*.06),70,{delay:0}); }
  crunch(x,y,z,c){this.play(this.v('clat'),min(.6,.25+c*.05),{bus:this.self,rate:rr(.8,1.1)});}
  clatter(x,y,z,s){ if(s&&this.ok('clat',.07))this.at('clat',x,y,z,.28,50); }
  clunk(i){this.play('clunk'+(i%2),.62,{bus:this.self});}
  skid(){this.play('skid',.6,{bus:this.self});} launch(){this.play('launch',.95,{bus:this.self});}
  ready(){this.play('ready',.34,{bus:this.self});} down(){this.play('down',.9,{bus:this.self});} ignite(){this.play('ignite',.95,{bus:this.self});}
  inhale(d){ if(!this.on)return;this.play('inhale',.85,{bus:this.self});const t=this.ctx.currentTime;for(const b of[this.duck.gain,this.mus.gain]){b.cancelScheduledValues(t);b.setTargetAtTime(b===this.mus.gain?.05:.12,t,d*.4);} }
  burn(d){ if(!this.on)return;this.bn=this.play('burn',1.0,{bus:this.self});this.heat+=.5; }
  hush(d){ if(!this.on)return;const t=this.ctx.currentTime;if(this.bn){this.bn.v.gain.setTargetAtTime(0,t,.035);this.bn=null;}this.play('hush',.75,{bus:this.self});this.duck.gain.cancelScheduledValues(t);this.duck.gain.setTargetAtTime(.02,t,.02);this.duck.gain.setTargetAtTime(1,t+d,.03);this.mus.gain.cancelScheduledValues(t);this.mus.gain.setTargetAtTime(0,t,.05);this.mus.gain.setTargetAtTime(MIX.music,t+d+1.2,.9); }
  erupt(x,y,z,i,n){ if(!this.on||!(i<2||this.ok('er',.075)))return;const q=this.pos(x,y,z);this.at('erupt',x,y,z,MIX.erupt*(i===0?1.15:.75),230,{delay:min(.25,q.d/1500),rate:rr(.86,1.08)*(i===0?.84:1),lp:9000});this.heat+=.2; }
  tower(x,y,z){this.at('tower',x,y,z,1.1,300,{delay:.05,rate:1,v:0});this.play('tower',.8*220/(220+this.pos(x,y,z).d),{rate:.95});this.play(this.v('erupt'),.8,{delay:.1,rate:.8});}
  cheer(g=1){ if(this.on&&this.ok('cheer',1.3))this.play(this.v('cheer'),MIX.cheer*g,{rate:rr(.94,1.05),delay:rr(0,.15),lp:mix(12000,3000,this.rise)});this.adv=min(1.4,this.adv+.6*g); }
  horn(on,rise){ if(!this.on)return;const t=this.ctx.currentTime;if(on){this.hn=this.play('horn',MIX.horn,{bus:this.self,rate:mix(1,.8909,rise>.6?0:0)});this.hs=t;}else if(this.hn){this.hn.v.gain.setTargetAtTime(0,t,.07);this.play('hornend',MIX.horn*.62*min(1,(t-this.hs)*2.5),{bus:this.self});this.hn=null;} }
  roar(x,y,z){ if(!this.on)return;const q=this.pos(x,y,z);this.play('horn',.8,{rate:.63,pan:q.pan,lp:900,delay:.2});this.play('down',.5,{rate:.7,pan:q.pan,delay:.5}); }
  victory(){this.adv=2.5;this.heat=1;this.play('horn',.7,{bus:this.self,rate:1.3348,delay:.3});this.play('horn',.5,{bus:this.self,delay:1.7});}
  update(dt,o){ if(!this.on)return;const C=this.ctx,t=C.currentTime,L=this.L,s=(p,v,k=.12)=>p.setTargetAtTime(v,t,k);this.rise=o.rise;this.heat=max(0,min(1.5,this.heat-dt*.16));this.adv=max(0,this.adv-dt*.085);
    s(this.world.frequency,mix(18000,1500,o.rise**.7));s(L.wind.v.gain,MIX.wind*(1+1.9*o.rise+.4*o.run));s(L.bed.v.gain,MIX.bed*(1+.35*o.rise));const sp=min(1,o.spd/30);s(L.engine.v.gain,MIX.engine*(1+1.4*sp+.8*o.busy)*mix(1,.35,o.rise));s(L.engine.s.playbackRate,.86+.42*sp+.25*o.busy);const tv=min(1,abs(o.turn)*.9+o.draw*.7);s(L.servo.v.gain,MIX.servo*tv*mix(1,.3,o.rise),.05);s(L.servo.s.playbackRate,.72+.6*tv,.05);
    s(L.a.v.gain,.85,.5);s(L.b.v.gain,cl(.12+this.heat*.75+o.run*.4,0,1),.7);s(L.c.v.gain,cl(this.adv*.75,0,.95),.8); }
}
