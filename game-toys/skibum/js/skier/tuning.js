// Everything you would want to turn when somebody says "more spray" or "stand taller". Metres, seconds, radians unless it says otherwise.
export const TRACKS = {
  spacing: .5,           // m between samples in a turn (straight running uses up to three times as much)
  keep: 20000,           // samples kept per ski: ten kilometres, a wandering run of seven minutes and some of the one before. The oldest go first
  earlier: .45,          // how strong the lines of earlier runs still are
  // --- seen from far away, as at the end of a run: a carve is a fine line, a skid a broad pale band
  farFrom: [15, 60],     // m: from here on relief gives way to line
  farLine: 1.15, farBand: 2.6,   // half width on the screen, in pixels of a picture 900 high
  farStrength: 1.0,
  lineColour: [.93, .46, .10],    // what the snow's light is multiplied with in the line of today's skier, when seen beside others'
  gleamColour: [6.5, 2.9, .75],   // times the light of the snow
  gleam: 11, gleamWait: 5, gleamTail: 130,   // s, s, m: when the skier is home the run is seen once more as a light along the line: how long it takes, when it starts, its tail
  carveWidth: .034,      // half width of the line a clean edge draws
  carveDepth: .026,      // how deep that line is on groomed snow
  skidDepth: .015,       // how much a skid scrapes off
  trenchWidth: .10,      // half width of a trench in deep snow
  berm: .5,              // height of the thrown edge as a share of the depth
  contrast: 1,           // 0 invisible .. 1 as the light would have it
  sun: [3.1, 2.82, 2.45], sky: [.62, .78, 1.05],   // used when the world doesn't give `world.light`
  haze: 1 / 5200,        // how fast distance washes the lines out, per metre
  window: 21, texels: 1536,   // the height map given to the world: metres across, texels across
};
// Snow with a body, near people (snow.js)
export const SNOW = {
  squares: 96, fine: .040, middle: .085, wide: .17,   // the surface: squares across a disc, and their size (m) in the three discs: close to the skis, round them, and out to eight metres
  deep: .035,            // m      from this depth on the wide discs are drawn as well; a groomed track is only 2 cm deep
  back: 2.6,             // m      how far the wide disc is moved towards the eye
  friends: 14,           // m      friends nearer to the eye than this get a fine disc too (the two nearest)
  window: 21,            // m      = TRACKS.window
  bite: .004,            // m      how much deeper the snow is pressed than the ski lies
  wave: [.62, .055],     // the bow wave before the shins: share of the depth, and m more at speed
  bank: .055,            // m      the bank that a skid pushes before it
  shade: .8, shadeBody: .34,   // 0..1 how much sky a ski, and a body, hide from the snow under them
};
export const BODY = {
  // --- a turn, seen from behind. Shares of the whole lean that each part takes over: 1 = like a falling tree, 0 = upright
  hips: [.86, .56],        // pelvis: at the start of a turn (falling in), in the belly of it (angulated)
  chest: [.72, .24],       // shoulders
  head: .10,               // the eyes stay level
  inside: .07,             // m    how much further in the hips go than the balance line, at full lean
  ankleGive: .40,          // rad  how far the skis may be tipped beyond the body
  kneeIn: .10,             // rad  knees pushed further into the hill than the boots
  // --- facing down the hill
  quiet: 1.5,              // 1/s  how fast the upper body follows the skis (lower = quieter, more twist against the skis)
  fallLine: .28,           //      how much it prefers the way straight down
  twist: 1.05,             // rad  most twist between skis and shoulders
  hipTwist: .38,           //      share of it in the hips
  // --- height and balance
  ankle: [.20, .56],       // rad  shin against the boot tongue: standing tall, folded deep
  pitch: [.40, 1.02],      // rad  back forward: tall, folded
  pelvisPitch: [.30, .74],
  tuckPitch: 1.30,
  // --- arms, metres from the base of the neck: outwards, down, ahead
  hands: [.36, .31, .30], outside: [.42, .25, .37], inside_: [.33, .37, .33], tuck: [.085, .16, .47], fly: [.60, .12, .22],
  handTwist: .48,          // 0..1   how much the hands go round with the shoulders; low = both stay in front, where they belong
  handSpring: 13, handDamp: .72,   // 1/s, 1 = no overshoot
  touch: [.86, 1.12],      // rad  lean at which the inside hand starts to reach for the snow, and rests on it
  plant: .9,               //      0..1 pole touch between short turns
  look: .55,               // s    how far ahead of the turn the eyes are
  breath: .010,            // m
  chatter: [.013, .055],   // m, rad  how much the skis shake under the body when the edge rattles
  stack: .045,             // m    binding and plate between ski and boot sole
  skiWaist: .036,          // m    half the ski's width underfoot
  valley: .42,             //      standing across a slope: how much of the way the shoulders turn to the valley
  lower: .055,             // m    ... and how far the hips go over the lower ski
  cut: [.004, .020],       // m    how far a flat ski, and an edge, go into groomed snow
  swim: [.045, .40],       // rad  tips up in deep snow at speed: always, and per metre of depth
  pole: [.088, .19],       // m    how far the pole goes in: groomed, deep snow
};
export const LOOK = {   through: .30,   // how much sun comes through the cloth and round its edges
  // colours as seen in daylight; the ski bases flash at every turn, so they are the brightest thing we own
  jacket:0xe8892a, yoke:0x16303d, trousers:0x1b2f3a, accent:0xf3e3c2, tube:0xa63a2a, lining:0x0d1a22,
  skiBase:0xe23b22, skiTop:0xf1e6cf, skiTop2:0x1f4a55, ink:0x10181d,
  gear:{ // colour, roughness, metal
    shell:[0xefe6d2, .38, 0], liner:[0x15181a, .9, 0], dark:[0x15191c, .75, 0], accent:[0xe8892a, .45, 0], frame:[0x10181d, .5, 0], band:[0xc9472b, .8, 0], lens:[0xffa05a, .06, 1],
    leather:[0xb07b42, .62, 0], cuff:[0x16303d, .8, 0], rubber:[0x1a1d1f, .8, 0], shaft:[0x2a5a66, .32, .5], boot:[0xe9e2d2, .34, 0], bootcuff:[0x1c4350, .36, 0], metal:[0xb9bec4, .32, 1], skin:[0xb97f5f, .55, 0], hair:[0x4a2f1e, .6, 0] },
};
export const SPRAY = {   // how much of everything the skis throw. Numbers per second at full strength; speeds in m/s
  amount: 1,             // all of it
  // --- a clean edge on firm snow: a thin low sheet from the outside ski
  sheet: 300, sheetGrain: 1100, sheetMist: 105, sheetUp: [1.0, .125], sheetOut: [1.2, .13], sheetAlong: .46,     // [at rest, per m/s of speed]; along = share of the skier's own speed
  // --- a skid: a heavy plume; across the hill at full brake: a wall
  plume: 300, plumeGrain: 900, plumeMist: 62, plumeClod: 130, plumeUp: [.8, .29], plumeAlong: 1.06,
  // --- deep snow: a cold cloud that rolls over the shoulders and hangs
  cloud: 92, cloudGrain: 380, cloudClod: 50, cloudUp: [.9, .135], cloudAlong: .55, cloudLife: [1.3, 3.4], cloudSize: [.36, 2.25],
  // --- ice
  chip: 620, chipUp: [1.0, .13],
  // --- loose snow running beside you on the steep
  sluff: 26, sluffFrom: .52,   // per second; steepness (tangent) where it starts
  clear: .8,             // 0..1   how much the snow thins out where it would hide the skier
  shadow: .82,           // 0..1   how dark the shadow is that snow in the air throws on the ground
  white: .72,            // 0..1   snow in the air takes the tint of the snow on the ground (1), not of the bare sun (0)
  bright: 1.22,
  mistLife: [.7, 1.9], mistSize: [.14, 1.05], glow: 1.0, dense: 1.0,
};
export const FALL = {
  spin: [2.2, .22],      // rad/s  how fast the body goes over: at rest, per m/s of speed
  loosen: 13,            // m/s    from this speed a ski comes off
  rise: .62,             // s      before the end of the fall: legs gather under the body
  hurry: .42,            // s      how long the last part may take once the ride is moving again
  follow: 22,            // 1/s2   how strongly the body keeps to the place where the ride (and the camera) has it
  grip: .50, sink: .10,  //        friction on snow, how far a body sinks in soft snow (m)
};
export const BRAID = { drag:.034, damp:1.6, flap:.4, stiff:.35 };   // 1/m wind drag, 1/s, how much it whips, 0..1 how unwillingly it folds
export const CLING = { on:.75, most:.72, off:[.035, .012] };   // 1/s: how fast wading legs turn white; how fast it comes off, at rest and per m/s
// Eight people, in the order of play/js/together/colours.js. Told apart first by light and dark of jacket, trousers and helmet (that is all there is at 200 m, and it needs no eye for colour), then by hue, then by the shapes on the jacket.
//                orange   blue      red     green    violet    yellow    turquoise  pink
//   jacket       mid      mid       light   dark     dark      light     mid        dark
//   trousers     dark     mid       mid     dark     mid       dark      light      light
//   helmet       light    light     dark    bright   dark      dark      light      dark
//   shapes       yoke     stripes   bands   checks   halves    chevrons  ridge      sash
// line = what the light of the snow is multiplied with in their track, seen from the bottom beside others'; gleam = the light that skis it again
export const PEOPLE = [
  {},                                                                                                                                                                                                            // today's skier, as in LOOK
  { jacket:0x2b60c6, yoke:0x2b60c6, trousers:0x2b60c6, accent:0xf7f3e8, tube:0xf7f3e8, style:6, skiBase:0xf7f3e8, skiTop:0x2b60c6, skiTop2:0xf7f3e8, stripe:0x2b60c6, gear:{ shell:0xf4f0e6, band:0x2b60c6, accent:0xe0483a, cuff:0xf7f3e8, leather:0xf0e9da, shaft:0xf4f0e6, boot:0xf4f0e6, bootcuff:0x2b60c6, lens:0x6ab4ff, skin:0xa06a48, hair:0x1d1512 },
    line:[.14, .36, .94], gleam:[.8, 2.9, 7.6], tall:1.03, broad:1.0, hair:{ len:.85, thick:.8 }, quiet:.9 },
  { jacket:0xefe4cc, yoke:0xc23a2a, trousers:0xb33026, accent:0x16242b, tube:0x16242b, style:1, skiBase:0x1f8f96, skiTop:0xc23a2a, skiTop2:0xefe4cc, stripe:0xc23a2a, gear:{ shell:0x18262d, band:0xefe4cc, accent:0xc23a2a, cuff:0xefe4cc, leather:0x2a2523, shaft:0xc23a2a, boot:0x20292e, bootcuff:0xc23a2a, lens:0x7fd0ff, skin:0x8a5a3e },
    line:[.80, .13, .08], gleam:[6.8, .95, .55], tall:1.045, broad:1.07, hair:null, bow:.03, wide:.02 },
  { jacket:0x173c2e, yoke:0x3f8f4f, trousers:0x1f2a24, accent:0xbfd63a, tube:0xbfd63a, style:7, skiBase:0xbfd63a, skiTop:0x173c2e, skiTop2:0xbfd63a, gear:{ shell:0xbfd63a, band:0x173c2e, accent:0xbfd63a, cuff:0x1f2a24, leather:0xa87844, shaft:0xbfd63a, boot:0x2f3a30, bootcuff:0xbfd63a, lens:0xe8ff7a, skin:0x6e452e },
    line:[.30, .60, .14], gleam:[2.2, 6.4, .6], tall:1.0, broad:1.085, hair:null, bow:.05, wide:.02 },
  { jacket:0x3a1d68, yoke:0xb59ae6, trousers:0x8560c8, accent:0xf6ecd2, tube:0xb59ae6, style:2, skiBase:0xb59ae6, skiTop:0x3a1d68, skiTop2:0xb59ae6, stripe:0xb59ae6, gear:{ shell:0x26134a, band:0xb59ae6, accent:0xb59ae6, cuff:0x3a1d68, leather:0x2c2036, shaft:0xb59ae6, boot:0xf1ece2, bootcuff:0x3a1d68, lens:0xc58cff, skin:0xe0ab8c, hair:0x8c3a1a },
    line:[.42, .22, .80], gleam:[3.6, 1.9, 7.4], tall:.98, broad:.965, hair:{ len:.5, thick:1.1 }, wide:-.02 },
  { jacket:0xf3cf2f, yoke:0x23272c, trousers:0x24282d, accent:0xf7f0dd, tube:0x23272c, style:4, skiBase:0xf3cf2f, skiTop:0x23272c, skiTop2:0xf3cf2f, gear:{ shell:0x1b1f23, band:0xf3cf2f, accent:0xf3cf2f, cuff:0x23272c, leather:0x33302c, shaft:0xf3cf2f, boot:0xf3e9cf, bootcuff:0x23272c, lens:0xffc04a, skin:0xc98d6b },
    line:[1.02, .82, .14], gleam:[6.6, 5.4, .5], tall:1.02, broad:1.04, hair:null, wide:.03, quiet:.85 },
  { jacket:0x2a9d9b, yoke:0x0f4650, trousers:0xe8dcc2, accent:0xf6efdd, tube:0xe05a3c, style:5, skiBase:0xe05a3c, skiTop:0xe8dcc2, skiTop2:0x0f4650, stripe:0xe05a3c, gear:{ shell:0xf3ead6, band:0xe05a3c, accent:0xe05a3c, cuff:0x0f4650, leather:0x9a6a3c, shaft:0xe8dcc2, boot:0xe8dcc2, bootcuff:0x2a9d9b, lens:0xff9a7a, skin:0xd39c7c, hair:0xc9a063 },
    line:[.10, .66, .64], gleam:[.5, 5.6, 5.0], tall:.945, broad:.95, hair:{ len:1.12, thick:.95 }, bow:.02, quiet:1.15 },
  { jacket:0x2a1a34, yoke:0xef6aa0, trousers:0xf2bccd, accent:0xfaf0ea, tube:0xef6aa0, style:3, skiBase:0xef6aa0, skiTop:0x2a1a34, skiTop2:0xf2bccd, stripe:0xef6aa0, gear:{ shell:0x231629, band:0xef6aa0, accent:0xef6aa0, cuff:0x2a1a34, leather:0x5b3a34, shaft:0xf2bccd, boot:0x2a1a34, bootcuff:0xef6aa0, lens:0xff7ab8, skin:0x5a3826, hair:0x15100d },
    line:[.94, .28, .55], gleam:[7.0, 1.6, 4.2], tall:.96, broad:.97, hair:{ len:.62, thick:1.22 }, bow:-.03 },
];
export const FRIENDS = {
  close: 560, middle: 125,         // how tall somebody is on the screen (pixels) when more, and when less, detail is shown
  every: 46,                       // pixels: smaller than this, a pose is worked out for every other picture only
  pop: [34, 11], grow: .5, stout: .4,   // pixels, shares: from this height on the screen down to that one, friends grow by so much, get so much broader, and their colours get stronger, so that they can still be told apart at 200 m
  snowNear: 16, snowLeast: .05, snowAll: 1.8,    // m, share, people: all of their snow up to here, then less and less of it in bigger flakes; and never more in all than so many people throw
  softs: 3000, hards: 6000,        // flakes in the air for all friends together
  through: .45,                    // 0..1 how much their cloud thins out in front of you (your own: SPRAY.clear). Less = you ski through it
  room: 1.35, roomFast: .8,        // m    nobody is drawn nearer to somebody else than this: standing, skiing
  apart: 14,                       // m    who stands nearer than this is looked at
};
