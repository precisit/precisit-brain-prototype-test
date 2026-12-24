// The harmony of the tone in the arc and of the run that plays once more. Four chords of open fifths, slow to move; everything that sounds at one moment comes from one of them.
export const CHORDS = [[0, 7, 14, 19, 23], [-4, 3, 10, 15, 22], [-7, 5, 8, 15, 20], [-2, 5, 12, 17, 21]], ROOT = 146.83;
const { min, max, pow, round, floor, abs } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const chordAt = (u, end) => CHORDS[end ? 0 : min(3, u * 4 | 0)];
// Your own line: the i-th turn, at the share u of the way down, to the right (+1) or left.
export function leadTone(u, side, n, end) { const T = []; for (const o of [12, 24, 36]) for (const c of chordAt(u, end).slice(0, 4)) T.push(c + o); T.sort((a, b) => a - b); const i = n >> 1 & 3, k = clamp(round((1 - u) * (T.length - 5)) + (side > 0 ? [3, 5, 4, 5][i] : [0, 1, 0, 2][i]), 0, T.length - 1); return ROOT * pow(2, T[k] / 12); }

// ---- With friends: everybody's turns, at the moment they were really made, while the light skis down all the lines at once. You lead, with the tone you know; each friend answers with an instrument of their own colour.
// Whatever was skied, it stays one piece of music, because of five rules: one chord for all at any moment · each instrument in its own register · many people means fewer notes each, their strongest turns ·
// two turns within a twentieth of a second are one stroke, not a stumble · nobody takes a tone that somebody else is just playing. The rhythm is never made up: every note is a turn.
//   partials [times the tone, level, share of the ring] · attack s · ring s · register Hz · level
export const PLAYERS = [
  { name:'glass',   p:[[1, 1, 1], [2.004, .18, .3], [5.41, .04, .2]],            a:.004, ring:.55, lo:290, hi:890,  g:.75 },
  { name:'wood',    p:[[1, 1, .5], [3.93, .26, .13], [9.2, .05, .05]],           a:.002, ring:.42, lo:215, hi:600,  g:1.25 },
  { name:'bells',   p:[[1, .8, 1], [2.76, .30, .5], [5.40, .10, .25]],           a:.002, ring:.95, lo:1170, hi:2350, g:.50 },
  { name:'strings', p:[[1, 1, 1], [2, .45, .6], [3, .22, .4], [4, .10, .3]],     a:.003, ring:.55, lo:290, hi:790,  g:.80 },
  { name:'bowed',   p:[[1, 1, 1], [2, .50, 1], [3, .22, 1], [4, .08, 1]],        a:.085, ring:.80, lo:145, hi:300,  g:.95 },
  { name:'harp',    p:[[1, 1, 1], [2, .28, .5], [3, .09, .3]],                   a:.003, ring:.75, lo:580, hi:1330, g:.72 },
  { name:'thumbs',  p:[[1, 1, .8], [5.8, .14, .08]],                             a:.001, ring:.38, lo:390, hi:890,  g:.95 },
  { name:'flute',   p:[[1, 1, 1], [2, .13, 1], [3, .04, .8]],                    a:.040, ring:.45, lo:580, hi:1200, g:.62 },
];
export const TOGETHER_TUNE = { together:.05, // s    nearer than this is one stroke
  notes:12,           //      a second at most, all together; you keep yours, friends share the rest
  least:1.1, most:4.2, // 1/s  what one friend gets
  crowd:.30 };        //      how much softer each plays for every one more
// the tones an instrument has at this moment, low to high
const tonesOf = (u, pl, end) => { const T = []; for (let o = -12; o <= 60; o += 12) for (const c of chordAt(u, end).slice(0, 4)) { const f = ROOT * pow(2, (c + o) / 12); if (f >= pl.lo * .97 && f <= pl.hi * 1.03) T.push(f); } return [...new Set(T.map(f => round(f * 100) / 100))].sort((a, b) => a - b); };
const same = (a, b) => abs(Math.log2(a / b)) < .02;
// lead: your list as listen.js makes it, [s, share of the way, side, power, clean] · others: [{ colour, notes:[{ u, side, power, clean, low, len }] }] · wait, long: when the light starts and how long it takes
// gives [s, Hz, level, player, pan, ring s], in order
export function compose(lead, others, wait, long) {
  const K = TOGETHER_TUNE, mine = [], out = []; let n = 0, last = -1; for (const [at, u, side, , , end] of lead) if (end) break; else if (at - last > .055) { last = at; mine.push({ at, f:leadTone(u, side, n++) }); } // as dsp.js will play them
  const who = others.filter(o => o.notes.length), share = clamp((K.notes - mine.length / long) / max(1, who.length), K.least, K.most), soft = 1 / (1 + K.crowd * max(0, who.length - 1)), taken = mine.slice(), near = (t, w) => taken.filter(q => abs(q.at - t) < w);
  who.forEach((o, w) => { const pl = PLAYERS[o.colour & 7], pan = who.length === 1 ? .45 : -.75 + 1.5 * w / (who.length - 1), gap = 1 / share, kept = [];
    // their strongest turns first, as many as there is room for; and a tone is gone when the chord it belongs to is
    for (const t of [...o.notes].sort((a, b) => b.power * (b.clean ? 1 : .35) - a.power * (a.clean ? 1 : .35))) { const at = wait + long * t.u; if (!kept.some(k => abs(k.at - at) < gap * .8)) kept.push({ ...t, at }); } kept.sort((a, b) => a.at - b.at);
    let turn = 0, prev = 0; kept.forEach((t, i) => { const T = tonesOf(t.u, pl), hit = near(t.at, K.together).sort((a, b) => abs(a.at - t.at) - abs(b.at - t.at))[0], at = hit ? hit.at : t.at, busy = near(at, .03).map(q => q.f), step = [0, 2, 1, 3][turn++ >> 1 & 3], c = (1 - t.low) * max(0, T.length - 3) + (t.side > 0 ? 1.6 + step * .5 : -.2 + step * .3);
      const f = T.map((f, k) => ({ f, d:abs(k - c) + (busy.some(b => same(b, f)) ? 3 : 0) + (same(f, prev) ? .8 : 0) })).sort((a, b) => a.d - b.d)[0]?.f; if (!f) return; prev = f; const room = (kept[i + 1]?.at ?? at + 1.2) - at;
      taken.push({ at, f }); out.push([at, f, (t.clean ? 1 : .55) * (.4 + .6 * t.power) * soft * pl.g, o.colour & 7, pan, t.clean ? min(pl.ring * clamp(room * 1.6, .5, 1.5), .12 + .5 * (wait + long * min(1, (floor(t.u * 4) + 1) / 4) - at)) : .07]); }); });
  // and all end in one chord, strummed from below
  const end = wait + long + .15; who.map(o => o.colour & 7).sort((a, b) => PLAYERS[a].lo - PLAYERS[b].lo).forEach((c, i) => { const T = tonesOf(1, PLAYERS[c], true), f = T[min(T.length - 1, i % 3)]; if (f) out.push([end + .045 * (i + 1), f, .8 * soft * PLAYERS[c].g, c, clamp(-.6 + 1.2 * (i + .5) / who.length, -.7, .7), 1.7]); });
  return out.sort((a, b) => a[0] - b[0]);
}
