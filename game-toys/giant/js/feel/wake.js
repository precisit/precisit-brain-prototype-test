// The waking. Enough is washed: the giant breathes in, gets up towards the morning sun, shakes itself clean, opens its eyes, looks at you on its shoulder, and walks.
// Only bones move here. Everything that hangs on them (skin, moss, line, you) comes along by itself.
import { clamp, ease, lerp } from '../core/vec.js';
export const WAKE = {          // seconds from the start; each part flows into the next
  gather: [0, 2.6], kneel: [2.2, 5.6], rise: [5.0, 11.2], turn: [5.4, 12.6], shake: [11.6, 15.2], eyes: [15.4, 17.0], look: [16.6, 21.4], walk: 21.6,
  lifted: [1.2, 9.2],          // the line takes you up to its shoulder
  shed: [2.4, 14.6],           // the moss lets go
  again: 23,                   // from here one press starts again
  up: 57, face: 95,            // m, °   how much higher it stands than it slept, how far round towards the sun it turns
  step: 3.5, stride: 20, round: 175, // s, m, m   one step, its length, how wide the circle is that it walks
};
export const SEAT = [23, 59.85, 9.9];   // on its left shoulder, in front, where you end up
const D = Math.PI/180, { abs, sin, cos, PI, max, min, floor, exp } = Math, mul4 = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return o; };
const about = (p, rx, ry, rz) => { const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), cz = cos(rz), sz = sin(rz), m = [cy*cz, cx*sz+sx*sy*cz, sx*sz-cx*sy*cz, 0, -cy*sz, cx*cz-sx*sy*sz, sx*cz+cx*sy*sz, 0, sy, -sx*cy, cx*cy, 0, 0,0,0,1]; for (let r = 0; r < 3; r++) m[12+r] = p[r]-(m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]); return m; };
// ---- the walk: how many steps it has taken. A foot comes down on every whole number, the weight settles, then the body swings on
export const stepsAt = t => { const T = max(0, t-WAKE.walk)/WAKE.step, n = floor(T), u = T-n; return n+lerp(u, u*u*(3-2*u), .45); };
const goAt = t => ease(WAKE.walk-1.0, WAKE.walk+2.2, t);
// where the feet come down, also while it gets up: [second, which foot (1 = left), how hard]
export const FALLS = [[6.6, 1, .7], [8.7, -1, .8], [11.0, 1, 1]];
export function angles(t){   // the angles of every bone at this moment, in degrees round x (bow), y (turn), z (lean)
  const g = ease(...WAKE.gather, t), k = ease(...WAKE.kneel, t), r = ease(...WAKE.rise, t), late = ease(WAKE.rise[0]+.7, WAKE.rise[1]+.9, t), last = ease(WAKE.rise[0]+1.6, WAKE.rise[1]+1.6, t), l = ease(WAKE.look[0], WAKE.look[0]+1.7, t)*(1-ease(WAKE.look[1]-1.5, WAKE.look[1]+.4, t)), w = goAt(t), A = {}, B = (n, x = 0, y = 0, z = 0) => { A[n] = [x*D, y*D, z*D]; };
  const ph = stepsAt(t)*PI, s = sin(ph)*w, c = cos(ph)*w, heave = sin(clamp(r)*PI), set = t > WAKE.rise[1]-.8 ? exp(-(t-WAKE.rise[1]+.8)*1.3)*sin((t-WAKE.rise[1]+.8)*2.6) : 0; // set = it settles on its feet, and sways a little
  const u = clamp((t-WAKE.shake[0])/(WAKE.shake[1]-WAKE.shake[0])), sh = sin(u*PI)**.7*(1-.35*u), wag = q => sh*sin((t-WAKE.shake[0]-q)*2*PI*1.35), air = 1.1*sin(t*.84)*r; // the shake runs from the hips to the head; the breath goes on
  B('pelvis', -5*k*(1-r)+12*heave-4*r+2.5*w+3*set, 3.5*s-5*wag(0), 2.2*c); B('spine', -3*g*(1-r)+4*k*(1-r)+9*heave-11*r+3*set, -2.5*s-6*wag(.05), -1.4*c+3*wag(.05)); B('chest', -7*g*(1-r)+7*k*(1-r)+8*heave-23*late+1.4*cos(ph*2)*w-air, -5*s-10*wag(.1), 0);
  B('neck', 5*g*(1-r)-27*late+4*l+.6*air, 23*l-8*wag(.17)+2*s, 0); B('head', (9*g-10*k)*(1-r)+62*last-14*heave-7*l+10*w-1.5*sin(ph*2)*w+.5*air, 48*l-17*wag(.22)+3*s, -7*l+6*wag(.3)+1.2*c);
  for (const [i, S, m] of [[0, 'L', 1], [1, 'R', -1]]) { const a = -sin(ph+(i ? PI : 0))*w, fl = sh*(13+6*sin((t-WAKE.shake[0]-.2)*2*PI*1.35+i)); B('clav'+S, 0, 0, m*(3*g*(1-r)-2*r+.5*air)); B('arm'+S, 12*k*(1-r)+38*late+13*a+5*heave, 0, m*(5*g*(1-r)-21*late+fl)); B('fore'+S, -14*k*(1-r)+20*late-12*max(0, -a)-5*l*i, 0, m*(20*late-fl*.4)); B('hand'+S, 44*last+6*a, 0, m*(-6*last)); }
  // the legs: the right one pushes first, then the left; in the walk a foot is lifted, swung slowly and put down hard
  for (const [i, S, m] of [[0, 'L', 1], [1, 'R', -1]]) { const q = ease(WAKE.rise[0]+(i ? 0 : .9), WAKE.rise[1]-(i ? .9 : 0), t), f = cos(ph+(i ? PI : 0))*w, up = max(0, sin(ph+(i ? PI : 0)))**1.3*w, bend = 5*q*(1-w)+7*heave*r; const th = 4*k*(1-q)+76*q-bend, sn = -5*k*(1-q)-149*q+2*bend; B('thigh'+S, th-f*17-25*up, 0, -m*2.5*q); B('shin'+S, sn+38*up+5*w+4*max(0, -f), 0, m*1.5*q); B('foot'+S, -86*q-bend+f*8-9*up, 0, 0); }
  return A; }
