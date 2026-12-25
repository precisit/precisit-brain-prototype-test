// What the hands want, from controller, keyboard, mouse or a scripted pilot. Raw wishes only: what they do is decided in ride.js.
//   stick / A D / mouse sideways = edge · right trigger / Shift, W / left button = press (tuck when running straight) · left trigger / S / right button = throw the skis across
//   A / Space = gather and leap · right stick / Q E = look · Y / C = other view · View, Menu / R = again from the top
import { makePilot } from './pilots.js'; import { makeHint } from './hint.js'; import { HOME } from './home.js';
export const HANDS = {
  dead: .09, full: .96,  //      stick rest zone (what is left is stretched so that it starts from nothing), and where it counts as fully over
  worn: .22, still: .012, rests: 2.5, // , , s   a worn stick: how far off its middle may lie, and how still for how long it must be before we believe it
  keyAtOnce: .55,        //      a key is on or off, a thumb isn't: this much edge at once ...
  keyGrow: 1.7,          // 1/s  ... the rest while you hold it ...
  keyBack: 8,            // 1/s  ... and back when you let go
  squeezeIn: 5, squeezeOut: 7, // 1/s  the same for the pressing key
  mouse: .3,             //      share of the window's width from upright to fully over
  gaze: .0022,           // rad   per pixel: looking round with the mouse, at the end of the run
  mouseHome: .5,         // 1/s  how gently a nearly upright mouse finds the middle by itself
};
const clamp = v => v < -1 ? -1 : v > 1 ? 1 : v;
export function makeHands(q){
  const K = HANDS, keys = new Set(), wait = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']), h = { x:0, y:0, press:0, brake:0, jump:false, again:false, view:false, lookX:0, lookY:0, gazeX:0, gazeY:0, source:'keys', any:false, pad:null, deaf:false, free:false, held:false, other:new Set() }; // pad = the controller as read, for others; deaf = leave the controller to another window; other = keys and buttons (b1 ...) that mean something else, not "up again"; free = the mouse is a pointer just now, not a stick; held = somebody types or reads, no signs now
  let pilot = null, kx = 0, kp = 0, mx = 0, mb = 0, mouse = false, home = false, armed = 0, hush = false; const hint = q.get('pilot') || q.has('manual') ? null : makeHint();
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (wait.has(e.code)) e.preventDefault(); if (!e.repeat) { keys.add(e.code); h.source = 'keys'; } }); addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); }); addEventListener('blur', () => { keys.clear(); mb = 0; });
  addEventListener('mousemove', e => { if (h.free && !home && !document.pointerLockElement) { mx = 0; return; } if (home) { h.gazeX += e.movementX * K.gaze; h.gazeY += e.movementY * K.gaze; mx = 0; return; } if (Math.abs(e.movementX) > 1 || mouse) { mouse = true; mx = clamp(mx + e.movementX / (innerWidth * K.mouse)); if (Math.abs(e.movementX) > 2) h.source = 'mouse'; } });
  addEventListener('mousedown', e => { mb |= 1 << e.button; mouse = true; h.source = 'mouse'; if (!document.pointerLockElement) document.getElementById('c')?.requestPointerLock?.()?.catch?.(() => {}); }); addEventListener('mouseup', e => { mb &= ~(1 << e.button); }); addEventListener('contextmenu', e => e.preventDefault());
  // A worn stick doesn't come back to the middle. Where it lies quite still for a while, with nobody at the triggers, there its middle is now.
  const rest = { x:0, y:0, at:[0, 0], t:0 }; function middle(x, y, busy, dt){ if (busy > .05 || Math.hypot(x - rest.at[0], y - rest.at[1]) > K.still || Math.hypot(x, y) > K.worn) { rest.at = [x, y]; rest.t = 0; if (Math.hypot(x, y) < .02) rest.x = rest.y = 0; } else if ((rest.t += dt) > K.rests) { rest.x = rest.at[0]; rest.y = rest.at[1]; } }
  const key = (...c) => c.some(x => keys.has(x)) ? 1 : 0;
  h.read = (dt, ride) => {
    if (q.get('pilot')) { pilot ||= makePilot(q.get('pilot'), ride.world, +q.get('seed') || 1); Object.assign(h, pilot(dt, ride.s)); h.source = 'pilot'; h.any = true; return; }
    const pad = h.pad = h.deaf ? null : whichPad(), b = i => pad?.buttons[i]?.value || 0;
    let px = pad?.axes[0] || 0, py = pad?.axes[1] || 0; middle(px, py, b(6) + b(7), dt); px -= rest.x; py -= rest.y; const l = Math.hypot(px, py), m = l < K.dead ? 0 : Math.min(1, (l - K.dead) / (K.full - K.dead)) / l; px *= m; py *= m; if (l > .3 || b(0) > .3 || b(6) > .1 || b(7) > .1) { h.source = 'pad'; mx = 0; }
    const side = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'); if (side) { if (kx * side < K.keyAtOnce) kx = side * K.keyAtOnce; kx = clamp(kx + side * K.keyGrow * dt); mx = 0; } else kx -= Math.sign(kx) * Math.min(Math.abs(kx), K.keyBack * dt);
    if (Math.abs(mx) < .2) mx -= mx * K.mouseHome * dt; const squeeze = key('ShiftLeft', 'ShiftRight', 'KeyW', 'ArrowUp') || mb & 1; kp += Math.max(-K.squeezeOut * dt, Math.min(K.squeezeIn * dt, squeeze - kp));
    h.x = h.source === 'pad' && px ? px : clamp(kx || mx || px); h.y = -py; h.press = Math.max(kp, b(7)); h.brake = Math.max(key('KeyS', 'ArrowDown'), mb >> 2 & 1, b(6)); h.jump = !!(key('Space') || b(0) > .3); h.again = !!(key('KeyR') || b(8) > .3 || b(9) > .3); h.view = !!(key('KeyC') || b(3) > .3 || b(11) > .3);
    const dz = v => Math.abs(v) < .14 ? 0 : v; h.lookX = dz(pad?.axes[2] || 0) || key('KeyE') - key('KeyQ'); h.lookY = dz(pad?.axes[3] || 0); h.any = !!(h.x || h.y || h.press > .05 || h.brake > .05 || h.jump);
    // Home: any fresh press goes to the top again. Only after a moment of standing, and only once everything has been let go; the triggers, still pumping from the last turn, wait longer.
    const o = ride.s.home, still = o ? o.still : 0, down = [...keys].some(k => k !== 'KeyQ' && k !== 'KeyE' && !h.other.has(k)) || mb > 0 || [0, 1, 2, 3, 4, 5, 8, 9, 12, 13, 14, 15].some(i => b(i) > .4 && !h.other.has('b' + i)) || (still > HOME.arm * 2.5 && (b(6) > .6 || b(7) > .6)), any = down || b(6) > .15 || b(7) > .15; home = still > 0;
    if (o) { h.again = false; h.view = false; if (still < HOME.arm) armed = 0; else if (!any) armed += dt; else if (down && armed > .2) { h.again = true; hush = true; armed = 0; } else if (down) armed = 0; }
    if (hush) { if (any) { h.press = h.brake = kp = 0; h.jump = false; } else if (!o) hush = false; } // the press that brought us up does nothing more
    hint?.step(dt, h, h.held ? { home:true } : ride.s, ride.world);
  };
  return h;
}

// The controller somebody holds. A Mac may show several things that call themselves controllers, and one that was lost and found again can leave a ghost stuck in its last position. So real ones first, and only a change counts.
const was = new Map(); let held = null;
function whichPad() { const all = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected), real = all.filter(p => p.mapping === 'standard'), list = real.length ? real : all;
  for (const p of list) { const id = p.index + p.id, now = p.buttons.map(b => b.pressed || b.value > .3 ? 1 : 0).join('') + p.axes.slice(0, 4).map(x => Math.round(x * 4)).join(), busy = p.buttons.some(b => b.pressed || b.value > .3) || p.axes.slice(0, 4).some(x => Math.abs(x) > .4); if (busy && was.get(id) !== now) held = id; was.set(id, now); }
  return list.find(p => p.index + p.id === held) || list[0] || null; }
