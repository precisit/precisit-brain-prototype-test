import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PLAYERS,
  PHASE,
  QUESTION_MS,
  REVEAL_MS,
  ROUNDS,
  addOrRejoinPlayer,
  allAnswered,
  cleanName,
  cleanToken,
  createGameState,
  markPeerDisconnected,
  nextRound,
  publicState,
  ranking,
  resolveRound,
  rollDice,
  startGame,
  submitAnswer,
  tick,
  winners,
} from '../game.js';
import { correctSide, eventById } from '../events.js';

const T0 = 1_000_000;
const seq = (values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

function seededRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function lobbyWith(names) {
  const state = createGameState();
  names.forEach((name, index) => {
    addOrRejoinPlayer(state, {
      token: `token-${index}-abcdefgh`,
      name,
      peerId: index + 1,
    });
  });
  return state;
}

test('names and tokens are cleaned', () => {
  assert.equal(cleanName('  Ada \n Lovelace  '), 'Ada Lovelace');
  assert.equal(cleanName('x'.repeat(40)).length, 20);
  assert.equal(cleanName(undefined), '');
  assert.equal(cleanToken('token-0-abcdefgh'), 'token-0-abcdefgh');
  assert.equal(cleanToken('bad token!'), '');
  assert.equal(cleanToken('short'), '');
});

test('players join, rejoin with the same token, and the room has a ceiling', () => {
  const state = createGameState();
  const first = addOrRejoinPlayer(state, { token: 'aaaaaaaa-1', name: 'Ada', peerId: 1 });
  assert.equal(first.rejoined, false);
  assert.equal(first.player.color, 0);

  const again = addOrRejoinPlayer(state, { token: 'aaaaaaaa-1', name: 'Ada L', peerId: 7 });
  assert.equal(again.rejoined, true);
  assert.equal(state.players.length, 1);
  assert.equal(again.player.name, 'Ada L', 'renames in the lobby');
  assert.equal(again.player.peerId, 7);
  assert.equal(again.player.connected, true);

  for (let i = 1; i < MAX_PLAYERS; i += 1) {
    assert.ok(addOrRejoinPlayer(state, { token: `player-${i}-xxxx`, name: `P${i}`, peerId: 100 + i }));
  }
  assert.equal(state.players.length, MAX_PLAYERS);
  assert.equal(addOrRejoinPlayer(state, { token: 'one-too-many', name: 'Sent', peerId: 999 }), null);
});

test('a dropped peer is marked disconnected and can come back', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  const dropped = markPeerDisconnected(state, 2);
  assert.equal(dropped.name, 'Grace');
  assert.equal(dropped.connected, false);
  const back = addOrRejoinPlayer(state, { token: 'token-1-abcdefgh', name: 'Grace', peerId: 55 });
  assert.equal(back.player.connected, true);
  assert.equal(back.player.peerId, 55);
});

test('a game needs at least one player and starts in the question phase', () => {
  const empty = createGameState();
  assert.equal(startGame(empty, { now: T0 }), false);

  const state = lobbyWith(['Ada', 'Grace']);
  assert.equal(startGame(state, { now: T0, rng: seededRng(4) }), true);
  assert.equal(state.phase, PHASE.QUESTION);
  assert.equal(state.round, 1);
  assert.equal(state.roundsTotal, ROUNDS);
  assert.equal(state.current.endsAt, T0 + QUESTION_MS);
  assert.equal(state.deck.length, ROUNDS);
  assert.equal(startGame(state, { now: T0 }), false, 'cannot start twice');
});

test('answers lock in, and only connected players count toward "all answered"', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { now: T0, rng: seededRng(2) });

  assert.equal(submitAnswer(state, { token: 'token-0-abcdefgh', peerId: 1, side: 'more', now: T0 + 10 }), true);
  assert.equal(submitAnswer(state, { token: 'token-0-abcdefgh', peerId: 1, side: 'less', now: T0 + 20 }), false, 'locked');
  assert.equal(submitAnswer(state, { token: 'token-0-abcdefgh', peerId: 1, side: 'maybe', now: T0 + 30 }), false, 'bad side');
  assert.equal(submitAnswer(state, { token: 'nope-nope-nope', peerId: 99, side: 'less', now: T0 + 30 }), false, 'unknown player');
  assert.equal(submitAnswer(state, { token: 'token-1-abcdefgh', peerId: 1, side: 'less', now: T0 + 40 }), false, 'wrong peer for token');
  assert.equal(submitAnswer(state, { token: 'token-1-abcdefgh', peerId: 2, side: 'less', now: T0 + QUESTION_MS + 1 }), false, 'after the bell');

  assert.equal(allAnswered(state), false);
  assert.equal(submitAnswer(state, { token: 'token-1-abcdefgh', peerId: 2, side: 'less', now: T0 + 50 }), true);
  assert.equal(allAnswered(state), true);

  markPeerDisconnected(state, 2);
  const late = lobbyWith(['Ada', 'Grace']);
  startGame(late, { now: T0, rng: seededRng(2) });
  submitAnswer(late, { token: 'token-0-abcdefgh', peerId: 1, side: 'more', now: T0 + 10 });
  markPeerDisconnected(late, 2);
  assert.equal(allAnswered(late), true, 'a player who dropped does not block the round');
});

