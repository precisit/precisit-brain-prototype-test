// From the screen's pictures to steps of the ride, evenly on every screen: 60 and 120 a second, but also 75, 144 or whatever a busy computer manages.
//  1. Some browsers tell the time in whole milliseconds only. While the pictures come at an even pace we follow the pace, not the trembling numbers.
//  2. The ride goes in whole steps of 1/120 s, a picture falls between two of them. What is over (or missing) is `ahead`, at most half a step: for as long as the picture is drawn everybody stands there, or the snow would jerk at speed.
export const DT = 1/120, SLOWEST = .05; // s   a picture that took longer than this doesn't count for more: then the ride waits for the computer
export function makeClock(now){
  let at = now, pace = 16.7, last = now, left = 0;
  return t => { const was = at, e = t - at - pace; if (Math.abs(e) < 1.6) { at += pace + e * .1; pace += e * .01; } else { pace = Math.min(50, Math.max(0, t - last)); at = t; } last = t;
    const dt = Math.min(SLOWEST, Math.max(0, at - was) / 1000); left += dt; const steps = Math.max(0, Math.round(left / DT)); left -= steps * DT; return { steps, dt, ahead:left }; };
}
// Everybody `t` seconds further along their way (or back, below 0). Returns how to put them back exactly: the ride itself must not notice.
export function between(people, t){ const back = []; for (const s of people) if (s?.com && s.speed > .01) for (const o of [s, s.com, s.skis[0], s.skis[1]]) { back.push([o, o.x, o.y, o.z]); o.x += s.vx * t; o.y += s.vy * t; o.z += s.vz * t; } return () => { for (const [o, x, y, z] of back) { o.x = x; o.y = y; o.z = z; } }; }
