// Everything heard and felt in the controller. See docs/sound.md. This file only connects: ride -> listen.js -> audio thread (worklet.js, dsp.js), and ride -> rumble.js.
//   ?sound=0 silent · ?song=0 without the tone in the carve · ?rumble=0 · M = mute · ?mix=wind:-6,carve:3 turns any number in tuning.js
import { SOUND } from './tuning.js'; import { Listener } from './listen.js'; import { Around } from './around.js'; import { Company } from './company.js'; import { Rumble } from './rumble.js'; import { unpack } from './bank.js';

export function makeSound({ bus, q = new URLSearchParams(), world }) {
  for (const m of (q.get('mix') || '').split(',')) { const [k, v] = m.split(':'); if (k in SOUND && Number.isFinite(+v)) SOUND[k] = +v; } if (q.get('song') === '0') SOUND.song = -90; if (q.get('rumble') === '0') SOUND.rumble = 0;
  const off = q.get('sound') === '0', ears = new Listener(), around = new Around(world), company = new Company(), rumble = new Rumble(), base = new URL('.', import.meta.url), assets = new URL('../../assets/sound/', import.meta.url);
  let ctx = null, node = null, failed = 0, muted = false, waking = null, retry = 0, yaw = null, note = [];
  // Recorded snow comes in two parts, first what the first turns need. Nobody waits for it: the voices that are made of numbers sound at once, the recorded ones join in as they arrive.
  let come = {};
  const give = () => { const bank = come, l = Object.values(bank); if (node && l.length) { come = {}; node.port.postMessage({ bank }, l.map(x => x.buffer)); } };
  const load = off ? null : (async () => { const head = await (await fetch(new URL('bank.json', assets))).json(), ear = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 48000);
    for (const f of head.files) { const x = await ear.decodeAudioData(await (await fetch(new URL(f.file, assets), f === head.files[0] ? {} : { priority:'low' })).arrayBuffer()), o = unpack(x.getChannelData(0), f, head); Object.assign(come, o); give(); } })(); load?.catch(e => console.warn('sound', e));
  if (!off) for (const f of ['worklet.js', 'dsp.js', 'parts.js', 'recipes.js', 'guests.js', 'tune.js']) fetch(new URL(f, base)).catch(() => {}); // so that the first press finds them here

  // A browser gives no sound before the first press. Any press will do, also a button on the controller: hands.js reads it, and the browser counts that as a press.
  async function wake() {
    if (off || waking || document.hidden || failed > 2) return; if (ctx) { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); return; }
    waking = (async () => { let c = null; try { c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint:'interactive', sampleRate:48000 }); await c.audioWorklet.addModule(new URL('worklet.js', base)); node = new AudioWorkletNode(c, 'mountain', { numberOfInputs:0, outputChannelCount:[2] }); node.connect(c.destination); node.port.onmessage = ({ data }) => { api.meter = data; }; ctx = c; tune(); give(); node.port.postMessage({ vol:muted ? 0 : 1 }); if (c.state !== 'running') c.resume().catch(() => {}); } catch (e) { failed++; c?.close?.().catch(() => {}); console.warn('sound', e); } waking = null; })(); // where there is no sound to be had, ski on without: three tries, not four a second for ever
  }
  const duet = tell => { const mine = company.join && tell.find(e => e[0] === 'replay'); if (mine) tell.push(['others', company.set(mine[1])]); };
  const tune = () => node?.port.postMessage({ tune:{ ...SOUND } });
  for (const n of ['pointerdown', 'keydown', 'touchend', 'gamepadconnected']) addEventListener(n, () => { if (n !== 'gamepadconnected' || navigator.userActivation?.hasBeenActive) wake(); }, { passive:true });
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') && !e.target?.isContentEditable && !e.defaultPrevented && !e.metaKey && !e.ctrlKey) { muted = !muted; node?.port.postMessage({ vol:muted ? 0 : 1 }); } });
  // A hidden window: fade, then rest. Back again: go on where the ride is.
  document.addEventListener('visibilitychange', () => { rumble.stop(); if (!ctx) return; if (document.hidden) { node.port.postMessage({ vol:0 }); setTimeout(() => { if (document.hidden) ctx.suspend().catch(() => {}); }, 160); } else { ctx.resume().catch(() => {}); node.port.postMessage({ vol:muted ? 0 : 1 }); } });
  addEventListener('pagehide', () => rumble.stop());
  bus.on('*', (e, n) => { ears.hear(n, e); rumble.hear(n, e); company.hear(n, e); }); company.top = around.top; company.end = around.end;

  const api = { SOUND, tune, ears, rumble, get ctx() { return ctx; }, get node() { return node; }, meter:null, muted:() => muted,
    frame(dt, s, hands, cam, friends) {
      if (!dt) return; if (!off && (!ctx || ctx.state !== 'running') && (retry -= dt) < 0) { retry = .25; if (navigator.userActivation?.hasBeenActive) wake(); }
      const e = cam?.matrixWorld?.elements; yaw = e ? Math.atan2(-e[8], -e[10]) : s.yaw; const view = around.look(dt, s, yaw), tell = ears.frame(dt, s, view), with_ = company.frame(dt, s, yaw, friends, view); if (with_) duet(tell);
      if (node && ctx.state === 'running') node.port.postMessage(with_ ? { p:ears.p, e:tell.length ? tell : undefined, g:with_.g || undefined, ge:with_.e || undefined } : { p:ears.p, e:tell.length ? tell : undefined }); rumble.frame(dt, s, hands, tell);
    },
    reset() { around.reset(); rumble.stop(); } };
  return api;
}
