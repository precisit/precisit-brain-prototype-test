// Every number that decides how SWARM feels, in one place. Units: metres, seconds.
export const TUNE = {
  move: {
    speed: 7.6,            // running
    speedFiring: 6.3,      // running while the gun is talking
    accel: 0.036,          // time constant to reach speed. lower = snappier
    brake: 0.055,          // time constant to stop. higher = more slide
    wade: 0.62,            // slowest speed factor when bodies press against you
  },
  dash: {
    length: 7.2, time: 0.165,
    charges: 3, recharge: 1.15,
    carry: 11,             // speed you leave the dash with, fades over carryTime
    carryTime: 0.16,
    buffer: 0.14,          // a press this early still counts
    graceAfter: 0.07,      // untouchable a moment after the dash
  },
  thread: {
    hold: 0.52,            // the line waits this long after the last dash, then snaps
    catchRadius: 0.62, cutRadius: 1.15, needleCut: 1.9,
    throwRadius: 4.2, throwPower: 13,
    refundKills: 8,        // a line that cuts this many gives its dash back
    loopMagnet: 1.5,       // how near your own line counts as closing the loop
  },
  needle: {                // the last-instant dash
    threat: 0.24,          // seconds before impact that count as "last instant"
    gap: 2.5,              // a closing gap narrower than this counts
    slow: 0.2, slowTime: 0.42, rest: 1.1,
  },
  gun: {
    rate: 8.6, rateHot: 12.5, speed: 82, range: 30,
    pierce: 2, pierceHot: 3.6, width: 0.34,
    push: 5.2, pushRadius: 1.35,
    kick: 0.62,            // how far a shot shoves you back (m/s)
    spread: 0.022,
  },
  roar: {                  // the big one
    range: 11.5, angle: 0.35, front: 58, kills: 100, charges: 2,   // kills: how many deaths buy one roar
    kick: 13.5, dashBoost: 3.2, laneOpen: 1.15,
  },
  heat: { perKill: 0.0015, cool: 0.06, coolDelay: 1.6, lossOnHit: 0.45 },
  player: { hp: 5, safeAfterHit: 1.15, healPerLoopKills: 40 },
  swarm: {
    bodyMin: 0.66, bodyMax: 1.0,   // size of the small ones
    gravity: 24, speedFar: 9.5, speedNear: 4.6, speedPanic: 9.5,
    holdFar: 6.6, holdNear: 1.15,   // how far the ring keeps from you: timid .. bold
    tongues: 0.42,         // how unevenly the ring reaches in
    surround: 4.2, softness: 0.46, climb: 4.4, pileMax: 2.6, slide: 9, pressure: 7,
  },
  strike: { telegraph: 0.5, speed: 15, lead: 0.55, recover: 0.75, reach: 0.72, burst: 1.45 },   // burst: how far a lit one takes its neighbours along
  brute: { size: 3.0, hp: 16, telegraph: 0.75, chargeSpeed: 17, chargeTime: 0.85, novaRadius: 4.6 },
  wave: { height: 4.0, rise: 1.25, hang: 0.25, speed: 13, dist: 14, past: 8, perMetre: 27, close: 2.6 },
  arm: { length: 14, bodies: 560, rise: 1.7, aim: 1.05, lock: 0.32, slam: 0.20, down: 1.7, breakAt: 0.42 },
  camera: {
    fov: 43, pitch: 50, near: 15.5, far: 20.5, follow: 0.085, followDash: 0.17, lead: 0.1, aimLead: 2.6,
    shake: 1.0,            // 0 turns all shaking off
    speedBlur: 1.0,        // 0 turns the streaks of a dash off
  },
  time: { roarStop: 0.055, snapStop: 0.075, loopStop: 0.12, hitStop: 0.12 },
};
