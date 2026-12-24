// Two small signs without words, for hands that don't find it: tip the stick, squeeze the trigger. Each goes as soon as you do it, and never comes back.
// And a third for who has gone down another side of the mountain and stands on the flat, with no lift and no way on: the button that brings you up again.
export const HINT = {
  wait: 3.2,     // s     no steering for so long: show the stick
  turns: 5, after: 13, // , s  so many turns made and so long skied without ever squeezing: show the trigger, in the belly of a turn
  stay: 8,       // s     the trigger sign goes by itself after this, once and for all
  lost: 7, away: 150, flat: .07, // s, m, slope   so long on ground as flat as this, so far from the run: show the way up
};
const KEY = 'skibum-hands', line = 'fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const cap = (x, t, c) => `<g class="${c}"><rect x="${x}" y="38" width="30" height="30" rx="7" ${line}/><text x="${x + 15}" y="58.5" text-anchor="middle" font-size="15" font-weight="500" fill="#fff">${t}</text></g>`;
const STICK = `<svg viewBox="0 0 240 120">${cap(18, 'A', 'l')}<circle cx="120" cy="53" r="31" ${line} opacity=".55"/><circle class="knob" cx="120" cy="53" r="17" fill="#fff"/>${cap(192, 'D', 'r')}<path class="track" d="M84 104c14 0 22-10 36-10s22 10 36 10" ${line} opacity=".8" pathLength="1"/></svg>`;
const PULL = pad => pad ? `<svg viewBox="0 0 240 120"><path d="M74 60c4-10 11-14 24-14h44c13 0 20 4 24 14l11 34c4 13-10 20-19 10l-11-13H93l-11 13c-9 10-23 3-19-10z" ${line}/><path d="M85 39c1-10 6-15 15-15h6v15z" ${line} opacity=".5"/><g class="squeeze"><path d="M155 39c-1-10-6-15-15-15h-6v15z" fill="#fff" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></g><circle cx="98" cy="64" r="6" ${line} opacity=".5"/><circle cx="142" cy="64" r="6" ${line} opacity=".5"/><text x="172" y="37" font-size="16" font-weight="600" fill="#fff">RT</text></svg>`
  : `<svg viewBox="0 0 240 120"><g class="squeeze"><rect x="78" y="40" width="84" height="38" rx="8" ${line}/><text x="120" y="64.5" text-anchor="middle" font-size="15" font-weight="500" fill="#fff">shift</text></g><path d="M78 88h84" ${line} opacity=".45"/></svg>`;
const UP = pad => `<svg viewBox="0 0 240 120">${pad ? `<circle cx="66" cy="66" r="19" ${line}/><rect x="56" y="58" width="12" height="10" rx="1.500" ${line}/><path d="M61 72h14V62" ${line}/>` : cap(51, 'R', 'r')}<path d="M112 86l34-46 16 20 9-10 25 36" ${line} opacity=".55"/><path class="track" d="M190 98c-34 4-62-6-52-22 6-10 22-6 14-26" ${line} pathLength="1"/><path d="M145 55l6-7 7 6" ${line}/></svg>`;
const CSS = `.hint{position:fixed;left:50%;bottom:3.5vh;width:max(150px,22vmin);transform:translate(-50%,10px);opacity:0;transition:opacity .7s,transform .7s;pointer-events:none;filter:drop-shadow(0 1px 5px #0b1c3a99);font-family:ui-rounded,system-ui,sans-serif;z-index:5}.hint.on{opacity:.92;transform:translate(-50%,0)}@media (max-width:760px){.hint{bottom:max(3.5vh,76px)}}.hint svg{display:block;width:100%}
@keyframes hk{0%,100%{transform:translateX(-13px)}50%{transform:translateX(13px)}}@keyframes hl{0%,30%,100%{opacity:1}45%,85%{opacity:.35}}@keyframes hr{0%,30%,100%{opacity:.35}45%,85%{opacity:1}}@keyframes ht{0%{stroke-dashoffset:1}60%,100%{stroke-dashoffset:0}}@keyframes hf{0%,12%,86%,100%{transform:translateY(0);opacity:.55}38%,66%{transform:translateY(5px);opacity:1}}
.hint .knob{animation:hk 2.6s cubic-bezier(.6,0,.4,1) infinite}.hint .l{animation:hl 2.6s infinite}.hint .r{animation:hr 2.6s infinite}.hint .track{stroke-dasharray:1;animation:ht 2.6s linear infinite}.hint .squeeze{animation:hf 2.2s ease-in-out infinite}`;
export function makeHint(){
  let found = {}; try { found = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} let box = null, shown = '', idle = 0, steer = 0, squeeze = 0, turns = 0, skied = 0, on = 0, side = 0, lost = 0, look = 0, off = false;
  const keep = k => { found[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) {} };
  const show = (what, html) => { if (shown === what) return; if (what) { if (!box) { const st = document.createElement('style'); st.textContent = CSS; box = document.createElement('div'); box.className = 'hint'; document.body.append(st, box); } box.innerHTML = html; box.offsetWidth; box.classList.add('on'); } else box?.classList.remove('on'); shown = what; on = 0; };
  // flat ground or the edge of the ice, far from the run
  const nowhere = (s, w) => { const g = w.smooth?.(s.x, s.z) || w.ground(s.x, s.z); if (g.y > 3 && Math.hypot(g.nx, g.nz) > HINT.flat) return false; for (const p of w.line || []) if (Math.hypot(p.x - s.x, p.z - s.z) < HINT.away) return false; return true; };
  return { get shown(){ return shown; }, step(dt, h, s, w){
    if (w && !s.home && (look -= dt) < 0) { look = .5; off = nowhere(s, w); } lost = off && !s.home && !s.crash ? lost + dt : 0; if (lost > HINT.lost) { show('up' + h.source, UP(h.source === 'pad')); return; } if (shown.startsWith('up')) show('');
    if (found.edge && found.press && !shown) return; if (s.home || s.crash) { show(''); return; }
    if (Math.abs(h.x) > .3) { steer += dt; idle = 0; } else if (!found.edge) idle += dt; if (h.press > .4) squeeze += dt; on += dt;
    if (steer > .35 && !found.edge) keep('edge'); if (squeeze > .3 && !found.press) keep('press');
    if (steer > .35) { skied += dt; const e = s.roll > .3 ? 1 : s.roll < -.3 ? -1 : side; if (e !== side) { side = e; turns++; } }
    if (shown === 'edge') { if (found.edge) show(''); } else if (shown === 'press') { if (squeeze > .3 || on > HINT.stay) { keep('press'); show(''); } }
    else if (!found.edge && idle > HINT.wait) show('edge', STICK); else if (found.edge && !found.press && turns >= HINT.turns && skied > HINT.after && s.load > 1.25 && s.speed > 8) show('press', PULL(h.source === 'pad'));
  } };
}
