// Skiing together: who is there, where they are, what they say. The network (net.js), the pretend friends (pretend.js) and everything on the glass (screen.js) are fetched only when somebody invites or is invited.
// Alone this file does nothing at all, except show a small button when you stand still. See docs/together.md.
import { Bus } from '../core/bus.js'; import { Mate } from './smooth.js'; import { tame, SAY, FLAG } from './pack.js'; import { ORDER } from '../world/look.js'; import { makePlaces, SIDE } from './places.js'; import { makeButton } from './button.js';
export const TOGETHER = {
  most: 8,                  //      people on one mountain
  rest: 2.7,                // m    side by side at the bottom
  words: { wow:'Wow!', follow:'Follow me!', wait:'Wait for me!', race:'Race you!' }, // the cross on the controller: up, right, down, left; keys 1 to 4
  every: .9, burst: 3,      // s    between two sayings, and how many may come quickly
  read: [2.6, .075, 9],     // s    a bubble stays so long, and so much more per letter, but no longer than
  calm: 1.2, opening: 9,    // s    standing still this long shows the buttons; they are also there in the first moments
  patience: 4,              // s    how long an invited friend looks at the picture before they start alone
  apart: 9,                 // m    nearer than this you are together already
};
const { sin, cos, atan2, hypot, min, max } = Math, WORDS = Object.keys(TOGETHER.words), wait = ms => new Promise(r => setTimeout(r, ms));
export const roomIn = hash => /^#([A-Za-z0-9_-]{20,64})$/.exec(hash || '')?.[1] || null;
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;

