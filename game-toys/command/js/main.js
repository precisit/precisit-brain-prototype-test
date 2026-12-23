import * as T from '../lib/three.module.js';
import {TUNE as Q} from './tune.js';
import {U,setDawn} from './shade.js';
import * as Wd from './world.js';
import {Pipe} from './pipe.js';
import {Giant} from './giant.js';
import {Cam} from './camera.js';
import {initInput,poll,inp} from './input.js';
import {loadBin,maker,hullUniforms,Cloak} from './rig.js';
import {FX,loadTex} from './fx.js';
import {Army} from './army.js';
import {Props} from './props.js';
import {Battle} from './battle.js';
import {Snd} from './audio.js';
import {LIGHT} from './shade.js';
import {Boss} from './boss.js';
import {Hud} from './hud.js';
import {hooks} from './input.js';
const par=new URLSearchParams(location.search),manual=par.has('manual');
const cv=document.getElementById('c');
const R=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false,preserveDrawingBuffer:manual});R.setPixelRatio(1);R.shadowMap.enabled=false;R.outputColorSpace=T.LinearSRGBColorSpace;T.ColorManagement.enabled=false;
const world=new T.Scene(),smoke=new T.Scene(),glow=new T.Scene();for(const s of[world,smoke,glow])s.matrixWorldAutoUpdate=true;
const pipe=new Pipe(R),cam=new Cam();
const dt1=(w,h,f,t,l=T.LinearFilter)=>{const x=new T.DataTexture(new Uint8Array(w*h*4).fill(0),w,h);x.needsUpdate=true;return x;};
const G=window.G={U,Q,R,pipe,cam,inp,world,Wd,smokeScene:smoke,glowScene:glow};
const hud=G.hud=new Hud();
async function boot(){
  Wd.buildHeights(); const tx=Wd.makeTextures();Wd.WU.uNoise.value=tx.noise;Wd.WU.uSnow.value=tx.snow;
  const z=dt1(4,4);Wd.WU.uGS.value=z;Wd.WU.uHeat.value=z;const f=dt1(4,4);for(let i=0;i<64;i+=4)f.image.data[i]=255;f.needsUpdate=true;Wd.WU.uFront.value=f;
  const ter=G.ter=Wd.terrain();ter.meshes.forEach(m=>world.add(m));const sky=G.sky=Wd.sky();world.add(sky);
  const rig=await loadBin('assets/giant.bin'); const hu=G.hu=hullUniforms();const g=G.g=new Giant(rig,maker(hu),{x:0,z:420,yaw:Math.PI});world.add(g.g);
  const cl=G.cloak=new Cloak(g);world.add(cl.mesh);
  const [units,tex,foe]=await Promise.all([loadBin('assets/units.bin'),loadTex(R),loadBin('assets/foe.bin')]);
  const fx=G.fx=new FX(R,world,smoke,glow,tex);fx.addChunks(LIGHT,'precision highp float;out vec4 o;void main(){o=vec4(1.);}');
  const props=G.props=new Props(units,world,smoke,glow,fx);const army=G.army=new Army(units,world,glow,fx);const snd=G.snd=new Snd();
  snd.cam=cam.c;snd.g=g;const boss=G.boss=new Boss(foe,world);
  G.b=new Battle({g,cam,fx,army,props,snd,hu,sky,glow,boss,hud});for(const e of['pointerdown','keydown'])addEventListener(e,()=>snd.wake());setInterval(()=>{if(inp.dev==='pad'&&inp.started)snd.wake();},700);hooks.first=()=>{snd.start();hud.go();cam.playing=true;};
  setDawn(.22);initInput(cv);resize();addEventListener('resize',resize);
  tick(1/60);hud.show();if(!manual)requestAnimationFrame(loop);G.ready=true;
}
let scale=1;function resize(){const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2);const px=w*h*dpr*dpr,cap=+par.get('px')||3.4e6;const s=Math.min(dpr,dpr*Math.sqrt(cap/px))*scale;R.setSize(Math.round(w*s),Math.round(h*s),false);pipe.size(Math.round(w*s),Math.round(h*s));cam.c.aspect=w/h;}
// resolution gives way before smoothness does
const LV=[1,.86,.74,.62,.52,.44];let lv=0,buf=[],good=0,ceil=0,ft=16.7,trial=false;
function adapt(ms){ if(ms>250)return; buf.push(ms); if(buf.length<75)return; buf.sort((a,b)=>a-b);const med=buf[37];ft=med;buf=[];
  if(med>19.2&&lv<LV.length-1){ if(trial)ceil=lv+1; lv++;scale=LV[lv];resize();good=0;trial=false; }
  else { trial=false; if(++good>6&&lv>ceil&&med<17.6){lv--;scale=LV[lv];resize();good=0;trial=true;} } }
