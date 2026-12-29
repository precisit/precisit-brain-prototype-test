// The question pool for Oddsen. Every probability is computed by brute-force
// enumeration of all 6^n dice outcomes at load time — no hand-typed numbers.

export const EVENT_POOL = [
  // Two dice
  {
    id: 'two-sum-8',
    dice: 2,
    text: 'Två tärningar: summan är minst 8',
    test: (d) => d[0] + d[1] >= 8,
  },
  {
    id: 'two-sum-7',
    dice: 2,
    text: 'Två tärningar: summan är minst 7',
    test: (d) => d[0] + d[1] >= 7,
  },
  {
    id: 'two-sum-exactly-7',
    dice: 2,
    text: 'Två tärningar: summan är exakt 7',
    test: (d) => d[0] + d[1] === 7,
  },
  {
    id: 'two-doubles',
    dice: 2,
    text: 'Två tärningar: en dubblett (båda visar samma)',
    test: (d) => d[0] === d[1],
  },
  {
    id: 'two-at-least-one-six',
    dice: 2,
    text: 'Två tärningar: minst en sexa',
    test: (d) => d.includes(6),
  },
  {
    id: 'two-sum-odd',
    dice: 2,
    text: 'Två tärningar: summan är udda',
    test: (d) => (d[0] + d[1]) % 2 === 1,
  },
  {
    id: 'two-off-by-one',
    dice: 2,
    text: 'Två tärningar: tärningarna skiljer sig med exakt 1',
    test: (d) => Math.abs(d[0] - d[1]) === 1,
  },
  {
    id: 'two-sum-at-most-6',
    dice: 2,
    text: 'Två tärningar: summan är högst 6',
    test: (d) => d[0] + d[1] <= 6,
  },
  // Three dice
  {
    id: 'three-at-least-one-six',
    dice: 3,
    text: 'Tre tärningar: minst en sexa',
    test: (d) => d.includes(6),
  },
  {
    id: 'three-all-different',
    dice: 3,
    text: 'Tre tärningar: alla tre visar olika',
    test: (d) => new Set(d).size === 3,
  },
  {
    id: 'three-at-least-two-same',
    dice: 3,
    text: 'Tre tärningar: minst två visar samma',
    test: (d) => new Set(d).size < 3,
  },
  {
    id: 'three-sum-at-least-12',
    dice: 3,
    text: 'Tre tärningar: summan är minst 12',
    test: (d) => d[0] + d[1] + d[2] >= 12,
  },
  {
    id: 'three-sum-at-least-10',
    dice: 3,
    text: 'Tre tärningar: summan är minst 10',
    test: (d) => d[0] + d[1] + d[2] >= 10,
  },
  {
    id: 'three-all-same',
    dice: 3,
    text: 'Tre tärningar: alla tre visar samma',
    test: (d) => new Set(d).size === 1,
  },
  {
    id: 'three-sum-at-most-9',
    dice: 3,
    text: 'Tre tärningar: summan är högst 9',
    test: (d) => d[0] + d[1] + d[2] <= 9,
  },
  {
    id: 'three-sum-divisible-by-3',
    dice: 3,
    text: 'Tre tärningar: summan är delbar med 3',
    test: (d) => (d[0] + d[1] + d[2]) % 3 === 0,
  },
  // Four dice
  {
    id: 'four-at-least-one-six',
    dice: 4,
    text: 'Fyra tärningar: minst en sexa',
    test: (d) => d.includes(6),
  },
  {
    id: 'four-all-different',
    dice: 4,
    text: 'Fyra tärningar: alla fyra visar olika',
    test: (d) => new Set(d).size === 4,
  },
  {
    id: 'four-at-least-two-sixes',
    dice: 4,
    text: 'Fyra tärningar: minst två sexor',
    test: (d) => d.filter((value) => value === 6).length >= 2,
  },
  {
    id: 'four-sum-at-least-15',
    dice: 4,
    text: 'Fyra tärningar: summan är minst 15',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 15,
  },
  {
    id: 'four-sum-at-least-17',
    dice: 4,
    text: 'Fyra tärningar: summan är minst 17',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 17,
  },
  {
    id: 'four-sum-at-least-14',
    dice: 4,
    text: 'Fyra tärningar: summan är minst 14',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 14,
  },
  {
    id: 'four-sum-at-least-16',
    dice: 4,
    text: 'Fyra tärningar: summan är minst 16',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 16,
  },
  {
    id: 'four-at-least-two-same',
    dice: 4,
    text: 'Fyra tärningar: minst två visar samma',
    test: (d) => new Set(d).size < 4,
  },
  // Five dice
  {
    id: 'five-at-least-one-six',
    dice: 5,
    text: 'Fem tärningar: minst en sexa',
    test: (d) => d.includes(6),
  },
  {
    id: 'five-no-six',
    dice: 5,
    text: 'Fem tärningar: ingen sexa',
    test: (d) => !d.includes(6),
  },
  {
    id: 'five-all-different',
    dice: 5,
    text: 'Fem tärningar: alla fem visar olika',
    test: (d) => new Set(d).size === 5,
  },
  {
    id: 'five-sum-at-least-19',
    dice: 5,
    text: 'Fem tärningar: summan är minst 19',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 19,
  },
  {
    id: 'five-sum-at-most-16',
    dice: 5,
    text: 'Fem tärningar: summan är högst 16',
    test: (d) => d.reduce((sum, value) => sum + value, 0) <= 16,
  },
  {
    id: 'five-sum-at-least-20',
    dice: 5,
    text: 'Fem tärningar: summan är minst 20',
    test: (d) => d.reduce((sum, value) => sum + value, 0) >= 20,
  },
  {
    id: 'five-at-least-two-sixes',
    dice: 5,
    text: 'Fem tärningar: minst två sexor',
    test: (d) => d.filter((value) => value === 6).length >= 2,
  },
  {
    id: 'five-at-least-three-same',
    dice: 5,
    text: 'Fem tärningar: minst tre visar samma',
    test: (d) => {
      const counts = new Map();
      for (const value of d) counts.set(value, (counts.get(value) ?? 0) + 1);
      return [...counts.values()].some((count) => count >= 3);
    },
  },
];

