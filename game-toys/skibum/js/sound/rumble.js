// The controller as a second instrument. Four voices: the heavy motor (left, slow, ~60 ms to wake) carries load and blows, the light one (right, quick, ~30 ms) carries edge and snow,
// and on an Xbox controller in Chrome the small motor under each trigger: the finger that presses the ski feels it bite.
// What makes it speak is silence: nothing while the skis are light, nothing in the air, and a held load fades by half so that the hands never go numb.
import { SOUND } from './tuning.js';
const { min, max, abs, sin, random, hypot, exp } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, n0 = v => Number.isFinite(v) ? v : 0;

export class Rumble {
  constructor(now = () => performance.now()) { this.now = now; this.kicks = []; this.out = { heavy:0, light:0, lt:0, rt:0 }; this.sent = { heavy:0, light:0, lt:0, rt:0 }; this.at = -1e9; this.was = 0; this.lim = 0; this.haste = 0; this.swell = 0; this.fresh = 1; this.gone = 0; this.t = 0; this.shake = 0; this.shakeT = 0; this.tick = 0; this.count = 0; this.urgent = false; }
  // a short blow: seconds, then strength on each motor
  kick(sec, heavy, light, rt = 0, lt = 0, wait = 0) { if (this.kicks.length < 12) this.kicks.push({ t:-wait, sec, heavy, light, rt, lt }); this.urgent = true; }
  hear(name, e = {}) {
    const K = SOUND;
    if (name === 'bite') { const p = clamp(.35 + .5 * (n0(e.load) - 1.1), .25, 1) * K.biteKick; this.kick(.05, .10 * p, .95 * p, .8 * p); this.kick(.06, .30 * p, .15 * p, 0, 0, .05); }
    else if (name === 'edge') { if (n0(e.speed) > 5) this.kick(.03, 0, .22 * K.biteKick, .15 * K.biteKick); }
    else if (name === 'pop') { const p = n0(e.power) * K.releaseTick; this.kick(.035, 0, 1.1 * p, 1.3 * p); this.gone = max(this.gone, .16); }
    else if (name === 'slip') { this.gone = .11; this.kick(.09, .75 * K.skidShake * (.5 + n0(e.amount)), .3, 0, 0, .11); }
    else if (name === 'takeoff') { this.kicks.length = 0; this.kick(.03, 0, .25); }
    else if (name === 'land') { const p = (.25 + .85 * n0(e.power)) * K.landKick; this.kicks.length = 0; this.kick(.09, p, .7 * p, .5 * p, .5 * p); this.kick(.10 + .10 * p, .45 * p, .12 * p, 0, 0, .09); if (e.clean === false) this.kick(.08, .5 * p, .5 * p, 0, 0, .24); }
    else if (name === 'crash') { const p = K.crashKick; this.kicks.length = 0; this.kick(.16, p, p, .8 * p, .8 * p); }
    else if (name === 'up') { this.kick(.03, 0, .3); this.kick(.03, 0, .3, 0, 0, .2); }
    else if (name === 'brush') this.kick(.07, .25 * n0(e.power), .7 * n0(e.power), 0, 0);
    else if (name === 'start') { this.kicks.length = 0; this.was = this.swell = 0; this.fresh = 1; this.gone = 0; }
  }
  // what the hands should feel now, 0..1 on each motor. tell = the same small events the ears got (lumps, tumbles)
  feel(dt, s, tell = []) {
    const K = SOUND, o = this.out, w = s.snow || {}, v = n0(s.speed), load = n0(s.load), on = !s.crash && !(s.air > 0) ? 1 : 0, vn = clamp(v / 26, 0, 1.2), carve = n0(s.carve), firm = 1 - n0(w.powder), edge = clamp(abs(n0(s.edge)) / .9, 0, 1), chat = n0(s.chatter); this.t += dt; o.heavy = o.light = o.lt = o.rt = 0;
    for (const e of tell) { if (e[0] === 'lump') this.kick(.045, .55 * e[1], .30 * e[1]); else if (e[0] === 'tumble') this.kick(.08, .85 * e[1] * K.crashKick, .5 * e[1]); }
    // load through the belly of the turn: the swell is felt, not the holding. A steady load fades to a third within a second; every further squeeze wakes it again
    const push = on * ease(1.0, 2.45, load) ** .75 * ease(3, 7, v) * (.35 + .65 * carve), rise = max(0, (push - this.was) / max(dt, .004)); this.was = push; this.swell = max(this.swell * exp(-dt / .30), min(1, rise * .55)); this.fresh = push < .10 ? 1 : max(.12, this.fresh - dt * (.95 - .35 * push)); const felt = push * (.62 * this.fresh + .02) + .55 * this.swell * push;
    o.heavy += K.carveHold * 1.6 * felt * (1 + .5 * n0(w.powder)); o.rt += K.finger * .75 * felt * clamp(n0(s.press) * 1.4, 0, 1);
    // the snow under the edge: fine and steady on corduroy, single hard ticks on ice, slow swells in powder
    const run = on * vn * (.25 + .75 * edge * clamp(load, 0, 1.6)) * ease(.25, .7, load); if ((this.tick -= dt) < 0) { this.tick = .045 + .05 * random(); this.grain = random(); if (w.ice > .3 && run > .15 && random() < .55 * w.ice) this.kick(.03, 0, K.texture * (.8 + 1.0 * random()) * min(1, .4 + run)); if (w.chop > .3 && run > .2 && random() < .25) this.kick(.04, K.texture * random(), K.texture * .5); }
    if (w.groom > .4 && run > .10 && (this.grain || 0) > .58) o.light += (.05 + K.texture * .22 * run) * (.45 + .55 * this.fresh);   // corduroy: soft single ticks, not a hum
    o.light += K.texture * run * (n0(w.groom) * (.06 + .20 * (this.grain || 0)) + .12 * n0(w.chop) + .05 * n0(w.ice)) * (.25 + .75 * this.fresh); o.heavy += K.texture * n0(w.powder) * on * vn * (.22 + .26 * sin(this.t * 7.3) * sin(this.t * 2.9 + 1)) * min(1.4, load);
    // the warning: the edge starts to flutter, ten times a second, harder the closer it is
    const lim = n0(s.limit); this.haste += (clamp((lim - this.lim) / max(dt, .004), 0, 3) - this.haste) * min(1, dt * 14); this.lim = lim; const near = on * firm * max(chat, ease(K.warnFrom + .04 - .1 * n0(w.ice), 1.0, lim + min(.28, this.haste * K.foresight)) * .6) * ease(5, 11, v); if (near > .05) { const beat = this.t * 10.5 % 1 < .5 ? 1 : 0; o.light = o.light * .5 + beat * K.warnBuzz * near; o.rt += beat * K.finger * .8 * K.warnBuzz * near; }
    // scraping: rough and uneven on the heavy motor
    const scrape = on * n0(s.skid) * clamp(v * abs(sin(n0(s.slip))) / 9, 0, 1) * (.35 + .65 * firm); if ((this.shakeT -= dt) < 0) { this.shakeT = .05 + .05 * random(); this.shake = .35 + .65 * random(); } o.heavy += K.skidShake * scrape * this.shake; o.light += K.skidShake * .35 * scrape * (1 - this.shake); o.lt += K.finger * .5 * scrape * this.shake * clamp(n0(s.smear) * 1.3, 0, 1);
    if (s.crash) o.heavy += .25 * clamp(v / 12, 0, 1) * this.shake; const fast = ease(24, 33, v); o.light += K.windShake * fast * (.3 + .7 * random());
    if ((this.gone -= dt) > 0) o.heavy = o.light = o.lt = o.rt = 0;   // letting go is felt as nothing at all
    for (let i = this.kicks.length - 1; i >= 0; i--) { const k = this.kicks[i]; k.t += dt; if (k.t > k.sec) { this.kicks.splice(i, 1); continue; } if (k.t < 0) continue; o.heavy = max(o.heavy, k.heavy); o.light = max(o.light, k.light); o.rt = max(o.rt, k.rt * K.finger); o.lt = max(o.lt, k.lt * K.finger); }
    for (const k in o) { const x = clamp(o[k] * K.rumble, 0, 1); o[k] = x < .06 ? 0 : x; } return o;                             // below that the motors only hum
  }
  frame(dt, s, hands, tell) {
    const o = this.feel(dt, s, tell); if (hands?.source !== 'pad' || !SOUND.rumble) { if (this.on) this.stop(); return; }
    const pads = navigator.getGamepads?.() || []; let pad = null; for (const p of pads) if (p?.connected && p.vibrationActuator && (!pad || p.mapping === 'standard')) pad = p; if (!pad) return; this.send(pad.vibrationActuator, o);
  }
  // Each message is a small packet over the air to the controller. Blows go out at once, the rest at most rumbleRate times a second and only when something has changed.
  send(motor, o) {
    const t = this.now(), since = t - this.at, l = this.sent, change = max(abs(o.heavy - l.heavy), abs(o.light - l.light), abs(o.rt - l.rt), abs(o.lt - l.lt)), any = o.heavy + o.light + o.rt + o.lt > 0, was = l.heavy + l.light + l.rt + l.lt > 0;
    if (!any && !was) { this.on = false; return; } const gap = this.urgent && change > .15 ? 15 : 1000 / SOUND.rumbleRate; if (since < gap || (change < .04 && since < 140 && any === was)) return;
    const triggers = motor.effects ? motor.effects.includes('trigger-rumble') : false; this.at = t; this.urgent = false; this.on = any; this.count++; Object.assign(l, o);
    // 220 ms and then it stops by itself, should the page ever hang
    try { motor.playEffect(triggers ? 'trigger-rumble' : 'dual-rumble', triggers ? { duration:any ? 220 : 1, startDelay:0, strongMagnitude:o.heavy, weakMagnitude:o.light, leftTrigger:o.lt, rightTrigger:o.rt } : { duration:any ? 220 : 1, startDelay:0, strongMagnitude:o.heavy, weakMagnitude:max(o.light, o.rt * .5) })?.catch?.(() => {}); } catch (e) { /* no motor */ }
  }
  stop() { this.kicks.length = 0; this.on = false; Object.assign(this.sent, { heavy:0, light:0, lt:0, rt:0 }); try { for (const p of navigator.getGamepads?.() || []) p?.vibrationActuator?.reset?.()?.catch?.(() => {}); } catch (e) { /* no motor */ } }
}
