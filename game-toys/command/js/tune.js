// EVERYTHING WORTH TURNING, IN ONE PLACE. Metres, seconds, degrees unless noted.
export const TUNE={
  walk:{ speed:18, backSpeed:12, accel:15, brake:19, turn:78,        // deg/s the hips can turn while walking
         stepTime:.74, dwell:.10, lift:4.4, stance:5.3,              // slower stepTime = heavier, less nimble
         pulse:.20 },                                                // how much the body surges inside each step
  run:{  speed:35, accel:10.5, turn:40, stepTime:.60, lift:6.2, skid:23 },
  body:{ headTurn:300, torsoTurn:125, torsoSpring:7.5, leanPerAccel:.55, leanRun:11,
         drop:9.5, sway:1.35, spring:9.5, damp:.52 },                // drop = how hard the hips sink into each footfall
  stomp:{ wind:.40, slam:.13, recover:.34, radius:34, height:9.5 },
  leap:{ crouch:.20, up:31, gravity:40, push:1.12, minSpeed:22, radius:62, recover:.55 },
  guns:{ rate:4.2, spread:.35, speed:620, radius:7.5, kick:1, range:900, assist:3.2 },
  lance:{ draw:.62, inhale:.62, burn:1.9, silence:.42, cooldown:11, width:9, aimSlow:.85, eruptSpeed:460, eruptGap:13, push:9 },
  horn:{ breath:3.6, refill:6.5, reachLow:130, reachHigh:760, spread:330 },
  camera:{ fov:58, dist:72, height:14, side:25, riseTime:1.15, fallTime:.55, riseDist:640, riseTilt:38, riseAhead:560, midLift:42, riseFov:44,
           step:1, shake:1, mouse:.0021, padYaw:2.5, padPitch:1.5 },
  army:{ men:1500, foes:1900, manRun:9.5, manWalk:5.2 },
  battle:{ drift:1.1,                       // how fast we lose ground when nobody helps, m/s
           ratio:24, carry:26, reach:125, lead:48, // local strength; how strongly a giant carries the line, how wide, how far ahead
           breach:30, tension:3.8, calm:9 },
};
