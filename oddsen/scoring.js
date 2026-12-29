// Scoring rules of Kingdom Come: Deliverance's dice game (Farkle), plus the
// bust odds that make it a probability game. Pure functions, no DOM.
//
// Reference table (KCD wiki "Dice"):
//   single 1 = 100, single 5 = 50
//   three of a kind: 1s 1000, 2s 200, 3s 300, 4s 400, 5s 500, 6s 600
//   each extra die of the same face doubles it: 4 of a kind 2×, 5 of a kind 4×,
//   6 of a kind 8×
//   straight 1-5 = 500, straight 2-6 = 750, full straight 1-6 = 1500

export const DICE_COUNT = 6;
export const FACES = [1, 2, 3, 4, 5, 6];
export const TRIPLE_SCORE = { 1: 1000, 2: 200, 3: 300, 4: 400, 5: 500, 6: 600 };
export const STRAIGHT_LOW = 500;
export const STRAIGHT_HIGH = 750;
export const FULL_STRAIGHT = 1500;
export const SINGLE_ONE = 100;
export const SINGLE_FIVE = 50;

const FACE_NAME = ['', 'etta', 'tvåa', 'trea', 'fyra', 'femma', 'sexa'];
const FACE_PLURAL = ['', 'ettor', 'tvåor', 'treor', 'fyror', 'femmor', 'sexor'];
const COUNT_WORD = { 1: 'en', 2: 'två', 3: 'tre', 4: 'fyra', 5: 'fem', 6: 'sex' };

export function countFaces(values) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

/**
 * Points for a chosen set of dice. 0 means the choice is not a scoring
 * combination: every die in it must be eaten by a combination, so a lone 3 or
 * a 1 together with a 3 scores nothing.
 */
export function selectionScore(values) {
  const n = values.length;
  if (n === 0) return 0;
  const counts = countFaces(values);

  if (n === 6 && FACES.every((face) => counts[face] === 1)) return FULL_STRAIGHT;
  if (n === 5 && [1, 2, 3, 4, 5].every((face) => counts[face] === 1)) return STRAIGHT_LOW;
  if (n === 5 && [2, 3, 4, 5, 6].every((face) => counts[face] === 1)) return STRAIGHT_HIGH;

  let score = 0;
  let leftovers = 0;
  for (const face of FACES) {
    let count = counts[face];
    if (count >= 3) {
      score += TRIPLE_SCORE[face] * 2 ** (count - 3);
      count = 0;
    }
    if (count === 0) continue;
    if (face === 1) score += SINGLE_ONE * count;
    else if (face === 5) score += SINGLE_FIVE * count;
    else leftovers += count;
  }
  if (leftovers > 0) return 0;
  return score;
}

/** The most points a roll can give: its best scoring combination. */
export function rollScore(values) {
  let best = 0;
  const n = values.length;
  for (let mask = 1; mask < 1 << n; mask += 1) {
    const subset = [];
    for (let i = 0; i < n; i += 1) if (mask & (1 << i)) subset.push(values[i]);
    const score = selectionScore(subset);
    if (score > best) best = score;
  }
  return best;
}

export function isBust(values) {
  return rollScore(values) === 0;
}

const bustCache = new Map();

/** Chance that `dice` fresh dice roll a bust, by enumerating every outcome. */
export function bustProbability(dice) {
  if (bustCache.has(dice)) return bustCache.get(dice);
  const total = 6 ** dice;
  let busts = 0;
  const roll = new Array(dice).fill(1);
  for (let i = 0; i < total; i += 1) {
    let rest = i;
    for (let die = 0; die < dice; die += 1) {
      roll[die] = (rest % 6) + 1;
      rest = Math.floor(rest / 6);
    }
    if (isBust(roll)) busts += 1;
  }
  const result = { busts, total, p: busts / total };
  bustCache.set(dice, result);
  return result;
}

export function formatPercent(value) {
  return `${(value * 100).toFixed(1).replace('.', ',')} %`;
}

/** A short Swedish name for the combination, for "Sparade: tre sexor". */
export function describeSelection(values) {
  const n = values.length;
  if (n === 0) return '';
  const counts = countFaces(values);
  if (n === 6 && FACES.every((face) => counts[face] === 1)) return 'hel stege 1–6';
  if (n === 5 && [1, 2, 3, 4, 5].every((face) => counts[face] === 1)) return 'stege 1–5';
  if (n === 5 && [2, 3, 4, 5, 6].every((face) => counts[face] === 1)) return 'stege 2–6';

  const parts = [];
  for (const face of FACES) {
    const count = counts[face];
    if (count === 0) continue;
    const scores = count >= 3 || face === 1 || face === 5;
    if (!scores) continue;
    parts.push(count === 1 ? `en ${FACE_NAME[face]}` : `${COUNT_WORD[count]} ${FACE_PLURAL[face]}`);
  }
  return parts.join(' + ');
}
