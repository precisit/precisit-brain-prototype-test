// Every number that decides how Street feels in the hands, in one place. Metres, seconds, radians. Nothing here changes how it looks (that is js/look/look.js).
export const TUNE = {
  you: {
    run: 6.9,              // running speed
    pour: 3.7,             // speed while the lamp is wide open (trigger fully pressed)
    back: 0.80,            // backing away from your own beam is slower: you can't just walk backwards and shine
    snap: 0.050,           // seconds to reach speed. lower = snappier
    stop: 0.060,           // seconds to stop. higher = more slide
    wade: 0.52,            // slowest you get when they press against your legs
    radius: 0.42,
  },
  turn: {
    speed: 3.5, pourSpeed: 1.75,   // how fast the stick swings your gaze: trigger up, trigger down
    flick: 1.9, flickAfter: 0.22,  // stick held right out for this long: speeds up this many extra rad/s
    fine: 0.68,            // 0..1, higher = finer control near the middle of the stick
    snap: 0.045,
  },
  beam: {
    follow: 15, pourFollow: 9,     // the lamp is heavy: how hard it is pulled after your gaze (higher = lighter lamp)
    damp: 0.60,            // under 1 it swings a little past, as a heavy thing does
    drag: 0.30,            // how much a thick crowd in the light slows the swing
    wide: 0.42, narrow: 0.115,     // half the angle: trigger up, trigger down
    reach: 30, pourReach: 62,
    power: 62, pourPower: 165,      // bodies' worth of heat a second, all rays together
    haze: 24,              // the air takes most of the light within this many metres: close is strong
    depth: 0.115,           // how much of the light one body takes. lower = the light reaches deeper into the crowd
    push: 3.2,             // steady push away from you
    wall: 0.68, scatter: 0.16, bounces: 3,   // how much light a wall gives back, how rough it is, how many times
    throwFrom: 2.4, throw: 3.4, throwUp: 0.62, // a sweep faster than this (rad/s) throws bodies, this hard, this much upwards
    open: 0.09, shut: 0.14,        // seconds for the lamp to open and close
  },
  dash: {
    length: 7.4, time: 0.165, charges: 2, recharge: 1.25, buffer: 0.14,
    carry: 9.5, carryTime: 0.15,   // speed you leave it with
    reach: 0.90, pressReach: 1.45, // how wide it burns; added when they are pressing
    heat: 0.40, pressHeat: 1.15,    // heat it gives those it passes; added when they are pressing
    fire: 12, pressFire: 58,       // but it has only so much to give, in bodies' worth of heat
    side: 7.5, up: 4.2,            // how it throws them aside
    refund: 10, clear: 2.3, free: 6, // pass this many AND come out on the other side (at most so many ahead of you): the dash is yours again
    mud: 0.040,                    // each body in the way costs this many metres: in the open you come through, in a full lane you stick
    ice: 5,                        // this many packed white ones in the way stop you dead: black water you cut, white ice you light
    pressLength: 3.4,              // extra metres when they are pressing
  },
  press: { reach: 3.1, full: 34, up: 1.5, down: 1.1 },      // close to too many, a little too long: the dash is at its strongest
  line: {
    gap: 0.40,             // metres between its knots
    width: 0.62,
    fuse: 3.0,             // a loose end burns away this fast (m/s)
    snapFuse: 7,           // and this fast once it has been broken through
    hold: 13,              // seconds a held line lasts with nobody leaning on it
    lean: 0.021,           // what one body leaning on a knot costs it, per second
    pressHold: 1.0,        // extra strength when laid under pressure
    hot: 0.5, hotHeat: 3.4, warmHeat: 0.5, warmMax: 0.78,
    wallHold: 2.7, lampHold: 2.4, joinHold: 1.3,            // how near a wall (straight on), a burning lamp or another line counts as held
    chain: 0.55,           // dash again within this and the line goes on
  },
  tide: {
    max: 7000,
    size: [0.86, 1.22], radius: 0.33,
    speed: 5.4, near: 4.2, top: 0.42,       // running; close to its goal; how much faster those on top run
    flank: 1.7, lead: 1.1,                  // in the open: how far round they fan out (radians), how many seconds ahead of you they aim
    drive: 4.2, thick: 3.2,                 // how hard it steers; how much neighbours carry each other along
    weight: 2.3,                            // water: how hard a heap slumps outwards
    layer: 0.165, full: 1.5, heap: 2.6, brim: 11,   // metres of height per body and m2 above "full"; the tallest heap; bodies per m2 where it is full and they queue
    spill: 4.5,                             // how fast those on top come down over the front edge
    splash: 0.62,                           // how much of a hit against a wall turns upwards
    crowdCost: 0.75, lightCost: 1.6, lineCost: 170,   // water finds another way: what crowding, light and burning lines cost a path
    pack: [5.2, 8.0], packSpeed: 2.4, packTime: 0.5, unpackTime: 1.3,  // bodies per m2 and at most this speed: they freeze together and turn white
    lampFar: 330,                           // how much further (tenths of 0.8 m) a lamp counts than you do
    cool: 0.16,
    takes: [1.05, 1.80, 0.18],              // how much of the light heats them: running black water; packed white ice with the lamp wide open; and with it shut. So you choose when they go up
    flee: 3.0,
  },
  shatter: {
    delay: 0.085,          // seconds from burning through to bursting
    reach: 1.12, black: 0.05, white: 0.62, share: 6, // heat passed to each neighbour, running black water and packed white ice; to at most so many in full. So black dies out and white runs
    kick: 2.6,
    wallSpeed: 6.6,        // thrown against a wall faster than this it bursts
  },
  light: {                 // your own light is your life
    drain: 0.030, drainMax: 0.42, reach: 0.95,
    mend: 0.055, mendLamp: 0.30,
    glow: 2.7,             // they shy away inside this
    nerve: 0.42,           // how fast those near you pluck up courage
    dark: 1.25, flare: 9.5, flareKick: 13,   // when it goes out: seconds of dark, then the match that throws them back
  },
  leap: { every: 0.24, from: 2.0, to: 5.2, coil: 0.34, time: 0.42, steal: 0.055, need: 0.55 },
  lamp: {
    apart: 11.5, reach: 12,        // where lamps hang (worked out by tools/town_build.mjs)
    ring: 1.3, ringFull: 3.6,      // how far it keeps them: nearly out, full
    lean: 0.0085,          // what one body leaning on its light costs, per second
    heat: 0.35, catch: 1.5, feed: 0.8,       // how fast your light kindles it, and fills it up
    dash: 1.9, flare: 6.5, flareKick: 8, flareHeat: 0.45,
  },
  sea: {                   // no waves and no goals yet: it swells and ebbs
    first: 3200, crest: 6000, grow: 400, period: 42, calm: 0.18, rate: 480, turn: 15,
    head: 30, pack: 9,     // at the start: how many metres of street are still free, how thick it comes
  },
};
