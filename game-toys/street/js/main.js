import { makeGame, DT } from './core/game.js';
import { makeGround } from './core/ground.js';
import { BOTS } from './core/bots.js';
import { makeHands } from './hands/input.js';
import { makeShow } from './look/show.js';
import { makeSound } from './sound/sound.js';
const Q = new URLSearchParams(location.search), canvas = document.getElementById('c'), $ = id => document.getElementById(id);
const town = await (await fetch(`town/${(Q.get('town') || 'oldtown').replace(/[^a-z0-9-]/g, '')}.json`)).json(), ground = makeGround(town); let seed = +(Q.get('seed') || 1), feed = null;
let game = makeGame(town, { seed, ground }); const hands = makeHands(canvas); let paused = false, bot = Q.has('bot') ? BOTS[Q.get('bot')](game) : null, tape = [];
const maxPix = +(Q.get('px') || 3300000), fit = () => { const d = Math.min(devicePixelRatio || 1, Math.sqrt(maxPix / (innerWidth * innerHeight))); const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }; fit(); addEventListener('resize', fit);
let show; try { show = await makeShow(canvas, game); } catch (e) { $('sorry').textContent = 'Needs a browser with WebGL 2.'; throw e; }
show.reset();
const sound = makeSound(); hands.on.gesture = () => sound.start(); hands.on.lost = () => { if (!bot) { paused = true; $('pause').className = 'on'; } };
const pace = { k: 1, hold: 0, slow: 0, slowK: 0.4 };
function feel(e, y) {
  if (e.kind === 'dash') hands.rumble(0.5 + 0.5 * e.c, 0.6, 0.18); else if (e.kind === 'land') { if (e.c > 8) { hands.rumble(Math.min(1, 0.3 + e.c * 0.02), 0.5, 0.22); pace.hold = Math.min(0.075, 0.02 + e.c * 0.0012); } } else if (e.kind === 'bite') hands.rumble(0.8, 0.8, 0.2); else if (e.kind === 'match') hands.rumble(1, 1, 0.5); else if (e.kind === 'lit') hands.rumble(0.25, 0.5, 0.2); else if (e.kind === 'snap') hands.rumble(0.4, 0.2, 0.12); void y;
}
let steps = 0; const step = I => { feed?.(); game.step(I); tape.push(I); show.tick(DT); let n = 0; for (const e of game.events) { if (e.kind === 'burst') n++; feel(e, game.you); } if (n > 14) { pace.slow = Math.min(0.30, pace.slow + n * 0.004); hands.rumble(Math.min(1, n * 0.02), 0.7, 0.16); } sound.tell(game.events, game.you); show.tell(game.events, game.you); game.events.length = 0; steps++; };
const again = () => { if (!Q.has('seed')) seed++; feed = null; game = makeGame(town, { seed, ground }); if (bot) bot = BOTS[Q.get('bot')](game); show.setGame(game); show.reset(); tape = []; acc = 0; api.game = game; };
let acc = 0, last = performance.now(), hint = 0;
function frame(now) {
  requestAnimationFrame(frame); if (api.manual) return; let real = Math.min(0.1, (now - last) / 1000); last = now; hands.poll(); if (hands.again) again(); if (hands.pause) { paused = !paused; $('pause').className = paused ? 'on' : ''; } else if (paused && hands.any) { paused = false; $('pause').className = ''; }
  let dt = paused ? 0 : real; if (pace.hold > 0) { pace.hold -= real; dt *= 0.08; } else if (pace.slow > 0) { pace.slow -= real; pace.k += (pace.slowK - pace.k) * 0.4; } else pace.k += (1 - pace.k) * 0.15; dt *= pace.k; acc += dt; let n = 0; while (acc >= DT && n++ < 5) { acc -= DT; step(bot ? bot(game) : hands.take()); } if (n > 5) acc = 0;
  const y = game.you; hands.bed = paused ? [0, 0, 0] : [y.load * 0.16 + y.press * 0.20, y.load * 0.35 * (0.4 + 0.6 * y.open), y.open * (0.10 + 0.55 * y.load)]; hands.shiver(real); sound.frame(real, game); if (sound.ctx) { const run = !paused && !document.hidden; if (run !== (sound.ctx.state === 'running')) run ? sound.ctx.resume() : sound.ctx.suspend(); } show.draw(Math.min(1, acc / DT), dt, real); show.pace(real); hint += real; if (hint > 0.4) $('hint').className = hands.device + (y.steps > 14 && game.time > 7 ? ' gone' : '');
}
// for testing: stand somewhere, let the tide come from somewhere
const scene = (at, from, rate = 150, first = 500) => { game = makeGame(town, { seed, ground, sea: false }); const y = game.you; y.x = y.px = at[0]; y.z = y.pz = at[1]; y.gaze = y.pgaze = y.beam = y.pbeam = Math.atan2(from[0][1] - y.z, from[0][0] - y.x); for (const l of game.lamps) if (Math.hypot(l.x - at[0], l.z - at[1]) > 16) { l.fuel = 0; game.lit--; } if (Q.has('bot')) bot = BOTS[Q.get('bot')](game); show.setGame(game); show.reset(); api.game = game; let made = 0, owe = 0; feed = () => { owe += (made < first ? rate * 2.5 : rate) * DT; while (owe >= 1) { owe--; const f = from[(game.dice.next() * from.length) | 0]; for (let t = 0; t < 6; t++) { const x = f[0] + (game.dice.next() - 0.5) * 14, z = f[1] + (game.dice.next() - 0.5) * 14; if (ground.wall(x, z) > 0.35 && ground.sees(f[0], f[1], x, z)) { game.tide.add(x, z, 0, 0); made++; break; } } } }; };
const api = window.street = { scene, sound, game, hands, show, step, again, pace, tape: () => tape, manual: Q.has('manual'), draw: (al = 1, dt = 1 / 60) => show.draw(al, dt, dt), run(sec, seen = 45) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { step(bot ? bot(game) : (typeof api.input === 'function' ? api.input(game) : api.input) || { mx: 0, my: 0, turn: 0, look: 0, tilt: 0, pour: 0, dash: false }); if (n - i <= seen) show.draw(1, 1 / 60, 1 / 60); } }, bot(name) { bot = name ? BOTS[name](game) : null; } };
$('wait').className = 'gone'; requestAnimationFrame(frame);
