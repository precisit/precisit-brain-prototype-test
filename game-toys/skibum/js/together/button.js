// The one small button that is there when you stand still: Invite a friend. Nothing else of the glass is loaded before it is pressed.
const CSS = `.glass{position:fixed;inset:0;z-index:6;pointer-events:none;font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.glass button{all:unset;box-sizing:border-box;cursor:pointer;pointer-events:auto}.glass kbd{all:unset;box-sizing:border-box;display:inline-grid;place-items:center;min-width:1.55em;height:1.55em;padding:0 .4em;border-radius:.5em;background:#ffffff2e;font-size:.8em;font-weight:650;line-height:1}.glass kbd.pad{border-radius:1em;padding:0;box-shadow:inset 0 0 0 1.5px #ffffffb0;background:none}
.glass .invite{position:absolute;right:max(20px,3.2vmin);bottom:max(18px,3.2vmin);transform:translateY(8px);display:flex;align-items:center;gap:.65em;padding:.6em 1.15em .6em .75em;border-radius:2em;background:#12264a73;font-size:max(15px,1.9vmin);font-weight:560;letter-spacing:.005em;opacity:0;visibility:hidden;transition:opacity .6s,transform .6s,visibility 0s .6s,background .2s;box-shadow:0 1px 14px #0b1c3a2e}
.glass .invite.on{opacity:.95;visibility:visible;transform:none;transition:opacity .6s,transform .6s,visibility 0s,background .2s}.glass .invite:not(.on){pointer-events:none}.glass .invite:hover{background:#12264ab8}body.point,body.point *{cursor:auto}body.point button{cursor:pointer}`;
export function makeButton({ press }){
  let root = null, b = null, on = false, pad = null, some = null, seen = 0, locked = false;
  const make = () => { const st = document.createElement('style'); st.textContent = CSS; root = document.createElement('div'); root.className = 'glass'; b = document.createElement('button'); b.className = 'invite'; b.tabIndex = -1; b.addEventListener('click', press); root.append(b); document.head.append(st); document.body.append(root);
    // What is pressed on the glass is not pressed on the mountain.
    for (const n of ['mousedown', 'dblclick']) root.addEventListener(n, e => e.stopPropagation());
    addEventListener('mousemove', e => { if (on && !document.pointerLockElement && Math.abs(e.movementX) + Math.abs(e.movementY) > 1) point(true); }); };
  const point = v => document.body.classList.toggle('point', v);
  const word = t => { const s = b?.querySelector('span'); if (s) s.textContent = t; };
  return { say(t){ word(t); setTimeout(() => word(some ? 'Invite another friend' : 'Invite a friend'), 2600); }, get root(){ if (!root) make(); return root; }, get on(){ return on; }, get wide(){ return b?.offsetWidth || 0; }, point,
    show(v, friends, isPad){ v = !!v; if (v && !root) make(); if (v && (isPad !== pad || !!friends !== some)) { pad = isPad; some = !!friends; b.innerHTML = `<kbd class="${pad ? 'pad' : ''}">${pad ? 'B' : 'I'}</kbd><span>${some ? 'Invite another friend' : 'Invite a friend'}</span>`; } if (v === on) return; on = v; b?.classList.toggle('on', v); if (!v) point(false); else if (document.pointerLockElement) document.exitPointerLock?.(); } };
}