export function makeTogether({ bus, q }){
  const friends = new Map(), me = { id:0, name:'', colour:0, said:null, day:0 }, pretend = +q.get('friends') || 0, manual = q.has('manual'), fixed = q.has('light'), hold = new Set(), wasPad = {}, late = [];
  let steps = 0, G = null, places = null, play = null, screen = null, loading = null, net = null, guide = null, own = false, tokens = TOGETHER.burst, day = 0, began = 0, ran = false, calm = 0, coming = 0, lastGo = null, deaf = false, invited = roomIn(location.hash);
  try { me.name = tame(localStorage.getItem('skibum-name') || '', SAY.name); } catch (e) {} if (TOUCH && !q.has('px')) q.set('px', '900000'); // a phone draws fewer dots
  // One clock for everything here, in steps of 1/120 s. With pretend friends it is the game's own, so that pictures and tests come out the same every time.
  const clock = () => pretend || manual ? steps : performance.now() * .12, there = () => [...friends.values()].filter(f => f.here), button = makeButton({ press:() => party.invite() });

  const party = {
    friends, me, bus, q, clock, most:TOGETHER.most, get game(){ return G; }, get places(){ return places; }, get net(){ return net; }, get guide(){ return guide; }, get held(){ return hold.size > 0; }, get day(){ return day; }, get calm(){ return calm; }, get source(){ return G?.hands.source; }, there, nearest:null, touch:TOUCH,
    add(id, { name = '', colour = 1, uid = '' } = {}){ const old = friends.get(id); if (old?.going) party.remove(id, 'now'); else if (old) return Object.assign(old, { name, colour, uid }); const b = new Bus(), f = { id, uid, name, colour, claim:colour, s:null, bus:b, run:0, away:false, asleep:false, lost:false, typing:false, said:null, mate:null, here:false, trail:[], day:0, tokens:TOGETHER.burst, since:0, early:[], past:null };
      b.on('start', () => { f.trail.length = 0; }); friends.set(id, f); if (G) wake(f); lanes(); group(); return f; },
    hear(id, o, ahead = false){ const f = friends.get(id); if (!f) return; if (f.mate) f.mate.push(o, ahead); else { f.early.push([o, ahead, clock()]); if (f.early.length > 80) f.early.shift(); } },
    past(id, line){ const f = friends.get(id); if (f) f.past = { ...line, i:0, u:0 }; },
    said(id, kind, text = ''){ const f = id ? friends.get(id) : me, known = Object.hasOwn(TOGETHER.words, kind); if (!f || !(known || kind === 'text')) return false; const t = known ? TOGETHER.words[kind] : tame(text); if (!t) return false; if (id) { if (f.tokens < 1) return false; f.tokens--; }
      f.said = { text:t, kind, t:0, long:min(TOGETHER.read[2], TOGETHER.read[0] + TOGETHER.read[1] * [...t].length) }; if (!id || f.here) bus.emit('said', { id, text:t, kind }); return true; },
    // Somebody leaves: they glide to a stop, stand a moment, and are gone in a swirl of snow. At once only when they are back already, or never came.
    remove(id, why = 'left'){ const f = friends.get(id); if (!f) return; if (f.here && why !== 'back' && why !== 'now' && !f.going) { f.going = steps; f.away = f.lost = true; f.typing = false; if (guide === f) guide = null; return; } friends.delete(id); if (why !== 'back') puff(f, 1.7); if (f.here) bus.emit('friendGone', { id, why, f }); if (guide === f) guide = null; lanes(); group(); },
    painted(f){ if (!G) return; if (f) G.guests.get(f.id)?.paint?.(f.colour); else { G.skier.paint?.(me.colour); lanes(); } screen?.news(); }, news(){ screen?.news(); },
    say(kind, text){ if (tokens < 1 || !friends.size) return false; const ok = party.said(0, kind, text); if (ok) { tokens--; net?.say(kind, me.said.text); } return ok; },
    name(v){ me.name = tame(v, SAY.name); try { localStorage.setItem('skibum-name', me.name); } catch (e) {} net?.tell(); },
    hold(why, on){ on ? hold.add(why) : hold.delete(why); if (net?.sender) net.sender.more = hold.has('write') ? FLAG.typing | FLAG.safe : hold.size ? FLAG.safe : 0; },
    // Invite: only now does anything touch the network. A second press closes the card.
    async invite(){ const s = await glass().catch(() => null); if (!s) { button.say('No connection'); return; } if (s.card) { s.close(); return; } if (!net && !pretend) { const { newRoom } = await import('./net.js'); await connect(newRoom(), false); } s.open(); },
    link(){ const u = new URL(location.href); for (const k of ['pilot', 'seed', 'manual', 'friends']) u.searchParams.delete(k); u.hash = net?.name || ''; return u.href; },
    rest:(p, colour) => rest(p, colour),
    leave(){ net?.leave(); net = null; me.colour = 0; G?.skier.paint?.(0); lanes(); history.replaceState(null, '', location.pathname + location.search); hold.clear(); group(); },
    // To a friend: beside them if they stand, in behind them with their speed if they ski. Without a name: the nearest one who isn't here already; again within a few seconds: the next.
    go(f){ if (!f) { const L = there().sort((a, b) => far(a) - far(b)), away = L.filter(f => far(f) > TOGETHER.apart); f = lastGo && steps - lastGo.at < 600 && L.length > 1 ? L[(L.indexOf(lastGo.f) + 1) % L.length] : away[0]; } if (!f?.here || !places) return false; lastGo = { f, at:steps }; land(f); return true; },
  };
  const far = f => hypot(f.s.x - G.ride.s.x, f.s.z - G.ride.s.z);
  const glass = async () => screen || (loading ||= import('./screen.js').then(m => screen = m.makeScreen({ party, words:TOGETHER.words, button })).catch(e => { loading = null; throw e; })), group = () => { if (friends.size) glass().catch(() => {}); if (G) for (const k of ['Enter', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyF', 'Escape', 'b2', 'b12', 'b13', 'b14', 'b15']) friends.size ? G.hands.other.add(k) : G.hands.other.delete(k); if (!friends.size) guide = null; };
  const connect = async (name, asGuest) => { const { makeNet } = await import('./net.js'); net = makeNet({ party, room:name, invited:asGuest }); if (!asGuest) { net.settled = true; history.replaceState(null, '', '#' + name); } if (G) { net.begin(G); siblings(); rehearse(); } return net; };
  // Somebody will come: everything their picture needs is made ready now, so that nothing stutters then: behind the first view for those who come by a link, and for who invites once the card is up and the skier stands, for the very first time costs up to half a second. A skier stands under the snow for three pictures, where nobody sees them; then all of it has been drawn once.
  let ready = null; const rehearse = () => ready ||= (async () => { try { if (window.ready) for (let i = 0; i < 50 && (i < 12 || G.ride.s.speed > .1); i++) await wait(50); await G.skier.prepare?.(); const s = structuredClone(G.ride.s), b = new Bus(), g = G.guest?.(b, 1); if (!g) return; const F = [sin(s.yaw), cos(s.yaw)]; for (const o of [s, s.com, ...s.skis]) { o.x += F[0] * 5; o.z += F[1] * 5; o.y -= 5; } s.speed = s.vx = s.vy = s.vz = 0; s.crash = s.home = null; for (const k of s.skis) k.on = false; for (let i = 0; i < 3; i++) { g.frame(1 / 60, s); await new Promise(r => requestAnimationFrame(r)); if (!window.ready) G.frame(0); } g.dispose(); } catch (e) { console.info('skibum: rehearsal', e?.message); } })();

  // A friend's skier begins. What came while the mountain was loading is told again with its own time.
  function wake(f){ f.mate = new Mate(G.world, f.bus, clock, G.home); f.s = f.mate.s; const E = f.early; f.early = null; for (const [o, ahead, at] of E) f.mate.push(o, ahead, at); const z = E.length ? E[E.length - 1][0].w : 0; for (const [o] of E) if (!(o.w % 12 > 5)) f.trail.push({ at:steps - (z - o.w), x:o.x, z:o.z, go:hypot(o.vx, o.vz) > 1 ? atan2(o.vx, o.vz) : o.yaw, speed:hypot(o.vx, o.vy, o.vz), ok:!o.air && !o.crash }); }
  // The time of day: a run later each time you go up, as always; but nobody starts in an earlier light than the friends have already seen, and whoever goes to a friend comes into their light.
  function light(d){ if (fixed || !G) return; const name = ORDER[d % ORDER.length], new_ = d !== day; day = me.day = d; if (G.world.lookName !== name) { G.world.lightUp(name); if (G.world.picture) G.world.picture.fade = 1; } if (new_) net?.tell(); }
  const alone = () => { fixed || q.delete('light'); }; // (the mountain changes the light by itself at every start, unless the address asks for one. With friends that is our business, so for a moment the address does.)
  function put(at, speed, d){ if (!fixed) q.set('light', '1'); G.put(at, speed); alone(); began = steps; ran = false; light(d); }
  function land(f){ const at = places.beside(f, there(), me.colour); put(at, at.speed, f.day); if (!at.speed) G.ride.resting = true; guide = f; own = false; }
  // Each has a place of their own at the bottom, so that nobody stands in anybody.
  const rest = (p, colour) => { const h = G.home, k = SIDE[colour] * TOGETHER.rest; p.x = h.x - cos(h.yaw) * k; p.z = h.z + sin(h.yaw) * k; p.y = G.world.ground(p.x, p.z).y; };
  function lanes(){ if (G?.place) rest(G.place, friends.size ? me.colour : 0); }
  const puff = (f, much) => { const s = f.s; if (s && f.here) G?.guests.get(f.id)?.spray?.burst?.(s.x, s.y, s.z, s.vx * .6, 0, s.vz * .6, much, { wide:2.2, high:3.4 }); };
  // Who invited: the one who has been here longest, and is awake.
  const host = () => [...friends.values()].filter(f => f.mate ? f.mate.ready : f.early?.length).sort((a, b) => a.away - b.away || a.since - b.since)[0];
  async function arrive(){ const t0 = performance.now(), gone = () => (performance.now() - t0) / 1000; let seen = 0; while (gone() < TOGETHER.patience) { if (host()) { if (!seen) seen = gone(); if (gone() - seen > .25) break; } else if (net.state === 'no' || net.state === 'full' || net.present === 0) break; await wait(30); }
    net.settled = true; net.settle(); const f = host(); if (f) { for (const g of friends.values()) if (g.mate.step(1 / 120)) g.s.ready = true; net.settle(); const at = places.beside(f, [...friends.values()].filter(g => g.mate.ready), me.colour); put(at, at.speed, f.day); if (!at.speed) G.ride.resting = true; guide = f; } else coming = steps + 2400; net.begin(G); siblings(); (await glass()).welcome(!!f); }
  // Two windows on one computer: the controller belongs to the one in front; the skier in the other follows their friend by themselves.
  let post = null; const hush = on => G.sound?.node?.port.postMessage({ vol:on || G.sound.muted() ? 0 : 1 }); // one mountain is enough for the ears, one skier for the hands
  function siblings(){ if (post || typeof BroadcastChannel !== 'function' || q.get('pilot')) return; post = new BroadcastChannel('skibum'); const mine = () => { if (document.hasFocus()) { if (deaf) hush(false); deaf = false; G.hands.deaf = false; post.postMessage(net?.name || ''); } }; post.onmessage = e => { if (net && e.data === net.name && !document.hasFocus()) { if (!deaf) guide = host() || null; deaf = true; G.hands.deaf = true; } }; addEventListener('focus', mine); mine(); }

  bus.on('finish', () => { ran = true; }); bus.on('start', () => { if (!friends.size) began = steps; });
  addEventListener('hashchange', () => { if (roomIn(location.hash) && roomIn(location.hash) !== net?.name) location.reload(); });
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !G) return; const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (e.code === 'KeyI') { e.preventDefault(); party.invite(); } else if (e.code === 'Enter' && screen?.card) { e.preventDefault(); screen.copy(); } else if (e.code === 'Escape') screen?.close(); else if (!friends.size) return; else if (i >= 0) party.say(WORDS[i]); else if (e.code === 'KeyF') party.go(); else if (e.code === 'Enter' && screen) { e.preventDefault(); screen.write(); } });
  if (invited) connect(invited, true); // an invitation was opened: knock while the mountain is loading

  const api = {
    friends, me, party, get screen(){ return screen; }, get net(){ return net; }, get play(){ return play; }, get colour(){ return me.colour; }, get invited(){ return !!invited; },
    // The mountain is there. Resolves when we know where to stand; at once when nobody is waited for.
    enter(game){ G = game; places = makePlaces(G.world); G.place = G.ride.place; G.home = { ...G.place }; G.hands.other.add('KeyI').add('b1'); me.s = G.ride.s; for (const f of friends.values()) wake(f); group(); lanes();
      if (pretend) return import('./pretend.js').then(m => { play = m.makePretend({ world:G.world, q, party, clock }); return glass(); });
      return invited ? Promise.all([connecting().then(arrive), rehearse()]) : null; },
    // Up again. With friends about you start in a lane of your own, and stand until you push off.
    top(){ if (!friends.size) return undefined; if (!fixed) q.set('light', '1'); return places.lane(me.colour); },
    began(){ guide = null; if (!friends.size) return; alone(); G.ride.resting = true; let d = ran || steps - began > 45 * 120 ? day + 1 : day; for (const f of friends.values()) d = max(d, f.day); began = steps; ran = false; light(d); },
    // After the hands were read: buttons of ours; while you type, or show the invitation, your skier brakes, stands and is safe; and who has no hands on the controls yet is led along behind their friend.
    hands(h, dt){ const p = h.pad, hit = i => { const on = (p?.buttons[i]?.value || 0) > .4, new_ = on && !wasPad[i]; wasPad[i] = on; return new_; };
      if (p) { const b = hit(1), a = hit(0), x = hit(2), w = [12, 15, 13, 14].map(hit).indexOf(true); if (screen?.card) { if (b) screen.close(); else if (a) screen.copy(); } else if (b && button.on) party.invite(); else if (friends.size && !hold.size) { if (x) party.go(); if (w >= 0) party.say(WORDS[w]); } }
      h.held = hold.size > 0 || TOUCH && !p; const s = G.ride.s, touched = h.any && h.source !== 'pilot' && !deaf; if (deaf) { h.source = 'led'; if (steps % 60 === 0) hush(true); } if (hold.size) { Object.assign(h, { x:0, y:0, press:0, brake:1, jump:false, again:false, view:false, any:true }); return; }
      if (deaf && !guide && steps % 30 === 0 && h.source !== 'pilot') guide = host() || null; if (guide && (touched || !friends.has(guide.id))) guide = null; if (guide && guide.here && !(h.source === 'pilot')) { if (steps % 60 === 0 && !guide.s.air && !guide.s.crash && (far(guide) > 90 || far(guide) > 30 && guide.s.y > s.y + 5)) land(guide); else Object.assign(h, places.follow(s, guide), { any:true, again:false }); if (h.press || h.x) G.ride.resting = false; } },
    step(dt){ steps++; const s = G.ride.s; calm = s.speed < .3 && !s.crash || s.home?.still > 2.5 ? calm + dt : 0; play?.step(dt); if (!friends.size && !net) return;
      for (const f of [...friends.values()]) { const m = f.mate; if (f.going && steps - f.going > (f.s.speed < .3 ? 150 : 420)) { party.remove(f.id, 'now'); continue; } if (!m) continue; if (m.step(dt)) { f.run = m.runs; f.late = m.stat.late; f.typing = m.typing; if (!f.here) { f.here = true; f.from = { x:m.s.x, z:m.s.z }; f.first = m.s.t; bus.emit('friend', { id:f.id }); puff(f, .9); if (coming > steps && !own && hypot(s.x - G.world.start.x, s.z - G.world.start.z) < 60) { coming = 0; land(host() || f); } } const T = f.trail, o = f.s; if (!T.length || steps - T[T.length - 1].at >= 12) { T.push({ at:steps, x:o.x, z:o.z, go:o.speed > 1 ? atan2(o.vx, o.vz) : o.yaw, speed:o.speed, ok:!o.air && !o.crash }); if (T.length > 120) T.shift(); } }
        if (f.said && (f.said.t += dt) > f.said.long) f.said = null; f.tokens = min(TOGETHER.burst + 1, f.tokens + dt / TOGETHER.every); }
      if (me.said && (me.said.t += dt) > me.said.long) me.said = null; tokens = min(TOGETHER.burst, tokens + dt / TOGETHER.every); net?.step(); },
    frame(dt, cam){ net?.frame(dt); const s = G.ride.s; for (const f of friends.values()) if (f.past && f.here) redraw(f); button.show(!screen?.card && !hold.has('write') && !TOUCH && (calm > TOGETHER.calm && (!s.home || s.home.still > 3) || steps < TOGETHER.opening * 120 && s.speed < 7 && !manual) && !(q.has('manual') && !q.has('button')), friends.size, G.hands.source === 'pad'); G.hands.free = button.on && calm > TOGETHER.calm; screen?.frame(dt, cam); },
  };
  const connecting = async () => { while (!net) await wait(20); };

  // The tracks a friend has made before we came: laid again, a little in every picture, so that nothing stutters.
  const P = { x:0, z:0, vx:0, vz:0, speed:0, skid:0, crash:null, snow:null, skis:[{}, {}] };
  function redraw(f){ const g = G.guests.get(f.id), p = f.past, L = p.list; if (!g) return; if (!g.past || L.length < 2) { f.past = null; return; }
    if (p.end === undefined) { p.end = L.length - 1; let best = 30, t = 0; for (let i = L.length - 1; i > max(0, L.length - 60); i--) { const d = hypot(L[i].x - f.from.x, L[i].z - f.from.z); if (d < best) { best = d; p.end = i; } } // up to where we first saw them
      L.forEach((o, i) => { if (i) t += min(3, hypot(o.x - L[i - 1].x, o.z - L[i - 1].z) / max(1.5, (o.v + L[i - 1].v) / 2)); o.t = t; }); p.t0 = f.first - L[p.end].t; return; } // and when: worked out from the speeds, backwards from there
    const t0 = performance.now(); while (performance.now() - t0 < .7) for (let k = 0; k < 8; k++) { if (p.i >= p.end) { f.past = null; for (const s of P.skis) s.on = false; g.past(P); return; } const a = L[p.i], b = L[p.i + 1]; places.along(a, b, p.u, P); P.t = max(0, p.t0 + a.t + (b.t - a.t) * p.u); g.past(P); p.u += .45 / max(.45, hypot(b.x - a.x, b.z - a.z)); if (p.u >= 1) { p.i++; p.u = 0; } } }
  return api;
}