test('the answer stays secret until the reveal', () => {
  const state = lobbyWith(['Ada']);
  startGame(state, { now: T0, rng: seededRng(2) });
  submitAnswer(state, { token: 'token-0-abcdefgh', peerId: 1, side: 'more', now: T0 + 10 });

  const during = publicState(state);
  assert.equal(during.players[0].answered, true);
  assert.equal(during.players[0].answer, null);
  assert.equal('peerId' in during.players[0], false);

  resolveRound(state, { now: T0 + 200, roll: [1, 1] });
  const after = publicState(state);
  assert.equal(after.players[0].answer, 'more');
  assert.ok(after.history.length === 1);
});

test('a round scores one point per correct call and resolves the roll', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { now: T0, rng: seededRng(9) });
  const event = eventById(state.current.eventId);
  const side = correctSide(event);

  submitAnswer(state, { token: 'token-0-abcdefgh', peerId: 1, side, now: T0 + 10 });
  submitAnswer(state, {
    token: 'token-1-abcdefgh',
    peerId: 2,
    side: side === 'more' ? 'less' : 'more',
    now: T0 + 20,
  });

  // A roll that makes the event happen.
  let goodRoll = null;
  for (let a = 1; a <= 6 && !goodRoll; a += 1) {
    for (let b = 1; b <= 6 && !goodRoll; b += 1) {
      if (event.dice === 2 && event.test([a, b])) goodRoll = [a, b];
    }
  }
  if (event.dice !== 2) goodRoll = null;

  const resolved = resolveRound(state, { now: T0 + 300, roll: goodRoll });
  assert.equal(resolved, true);
  assert.equal(state.phase, PHASE.REVEAL);
  assert.equal(state.current.endsAt, T0 + 300 + REVEAL_MS);
  assert.equal(state.players[0].score, 1);
  assert.equal(state.players[1].score, 0);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].side, side);
  assert.equal(state.history[0].total, 6 ** event.dice);

  assert.equal(resolveRound(state, { now: T0 + 400, roll: [1, 2] }), false, 'cannot resolve twice');
});

test('the host clock rolls, advances and ends the game', () => {
  const state = lobbyWith(['Ada']);
  startGame(state, { now: T0, rng: seededRng(11) });
  let now = T0;
  let guard = 0;
  const maxSteps = 5000;

  while (state.phase !== PHASE.OVER && guard < maxSteps) {
    guard += 1;
    const action = tick(state, now);
    if (action === 'resolve') {
      resolveRound(state, { now, roll: rollDice(state.current.dice, seededRng(guard)) });
    } else if (action === 'advance') {
      nextRound(state, { now });
    } else {
      now += 500;
    }
  }

  assert.equal(state.phase, PHASE.OVER);
  assert.equal(state.history.length, ROUNDS);
  assert.equal(state.current, null);
  assert.ok(guard < maxSteps);
  assert.equal(tick(state, now + 100000), null);
});

test('ranking shares a place on equal scores and winners lists everyone on top', () => {
  const state = lobbyWith(['Ada', 'Grace', 'Linus']);
  state.players[0].score = 3;
  state.players[1].score = 3;
  state.players[2].score = 1;
  const table = ranking(state);
  assert.deepEqual(table.map((player) => player.place), [1, 1, 3]);
  assert.deepEqual(winners(state).map((player) => player.name).sort(), ['Ada', 'Grace']);
});

test('a late joiner starts on zero and can still score', () => {
  const state = lobbyWith(['Ada']);
  startGame(state, { now: T0, rng: seededRng(5) });
  const late = addOrRejoinPlayer(state, { token: 'late-joiner-1', name: 'Linus', peerId: 42 });
  assert.equal(late.player.score, 0);
  assert.equal(late.player.answer, null);
  assert.equal(submitAnswer(state, { token: 'late-joiner-1', peerId: 42, side: 'more', now: T0 + 100 }), true);
});

test('resolveRound can roll its own dice when none are handed in', () => {
  const state = lobbyWith(['Ada']);
  startGame(state, { now: T0, rng: seq([0.5]) });
  resolveRound(state, { now: T0 + 10 });
  assert.equal(state.current.roll.length, state.current.dice);
  for (const value of state.current.roll) assert.ok(value >= 1 && value <= 6);
});
