// From the screen's pictures to steps of the play, evenly on every screen. The play goes in whole steps of 1/120 s; a picture falls between two of them (`between` = how far).
export const DT = 1/120, SLOWEST = .05; // s   a picture that took longer than this doesn't count for more: then the play waits for the computer
export function makeClock(now){ let at = now, pace = 16.7, last = now, left = 0;
  return t => { const was = at, e = t-at-pace; if (Math.abs(e) < 1.6) { at += pace+e*.1; pace += e*.01; } else { pace = Math.min(50, Math.max(0, t-last)); at = t; } last = t; const dt = Math.min(SLOWEST, Math.max(0, at-was)/1000); left += dt; let steps = 0; while (left >= DT) { left -= DT; steps++; } return { steps, dt, between:left/DT }; }; }
