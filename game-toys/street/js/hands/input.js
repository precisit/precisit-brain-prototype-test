// Controller, or keyboard and mouse. Whichever was touched last is in charge; nothing to choose. Everything becomes the same few numbers a step of the game takes.
const { min, max, hypot, abs } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export function makeHands(canvas) {
  const keys = new Set(), H = { device: 'keys', pad: null, seen: false, any: false, again: false, still: false, locked: false }; let lookX = 0, lookY = 0, tilt = 0, dash = false, again = false, pause = false, any = false, lmb = false, prev = [], on = { gesture: null, lost: null }; H.on = on;
  const K = { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], tl: ['KeyQ'], tr: ['KeyE'], dash: ['Space', 'ShiftLeft', 'ShiftRight'], pour: ['KeyF'] }, has = l => l.some(k => keys.has(k));
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); H.device = 'keys'; H.touched = true; if (K.dash.includes(e.code)) dash = true; if (e.code === 'KeyR') again = true; if (e.code === 'KeyP' || e.code === 'Escape') pause = true; any = true; on.gesture?.(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); lmb = false; on.lost?.(); }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => { if (!H.locked) return; if (abs(e.movementX) + abs(e.movementY) > 1) H.device = 'keys'; lookX += clamp(e.movementX, -260, 260) * 0.0023; lookY = clamp(lookY - e.movementY * 0.0030, -1, 1); });
  addEventListener('mousedown', e => { e.preventDefault(); H.device = 'keys'; H.touched = true; on.gesture?.(); any = true; if (!H.locked && canvas.requestPointerLock) { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { } } if (e.button === 0) lmb = true; if (e.button === 2) dash = true; }); addEventListener('mouseup', e => { if (e.button === 0) lmb = false; });
  document.addEventListener('pointerlockchange', () => { const was = H.locked; H.locked = document.pointerLockElement === canvas; if (was && !H.locked) { lmb = false; pause = true; } });
  const zone = (x, y, a, b) => { const m = hypot(x, y); if (m < a) return [0, 0, 0]; const k = clamp((m - a) / (b - a)); return [x / m * k, y / m * k, k]; };
  // A Mac may show several things that call themselves controllers (a 3D mouse, a keyboard, a pad asleep). Real ones first, and among those the one that was last moved by a hand.
  // A pad that was lost and found again can also leave a ghost that stays in its last position. So only a change counts, not a position.
  const was = new Map(); let mine = null, held = null;
  const choose = () => {
    const all = [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected && p.axes.length >= 4 && p.buttons.length > 7), real = all.filter(p => p.mapping === 'standard'), list = real.length ? real : all;
    for (const p of list) { const id = p.index + p.id, now = p.buttons.map(b => b.pressed || b.value > 0.3 ? 1 : 0).join('') + p.axes.slice(0, 4).map(x => Math.round(x * 4)).join(), busy = p.buttons.some(b => b.pressed || b.value > 0.3) || p.axes.slice(0, 4).some(x => abs(x) > 0.4); if (busy && was.get(id) !== now) held = id; was.set(id, now); }
    const best = list.find(p => p.index + p.id === held) || list[0] || null, id = best && best.index + best.id; if (id !== mine) { mine = id; prev = []; } return best;
  };
  H.poll = () => {                                                                 // once per picture
    const pad = H.pad = choose(); H.l = H.r = null;
    if (pad) { H.seen = true; const b = pad.buttons.map(q => q.value > 0.3 || q.pressed), hit = k => b[k] && !prev[k]; const l = zone(pad.axes[0], pad.axes[1], 0.15, 0.92), r = zone(pad.axes[2], pad.axes[3], 0.13, 0.95); if (l[2] > 0.1 || r[2] > 0.1 || b.some(q => q) || !H.touched) H.device = 'pad'; if (H.device === 'pad') { H.l = l; H.r = r; H.rt = clamp(((pad.buttons[7]?.value || 0) - 0.04) / 0.9); if (hit(0) || hit(4) || hit(5) || hit(6)) dash = true; if (hit(8) || hit(3)) again = true; if (hit(9)) pause = true; if (b.some((q, k) => q && !prev[k])) { any = true; on.gesture?.(); } if (l[2] > 0.5 || r[2] > 0.5) any = true; } prev = b; }
    H.any = any; H.again = again; H.pause = pause; any = again = pause = false;
  };
  H.take = () => {                                                                 // once per step of the game
    const o = { mx: 0, my: 0, turn: 0, look: 0, tilt: 0, pour: 0, dash }; dash = false;
    if (H.device === 'pad' && H.l) { o.mx = H.l[0]; o.my = -H.l[1]; o.turn = H.r[0]; o.tilt = abs(H.r[1]) > 0.35 ? -H.r[1] * 0.9 : 0; o.pour = H.rt; }
    else { o.mx = (has(K.r) ? 1 : 0) - (has(K.l) ? 1 : 0); o.my = (has(K.u) ? 1 : 0) - (has(K.d) ? 1 : 0); o.turn = (has(K.tr) ? 0.75 : 0) - (has(K.tl) ? 0.75 : 0); o.look = lookX; lookX = 0; tilt += (lookY - tilt) * 0.4; o.tilt = tilt; o.pour = lmb || has(K.pour) ? 1 : 0; }
    for (const k in o) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 4096) / 4096; return o;                                              // short numbers, so that they can be written down and sent
  };
  // rumble: many small voices, one pair of motors, and the triggers where there are any
  const vib = []; let clock = 0; H.bed = [0, 0, 0]; H.rumble = (s, w, t, r = 0) => { vib.push([s, w, t, r, 0]); if (vib.length > 20) vib.shift(); };
  H.shiver = dt => { let s = H.bed[0], w = H.bed[1], r = H.bed[2]; for (let i = vib.length - 1; i >= 0; i--) { const v = vib[i]; v[4] += dt; if (v[4] > v[2]) { vib.splice(i, 1); continue; } const k = 1 - v[4] / v[2]; s = max(s, v[0] * k); w = max(w, v[1] * k); r = max(r, v[3] * k); } H.now = [s, w, r]; clock -= dt; if (clock > 0 || !H.pad || H.device !== 'pad' || s + w + r < 0.02) return; clock = 0.045; const a = H.pad.vibrationActuator; if (!a) return; try { a.playEffect(r > 0.02 && a.effects?.includes('trigger-rumble') ? 'trigger-rumble' : 'dual-rumble', { duration: 80, strongMagnitude: clamp(s), weakMagnitude: clamp(w), leftTrigger: 0, rightTrigger: clamp(r) })?.catch?.(() => {}); } catch { } };
  return H;
}
