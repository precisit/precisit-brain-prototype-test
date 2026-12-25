// The line between friends: a jsflow room (browsers talk directly to each other; https://jsflow.com/docs). Fetched only when somebody invites or is invited.
// What goes: 20 small parcels a second to each friend (pack.js), best effort; and a few letters that must arrive: hello, words, tracks, "my window is hidden".
import { pack, unpack, unpackLine, packLine, enc, dec, tame, SAY, WIRE } from './pack.js'; import { Sender } from './send.js';
export const NET = {
  sdk: 'https://cdn.jsflow.com/v1.3.4/jsflow.js',   // pinned; index.html holds its fingerprint
  app: 'pk_T8xAPJjv8dicMROlW1U3uIBUscIudu3aFvD3',   // a publishable key: made to be seen, works only from the addresses its owner allows
  room: 22,            // letters in a room's name, 6 bits each: nobody guesses it
  parcels: [30, 60],   // a second and at once: more than this from one friend is thrown away unread
  letters: [6, 20],
  flood: 4000,         // messages a second from all: somebody means harm. We leave and ski on alone
  gone: 10, asleep: 150, // s   how long we wait for somebody whose line broke, and for somebody whose phone sleeps
  line: 2.5,           // s   after a hello, the tracks so far are sent
};
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const newRoom = () => [...crypto.getRandomValues(new Uint8Array(NET.room))].map(b => ALPHABET[b & 63]).join('');
const keep = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }, wait = ms => new Promise(r => setTimeout(r, ms));

