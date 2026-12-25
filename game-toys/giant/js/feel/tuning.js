// Everything the hands feel, in one place. Metres, seconds, degrees where it says so. The look has a page of its own: ../look/look.js.
export const SWING = {
  gravity: 19,            // m/s2  more = quicker, heavier swings
  float: .5,              //       share of the weight that is left while you hang still at the top of a flight (1 = no weightless moment)
  floatBelow: 5.5,        // m/s   "still" = rising or falling slower than this
  air: .00085,            //       resistance, grows with the cube of the speed. Up = lower top speed, long swings hardly notice
  calm: .035,             // 1/s   how a swing dies down by itself
  lean: 8.5,              // m/s2  the stick alone: throwing the body into the swing, like a child on a swing
  leanMax: 15,            // m/s   above this leaning gives nothing more: only water does
  steer: 8,               // m/s2  the stick while you fly free
  wind: 1.1,              // m/s2  the morning wind that rocks you when you do nothing
};
export const JET = {
  push: 15.5,             // m/s2  how hard the water throws you back
  burst: 13,              // m/s2  extra from a full tank of pressure: the first half second of a fresh pull
  steady: 14,             // m/s   above this only fresh pressure still speeds you up: holding on is calm, pulsing in time is fast
  fill: 1.0, empty: 1.7,  // s, 1/s  time to build that pressure up again, how fast it is spent
  kick: 2.4,              // m/s   the jolt in the moment the water starts, at full pressure
  behind: .48, sideways: 1.3,  // how far behind you the water strikes, in distances to the skin; with the stick a little further. More = more push along the skin
  follow: 1,              //       the same without the stick, when the water trails behind you by itself: one finger is enough to swing
  along: .45,             //       hidden help: this much more push along the skin than the water really gives
  off: .55, offFrom: 2.5, offTo: 7, // , m, m   share of the push that throws you off the skin, whole when near, nothing further out: it holds you at a good distance
  alone: .8, easy: 12.5,  //, m/s  share of the push when the water steers itself (no stick), and the speed it brings you to
  quick: 15,              // 1/s   how fast the nozzle turns
  speed: 46,              // m/s   how fast the water flies
  reach: 24,              // m     how far it still washes
  wide: .72, widen: .075, // m, per m   half the width of the stripe at the nozzle, and how it grows with the distance
  best: 15,               // m     beyond this it gets weak
  again: .34,             //       but every time it passes it takes this much more: far away too it gets clean in the end
};
export const ROPE = {
  shortest: 5, longest: 30, // m
  first: 14, good: 15.5,  // m     length you start with, and the one it keeps to when you leave it alone: a swing every three seconds
  up: 6.5, down: 7.5,     // m/s   how fast the winch takes in and gives out, stick up and down
  row: 1.5,               // m     each swing hangs this much lower while you wash with no hand on the stick: arc under arc
  along: 6,               // s     when the arcs have reached the mist, the claw walks up and along for this long, always the same way round
  crawl: 4.2,             // m/s   the claw walks along the skin after you, when you hold to one side
  give: 62,               // m/s2  the softest-hardest it stops a fall
  keep: .85,              //       share of the falling speed that a caught fall turns into swing
  flies: .14,             // s     from throw to grip
  free: .32,              // s     shortest free flight after a tap
  falls: 11,              // m/s   falling faster than this it catches by itself, unless you hold on to the flight ...
  fallsHeld: 24,          // m/s   ... and even then above this
  ahead: .62, above: 13,  // s, m  where it aims: this far ahead of you in time, this much above you
};
export const FEET = {
  leg: 1.35,              // m     from the hips to the sole when you stand off the skin
  spring: 95, damp: 13,   //       soft knees
  run: 11, runMax: 11.5,  // m/s2, m/s   running along the skin with the stick
  moss: .7, wet: .12,     // 1/s   how much moss holds you, and clean wet skin (you slide)
  turn: .75,              //       share of a hard meeting that becomes speed along the skin: nothing stops you dead
  sees: .26, avoid: 26,   // s     so far ahead the legs feel a bump coming, and lift you over it
  kick: 7.5, kickUp: 3.6, kickOn: 2.6, // m/s   letting go with the feet on the skin: off it, up, and onwards
  hop: 3.4,               // m/s   letting go in the air
};
export const LOOK = {     // right stick or mouse: you turn your head, and the water goes where you look
  rate: 2.3, rateWet: 1.35, soft: 9,  // rad/s, rad/s, 1/s   how fast, and while the water runs; how gently it starts and stops
  side: 2.1, up: 1.05, down: .85,    // rad   how far: a good third of the way round, to each side
  sideWet: 1.0, upWet: .85, downWet: .8, // rad   while the water runs you keep the skin in sight
  wait: .55, mouse: .5, home: 1.7,    // s, s, 1/s   so long after you let go (a mouse rests longer) it comes home, but only when you swing on
  from: .13, full: .40,               // rad   from here the water follows the eye, and here all the way. Straight ahead it steers itself
};
export const HELP = {
  low: 7,                 // m     the line doesn't take you deeper into the mist than this
  slow: 1.3, stuck: 1.3, fling: 7.5, // m/s, s, m/s   pushing for so long without getting anywhere: the giant flings you off
  little: 2.5, dry: 2.6,  // m2/s, s   washing less new skin than this for so long: it shows you where it itches
  lead: 1.7,              //       how much the claw walks there by itself, in ordinary crawls
};
export const HOLD = { from: 6, pull: 1.6, most: 21 }; // m, m/s2 per m, m/s2   too far from the giant it draws you gently home
export const GIANT = {
  swell: 1.15, rise: 1.05,  // m    how much the chest widens and the shoulders lift with a deep breath
  breath: 7.5,            // s     one breath, left alone
  deep: .62, deepest: 1.15, //     how deep: asleep alone, and in step with you
  step: .7,               //       how much of the difference it makes up for in one breath, falling into step with your swing
  enough: 3900,           // m2    washed skin that wakes it: about a seventh of all, four to seven minutes
  lighter: .4,            //       after nine minutes this much less is enough
  tickle: .9,             // s     water on clean skin for this long: it twitches
  twitch: .85,            // m     how high the twitch lifts
  twitchSpeed: 9, twitchWide: 2.6, // m/s, m   the ring that runs out from it
  fling: 9,               // m/s   what it does to somebody who stands there
};
export const START = { at: [-10, 45, -20], side: 6 }; // where the first rope hangs (a place near the skin), and the speed you begin with
