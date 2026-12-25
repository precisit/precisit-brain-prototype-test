// What the hands want, from controller, keyboard and mouse, or simulated hands. Wishes only: what they do is decided in swing.js.
//   left stick / W A S D = where you want to go (the water goes the other way) · right trigger / left button, Shift = water · A, right shoulder / Space = let go of the rope, as long as you hold it
//   right stick / mouse = look around; the water goes where you look · View, Menu / R = again
import { makePilot } from './pilots.js';
export const HANDS = {
  dead: .12, full: .95,    //      rest zone of the stick, and where it counts as fully over
  keyIn: 6, keyOut: 9,     // 1/s  a key is on or off, a thumb isn't: how fast a held key grows and fades
  mouse: .0026,            // rad  how far the head turns, for each dot the mouse moves
};
const clamp = (v, a = -1, b = 1) => v < a ? a : v > b ? b : v;
export function makeHands(q, el){ const K = HANDS, keys = new Set(), h = { x:0, y:0, water:0, free:false, lookX:0, lookY:0, turnX:0, turnY:0, again:false, source:'keys', any:false, pad:null, first:false, lost:false };
  let kx = 0, ky = 0, kw = 0, mx = 0, my = 0, mb = 0, chosen = -1; const was = new Map(); const stop = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']); let pilot = q.get('pilot') ? makePilot(q.get('pilot'), +q.get('seed') || 1) : null;
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (stop.has(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); h.source = 'keys'; h.first = true; if (e.code === 'KeyF') { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch {} } });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); }); const rest = () => { keys.clear(); mb = 0; mx = my = 0; }; addEventListener('blur', rest); document.addEventListener('visibilitychange', rest); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousedown', e => { mb |= 1 << e.button; h.source = 'keys'; h.first = true; if (!document.pointerLockElement && !navigator.webdriver) try { el.requestPointerLock?.()?.catch?.(() => {}); } catch {} e.preventDefault(); }); addEventListener('mouseup', e => { mb &= ~(1 << e.button); });
  addEventListener('mousemove', e => { const x = e.movementX || 0, y = e.movementY || 0; if (Math.abs(x) > 300 || Math.abs(y) > 300 || !(x || y)) return; if (h.source === 'pad' && Math.hypot(x, y) < 3) return; mx += x*K.mouse; my -= y*K.mouse; });
  const key = (...c) => c.some(x => keys.has(x)) ? 1 : 0, thumb = (x, y) => { const l = Math.hypot(x, y), s = l < K.dead ? 0 : Math.min(1, (l-K.dead)/(K.full-K.dead)); return s ? [x/l*s*(.45+.55*s), y/l*s*(.45+.55*s)] : [0, 0]; }, grow = (v, to, dt) => v+Math.sign(to-v)*Math.min(Math.abs(to-v), (Math.abs(to) > Math.abs(v) || v*to < 0 ? K.keyIn : K.keyOut)*dt);
  h.read = (dt, s) => { if (pilot) { Object.assign(h, pilot(dt, s)); h.source = 'pilot'; h.any = h.first = true; return h; }
    // which controller? The one somebody holds. When one is lost and found again, its ghost can stay on in the first place, and never move
    let list = []; try { list = navigator.getGamepads?.() || []; } catch {} const pads = [...list].filter(p => p?.connected); for (const p of pads) { const now = p.buttons.reduce((a, x, i) => a+(x.value > .3 ? 1 << i%30 : 0), 0)+p.axes.slice(0, 4).reduce((a, x) => a+Math.round(x*4)*.01, 0), id = p.index+p.id, busy = p.buttons.some(x => x.value > .3) || p.axes.slice(0, 4).some(x => Math.abs(x) > .4); if (was.get(id) !== now && busy) chosen = p.index; was.set(id, now); }
    const pad = h.pad = pads.find(p => p.index === chosen) || pads.find(p => p.mapping === 'standard') || pads[0]; h.lost = h.source === 'pad' && !pad; const b = i => pad?.buttons[i]?.value || 0, [px, py] = thumb(pad?.axes[0] || 0, pad?.axes[1] || 0), [rx, ry] = thumb(pad?.axes[2] || 0, pad?.axes[3] || 0), dx = b(15)-b(14), dy = b(12)-b(13);
    if (Math.hypot(px, py) > .15 || Math.hypot(rx, ry) > .15 || b(7) > .1 || b(0) > .3 || b(5) > .3 || dx || dy) { if (h.source !== 'pad') mb = 0; h.source = 'pad'; h.first = true; }
    kx = grow(kx, key('KeyD', 'ArrowRight')-key('KeyA', 'ArrowLeft'), dt); ky = grow(ky, key('KeyW', 'ArrowUp')-key('KeyS', 'ArrowDown'), dt); kw = grow(kw, key('ShiftLeft', 'ShiftRight', 'KeyJ', 'Enter') || mb&1, dt*1.6);
    const l = Math.max(1, Math.hypot(kx, ky)); h.x = clamp(px+dx+kx/l); h.y = clamp(-py+dy+ky/l); h.water = Math.max(b(7) < .04 ? 0 : b(7), b(2), kw); h.free = !!(b(0) > .3 || b(5) > .3 || key('Space') || mb&4); h.lookX = rx; h.lookY = -ry; h.turnX = mx; h.turnY = my; mx = my = 0;
    h.again = !!(key('KeyR') || b(8) > .3 || b(9) > .3); h.any = !!(h.x || h.y || h.water || h.free || rx || ry); return h; };
  h.rumble = (weak, strong, ms) => { const p = h.pad; if (h.source !== 'pad' || !p) return; try { p.vibrationActuator?.playEffect?.('dual-rumble', { duration:ms, weakMagnitude:clamp(weak, 0, 1), strongMagnitude:clamp(strong, 0, 1), startDelay:0 })?.catch?.(() => {}); } catch {} };
  return h; }