let last=0;function loop(t){requestAnimationFrame(loop);const ms=t-last,dt=Math.min(.05,ms/1000||.016);last=t;if(document.hidden)return;adapt(ms);tick(dt);if(G.perf)G.perf.push(ms);}
G.adapt=()=>({lv,scale,ft,w:pipe.w,h:pipe.h});
const ivp=new T.Matrix4(),dir=new T.Vector3();let time=0;
function reset(){const b=G.b;b.army.reset();Wd.resetHeights();b.fx.wipe();b.props.reset();G.g.reset(0,405,Math.PI);G.cloak.reset();cam.first=true;cam.yaw=Math.PI;cam.pitch=-.20;const nb=new Battle({g:G.g,cam,fx:b.fx,army:b.army,props:b.props,snd:b.snd,hu:G.hu,sky:G.sky,glow,boss:G.boss,hud});b.beam.removeFromParent();nb.round=b.restart==='win'?b.round+1:0;G.b=nb;G.pass=0;}
G.reset=reset;
function tick(raw){ const g=G.g,b=G.b; if(inp.restart||b.restart){inp.restart=false;reset();return tick(raw);} const dt=raw*b.ts;time+=dt;U.uTime.value=time;
  poll(raw,cam.rise); if(b.lance.s!=='idle'&&b.lance.s!=='silence'){inp.draw=Math.max(inp.draw,.6);} g.aimYaw=cam.yaw;g.aimPitch=cam.pitch*(1-cam.rise)-.25*cam.rise; g.aim.copy(cam.aim); inp.firing=inp.fire&&inp.draw<.2&&!b.lance.arm&&b.lance.s==='idle'; if(b.down){inp.stomp=false;inp.fire=inp.firing=false;}
  cam.look(inp); g.solveLance(); b.update(dt,raw); g.update(dt,inp); inp.stomp=false;
  G.army.update(dt,b.gp); G.cloak.step(dt); G.props.update(dt,cam.c,null); cam.update(raw*(.35+.65*b.ts),g,inp.draw,inp.wheel);inp.wheel=0;
  U.uCam.value.copy(cam.c.position); Wd.WU.uRise.value=cam.rise; U.uFogD.value*=1-.42*Math.min(1,cam.rise); G.army.draw(cam.c,cam.rise); G.fx.update(dt,cam.c); G.snd.update(raw,{rise:cam.rise,spd:Math.abs(g.spd),run:g.run,turn:g.torsoV,draw:g.draw>.02&&g.draw<.98?1:0,busy:b.lance.s!=='idle'?1:0}); hud.draw(raw,b,cam); draw(dt);
}
function draw(dt){ const c=cam.c,b=G.b; if(G.dbg){const D=G.dbg,g=G.g;c.position.set(g.pos.x+D[0],g.gy+D[1],g.pos.z+D[2]);c.fov=D[6]||40;c.lookAt(g.pos.x+D[3],g.gy+D[4],g.pos.z+D[5]);c.updateProjectionMatrix();c.updateMatrixWorld(true);U.uCam.value.copy(c.position);} G.fx.ground(dt); G.ter.update(cam.a.x+Math.sin(cam.yaw)*60,cam.a.z+Math.cos(cam.yaw)*60,Math.max(0,c.position.y-60)); Wd.flushHeights(R);
  ivp.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert();G.sky.material.uniforms.uIVP.value.copy(ivp);G.props.cu.uIVP.value.copy(ivp);U.uNF.value.set(c.near,c.far);
  c.getWorldDirection(dir); const e=Math.min(1,cam.rise); const f=new T.Vector3(cam.a.x+Math.sin(cam.yaw)*(30+90*e),G.g.gy+10,cam.a.z+Math.cos(cam.yaw)*(30+90*e));
  R.info.autoReset=false;R.info.reset();
  pipe.shadows(world,f,105+260*e,760); pipe.frame(world,smoke,glow,c,{dir,exp:b.exp*(1.04-.30*Math.max(0,b.dawn-.22)/.78),blur:b.blur,cx:.5,cy:.5,hurt:Math.min(1,b.hurt+(b.hp<35?.35:0)),flash:b.flash,ca:.0013+cam.tr*.0015,vig:.55,t:time});
}
G.step=(dt,n=1)=>{for(let i=0;i<n;i++)tick(dt);};
boot().catch(e=>{console.error(e);window.__err=String(e&&e.stack||e);});