export function makeNet({ party, room:name, invited, sdk = null }){ // sdk: a stand-in for the tests
  const { me, friends, bus } = party, who = new Map(), told = new Set(), stat = { sent:0, bytes:0, got:0, thrown:0, joins:0, up:0 }; let jf = sdk, room = null, over = false, sender = null, first = true, tick0 = 0, tickN = 0, diary = [], drawn = null, state = 'joining', present = null, second = 0, count = 0, colourMoves = 0, hidden = false;
  let mine = null; try { mine = JSON.parse(keep('skibum-me') || 'null'); } catch (e) {} if (!mine || mine.room !== name || typeof mine.uid !== 'string') mine = { room:name, uid:newRoom().slice(0, 10), since:Date.now(), colour:invited ? -1 : 0 }; me.colour = Math.max(0, mine.colour); const save = () => keep('skibum-me', JSON.stringify(mine)); save();
  const listeners = new Set(), say = s => { if (s !== state) { state = s; for (const f of listeners) f(s); } };

  let said = 0; const hello = () => enc({ k:'hi', v:WIRE, n:++said, uid:mine.uid, name:me.name, colour:mine.colour, since:mine.since, day:me.day, away:hidden });
  const to = (id, b) => { try { room?.sendReliable(id, b)?.catch?.(() => {}); } catch (e) {} }, all = b => { for (const id of who.keys()) to(id, b); };

  // ---- colours: everybody claims one; two who claim the same settle it alike on every screen: who came first keeps it
  const taken = () => { const s = new Set(); for (const f of friends.values()) if (f.claim >= 0 && !f.going) s.add(f.claim); return s; };
  function settle(){ const before = mine.colour; if (mine.colour < 0) { if (![...who.values()].some(w => w.hi) && !(present === 0 || api.settled)) return; }
    const rival = [...friends.values()].find(f => f.claim === mine.colour && (f.since < mine.since || (f.since === mine.since && f.uid < mine.uid))); if (mine.colour < 0 || rival) { const t = taken(); let c = 0; while (t.has(c) && c < 8) c++; if (c < 8 && colourMoves < 12) { colourMoves++; mine.colour = c; } }
    if (mine.colour !== before) { save(); me.colour = Math.max(0, mine.colour); party.painted(); all(hello()); } }

  function peer(id, up, info){ if (over) return; const w = who.get(id);
    if (up) { if (!w) who.set(id, { id, hi:false, tokens:NET.parcels[1], words:NET.letters[1], lines:0, down:0, last:performance.now() }); else w.down = 0; const f = friends.get(id); if (f) { f.lost = false; f.away = !!f.asleep; } to(id, hello()); stat.up++; }
    else if (w) { if (info?.why === 'left') drop(id, 'left'); else { w.down = performance.now(); const f = friends.get(id); if (f) f.lost = f.away = true; else drop(id, 'lost'); } } }
  const drop = (id, why) => { who.delete(id); told.delete(id); party.remove(id, why); };

  function letter(id, w, b){ if (w.words < 1) { stat.thrown++; return; } w.words--; if (b[0] === (WIRE << 4 | 2)) { if (w.lines++ > 6) return; const l = unpackLine(b); if (l) party.past(id, l); return; } if (b[0] === (WIRE << 4 | 3)) return ahead(id, b);
    const m = dec(b); if (!m) return; const f = friends.get(id);
    if (m.k === 'hi') { if (m.v !== WIRE) { party.other_version?.(); return; } const uid = typeof m.uid === 'string' ? m.uid.slice(0, 16) : ''; if (uid === mine.uid && room && room.id > id) { mine = { room:name, uid:newRoom().slice(0, 10), since:Date.now(), colour:-1 }; api.settled = true; save(); } // a tab that was doubled brought my papers along: one of us two gets new ones
      const colour = Number.isInteger(m.colour) && m.colour >= 0 && m.colour < 8 ? m.colour : -1; if (!f && friends.size >= party.most - 1) return; // full: we don't show a ninth
      for (const [old, o] of friends) if (old !== id && uid && o.uid === uid && (o.lost || o.going || !who.has(old) || performance.now() - who.get(old).last > 1200)) drop(old, 'back'); // the same person, who loaded the page again
      if (f && m.n < f.n) return; const was = f?.colour, g = party.add(id, { name:tame(m.name, SAY.name), colour:colour < 0 ? f?.colour ?? 1 : colour, uid }); g.claim = colour; g.n = Number.isFinite(m.n) ? m.n : 0; g.since = Number.isFinite(m.since) ? m.since : 0; if (Number.isInteger(m.day) && m.day >= 0 && m.day < 1e6) g.day = m.day; g.asleep = m.away === true; g.away = g.asleep || !!g.lost; if (was !== undefined && was !== g.colour) party.painted(g);
      if (!w.hi) { w.hi = performance.now(); w.due = w.hi + NET.line * 1000; } settle(); party.news?.(); return; }
    if (!f) return; if (m.k === 'say') { party.said(id, m.kind, m.text); return; } if (m.k === 'away') { f.asleep = m.on === true; f.away = f.asleep || !!f.lost; } }
  // Somebody hid their window: their skier has already braked and stopped over there, and here comes how.
  function ahead(id, b){ let p = 1, n = 0; while (p < b.length && n++ < 140) { const l = b[p++]; const o = unpack(b.subarray(p, p + l)); p += l; if (!o) return; party.hear(id, o, true); } }
  function message(id, b, info){ stat.got++; count++; if (over) return; let w = who.get(id); if (!w) { peer(id, true); w = who.get(id); } w.last = performance.now(); if (info?.reliable) return letter(id, w, b); if (w.tokens < 1) { stat.thrown++; return; } w.tokens--; const o = unpack(b); if (o) party.hear(id, o); else stat.thrown++; }

  async function open(){ for (let tries = 0; !over; tries++) { try { say('joining'); jf ||= await import(NET.sdk); const r = await jf.join({ app:NET.app, room:name }); if (over) { r.leave(); return; } room = r; stat.joins++; present = r.peersAtJoin ? r.peersAtJoin.present : null; api.at = performance.now(); r.on('message', message); r.on('peer', peer); r.on('state', s => { if (s === 'superseded') again(); else if (s === 'connected') say('open'); }); r.on('error', again); say('open'); settle(); party.news?.(); for (const id of r.peers()) peer(id, true); return; }
      catch (e) { const c = e?.code || (jf ? 'offline' : 'offline'); console.info('skibum: friends', c, e?.message || ''); api.why = c; if (['origin', 'unknown_app', 'unsupported_browser', 'blocked', 'quota', 'sdk_unsupported', 'wire', 'bad_room'].includes(c)) { say('no'); return; } say(c === 'too_many_rooms' || c === 'room_full' ? 'full' : 'trying'); if (e instanceof TypeError && !jf) await wait(2000); await wait(c === 'room_full' ? 2500 : Math.min(20000, 3000 * (1 + tries))); } } }
  function again(){ if (over) return; const r = room; room = null; for (const id of [...who.keys()]) drop(id, 'lost'); try { r?.leave(); } catch (e) {} setTimeout(open, 500); }

  const api = { stat, get room(){ return room; }, get sender(){ return sender; }, get state(){ return state; }, get present(){ return present; }, who, name, mine, at:0, why:'', live:false, settled:false, settle, onstate:f => listeners.add(f),
    say:(kind, text) => all(enc({ k:'say', kind, ...(kind === 'text' ? { text } : {}) })), tell(){ if (who.size) all(hello()); },
    // From now on the friends see me. Not before I stand where I am to be.
    begin(game){ sender = new Sender(game.world, game.ride, bus); drawn = game; api.live = true; bus.on('start', () => { diary = []; }); },
    step(){ if (!sender) return; if (first) { first = false; tick0 = performance.now() * .12; tickN = 0; } sender.step(tick0 + tickN++); if (!(sender.n % 6)) remember(); },
    frame(dt){ first = true; const now = performance.now(); if (now - second > 1000) { if (count > NET.flood) { console.warn('skibum: flooded, leaving'); api.leave(); say('no'); } count = 0; second = now; colourMoves = Math.max(0, colourMoves - .2); if (sender) settle(); for (const [id, w] of who) if (w.down && now - w.down > 1000 * (friends.get(id)?.asleep ? NET.asleep : NET.gone)) drop(id, 'lost'); }
      for (const w of who.values()) { w.tokens = Math.min(NET.parcels[1], w.tokens + dt * NET.parcels[0]); w.words = Math.min(NET.letters[1], w.words + dt * NET.letters[0]); if (w.due && now > w.due && sender) { w.due = 0; if (diary.length > 4) to(w.id, packLine(diary, sender.run)); } }
      if (!sender) return; for (let b; (b = sender.next());) { if (!room) continue; for (const id of who.keys()) { const w = who.get(id); if (w.down || !w.hi) continue; try { room.send(id, b); stat.sent++; stat.bytes += b.length; } catch (e) {} } } },
    leave(){ over = true; try { room?.leave(); } catch (e) {} room = null; for (const id of [...friends.keys()]) party.remove(id, 'now'); who.clear(); document.removeEventListener('visibilitychange', eye); try { sessionStorage.removeItem('skibum-me'); } catch (e) {} } };

  // My own track so far, for those who come later: a place every few metres.
  function remember(){ const s = drawn.ride.s, l = diary[diary.length - 1], d = l ? Math.hypot(s.x - l.x, s.z - l.z) : 9; if (d < Math.min(4.5, .5 + s.speed * .16)) return; diary.push({ x:s.x, z:s.z, yaw:s.yaw, go:s.speed > .5 ? Math.atan2(s.vx, s.vz) : s.yaw, edge:s.edge, load:s.load, skid:s.skid, sink:s.skis[0].sink || 0, v:s.speed, on:!s.air && !s.crash }); if (diary.length > 4000) diary.shift(); }

  // My window is hidden: pictures stop here. So my skier comes to a safe stop at once, and the friends get it in advance and see it happen.
  function eye(){ if (!sender || over) return; const hide = document.hidden; if (hide === hidden) return; hidden = hide;
    if (hide) { const { ride, skier } = drawn, h = { x:0, y:0, press:0, brake:1, jump:false, any:true }, batch = []; for (let b; (b = sender.next());) batch.push(b); for (let i = 0; i < 700 && (i < 24 || ride.s.speed > .05 || ride.s.crash || ride.s.air); i++) { if (ride.s.home?.still) break; ride.step(1 / 120, h); skier.step(1 / 120, ride.s, h); sender.step(); for (let b; (b = sender.next());) batch.push(b); } sender.last(); for (let b; (b = sender.next());) batch.push(b);
      let n = 1; for (const b of batch) n += b.length + 1; const out = new Uint8Array(n); out[0] = WIRE << 4 | 3; n = 1; for (const b of batch) { out[n++] = b.length; out.set(b, n); n += b.length; } if (batch.length) all(out); }
    else sender.sync(performance.now() * .12); all(enc({ k:'away', on:hide })); }
  document.addEventListener('visibilitychange', eye);
  addEventListener('pagehide', () => { try { room?.leave(); } catch (e) {} });
  open(); return api;
}
