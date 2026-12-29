import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_POOL,
  buildDeck,
  correctSide,
  eventById,
  exactProbability,
  fairEvents,
} from '../events.js';

const prob = (id) => exactProbability(eventById(id));

test('exact probabilities match the textbook values', () => {
  assert.deepEqual(
    { hits: prob('two-sum-7').hits, total: prob('two-sum-7').total },
    { hits: 21, total: 36 },
  );
  assert.equal(prob('three-at-least-one-six').hits, 91);
  assert.equal(prob('three-at-least-one-six').total, 216);
  assert.equal(prob('three-all-different').hits, 120);
  assert.equal(prob('two-sum-odd').p, 0.5);
  assert.equal(prob('four-at-least-one-six').hits, 671);
  assert.equal(prob('four-at-least-one-six').total, 1296);
  assert.equal(prob('five-at-least-one-six').hits, 4651);
});

test('every probability is a fraction of 6^dice and strictly between 0 and 1', () => {
  for (const event of EVENT_POOL) {
    const { hits, total, p } = exactProbability(event);
    assert.equal(total, 6 ** event.dice, event.id);
    assert.ok(hits > 0 && hits < total, event.id);
    assert.ok(Math.abs(p - hits / total) < 1e-12, event.id);
  }
});

test('correctSide puts every fair event on one side of 50 %', () => {
  for (const event of fairEvents()) {
    const side = correctSide(event);
    const { p } = exactProbability(event);
    assert.equal(side, p > 0.5 ? 'more' : 'less', event.id);
    assert.ok(Math.abs(p - 0.5) > 0.005, event.id);
  }
});

test('fairEvents drops the coin flips and the near-certain questions', () => {
  const ids = fairEvents().map((event) => event.id);
  assert.ok(!ids.includes('two-sum-odd'));
  assert.ok(!ids.includes('three-all-same'));
  assert.ok(!ids.includes('five-all-different'));
  assert.ok(ids.length >= 20);
});

test('buildDeck deals the asked number of distinct events and mixes the sides', () => {
  const deck = buildDeck(10, () => 0.42);
  assert.equal(deck.length, 10);
  assert.equal(new Set(deck).size, 10);
  const sides = deck.map((id) => correctSide(eventById(id)));
  let switches = 0;
  for (let i = 1; i < sides.length; i += 1) if (sides[i] !== sides[i - 1]) switches += 1;
  assert.equal(switches, sides.length - 1, 'sides alternate');
});

test('buildDeck still fills the deck when one side runs short', () => {
  const deck = buildDeck(40, Math.random);
  const pool = fairEvents().length;
  assert.equal(deck.length, Math.min(40, pool));
  assert.ok(deck.every((id) => eventById(id)));
  assert.ok(deck.filter((id) => correctSide(eventById(id)) === 'more').length > 0, 'the side that ran out is topped up from the other');
});
