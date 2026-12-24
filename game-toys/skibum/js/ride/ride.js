// The turn: a body on two edges. No pictures, no chance: same mountain + same hands = same run.
//
// The idea in five lines (docs/ride.md has the page):
//  1. The thumb asks for an edge. `roll` follows it like something with weight. The ski draws the arc that edge gives.
//  2. The arc and the hill decide the force; the body leans so that the force goes through the feet. So load is an answer, never an input.
//  3. The body stands on springy legs. When the lean swings from side to side the hips must pass over the feet: that is why it gets light between turns.
//  4. The edge holds what the snow lets it hold. Near the limit it chatters; beyond, it lets go and the skis drift wide until the hands ease.
//  5. A loaded ski is bent. Let it go in time and it gives the push back.
export const RIDE = {
  // --- the ski and the arc
  tightest: 7.8,      // m     tightest clean arc, full stick, at walking pace (a slalom ski: 6-8)
  pullG: 1.45,        // g     sideways pull a full stick asks for with quiet legs
  pressG: 2.5,        // g     the same with the trigger squeezed
  softPull: .74,      //       share of that pull deep snow lets you have: nothing to push hard against
  bendArc: .3,        //       share by which the arc tightens as the ski bends under load: the turn deepens by itself
  stickCurve: 1.2,    //       1 = straight line from thumb to edge, higher = finer near the middle
  // --- hands to edge
  quick: 13,          // 1/s   how fast the edges follow the thumb (higher = nervous, lower = lazy)
  swing: 6.6,         // 1/s   the fastest a body can be thrown from side to side (2 = all the way): small corrections are quick, big ones have weight
  quickLight: 3,      // 1/s   added when the skis are light: changing edges is easy just then
  bodyMass: 48,       // 1/s   how soon the body gets going and stops again when it falls across (lower = heavier)
  bodyMost: 6.8,      // rad/s the fastest it falls across
  bodyLead: .068,     // s     the body falls first, the skis follow
  kneesSlow: .18, kneesSmear: .12, // rad  how much further than the body the skis are tipped, by knees and hips: in slow turns, and scraping across
  // --- legs
  leanFrom: 52, leanMost: 72, // deg  from vertical: up to the first the whole body leans; beyond, the hips go in and the shoulders stay up, and it never lies flatter than the second
  float: .55,         //       and how much of that swing is left as lightness between two hard turns
  carry: .55, foldMost: 7, reachMost: 4.5, // share, m/s, m/s  how much a body rising from a deep lean lifts the hips; the fastest legs can fold (a hard landing) and stretch
  stance: .93, legMax: 1.06, legMin: .42,   // m  hips over the feet: standing, stretched, fully folded
  tuckDrop: .30, pressDrop: .05, coil: .24, // m  how much lower in a tuck, when pressing, when gathering for a jump
  legSpring: 70, legDamp: 11,   // 1/s2, 1/s   stiffer = every roll is felt, softer = the legs swallow it
  swallow: .42,       // m     how much the legs fold by themselves while the hips pass over the feet (0 = you fly at every change of edge)
  absorb: .6,         //       share of every bump and hollow the knees take away while you gather (button held)
  rolls: .6,          //       how much more than the truth you feel gentle rolls and hollows (0 = the truth, which is tamer than memory)
  jump: 4.5,          // m/s   leap from a fully gathered crouch
  stale: 1.1,         // s     held longer than this, letting go is no leap any more: you were only soaking up a bump
  style: .5, heli: 7, heliMost: 13, // rad, rad/s  how far the skis cross up in the air with the stick alone; how fast a helicopter turns (stick and left trigger)
  // --- grip: sideways force an edge holds, as a share of the force pressing it down
  hold: { groom:3.0, ice:1.32, powder:2.6, chop:2.35 },
  holdSet: { groom:.5, ice:1.25, powder:0, chop:.3 },    // extra once the edge has dug in
  digIn: { groom:7, ice:1.5, powder:4, chop:4 },         // 1/s how fast it digs in when loaded smoothly
  skidGrip: { groom:.78, ice:.42, powder:1.1, chop:.85 }, // what a sliding ski still gives
  letGo: 2.4, regrip: 3.6, // 1/s how suddenly the edge goes, how fast it comes back
  floor: .3,          //       part of the grip that stays however light you are, so that a quick thumb is answered at once
  hipDown: 1.15,      //       how low the body stays when the edge has gone and the hands still ask: sliding on the hip, a hand in the snow
  driftMax: .55,      // rad   how far the tails wash out by themselves
  // --- speed
  air: .0052, airPress: .0034, airTuck: .0025, // 1/m  drag standing tall, working low over the skis, in a tuck: speed comes to those who squeeze
  flapFrom: 26, flap: .03, // m/s, 1/m  above this the jacket flaps and the tuck shakes open: what keeps us under 130 km/h where a racer in a speed suit does 160
  glide: { groom:.018, ice:.01, powder:.045, chop:.035 },
  turnCost: .03, digCost: .15, lazyCost: .24, // share of the sideways force lost: pressed and clean, or just leaning on a relaxed ski at speed
  // (digCost: a ski loaded past two g ploughs. Holding on too long, too hard, costs speed: let it go in time)
  lazyDrift: .05,     // rad   and how far such a relaxed ski drifts, at real speed only: the stick alone draws two clean lines, the trigger makes them deep
  powderDrag: .0065,  // 1/m   deep snow stops you
  // --- the push back
  bendIn: 4.5, bendOut: 1.1,    // 1/s   how fast the ski stores the push, how fast it is lost if you wait
  popUp: 1.0, popGo: 1.1,       // m/s   what a full, well-timed release gives upwards and forwards
  // --- weight along the skis (stick forward and back): small, for those who look for it
  tips: .7,           //       forward: the edge digs in so much sooner
  floatBack: .3,      //       back: so much less drag in deep snow (forward: more)
  jet: .8,            //       back at the end of the turn: so much more push forwards
  // --- braking
  smearAngle: 1.45,   // rad   skis across at full trigger
  smearQuick: 10,     // 1/s
  stepRound: 4.5,     // rad/s how fast you can turn on the spot
  creep: 7,           // m/s   a half-squeezed trigger slows you to a walking slide rather than a halt: speed at which it stops biting, times what is left of the trigger
  smearGrip: { groom:.95, ice:.5, powder:1.15, chop:1.0 },
  slam: 1.35,         //       times that, when the trigger is all the way in and the skis are across: the hockey stop
  // --- mercy
  stroll: 5,          // m/s   until a hand has touched anything, you only glide along slowly and look at the view
  uphill: .35,        //       share of an arc that is left when relaxed hands turn on past straight across, up the hill (trigger squeezed: all of it)
  shove: 3.4, shoveTo: 5, // m/s2, m/s   the first strong push from the poles, out of the start and after a fall or a stop on the flat
  push: 2.4, pushTo: 8,         // m/s2, m/s   poling and skating when it is slow
  fallAt: 1.4,        //       how much strain before a lost edge becomes a fall (higher = kinder)
  tumble: .62,        // g     how hard a fall slows you, on top of holding you against the hill
  again: 20,          // s     after a fall, how long the next one is held off: never two in a row
  twigs: .5,          // 1/s   how much branches hold you back
  miss: .55, dodge: .5, // m, rad/s  a trunk or rock you would clip within this margin, the path bends away from by at most so much
  hardHit: 4.5,       // m/s   straight into a trunk or a rock: more than this is a fall, less a knock
  hardLanding: 11.5,  // m/s   straight into the snow: more than this is a fall
};
import { HOME, homeOf } from './home.js';
const G = 9.81, { sin, cos, atan2, abs, sign, min, max, hypot, exp, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, to = (rate, dt) => 1 - exp(-rate * dt);
const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => atan2(sin(a), cos(a));
const mix = (t, w) => t.groom * w.groom + t.ice * w.ice + t.powder * w.powder + t.chop * w.chop, dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const across = (d, n) => ({ x:d.y * n.z - d.z * n.y, y:d.z * n.x - d.x * n.z, z:d.x * n.y - d.y * n.x }); // the direction to the right of d, in the snow
const turn = (d, r, a) => ({ x:d.x * cos(a) + r.x * sin(a), y:d.y * cos(a) + r.y * sin(a), z:d.z * cos(a) + r.z * sin(a) });
const knock = (x, z) => (sin(x * 2.1 + sin(z * 1.3) * 1.7) + sin(z * 2.7 + sin(x * 1.9) * 1.3) + sin((x + z) * 4.3)) / 3; // repeatable lumps, -1..1

export class Ride {
  constructor(world, bus){ this.world = world; this.bus = bus; this.place = homeOf(world); this.s = { skis:[{}, {}], com:{ x:0, y:0, z:0 } }; this.reset(); }

  reset(at = this.world.start, speed = 0){
    const g = this.world.ground(at.x, at.z), yaw = at.yaw || 0;
    Object.assign(this.s, { t:0, x:at.x, y:g.y, z:at.z, vx:0, vy:0, vz:0, speed:0, yaw, slip:0, lean:0, edge:0, load:1, radius:1e9, carve:1, skid:0, fore:0, crouch:.2, air:0, height:0, crash:null, snow:this.world.snow(at.x, at.z),
      chatter:0, limit:0, bend:0, press:0, roll:0, leg:RIDE.stance, flow:0, smear:0, save:0, turnT:0, turnRate:0, pushing:0, finished:false, home:null });
    this.n = { x:g.nx, y:g.ny, z:g.nz }; this.#lay(yaw); const F = this.F; this.v = { x:F.x * speed, y:F.y * speed, z:F.z * speed };
    this.#stand(RIDE.stance); Object.assign(this, { pressed:0, work:0, released:0, strain:0, saved:true, worst:0, brushed:new Map(), wasJump:false, sink:0, sinkV:0, side:1, spin:0, knees:0, leant:0, shoving:true, resting:false, flow:0, fell:-99, touched:false });
    this.#show(0); this.bus.emit('start', { x:at.x, z:at.z });
  }
  // On both feet, nothing going on.
  #stand(H){ Object.assign(this, { roll:0, rollV:0, phi:0, phiV:0, bent:0, trust:1, hold:1, set:.4, H, Hv:0, L:null, down:G * this.n.y, force:0, pull:0, lean:0, scrape:0, ag:0, bump:0, agSlow:0, agLean:0, smear:0, coil:0, held:0, fold:0, flying:false, took:false, gap:0, spent:0, turnSide:0, turnClean:1, bitten:false }); }
  // F = along the skis, R = to their right, both lying in the snow.
  #lay(yaw){ const n = this.n, x = sin(yaw), z = cos(yaw), y = -(n.x * x + n.z * z) / n.y, l = hypot(1, y); this.F = { x:x / l, y:y / l, z:z / l }; this.R = across(this.F, n); }
  // The ground under a whole ski, not under a point: a ski bridges what is shorter than itself.
  #under(x, z, yaw){
    const w = this.world, a = .75, dx = sin(yaw) * a, dz = cos(yaw) * a, c = w.ground(x, z), p = w.ground(x + dx, z + dz), q = w.ground(x - dx, z - dz);
    const nx = 2 * c.nx + p.nx + q.nx, ny = 2 * c.ny + p.ny + q.ny, nz = 2 * c.nz + p.nz + q.nz, l = hypot(nx, ny, nz); return { x:nx / l, y:ny / l, z:nz / l, h:c.y };
  }

  step(dt, h){
    const s = this.s, K = RIDE; s.t += dt; if (this.place) h = this.#homeward(dt, h); if (s.crash) return this.#tumble(dt, h); h = this.#shore(h);
    const w = s.snow = this.world.snow(s.x, s.z), speed = hypot(this.v.x, this.v.y, this.v.z), soft = w.powder + .35 * w.chop;

    // Hands. The trigger works the edge in a turn, and folds you into a tuck when you run straight.
    const x = clamp(h.x || 0, -1, 1), u = sign(x) * abs(x) ** K.stickCurve, brake = clamp(h.brake || 0, 0, 1), was = this.pressed;
    const press = this.pressed += (clamp(h.press || 0, 0, 1) - was) * to(16, dt), tuck = press * (1 - ease(.08, .45, abs(this.roll))) * (1 - brake);
    this.work += press > this.work ? (press - this.work) * to(3.5, dt) : -min(this.work - press, dt * .45); // the work of a squeeze lasts a while: you may let go between turns
    this.released = clamp(this.released - dt * 3 + max(0, was - press) * 1.3, 0, 1);
    if (h.any !== false) this.touched = true; this.#gather(dt, h.jump);

    // Thumb to edge: critically damped, quicker when the skis are light, more patient in deep snow.
    const q = (K.quick + K.quickLight * (1 - clamp(s.load, 0, 1)) + 1.5 * s.flow) * lerp(1, .62, soft) * lerp(.8, 1, ease(2, 9, speed)) * (1 - .18 * ease(17, 34, speed));
    this.rollV += (q * q * (u - this.roll) - 2 * q * this.rollV) * dt; this.rollV = clamp(this.rollV, -K.swing * (1 + .15 * s.flow), K.swing * (1 + .15 * s.flow)); this.roll += this.rollV * dt;

    const y = clamp(h.y || 0, -1, 1); this.leant += (y - this.leant) * to(4, dt); const o = { w, soft, speed, u, brake, press, tuck, y };
    if (this.flying) this.#fly(dt, o); else { this.#ground(dt, o); if (!s.crash && !this.flying) this.#legs(dt, o); }
    if (!s.crash) this.#hits(dt); this.#show(dt, o);
  }

  // Flat skis look for the way down: gently from the side, briskly when they point uphill.
  #seek(off){ off = wrap(off); return sin(off) * .9 + (abs(off) > 1.5 ? sign(off) * ease(1.5, 2.1, abs(off)) * 1.6 : 0); }

  // How sharply the skis turn for a given roll (1/m, + right): the ski's own arc when slow, the pull a body can carry when fast.
  #arc(roll, V, press){ const K = RIDE, a = abs(roll); if (a < 1e-4) return 0; const deeper = 1 - K.bendArc * .5 + K.bendArc * this.s.bend, own = deeper * a ** .9 * (1 + .18 * press) / K.tightest, pull = deeper * a * lerp(K.pullG, K.pressG, press) * lerp(1, K.softPull, this.s.snow.powder) * G / max(V * V, 4); return sign(roll) * (own ** -3 + pull ** -3) ** (-1 / 3); }

  // ---- on the snow
  #ground(dt, { w, soft, speed, u, brake, press, tuck, y }){
    const K = RIDE, s = this.s, n = this.n, v = this.v, { F, R } = this, V = max(speed, 1e-3), down = max(0, this.down);
    // P = the way we travel, Q = to the right of it. Standing still, that is where the skis point.
    const steep = hypot(n.x, n.z), slide = speed <= .8 && brake > .1 && brake < .85 && steep > .1; // standing across the hill and easing the trigger: off you slide, sideways
    const moving = speed > .8 || slide, P = slide ? { x:n.x * n.y / steep, y:-steep, z:n.z * n.y / steep } : moving ? { x:v.x / V, y:v.y / V, z:v.z / V } : F, Q = moving ? across(P, n) : R, skew = moving ? atan2(dot(F, Q), dot(F, P)) : 0; // skew + = skis point right of the travel
    const gAlong = -G * P.y, gSide = -G * Q.y, fall = atan2(n.x, n.z), off = wrap(atan2(P.x, P.z) - fall); // off = how far from straight down we travel, + = to the left
    let k = this.#arc(this.roll, V, press); if (off * k < 0) k *= lerp(1, K.uphill, ease(1.25, 2, abs(off)) * ease(.08, .2, steep) * (1 - ease(.2, .7, this.work))); // relaxed hands aren't led back up the hill

    // What the arc needs from the snow, and what the snow can give.
    const need = V * V * k - gSide, press0 = max(2, G * n.y + this.agSlow), use = abs(need) / max(3, lerp(press0, down, .35)), lumps = w.chop * knock(s.x, s.z) * ease(4, 16, speed);
    const holds = mix(K.hold, w) + mix(K.holdSet, w) * this.set - .5 * abs(lumps) * (1 - .5 * s.crouch), limit = use / holds, over = limit - 1;
    const smooth = mix(K.digIn, w) * (1 + K.tips * max(0, y)) * clamp(use, .1, 1) * (1 - this.set) - .6 * abs(this.rollV) * (1 - .7 * w.groom) * this.set; // an edge digs in while it is loaded calmly; a jerk breaks it out
    this.set = clamp(this.set + dt * (limit < 1 && this.hold > .6 ? smooth : -4 * this.set), 0, 1);
    const wasHolding = this.hold > .5, firm = clamp(down / G, 0, 1);
    this.hold = clamp(this.hold + dt * (brake > .06 ? -9 * brake : over > 0 ? -K.letGo * (1 + 1.6 * min(over, 1.5)) * (1 + .5 * w.ice) * lerp(1, .3, w.powder) * firm : K.regrip * (1 - .6 * limit) * (abs(skew) < .16 ? 1 : .45)), 0, 1);
    s.limit = clamp(limit, 0, 2); s.chatter += (ease(.62, 1.02, limit) * ease(6, 13, speed) * (1 - w.powder) * firm * (this.hold > .25 ? 1 : .55) - s.chatter) * to(25, dt);
    const grip = ease(.1, .9, this.hold), buzz = sin(s.t * 107), sideMax = lerp(down, press0, K.floor) * lerp(mix(K.skidGrip, w), holds, grip) * (1 - .05 * s.chatter * (1 + buzz));

    // Sideways: the edge carries the arc. In a smear the thumb still steers the path, only more weakly.
    const smear = this.smear += (brake - this.smear) * to(K.smearQuick, dt), scrub = down * mix(K.smearGrip, w) * lerp(1, K.slam, ease(.8, 1, smear));
    const side = this.force = lerp(clamp(need, -sideMax, sideMax), clamp(this.roll * .85 * scrub * ease(.2, 2.5, speed) - gSide * .75, -.85 * scrub, .85 * scrub), ease(0, .5, smear)), pathTurn = (side + gSide) / max(V, 1.2) * ease(0, .8, speed); // rad/s, + right
    this.trust += (grip - this.trust) * to(6, dt); const firmMax = max(2, G * n.y + this.agLean) * lerp(max(mix(K.skidGrip, w), K.hipDown), holds, this.trust); // a bump may shake the edge for an instant; the body's weight does not follow every shake
     this.pull = lerp(clamp(need, -firmMax, firmMax), side, ease(0, .5, smear)); // the force the body leans for: also while it is light and falling across

    // The skis: with the travel in a carve, thrown across in a smear, drifting out by themselves when the edge has gone.
    if (abs(u) > .12) this.side = sign(u); else if (abs(gSide) > 1.2 && smear < .1) this.side = -sign(gSide);
    const lazy = (1 - ease(.08, .72, this.work)) * ease(7, 17, speed) * (1 - w.powder); let thrown = this.side * K.smearAngle * smear * lerp(.8, 1, ease(.5, 1, smear)); const wash = clamp((V * k - pathTurn) * .8 * (1 - grip), -K.driftMax, K.driftMax) + lazy * ease(12, 24, speed) * K.lazyDrift * this.roll;
    const upTo = 2.1; if (steep > .1 && abs(wrap(off - thrown)) > upTo) thrown = clamp(wrap(off - sign(wrap(off - thrown)) * upTo), -abs(thrown), abs(thrown)); // thrown across, but never pointing back up
    let nudge = 0, skiTurn = pathTurn + (moving ? lerp(wash, thrown, ease(0, .3, smear)) - skew : 0) * lerp(9, K.smearQuick, smear) * lerp(1, .6, soft) + lumps * .5 + s.chatter * buzz * .35;
    // Slow, you can step round, and a flat ski looks for the way down by itself.
    const slow = 1 - ease(1.2, 4.5, speed); if (slow > 0) skiTurn += slow * (this.roll * 1.5 * (1 - brake) * (1 - .6 * ease(.4, .9, abs(this.roll)) * ease(.5, 0, speed)) + (brake < .1 ? this.#seek(s.yaw - fall) * min(1, steep * 5) * (1 - abs(u) * (cos(s.yaw - fall) < 0 ? .3 : 1)) : 0));

    const quickest = lerp(K.stepRound, 60, ease(1, 6, speed)); skiTurn = clamp(skiTurn, -quickest, quickest); // standing, skis are stepped round; only speed throws them

    // A hair's breadth: what you would just clip, you just miss.
    if (speed > 5) for (const t of this.world.near?.(s.x + v.x * .35, s.z + v.z * .35, speed * .35) || []) { if (!t.r) continue; const dx = t.x - s.x, dz = t.z - s.z, front = (dx * v.x + dz * v.z) / speed, aside = (dx * -v.z + dz * v.x) / speed, room = t.r + .28 + K.miss; if (front > 0 && front < speed * .7 && abs(aside) < room) nudge -= sign(aside || 1) * (1 - abs(aside) / room) * K.dodge; }
    nudge = clamp(nudge, -K.dodge, K.dodge); skiTurn += nudge;

    // Along: the hill pulls, air and snow hold back.
    const deep = K.powderDrag * w.powder * min(1, w.depth / .45) * (1 + .6 * abs(this.roll) + .4 * press) * (1 + K.floatBack * y), drag = (lerp(lerp(K.air, K.airPress, this.work), K.airTuck, tuck) + deep) * V * V + K.flap * max(0, V - K.flapFrom) ** 2;
    const scrape = scrub * abs(sin(skew)) ** 1.15 * lerp(1, ease(0, 1, V / (.1 + K.creep * (1 - brake))), ease(0, .25, brake) * (brake > .85 ? 0 : 1)); this.scrape = scrape; this.lean = this.pull * cos(skew) + scrape / max(down, 1) * press0 * sin(skew); // seen from the skis, not from the travel
    const bending = abs(side) * lerp((K.turnCost + K.digCost * ease(1.7, 3.1, s.load)) * (1 - .4 * s.flow), K.lazyCost * (1 + ease(14, 24, V)), lazy);
    const rub = mix(K.glide, w) * hypot(down, side) * (1 - .25 * tuck) * (1 - .4 * s.flow) + scrape + bending + brake * (V < 5 ? 1.2 : .4);
    s.pushing = max(press * .9, y, abs(gAlong) < .8 && !brake ? .45 : 0) * (1 - brake) * (1 - ease(K.pushTo * .45, K.pushTo, V));
    const shove = this.shoving && brake < .1 ? K.shove * (1 - ease(K.shoveTo * .7, K.shoveTo, V)) : 0; if (V > K.shoveTo || brake > .3) this.shoving = false; s.pushing = max(s.pushing, shove / K.shove);
    let V1 = max(0, max(0, V + (gAlong - drag + K.push * s.pushing + shove) * dt) - rub * dt); if (brake >= .85 && V1 < .7) { V1 = 0; this.resting = true; } if (this.resting) { if (abs(u) > .15 || press > .15 || y > .4) { this.resting = false; this.shoving = true; } else { V1 = 0; skiTurn = 0; s.pushing = 0; } } // stopped is stopped: stand and look as long as you like
    if (!this.touched) V1 = min(V1, max(K.stroll, V - dt)); if (this.held_) V1 = max(0, min(V1, V - 7 * dt));

    // Turn travel and skis, then lay both on the next piece of ground. Speed is kept over every bump: rolls neither cost nor pay.
    const f = turn(F, R, skiTurn * dt); s.yaw = atan2(f.x, f.z); const D = moving ? turn(P, Q, (pathTurn + nudge) * dt) : f;
    s.x += D.x * V1 * dt; s.z += D.z * V1 * dt; const g = this.#under(s.x, s.z, s.yaw), ahead = s.y + D.y * V1 * dt;
    if (ahead - g.h > .1 && V1 > 3) { s.y = ahead; v.x = D.x * V1; v.y = D.y * V1; v.z = D.z * V1; s.speed = V1; s.turnRate = pathTurn; return this.#leave(); } // the ground is simply gone: a ledge
    const curve = -(D.x * (g.x - n.x) + D.y * (g.y - n.y) + D.z * (g.z - n.z)) * V1 / dt;
    this.bump += (clamp(curve, -400, 400) - this.bump) * .5; this.agSlow += (this.bump - this.agSlow) * to(6, dt); this.agLean += (this.agSlow - this.agLean) * to(4, dt); this.ag = this.bump + K.rolls * exp(-abs(this.agSlow) / 9) * this.agSlow;
    // ag, m/s2: the ground curving up under us (+) or falling away (-). Short bumps count exactly as high as they are, or the hips drift off the feet; only long rolls are felt stronger.
    this.n = { x:g.x, y:g.y, z:g.z }; s.y = g.h; const d = dot(D, g), e = { x:D.x - g.x * d, y:D.y - g.y * d, z:D.z - g.z * d }, l = V1 / (hypot(e.x, e.y, e.z) || 1); v.x = e.x * l; v.y = e.y * l; v.z = e.z * l; this.#lay(s.yaw);

    s.speed = V1; s.slip = -skew; s.turnRate += (pathTurn - s.turnRate) * to(30, dt); s.radius = min(1e9, V * V / max(1e-6, abs(side + gSide)));
    s.skid += (clamp(max(abs(sin(skew)) * 1.25, (1 - this.hold) * .5), 0, 1) * ease(.3, 2, speed) - s.skid) * to(40, dt); s.carve += (clamp(this.hold * (1 - s.skid), 0, 1) - s.carve) * to(40, dt);
    if (wasHolding && this.hold <= .5 && brake < .1 && speed > 6) this.bus.emit('slip', { amount:clamp(.3 + over, 0, 1), side:this.side });

    // Strain: asking far too much for too long, at speed. Ease the thumb or the trigger and all is forgiven.
    this.strain = max(0, this.strain + dt * (this.hold < .3 && over > .12 && brake < .2 ? (over * 1.1 + .25) * ease(12, 24, speed) * lerp(1, .25, w.powder) : -1.6)); if (this.strain > 2.4) this.strain = 2.4; s.save = max(clamp(this.strain * 1.4, 0, 1), s.save - dt * 1.6);
    if (s.save > .5) { this.saved = false; this.worst = max(this.worst, s.save); } else if (!this.saved && this.hold > .7) { this.saved = true; this.bus.emit('save', { power:this.worst }); this.worst = 0; }
    if (this.strain > K.fallAt * (1 + 1.6 * clamp(1 - (s.t - this.fell) / K.again, 0, 1))) return this.#fall('slide', speed);
    this.#release(dt, press, V1);
  }

  // ---- the bent ski, the change of edges, and what comes back
  #release(dt, press, V){
    const K = RIDE, s = this.s, v = this.v, full = clamp((s.load - 1) / 1.7, 0, 1) * s.carve * lerp(.55, 1, press); this.spent = max(0, this.spent - dt); s.bend += ((this.spent ? 0 : full) - s.bend) * to(this.spent ? 11 : full > s.bend ? K.bendIn : K.bendOut, dt);
    s.turnT += dt; this.turnClean = min(this.turnClean, 1.05 - .9 * s.skid); this.flow = max(0, this.flow - dt * (.035 + s.skid * .5)); s.flow += (this.flow - s.flow) * to(4, dt);
    const side = abs(this.roll) > .06 ? sign(this.roll) : 0;
    if (side && side !== this.turnSide) {
      const power = this.turnSide ? clamp(s.bend * lerp(.35, 1.15, this.released) * ease(1.6, 5, abs(this.rollV)), 0, 1) : 0, clean = this.turnClean;
      if (power > .08) { this.Hv += power * K.popUp; const m = 1 + power * K.popGo * (1 + K.jet * max(0, -this.leant)) * clean / max(V, 5); v.x *= m; v.y *= m; v.z *= m; this.bus.emit('pop', { power, side }); }
      if (this.turnSide && s.turnT > .35) this.flow = clamp(this.flow + (clean > .8 ? .22 * clamp(s.bend * 1.5, .3, 1) : -.25), 0, 1);
      this.bus.emit('edge', { side, speed:V, power }); this.turnSide = side; s.turnT = 0; this.spent = .1; this.turnClean = 1; this.bitten = false;
    }
    if (!this.bitten && s.turnT > .1 && s.load > 1.25 && s.carve > .7 && abs(this.roll) > .25) { this.bitten = true; this.bus.emit('bite', { side, load:s.load }); }
  }

  // ---- hips over feet. H = height of the hips over the snow, straight out from it; L = length of the legs along the leaning body.
  #legs(dt, { soft, speed, brake, press, tuck }){
    const K = RIDE, s = this.s, gn = G * this.n.y, V2 = max(speed, 1e-3) ** 2;
    const lead = clamp((this.#arc(this.roll + this.rollV * K.bodyLead, speed, press) - this.#arc(this.roll, speed, press)) * V2, -9, 9) * (1 - this.smear); // the body goes a moment before the skis
    const R = this.R, h = hypot(R.x, R.z), tilt = atan2((this.n.x * R.x + this.n.z * R.z) / h, this.n.y), full = atan2(this.lean + lead, max(gn + this.agLean, gn * .55)), up = full + tilt, from = K.leanFrom * PI / 180, room = K.leanMost * PI / 180 - from; // tilt = how far square-to-the-snow is from upright
    const body = abs(up) > from ? sign(up) * (from + room * (1 - exp(-(abs(up) - from) / room))) - tilt : full; this.bent += (full - body - this.bent) * to(20, dt);
    this.phiV += (clamp((body - this.phi) * 17, -K.bodyMost, K.bodyMost) - this.phiV) * to(K.bodyMass, dt); const phiV = this.phiV, c0 = max(.24, cos(this.phi)), deep = K.carry * ease(.6, 1.15, abs(this.phi)); this.phi += phiV * dt;
    this.fold += (clamp(-phiV * sin(this.phi) * .5, -.4, 1) - this.fold) * to(14, dt); // + = coming up out of a turn: the knees come up to meet the hips; - = falling into the next: the legs reach for the snow
    const c = max(.24, cos(this.phi)); if (c > c0) { const up = deep * (this.L ?? 0) * (c - c0); this.H += up; this.Hv = max(this.Hv, up / dt * K.float); } // coming up from deep down, the body swings the hips up with it instead of folding the legs in an instant
    const goal = K.stance - K.tuckDrop * tuck - K.pressDrop * (press - tuck) - K.coil * this.coil * (1 - .4 * ease(0, .5, this.held)) - clamp(this.agSlow * .016, -.22, .22) * this.coil - .1 * brake - K.swallow * this.fold, L = this.H / c, Lv = this.L === null ? 0 : (L - this.L) / dt; this.L = L;
    let f = gn / c + K.legSpring * (goal - L) - clamp(K.legDamp * Lv, -26, 26); if (L < K.legMin + .08) f += (K.legMin + .08 - L) * 900; f = clamp(f, 0, 60);
    this.down += (lerp(f * c, gn, .2 * soft) - this.down) * to(60, dt); s.load += (hypot(this.down, this.force, this.scrape) / G - s.load) * to(45, dt);
    const ag = this.agSlow + (this.ag - this.agSlow) * c * c; // a short knock under a leaning body folds the leg by less than its height: the hips give way sideways
    this.Hv += (f * c - gn - ag * (1 - K.absorb * this.coil)) * dt; this.H += this.Hv * dt; if (this.H < K.legMin * c) { this.H = K.legMin * c; this.Hv = max(0, this.Hv); }
    if (this.H > K.legMax * c) { if (this.Hv > .7) this.#leave(); else { this.H = K.legMax * c; this.Hv = max(this.Hv, -3); } } // thrown up: we fly. Merely stretched, falling into a turn: the feet keep the snow
  }
  #gather(dt, held){
    // Held briefly it is a spring; held on, the spring goes stale and what is left is soft knees.
    this.held = held ? this.held + dt : this.held; const spring = this.coil * (1 - ease(RIDE.stale * .6, RIDE.stale, this.held));
    if (held) this.coil = min(1, this.coil + dt * 5); else if (this.wasJump && spring > .15 && !this.flying) { this.Hv += RIDE.jump * lerp(.45, 1, spring); this.bus.emit('pop', { power:.4 + .6 * spring, jump:true, side:0 }); }
    if (!held) { this.coil = max(0, this.coil - dt * (spring > .15 ? 9 : 3)); this.held = 0; } this.wasJump = !!held;
  }

  // ---- in the air
  #leave(){ const n = this.n, v = this.v, u = this.Hv; Object.assign(this, { flying:true, took:false, heli:0, spun:false, gap:0, L:null, down:0, force:0, lean:0, spin:-this.s.turnRate * .35 }); v.x += n.x * u; v.y += n.y * u; v.z += n.z * u; }
  #fly(dt, { u, press, brake }){
    const K = RIDE, s = this.s, v = this.v; s.air += dt; const V = hypot(v.x, v.y, v.z), m = 1 - (lerp(K.airPress, K.airTuck, press) * V + K.flap * max(0, V - K.flapFrom) ** 2 / max(V, 1)) * dt; v.x *= m; v.y = v.y * m - G * dt; v.z *= m;
    s.x += v.x * dt; s.y += v.y * dt; s.z += v.z * dt; const g = this.#under(s.x, s.z, s.yaw); this.gap = (s.y - g.h) * g.y; s.height = max(0, this.gap);
    const n = this.n, a = to(5, dt), nx = lerp(n.x, g.x, a), ny = lerp(n.y, g.y, a), nz = lerp(n.z, g.z, a), l = hypot(nx, ny, nz); this.n = { x:nx / l, y:ny / l, z:nz / l }; // the feet turn to meet the slope they will land on
    // Stick alone: a bit of style, and the skis come home by themselves. Stick and left trigger: a helicopter, and landing it is up to you.
    const off = wrap(s.yaw - atan2(v.x, v.z)), asked = brake > .4 && abs(u) > .3, up = v.x * g.x + v.y * g.y + v.z * g.z, g1 = G * g.y, time = max(.02, (up + Math.sqrt(max(0, up * up + 2 * g1 * s.height))) / g1 - .1); // time = until the snow comes
    let rate = ((this.spun ? 0 : -u * K.style) - off) * (this.spun ? 11 : 4);
    if (asked && !this.heli && 2 * PI / time < K.heliMost) { this.heli = -sign(u); this.spun = true; }
    if (this.heli) { // as fast as it takes to be round in time; let go early and it swings back again
      const left = ((-off * this.heli) % (2 * PI) + 2 * PI) % (2 * PI), done = 2 * PI - left, need = left / time;
      const more = asked && 2 * PI / time < K.heliMost; if (left < .3 && !more) this.heli = 0; else rate = this.heli * (done < .9 && !asked ? -done * 6 : min(clamp(need * 1.3, K.heli, K.heliMost), more ? 99 : left * 11));
    }
    this.spin += (rate - this.spin) * to(this.spun ? 30 : 8, dt); s.yaw = wrap(s.yaw + this.spin * dt);
    // A skip of a few centimetres changes nothing: the body stays in its turn. Only in real air does it straighten up and draw the legs in.
    const real = ease(.12, .45, s.air), leg = this.H / max(.24, cos(this.phi)); this.phiV = this.phiV * (1 - to(6, dt)) + (this.roll * .5 - this.phi) * 3 * real * to(6, dt); this.phi += this.phiV * dt; this.H = (leg + (K.stance * .9 - .2 * press - leg) * to(5 * real, dt)) * max(.24, cos(this.phi)); s.bend *= 1 - to(5, dt); this.bent *= 1 - to(5, dt);
    Object.assign(s, { speed:V, load:s.load * (1 - to(18, dt)), carve:1, skid:s.skid * (1 - to(40, dt)), chatter:s.chatter * (1 - to(30, dt)), limit:0, radius:1e9, turnRate:s.turnRate * (1 - to(30, dt)), slip:wrap(s.yaw - atan2(v.x, v.z)) }); this.#lay(s.yaw);
    if (!this.took && (this.gap > .07 || s.air > .16)) { this.took = true; this.bus.emit('takeoff', { speed:V }); }
    if (this.gap <= 0) this.#land(g);
  }
  #land(g){
    const K = RIDE, s = this.s, v = this.v, into = max(0, -dot(v, g)), air = s.air; v.x += g.x * into; v.y += g.y * into; v.z += g.z * into; const V = s.speed = hypot(v.x, v.y, v.z), off = abs(wrap(s.yaw - atan2(v.x, v.z)));
    this.n = { x:g.x, y:g.y, z:g.z }; s.y = g.h; this.#lay(s.yaw); s.air = 0; s.height = 0;
    Object.assign(this, { flying:false, ag:0, bump:0, L:null, H:min(this.H, K.legMax * cos(this.phi)), Hv:-into * .8, down:G * g.y * min(1, air * 4) + into * 6, force:0 }); if (off > .3) this.hold = min(this.hold, .3);
    const power = clamp(into / K.hardLanding, 0, 1), clean = off < .35 && power < .75; if (!this.took) return;
    this.bus.emit('land', { power, clean, air, speed:V }); if (air > .5 && clean) this.flow = min(1, this.flow + .2);
    if (into > K.hardLanding * (1 + .5 * s.snow.powder) || (off > 1 && off < 2.4 && V > 7 && air > .35)) this.#fall('landing', V);
  }

  // ---- open water ahead, or the end of the ground: the skier stops before it, whatever the hands say, and can only turn round there
  #open(d){ const s = this.s, w = this.world, a = s.speed > .5 ? atan2(s.vx, s.vz) : s.yaw, x = s.x + sin(a) * d, z = s.z + cos(a) * d; return s.y < w.sea + 14 && s.y >= w.sea && w.ground(x, z).y < w.sea || !!w.sheet && !w.sheet(x, z) && !!w.sheet(s.x, s.z); } // (sheet: the ground made for skiing. Beyond it there is only a view)
  #shore(h){
    const s = this.s, V = s.speed, far = 3 + V * .3 + V * V / 13; this.held_ = false; if (this.world.sea === undefined || s.air || !(this.#open(far) || this.#open(far * .5))) return h;
    if (V > 1.2) return { x:clamp(h.x || 0, -.6, .6) || .5 * this.side, y:0, press:0, brake:1, jump:false, any:h.any }; this.held_ = true; return { ...h, y:0, press:0, brake:0, jump:false };
  }

  // ---- the end of the run: from here the skier brings themselves home, and the hands may only shape how
  #homeward(dt, h){
    const s = this.s, p = this.place, dx = p.x - s.x, dz = p.z - s.z, d = hypot(dx, dz), V = s.speed, need = V * HOME.turnIn + V * V / (2 * HOME.brake) + 1.5;
    if (!s.home) {
      const level = s.y < p.y + 9 && s.y > p.y - 14, coming = d < Math.max(p.r, need + V * .8) && (d < 30 || (dx * s.vx + dz * s.vz) > 0 || V < 2); if (!level || !coming || s.air) return h;
      s.home = { t:0, still:0, look:p.look, eye:p.eye, side:0 }; s.finished = true; this.bus.emit('finish', { t:s.t, speed:V });
    }
    const o = s.home; o.t += dt; if (s.crash) return { x:0, y:0, press:0, brake:0, jump:false };
    if (o.still) { o.still += dt; return { x:0, y:0, press:0, brake:1, jump:false }; }
    if (V < .05 && o.side) { o.still = dt; s.flow = 0; this.bus.emit('home', { x:s.x, z:s.z }); return { x:0, y:0, press:0, brake:1, jump:false }; }
    const off = V > 1 ? wrap(atan2(s.vx, s.vz) - atan2(dx, dz)) : wrap(s.yaw - atan2(dx, dz)), x = clamp(h.x || 0, -1, 1);
    if (!o.side && (d < need || (abs(off) > 1.4 && d < 40) || (h.brake > .8 && d < 60) || o.t > 14)) o.side = abs(x) > .2 ? sign(x) : abs(this.roll) > .15 ? sign(this.roll) : 1; // now: skis across, to the side the thumb says
    if (o.side) return { x:o.side * (.3 + .4 * abs(x)), y:0, press:0, brake:1, jump:false };
    const near = ease(p.r, 25, d); return { x:clamp(clamp(off * 1.7, -.75, .75) * lerp(.3, .85, near) + x * lerp(.9, .3, near), -1, 1), y:V < 5 ? .8 : 0, press:V < 15 ? (h.press || 0) * .6 : 0, brake:Math.max((h.brake || 0) * .6, V > 26 ? .3 : 0), jump:false };
  }

  // ---- things in the way: r = the hard heart, soft = how far the branches reach
  #hits(dt){
    const s = this.s, v = this.v; for (const o of this.world.near?.(s.x, s.z, 2) || []) {
      if (s.height > (o.h ?? 9)) continue; const d = hypot(o.x - s.x, o.z - s.z), hard = o.r ? o.r + .25 : 0;
      if (d < o.soft + .2) { const deep = clamp(1.2 - d / (o.soft + .2), .2, 1), m = 1 - RIDE.twigs * deep * dt; v.x *= m; v.y *= m; v.z *= m; const last = this.brushed.get(o) ?? -9; this.brushed.set(o, s.t); if (s.t - last > .4) this.bus.emit('brush', { x:o.x, y:s.y + .8, z:o.z, kind:o.kind, thing:o, power:deep * clamp(s.speed / 15, .1, 1) }); }
      if (d > hard) continue; const into = this.#bounce(o, d, hard); if (into > RIDE.hardHit) return this.#fall(o.kind || 'tree', s.speed); if (into > 0) this.bus.emit('brush', { x:o.x, y:s.y + 1, z:o.z, kind:o.kind, thing:o, power:clamp(into / 6, 0, 1) });
    }
  }
  #bounce(o, d, r){ const s = this.s, v = this.v, nx = (s.x - o.x) / (d || 1), nz = (s.z - o.z) / (d || 1), into = -(v.x * nx + v.z * nz); s.x = o.x + nx * (r + .02); s.z = o.z + nz * (r + .02); if (into > 0) { v.x += nx * into * 1.25; v.z += nz * into * 1.25; } return into; }

  // ---- falling, and up again
  #fall(kind, speed){ const s = this.s; if (this.flying) this.drop = -dot(this.v, this.n); else this.gap = 0; // caught by a tree in the air: down from there, not on the snow at once
    s.crash = { t:0, kind, speed, side:this.side, spin:0, dur:clamp(.95 + speed * .035, 1.1, 2) }; this.flow = 0; Object.assign(s, { flow:0, air:0, height:0, chatter:0, bend:0, save:0, limit:0, pushing:0 }); this.flying = false; this.strain = 0; this.saved = true; this.fell = s.t; this.bus.emit('crash', { kind, speed }); }
  #tumble(dt, h){
    const s = this.s, c = s.crash, n = this.n, v = this.v; s.snow = this.world.snow(s.x, s.z); c.t += dt;
    v.x += G * n.x * n.y * dt; v.y += G * (n.y * n.y - 1) * dt; v.z += G * n.z * n.y * dt; const V = hypot(v.x, v.y, v.z), m = max(0, 1 - (RIDE.tumble * n.y + hypot(n.x, n.z)) * G * dt / max(V, .01)); v.x *= m; v.y *= m; v.z *= m; // however steep, a fall slows you down
    s.x += v.x * dt; s.z += v.z * dt; for (const o of this.world.near?.(s.x, s.z, 3) || []) { const d = hypot(o.x - s.x, o.z - s.z); if (o.r && d < o.r + .3) this.#bounce(o, d, o.r + .3); }
    const g = this.#under(s.x, s.z, s.yaw), d = dot(v, g); v.x -= g.x * d; v.y -= g.y * d; v.z -= g.z * d; this.n = { x:g.x, y:g.y, z:g.z }; if (this.gap > 0) { this.drop += G * dt; this.gap = max(0, this.gap - this.drop * dt); } s.y = g.h + this.gap; c.spin += c.side * V * .35 * dt; this.phi *= 1 - to(3, dt); // the hips come back over the feet while tumbling: or they, and the eye with them, would leap upright when it is over
    Object.assign(s, { speed:V * m, skid:clamp(V / 12, 0, 1), carve:0, load:s.load + (1 - s.load) * to(6, dt), lean:s.lean * (1 - to(3, dt)), edge:s.edge * (1 - to(5, dt)), radius:1e9, turnRate:0 });
    const ask = h.jump || h.press > .5; if (!ask) c.free = true; // a fresh press gets you up sooner
    if (c.t > c.dur || (c.t > .7 && c.free && ask)) {
      s.crash = null; s.yaw = s.speed > 2 ? atan2(v.x, v.z) : atan2(n.x, n.z); this.shoving = true; this.resting = false; this.#lay(s.yaw); const go = max(3, s.speed * .9), F = this.F; v.x = F.x * go; v.y = F.y * go; v.z = F.z * go; s.slip = 0; this.#stand(RIDE.stance * .75); this.bus.emit('up', {});
    }
    this.#show(dt);
  }

  // ---- numbers for the picture and the sound
  #show(dt, o){
    const K = RIDE, s = this.s, n = this.n, { F, R, v } = this, cp = cos(this.phi), sp = sin(this.phi), B = { x:n.x * cp + R.x * sp, y:n.y * cp + R.y * sp, z:n.z * cp + R.z * sp }; // B = from the feet to the hips
    s.vx = v.x; s.vy = v.y; s.vz = v.z; { const L = clamp(this.H / max(.24, cp), K.legMin, K.legMax); s.leg = dt ? clamp(L, s.leg - K.foldMost * dt, s.leg + K.reachMost * dt) : L; } s.crouch += ((K.legMax - s.leg) / (K.legMax - K.legMin) - s.crouch) * (dt ? to(30, dt) : 1);
    s.com.x = s.x + B.x * s.leg; s.com.y = s.y - this.sink * .85 + B.y * s.leg; s.com.z = s.z + B.z * s.leg; s.roll = this.roll; s.press = this.pressed; s.smear = this.smear;
    if (o) s.fore += (clamp(.25 * o.tuck + .6 * o.y - .7 * o.brake - .3 * s.snow.powder, -1, 1) - s.fore) * to(8, dt);
    if (!s.crash) { s.lean = atan2(-B.x * cos(s.yaw) + B.z * sin(s.yaw), B.y); const knees = lerp(this.roll * (.14 + K.kneesSlow * (1 - ease(4, 14, s.speed))), this.side * K.kneesSmear * ease(1, 4, s.speed), this.smear); this.knees += ((this.flying ? 0 : knees) - this.knees) * (dt ? to(22, dt) : 1); s.edge = clamp(this.phi + this.knees + this.bent, -1.35, 1.35); }
    // How deep the skis swim: less with speed, more with load. It answers slowly, like something afloat.
    const deep = s.snow.depth * lerp(.08, 1, clamp(s.snow.powder + .4 * s.snow.chop, 0, 1)), want = this.flying ? 0 : deep * min(1, (.3 + .55 / (1 + (s.speed / 9) ** 2)) * lerp(.3, 1.6, clamp(s.load / 2, 0, 1)));
    if (dt) { this.sinkV += (48 * (want - this.sink) - 8 * this.sinkV) * dt; this.sink = max(0, this.sink + this.sinkV * dt); } else this.sink = want;
    // The outside foot carries; the inside one goes a little ahead.
    const out = s.edge > 0 ? 0 : 1, tilt = clamp(abs(s.edge) / .6, 0, 1), share = lerp(.5, lerp(.84, .58, s.snow.powder), tilt), half = lerp(.15, .19, tilt), ahead = .13 * tilt * sign(s.edge);
    for (let i = 0; i < 2; i++) { const a = i ? half : -half, b = i ? ahead : -ahead, x = s.x + R.x * a + F.x * b, z = s.z + R.z * a + F.z * b, mine = i === out;
      const low = this.world.ground(x, z).y - this.sink + s.height, over = this.flying ? s.height : s.crash ? this.gap : 0, y = over > 0 ? lerp(low, s.y - this.sink + R.y * a + F.y * b, ease(0, .3, over)) : low; // in the air they hang from the boots, whatever the ground far below does
      Object.assign(s.skis[i], { x, z, y, yaw:s.yaw, edge:s.edge * (mine ? 1 : .94), load:s.load * (mine ? share : 1 - share), carve:s.carve, sink:this.sink, on:!this.flying && !s.crash }); }
  }
}