const probabilityCache = new Map();

/** Exact fraction of the 6^dice outcomes where the event happens. */
export function exactProbability(event) {
  if (probabilityCache.has(event.id)) return probabilityCache.get(event.id);
  const total = 6 ** event.dice;
  let hits = 0;
  const roll = new Array(event.dice).fill(1);
  for (let i = 0; i < total; i += 1) {
    let rest = i;
    for (let die = 0; die < event.dice; die += 1) {
      roll[die] = (rest % 6) + 1;
      rest = Math.floor(rest / 6);
    }
    if (event.test(roll)) hits += 1;
  }
  const result = { hits, total, p: hits / total };
  probabilityCache.set(event.id, result);
  return result;
}

/** 'more' when the event happens more than half the time, else 'less'. */
export function correctSide(event) {
  return exactProbability(event).p > 0.5 ? 'more' : 'less';
}

/**
 * The events that make fair questions: clearly on one side of 50 % — not
 * exactly even (a coin flip is no question) and not near-certain (no fun).
 */
export function fairEvents(pool = EVENT_POOL) {
  return pool.filter((event) => {
    const { p } = exactProbability(event);
    return p > 0.1 && p < 0.9 && Math.abs(p - 0.5) > 0.005;
  });
}

export function eventById(id, pool = EVENT_POOL) {
  return pool.find((event) => event.id === id) ?? null;
}

/** A shuffled deck of event ids, alternating the two sides where it can. */
export function buildDeck(rounds, rng = Math.random, pool = EVENT_POOL) {
  const events = fairEvents(pool);
  const shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const more = shuffle(events.filter((event) => correctSide(event) === 'more'));
  const less = shuffle(events.filter((event) => correctSide(event) === 'less'));
  const deck = [];
  let wantMore = rng() < 0.5;
  for (let i = 0; i < rounds; i += 1) {
    const preferred = wantMore ? more : less;
    const fallback = wantMore ? less : more;
    const pick = preferred.length ? preferred : fallback;
    if (!pick.length) break;
    deck.push(pick.pop().id);
    wantMore = !wantMore;
  }
  return deck;
}
