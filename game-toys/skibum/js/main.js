// Who steps when. The lead owns this file; see docs/CONTRACT.md.
import * as T from 'three';
import { Bus } from './core/bus.js'; import { DT, makeClock, between } from './core/clock.js'; import { makeHands } from './ride/hands.js'; import { Ride } from './ride/ride.js'; import { makeCamera } from './ride/camera.js';
import { makeWorld } from './world/world.js'; import { makeSkier } from './skier/skier.js'; import { makeSound } from './sound/sound.js'; import { makeTogether } from './together/together.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
const bus = new Bus(), together = makeTogether({ bus, q }), friends = together.friends, guests = new Map(), scene = new T.Scene(), world = await makeWorld({ renderer, bus, q }), hands = makeHands(q), ride = new Ride(world, bus), camera = makeCamera({ bus, q });
await world.build(scene, camera.cam, renderer); const skier = makeSkier({ scene, bus, world, renderer, camera:camera.cam, colour:together.colour }), sound = makeSound({ bus, q, world });
const put = (at, speed) => { ride.reset(at, speed); camera.cut(); skier.reset(); sound.reset(); }, again = () => { put(together.top()); together.began(); };
// Friends (docs/CONTRACT.md): each has a skier of their own here, made when they are first seen.
const guest = (bus, colour, id) => makeSkier({ scene, bus, world, renderer, camera:camera.cam, colour, guest:true, id });
bus.on('friend', ({ id }) => { const f = friends.get(id); guests.set(id, guest(f.bus, f.colour, id)); }); // (a guest starts afresh by itself when its own bus says start)
bus.on('friendGone', ({ id }) => { guests.get(id)?.dispose?.(); guests.delete(id); });
let sharp = 0; function size(){ sharp = devicePixelRatio; const w = innerWidth, h = innerHeight, px = +q.get('px') || 3.2e6; renderer.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt(px / (w*h)))); renderer.setSize(w, h, false); camera.cam.aspect = w/h; camera.cam.updateProjectionMatrix(); world.resize?.(w, h); }
addEventListener('resize', size); size();
let was = false; const clock = makeClock(performance.now());
function step(){ hands.read(DT, ride); together.hands(hands, DT); if (hands.again && !was) again(); was = hands.again; ride.step(DT, hands); skier.step(DT, ride.s, hands); together.step(DT); for (const [id, g] of guests) g.step(DT, friends.get(id).s); }
function frame(dt){ camera.frame(dt, ride.s, world, hands); world.frame(dt, camera.cam, ride.s); skier.frame(dt, ride.s, hands); for (const [id, g] of guests) g.frame(dt, friends.get(id).s); sound.frame(dt, ride.s, hands, camera.cam, friends); together.frame(dt, camera.cam); world.render ? world.render(renderer, scene, camera.cam, dt) : renderer.render(scene, camera.cam); }
// game.run(seconds) plays without waiting for the clock (tests and pictures). ?manual = it stands still until then.
export const game = window.game = { T, bus, scene, world, ride, hands, camera, skier, sound, renderer, together, friends, guests, guest, again, put, frame, run(sec){ for (let t = 0; t < sec; t += 1/60) { step(); step(); camera.frame(1/60, ride.s, world, hands); world.frame(1/60, camera.cam, ride.s); skier.frame(1/60, ride.s, hands); for (const [id, g] of guests) g.frame(1/60, friends.get(id).s); together.frame(1/60, camera.cam); } frame(0); } };
const arrive = together.enter(game); if (arrive) await arrive; // only somebody who was invited (or ?friends=) waits here
if (q.has('manual')) frame(0); else renderer.setAnimationLoop(now => { if (sharp !== devicePixelRatio) size(); /* over to another screen */ const { steps, dt, ahead } = clock(now); for (let i = 0; i < steps; i++) step(); const back = between([ride.s, ...[...friends.values()].map(f => f.s)], ahead); frame(dt); back(); });
// The graphics chip forgot everything (the computer slept, a driver gave up): what was painted once, light and snow, can't be had back, so the page starts again, and you stand where you were.
canvas.addEventListener('webglcontextrestored', () => { try { if (Date.now() - sessionStorage.getItem('skibum-lost') < 2e4) return; /* not over and over */ const s = ride.s; sessionStorage.setItem('skibum-lost', Date.now()); sessionStorage.setItem('skibum-back', JSON.stringify([s.x, s.z, s.yaw, world.lookName])); } catch (e) {} location.reload(); });
try { const b = JSON.parse(sessionStorage.getItem('skibum-back')); sessionStorage.removeItem('skibum-back'); if (b && !arrive && b.slice(0, 3).every(Number.isFinite)) { put({ x:b[0], z:b[1], yaw:b[2] }, 0); world.lightUp(b[3]); ride.resting = true; } } catch (e) {}
window.ready = true;
