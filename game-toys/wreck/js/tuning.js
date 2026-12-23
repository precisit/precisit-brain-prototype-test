/* ------------------------------------------------------------------
   TUNING. Everything that decides how WRECK feels, in one place.
   "More punch"   -> impact.hitStop, impact.shake, ball.dashMax, impact.smashThrow
   "Less floaty"  -> ball.ballWeight up, ball.jumpSpeed down, camera.lag down
   "Longer pause before it falls" -> structure.creepRate down
   "Buildings give way sooner"    -> structure.safety down
   "Easier to aim the fall"       -> structure.topple up
   Units: metres, seconds, kilograms.
------------------------------------------------------------------- */
export const TUNE = {
  ball: {
    gravity: 13.0,        // pull on everything. Real is 9.8; higher feels heavier and quicker
    ballMass: 42000,      // how hard the ball hits
    driveAccel: 26,       // push from the stick
    topSpeed: 26,         // rolling speed without a dash or a swing
    turnRate: 2.7,        // how fast momentum can be steered (rad/s). Low = heavy
    coast: 0.20,          // rolling loss with no input. Low = keeps rolling
    brake: 34,            // stick against the motion
    airAccel: 9,          // steering in the air
    ballWeight: 1.5,      // the ball falls this much harder than everything else
    jumpSpeed: 13.5,
    dashMin: 20, dashMax: 54, // launch speed for a tap and for a full wind-up
    chargeTime: 0.80,     // seconds to a full wind-up
    dashHold: 0.42        // seconds the launch ignores gravity and drag
  },
  cable: {
    hookRange: 78, hookSpeed: 190,
    winchAccel: 64, winchSpeed: 36,  // reel-in
    swingReel: 2.2,       // the drum quietly takes in cable while you swing: speed builds
    swingAssist: 11,      // stick while hanging in the cable
    drumSlip: 4.5,        // on the ground the drum gives this much cable per second when you pull
    cableStiff: 120,      // lower = springier. A launch rips a leg out, plain driving does not
    cableBite: 2.4        // lower = the cable cuts more easily
  },
  structure: {
    safety: 1.0,          // multiplies every building's own margin. Lower = collapses sooner
    creepStart: 0.80,     // load (share of strength) where bonds begin to give
    creepRate: 0.55,      // how fast they give. THIS IS THE TERRIBLE PAUSE
    creepPow: 2.4,        // how much faster when badly overloaded
    soften: 0.72,         // failing bonds sag this much before they go
    crush: 1.7,           // how much a landing can load a piece before it breaks
    fallBrittle: 14,      // how readily falling lumps break up
    sway: 1.25,           // how much of the bending is shown before it goes
    topple: 6.5,          // how strongly a building goes over towards the side it leans to. 0 = drops straight down
    toppleTime: 3.2
  },
  impact: {
    smashTime: 0.010,     // toughness of a piece against the ball. Higher = ball loses more speed
    smashSplash: 0.9,     // radius round the hit that gets damaged
    smashThrow: 0.85,     // share of the ball's speed given to what it breaks
    looseMassScale: 0.35, // how much loose rubble slows the ball
    hitStop: 0.075,       // longest freeze on a hit, seconds
    hitStopScale: 0.06,   // time speed during the freeze
    fallSlow: 0.42,       // time speed at the moment a tower lets go
    fallSlowTime: 0.55,
    shake: 1.0, rumble: 1.0
  },
  camera: {
    dist: 10.5, height: 2.75, fov: 60, fovSpeed: 24, // extra degrees at full speed
    lag: 0.085,           // seconds the camera trails the ball
    pullBack: 7,          // extra metres when something big falls near
    mouse: 0.0021, stick: 3.0, stickCurve: 1.7, autoTurn: 0.9
  },
  dust: { dustSpread: 9, dustDecay: 0.19, dustDrag: 0.5 },
  flow: { sinkDelay: 1.2, // seconds of calm before the rubble is swallowed
          sinkTime: 0.9, riseTime: 1.25 }
};
export const simParams = () => ({ ...TUNE.ball, ...TUNE.cable, ...TUNE.structure, ...TUNE.dust, smashTime: TUNE.impact.smashTime, smashSplash: TUNE.impact.smashSplash, smashThrow: TUNE.impact.smashThrow, looseMassScale: TUNE.impact.looseMassScale });