export function rootAt(t){ const r = ease(...WAKE.rise, t), k = ease(...WAKE.kneel, t), w = goAt(t), n = stepsAt(t), u = n-floor(n), h0 = WAKE.face*D, a = n*WAKE.stride*1.0/WAKE.round, R = WAKE.round, dip = t > WAKE.rise[1]-.8 ? -4*exp(-(t-WAKE.rise[1]+.8)*1.5)*sin((t-WAKE.rise[1]+.8)*2.6) : 0;
  const side = -2.6*cos(n*PI)*w, h = h0*ease(...WAKE.turn, t)+a; return { h, x:R*(cos(h0)-cos(h0+a))+side*cos(h), y:WAKE.up*r+3*k*(1-r)+dip+(2.1*sin(u*PI)**.85-1.5)*w, z:R*(sin(h0+a)-sin(h0))-side*sin(h) }; }
// how far the eyes are open, 0..1: twice it blinks at you, later now and then
export const eyesAt = t => { if (t === undefined) return 0; const shut = q => max(0, 1-abs(t-q)/.17); let b = shut(17.6)+shut(19.3)+shut(19.75); if (t > 21) { const q = (t-21)%5.3; b += max(0, 1-abs(q-3.1)/.16); } return ease(...WAKE.eyes, t)*(1-min(1, b)); };
export const shedAt = t => t === undefined ? 0 : .30*ease(WAKE.shed[0], WAKE.rise[0]+1, t)+.25*ease(WAKE.rise[0]+1, WAKE.shake[0], t)+.45*ease(WAKE.shake[0]+.2, WAKE.shed[1], t);
export function poseAt(t, bones){ const A = angles(t), o = rootAt(t), ch = cos(o.h), sh = sin(o.h), px = 0, pz = -5, M = [], id = Object.fromEntries(bones.map((b, i) => [b[0], i])), root = [ch,0,-sh,0, 0,1,0,0, sh,0,ch,0, o.x+px-(ch*px+sh*pz), o.y, o.z+pz-(-sh*px+ch*pz), 1]; bones.forEach(([n, from, p], i) => { const R = about(p, ...(A[n] || [0,0,0])); M[i] = mul4(from === null ? root : M[id[from]], R); }); return M; }
