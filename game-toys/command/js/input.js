// One set of intentions, fed by whichever device moved last.
import {TUNE as Q} from './tune.js';
const K={};export const inp={mx:0,my:0,lx:0,ly:0,fire:false,firing:false,draw:0,horn:false,stomp:false,run:false,wheel:0,dev:'kb',restart:false,any:false,started:false};
let dx=0,dy=0,mb=0,runPad=false,prev=[],pad=null,canvas=null;const dz=(v,d=.14)=>{const a=Math.abs(v);return a<d?0:Math.sign(v)*(a-d)/(1-d);};
export const hooks={first(){}};
const first=()=>{if(!inp.started){inp.started=true;hooks.first();}};
export function initInput(c){
  canvas=c; const lock=()=>{first();if(document.pointerLockElement!==c&&c.requestPointerLock){try{const p=c.requestPointerLock();p&&p.catch&&p.catch(()=>{});}catch(e){}}};
  addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey&&e.code!=='ControlLeft')return;K[e.code]=true;inp.dev='kb';if(!inp.started&&e.code!=='Escape')lock();first();if(['Space','Tab','ArrowUp','ArrowDown','KeyE','KeyF'].includes(e.code))e.preventDefault();if(e.code==='KeyR')inp.restart=true;if((e.code==='KeyE'||e.code==='KeyF')&&!e.repeat)inp.stomp=true;});
  addEventListener('keyup',e=>{K[e.code]=false;});addEventListener('blur',()=>{for(const k in K)K[k]=false;mb=0;});
  addEventListener('mousedown',e=>{lock();mb|=1<<e.button;inp.dev='kb';e.preventDefault();});addEventListener('mouseup',e=>{mb&=~(1<<e.button);});addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('mousemove',e=>{if(document.pointerLockElement===c||window.__fakeLock){dx+=e.movementX;dy+=e.movementY;inp.dev='kb';}else if(mb||inp.started&&inp.dev==='kb'){dx+=e.movementX;dy+=e.movementY;}});
  addEventListener('wheel',e=>{e.preventDefault();inp.wheel+=e.deltaY;inp.dev='kb';},{passive:false});
}
let rum=0;
export function rumble(s,w,ms){ if(inp.dev!=='pad'||!pad||!pad.vibrationActuator)return; const t=performance.now(); if(t<rum&&s<.5)return; rum=t+ms*.6; try{pad.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,s),weakMagnitude:Math.min(1,w)}).catch(()=>{});}catch(e){} }
export function poll(dt,rise){
  let mx=0,my=0,draw=0,fire=false,horn=false,run=false; inp.lx=inp.ly=0;
  const ps=navigator.getGamepads?navigator.getGamepads():[]; pad=null; for(const p of ps)if(p&&p.connected&&p.axes.length>=4){pad=p;break;}
  if(pad){ const a=pad.axes,b=pad.buttons.map(x=>x.value||(x.pressed?1:0)); let x=a[0],y=a[1],l=Math.hypot(x,y);const k=l<.16?0:Math.min(1,(l-.16)/.80)/l;x*=k;y*=k;
    let rx=a[2],ry=a[3],rl=Math.hypot(rx,ry);const rk=rl<.12?0:Math.pow(Math.min(1,(rl-.12)/.85),1.7)/rl;rx*=rk;ry*=rk;
    const act=l>.2||rl>.2||b.some(v=>v>.3); if(act){inp.dev='pad';first();}
    if(inp.dev==='pad'){ mx=x;my=-y; inp.lx=rx*Q.camera.padYaw*dt;inp.ly=ry*Q.camera.padPitch*dt; draw=Math.max(0,(b[6]-.08)/.92);fire=b[7]>.35;horn=b[0]>.5;
      const pr=i=>b[i]>.5&&!(prev[i]>.5); if(pr(1)||pr(2))inp.stomp=true;if(pr(10))runPad=!runPad;if(l<.4)runPad=false;run=runPad||b[4]>.5||b[5]>.5;if(pr(9))inp.restart=true;}
    prev=b; }
  if(inp.dev==='kb'){ mx=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0);my=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0);const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}
    const s=Q.camera.mouse;inp.lx=dx*s;inp.ly=dy*s;fire=!!(mb&1);draw=mb&4?1:0;horn=!!K.Space;run=!!(K.ShiftLeft||K.ShiftRight); }
  dx=dy=0; inp.mx=mx;inp.my=my;inp.draw=draw;inp.fire=fire;inp.horn=horn;inp.run=run;
}
