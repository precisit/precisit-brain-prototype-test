// Every number that decides how it feels, in one place. Metres, seconds, cubic metres. Nothing here is about looks (see ../view/look.js).
export const TUNE = {
  earth: {
    standsAt: .92,        // loose earth begins to slide when steeper than this (rise per metre; .92 = 43 degrees)
    restsAt: .73,         // and once it slides, it goes on until it is this flat (36 degrees). Closer together = calmer, further apart = bigger slides
    slideAmount: .30,     // share of the overhang that moves in one step: higher = runs like dry sand, lower = heavy and wet
    slideDepth: .075,     // the most that leaves one spot in a step, in metres
    cliff: .80,           // untouched ground can stand this much higher than the spot beside it (.25 m away) before a piece breaks off
    packedStandsAt: 1.25, // earth that tracks have run over stands steeper
  },
  machine: {
    topSpeed: 6.4,        // empty, on the flat
    reverse: 1.0,         // share of the push that works backwards
    pull: 6.2,            // the most the tracks can push, as acceleration. More = brisker start, harder to stall
    power: 15.5,          // speed under load: pushing strength fades as 1/speed
    crawl: 1.0,           // the lowest gear: under this speed it pulls much harder, so that it crawls instead of standing still
    loadWeighs: .0235,    // how much one cubic metre in front of the blade holds back. Higher = heavier earth
    cuttingWeighs: .050,  // how much cutting fresh ground holds back, for each cubic metre a second
    cuttingFast: 26,      // from about here (cubic metres a second) it gets twice as heavy: a tall bank is ground down slowly
    slopeWeighs: .80,     // 1 = real gravity on slopes
    turn: .62,            // turning speed, radians a second
    turnLoaded: .36,      // the same with a full blade
    turnBuild: 2.6,       // how quickly a turn builds up
    settle: 5.2,          // how quickly the body follows the ground. Lower = heavier, wallows more
  },
  blade: {
    width: 11.5, height: 3.1, ahead: 7.6,   // ahead: from the middle of the machine to the cutting edge
    raised: 1.7,          // how high it hangs when the trigger is let go
    bite: .52,            // how far below the tracks the edge goes with the trigger all the way in
    touch: .30,           // the part of the trigger's way that brings the blade down to the ground. The rest of the way bites
    level: 1.0,           // how firmly the edge keeps to a straight line from the tracks to the ground ahead. 0 = all by hand, and pits
    down: 5.5, up: 4.2,   // speed of the hydraulics
    full: 140,            // cubic metres that count as a full blade: then it bites less by itself, so that it never quite stalls
    wedge: 2.25,          // how far the push reaches into the earth ahead, times the height of the heap
  },
  heave: {
    windup: .20,          // seconds from the button to the throw
    rest: 1.5,            // seconds until it can be done again
    reach: 5.2,           // metres of heap in front of the blade that go along
    forward: 9.5, upward: 7.6, spread: .28, // speed of the throw, and how uneven it is
    fall: 11.5,           // gravity on the thrown earth
    kick: 1.9,            // how hard the machine is thrown back
  },
  // LAVA. It is read three ways by a player: what glows moves; what is black holds, for a while; what swells will break.
  lava: {
    every: 3,             // steps of the clock between steps of the lava (its work is spread over these three)
    thick: .25,           // how thick the hot lava is. Higher = slower river
    stand: .015,          // how high it can stand still by itself while hot (metres, times slope)
    coldThick: 4, coldStand: .03, stiffAt: .50, // the same once it has cooled towards this share of its heat
    drawsAlong: .08,      // how much moving lava drags its neighbour along, times its thickness. Higher = one body, like syrup; lower = livelier, with more swirl
    bed: .012,            // how much rough ground brakes fast lava
    fastest: 9,           // metres a second
    spraysAt: 1.4, sprays: .28, // from this speed of the blade lumps fly, and how many
    presses: .017, drags: .8, // how hard it holds the machine back: against the blade, and round the hull
    openCools: .0012,     // heat lost each second through a bare, glowing square metre. Higher = shorter river, more rock
    underCools: .00055,   // the same under a full skin. This difference is why lava under a skin goes on so far
    rockAt: .50,          // below this share of its heat it is rock
    warmth: .74,          // an edge cooler than this takes heat from deep lava behind it. Higher = fewer dams of its own making, freer river
    rubble: .55,          // when an edge turns to rock it crumbles outwards until no step is higher than this
    heats: 9, coolsOff: 10, // seconds in lava until the steel glows and is slow and weak, and seconds away from it until it is itself again
  },
  // WATER. The same liquid with other numbers. The player learns on it, for as long as the mountain sleeps
  water: {
    brook: 9,             // cubic metres a second from the snow. More = hollows fill sooner
    flood: 4.5,           // in the flood before a surge it is so many times what the lava of that surge will be: then it stands about as high
    thick: .004,          // friction in the water itself
    bed: .032,            // how much rough ground brakes it. Higher = slower and deeper
    drawsAlong: .015,     // how much water drags its neighbour along. Lower = more swirl
    fastest: 11,          // metres a second
    soaks: .0015,         // metres that sink into the ground each second
    eatsAt: .045,         // it carries loose earth away where depth times fall (metres) is more than this: running down the back of a heap does, running along its foot hardly
    eats: .65, eatsMost: .10, // how much (metres a second for each metre above that), and at most
    crustHolds: .04,      // on lava with a skin thicker than this (metres) water runs on instead of boiling away
    chills: .10,          // grains of lava that each grain of water turns to black skin
    spraysAt: 1.0, sprays: 1.6, // from this speed of the blade lumps fly, and how many
    presses: .004, drags: .18, // how hard it holds the machine back: against the blade, and round the hull
  },
  skin: {
    grows: .020,          // metres of skin after one second. After 100 seconds ten times as much: it thickens with the root of time, as in nature
    covers: .05,          // a skin this thick (metres) keeps the heat in and looks black
    plate: 4.5,           // size of the plates it breaks into, metres
    tearsAt: .16,         // how fast it must be pulled apart to tear (metres a second for each metre). Lower = more glowing cracks
    drags: 4.2,           // a skin one metre thick would stop on lava slower than this (m/s): so .1 m stops at a tenth of it. Higher = plates lock sooner
    slows: 2.2,           // how much slower lava runs under a skin that stands still
    holds: 2.0,           // metres of lava that one metre of skin holds back at an edge. This makes the front stop, swell and break out in toes
    sleeps: .20,          // an edge with thicker skin than this (metres) is black and quiet. It never opens without a warning
  },
  breaks: {               // where black skin, or a wall, will open
    signs: .55,           // the first signs show at this share of what is needed
    warning: 9,           // seconds of signs before it opens, at least two thirds of that
    most: 10,             // so many places at once
    opens: 1.7,           // radius of the hole, metres
    stays: 14,            // seconds before the hole can begin to close
    skin: 2.5,            // metres of lava pressure that each metre of quiet black skin holds. Lower = it breaks out sooner and oftener
    crest: 1.0,           // so high (metres) lava can stand above the top of a wall, held by its skin, before it breaks over
    wall: .42,            // metres of lava pressure that each metre of loose wall holds. Lower = walls must be broader
    packed: 1.6,          // earth that tracks have packed holds so many times more
  },
  below: {                // the old cracks under the hill. Lava in them lifts the ground where it is lightest, and opens it
    from: 62, until: 172, // only between these heights on the hill (z, metres): never so low that nobody could still turn it
    depth: 5.6,           // how deep the cracks lie, metres
    uneven: .9,           // how much that varies, another way every night. The shallow places open first
    earth: 1.0,           // pressure (metres) that each metre of earth on top holds
    tug: 1.0,             // the machine standing on it holds as much as this many metres of earth
    lava: .7,             // the same for each metre of lava or young rock
    spreads: .24,         // how fast pressure runs along a crack (at most .24)
    feeds: .25,           // how fast the mountain fills them (share each second)
    swells: 1.0,          // how high the ground bulges before it opens, metres
    lifts: .7,            // the share of that which really lifts the ground, for good
    signs: .82,           // the ground begins to rise at this share of the weight it carries
    warning: 42,          // seconds of signs before the ground opens, at least two thirds of that
    long: 14,             // length of the crack that opens, metres
    narrows: .85,         // how much it draws together to one mouth after half a minute (0..1)
    gives: 8,             // cubic metres a second at its best. It is taken from the river: the mountain gives what it gives
    lasts: 70,            // seconds that it gives, about
    eases: .05,           // how fast an open crack lets the pressure out
    shuts: 2.0,           // below this pressure it closes
    throws: .8,           // metres of earth thrown aside when it opens
  },
  night: {                // seconds since the horn. Three surges, two rests, dawn
    parts: [['surge1', 0], ['rest1', 110], ['surge2', 165], ['rest2', 240], ['surge3', 300], ['dawn', 400]], ends: 460,
    river: [[50, 0], [56, 15], [108, 15], [120, 1], [163, 1], [170, 28], [236, 28], [250, 1.5], [298, 1.5], [306, 44], [394, 44], [406, 0]], // cubic metres a second where it enters the hill
    voice: [[0, .25], [3, 0], [15, 0], [17, 1], [100, .8], [116, .35], [119, 0], [134, 0], [136, 1], [230, .8], [250, .35], [254, 0], [269, 0], [271, 1], [396, 1], [420, .2], [460, .05]], // the mountain's voice and glow. Nothing = a surge is coming
    calmVoice: .3,        // its low rumble while it sleeps
    push: [[0, 0], [165, 0], [185, 2.6], [215, 4.6], [262, 6.6], [300, 6.8], [395, 5], [410, 0]], opens: 1, // pressure in the cracks below, in metres of earth it can lift; and how many times the ground may open in a night
    waiting: .05, atMost: .5, // each minute on the calm hill before the horn makes the night so much stronger, but never more than that
    stiffens: 14,         // when the mountain has stopped, everything cools so many times faster: the river stands still within about 45 seconds
  },
  brook: {                // meltwater: always the lowest way from the spring to the sea. It shows where the lava will want to go
    runs: 6,              // metres a second along a new way
    every: 30,            // steps of the clock between two answers
    dries: 30,            // seconds an old bed stays dark
  },
  town: { flees: 9 },     // when lava is so near a house (metres) its lights go out: they have gone down to the harbour
  ahead: {                // where it would go if nothing changed. Only for the eyes: never changes a run, so weak computers may do less
    walks: 2,             // tries each step of the clock
    most: 450,            // places looked at in each step of the clock, at most
    speed: .7,            // metres a second, about, for telling when it will come
    uneven: 1.3,          // metres the ground is made uneven for each try: how high the lava of the second surge will stand. Higher = broader, vaguer
    forgets: .75,         // seconds until an old answer has faded
    holds: 2600,          // a hollow bigger than this (cubic metres) counts as the end of the way
  },
};
