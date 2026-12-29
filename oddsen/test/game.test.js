import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOG_LIMIT,
  MAX_PLAYERS,
  PHASE,
  TARGET_CHOICES,
  activePlayer,
  addOrRejoinPlayer,
  pass,
  cleanName,
  cleanToken,
  createGameState,
  findPlayer,
  keepSelection,
  markPeerDisconnected,
  passTurn,
  publicState,
  ranking,
  setTarget,
  skipTurn,
  startGame,
  toggleSelection,
} from '../game.js';
import { selectionScore } from '../scoring.js';

/** An rng that deals the given dice in order, then 1s forever. */
function scripted(...rolls) {
  const flat = rolls.flat();
  let index = 0;
  return () => {
    const value = flat[index++];
    return value === undefined ? 0 : (value - 0.5) / 6;
  };
}

function lobbyWith(names) {
  const state = createGameState();
  names.forEach((name, i) => {
    addOrRejoinPlayer(state, { token: `token-${i}-abcdefgh`, name, peerId: i + 1 });
  });
  return state;
}

const ADA = 'token-0-abcdefgh';
const GRACE = 'token-1-abcdefgh';

test('names and tokens are cleaned', () => {
  assert.equal(cleanName('  Ada \n Lovelace  '), 'Ada Lovelace');
  assert.equal(cleanName('x'.repeat(40)).length, 20);
  assert.equal(cleanToken('token-0-abcdefgh'), 'token-0-abcdefgh');
  assert.equal(cleanToken('bad token!'), '');
  assert.equal(cleanToken('short'), '');
});

test('players join, rejoin with the same token and the table has a ceiling', () => {
  const state = createGameState();
  const first = addOrRejoinPlayer(state, { token: ADA, name: 'Ada', peerId: 1 });
  assert.equal(first.rejoined, false);
  assert.equal(first.player.color, 0);
  const again = addOrRejoinPlayer(state, { token: ADA, name: 'Ada L', peerId: 7 });
  assert.equal(again.rejoined, true);
  assert.equal(state.players.length, 1);
  assert.equal(again.player.name, 'Ada L');
  assert.equal(again.player.peerId, 7);

  for (let i = 1; i < MAX_PLAYERS; i += 1) {
    assert.ok(addOrRejoinPlayer(state, { token: `player-${i}-xxxx`, name: `P${i}`, peerId: 100 + i }));
  }
  assert.equal(state.players.length, MAX_PLAYERS);
  assert.equal(addOrRejoinPlayer(state, { token: 'one-too-many', name: 'Sent', peerId: 999 }), null);
});

test('the host picks the winning total in the lobby only', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  assert.equal(state.target, 4000);
  assert.equal(setTarget(state, 2000), true);
  assert.equal(state.target, 2000);
  assert.equal(setTarget(state, 1234), false);
  assert.ok(TARGET_CHOICES.includes(6000));
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5]) });
  assert.equal(setTarget(state, 6000), false, 'locked once the first die is cast');
});

test('starting the game rolls six dice for the first player', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  assert.equal(startGame(state, { rng: scripted([1, 2, 3, 4, 5, 6]) }), true);
  assert.equal(state.phase, PHASE.TURN);
  assert.equal(activePlayer(state).token, ADA);
  assert.deepEqual(state.turn.roll, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(state.turn.kept, []);
  assert.equal(state.turn.turnPoints, 0);
  assert.equal(startGame(state), false, 'cannot start twice');

  const empty = createGameState();
  assert.equal(startGame(empty), false, 'needs a player');
});

test('only the player whose turn it is can touch the dice', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6]) });
  assert.equal(toggleSelection(state, { token: ADA, index: 0 }), true);
  assert.equal(toggleSelection(state, { token: GRACE, index: 1 }), false, 'not your turn');
  assert.equal(toggleSelection(state, { token: ADA, index: 99 }), false, 'no such die');
  assert.equal(toggleSelection(state, { token: 'nope-nope-nope', index: 0 }), false);
  assert.deepEqual(state.turn.selection, [0]);
  toggleSelection(state, { token: ADA, index: 0 });
  assert.deepEqual(state.turn.selection, [], 'tapping again drops it');
});

test('keeping dice scores them, sets them aside and rolls the rest', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [5, 2, 3, 4]) });
  toggleSelection(state, { token: ADA, index: 0 }); // the 1
  toggleSelection(state, { token: ADA, index: 1 }); // the 5
  const result = keepSelection(state, { token: ADA, peerId: 1, rng: scripted([5, 2, 3, 4]) });
  assert.deepEqual(result, { result: 'rolled' });
  assert.equal(state.turn.turnPoints, 150);
  assert.deepEqual(state.turn.kept, [1, 5]);
  assert.deepEqual(state.turn.roll, [5, 2, 3, 4]);
  assert.deepEqual(state.turn.selection, []);
  assert.equal(activePlayer(state).token, ADA, 'still their turn');
});

test('a selection with a non-scoring die is refused', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 2, 3, 6, 4, 2]) });
  toggleSelection(state, { token: ADA, index: 1 }); // the 2, scores nothing
  assert.equal(keepSelection(state, { token: ADA, rng: scripted() }), false);
  toggleSelection(state, { token: ADA, index: 0 }); // 1 + 2
  assert.equal(keepSelection(state, { token: ADA, rng: scripted() }), false);
  assert.equal(state.turn.turnPoints, 0);
});

test('using all six dice brings all six back, points stay in the pot', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [6, 6, 6, 2, 2, 2]) });
  for (let i = 0; i < 6; i += 1) toggleSelection(state, { token: ADA, index: i });
  const result = keepSelection(state, { token: ADA, rng: scripted([6, 6, 6, 2, 2, 2]) });
  assert.deepEqual(result, { result: 'hot' });
  assert.equal(state.turn.turnPoints, 1500, 'three ones + three fives');
  assert.deepEqual(state.turn.kept, [], 'a fresh six dice');
  assert.deepEqual(state.turn.roll, [6, 6, 6, 2, 2, 2]);
  assert.equal(activePlayer(state).token, ADA, 'the same turn continues');
});

test('a bust wipes the pot and hands over the dice', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [2, 3, 4], [1, 1, 1, 5, 5, 5]) });
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  const result = keepSelection(state, { token: ADA, rng: scripted([2, 3, 4, 6], [1, 1, 1, 5, 5, 5]) });
  assert.deepEqual(result, { result: 'bust', lost: 150 });
  assert.equal(findPlayer(state, ADA).score, 0, 'nothing banked');
  assert.equal(activePlayer(state).token, GRACE, 'the other player rolls');
  assert.equal(state.turn.turnPoints, 0);
  assert.deepEqual(state.turn.roll, [1, 1, 1, 5, 5, 5]);
  assert.ok(state.log.some((entry) => entry.kind === 'bust'));
});

test('passing banks the pot and gives the dice to the next player', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 2, 3, 4], [5, 5, 5, 2, 2, 2]) });
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  toggleSelection(state, { token: ADA, index: 2 });
  keepSelection(state, { token: ADA, rng: scripted([1, 5, 5]) });
  assert.equal(state.turn.turnPoints, 1000);
  assert.equal(pass(state, { token: ADA, rng: scripted([5, 5, 5, 2, 2, 2]) }), 'next');
  assert.equal(findPlayer(state, ADA).score, 1000);
  assert.equal(activePlayer(state).token, GRACE);
});

test('passing with an empty pot is refused', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5]) });
  assert.equal(pass(state, { token: ADA }), false);
});

test('passing below the target just gives the next player the dice', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  setTarget(state, 2000);
  startGame(state, { rng: scripted([2, 2, 2, 2, 2, 2], [1, 1, 1, 5, 5, 5]) });
  for (let i = 0; i < 6; i += 1) toggleSelection(state, { token: ADA, index: i });
  keepSelection(state, { token: ADA, rng: scripted([1, 5]) });
  assert.equal(state.turn.turnPoints, 1600, 'six twos = 8 × 200');
  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(findPlayer(state, ADA).score, 1600);
  assert.equal(state.phase, PHASE.TURN);
  assert.equal(activePlayer(state).token, GRACE);
});

test('passing past the target ends the game with a winner', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  setTarget(state, 2000);
  startGame(state, { rng: scripted([1, 1, 1, 1, 2, 2]) }); // four ones = 2000
  for (let i = 0; i < 4; i += 1) toggleSelection(state, { token: ADA, index: i });
  keepSelection(state, { token: ADA, rng: scripted([1, 5]) });
  assert.equal(state.turn.turnPoints, 2000);
  assert.equal(pass(state, { token: ADA }), 'win');
  assert.equal(state.phase, PHASE.OVER);
  assert.equal(state.winner, ADA);
  assert.equal(activePlayer(state), null);
  assert.deepEqual(ranking(state).map((player) => player.place), [1, 2]);
});

test('a busted opening roll passes the dice on', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([2, 3, 4, 6, 2, 3], [1, 1, 1, 5, 5, 5]) });
  assert.equal(activePlayer(state).token, GRACE);
  assert.ok(state.log.some((entry) => entry.kind === 'bust' && entry.token === ADA));
});

test('disconnected players are skipped', () => {
  const state = lobbyWith(['Ada', 'Grace', 'Linus']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [1, 1, 1, 5, 5, 5], [1, 1, 1, 5, 5, 5]) });
  markPeerDisconnected(state, 2); // Grace drops
  toggleSelection(state, { token: ADA, index: 0 });
  keepSelection(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5]) });
  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(activePlayer(state).token, 'token-2-abcdefgh', 'Grace is offline, Linus rolls');
});

test('the host can skip a stuck turn', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [1, 2, 2, 2, 5, 6]) });
  assert.equal(skipTurn(state, { rng: scripted([1, 2, 2, 2, 5, 6]) }), true);
  assert.equal(activePlayer(state).token, GRACE);
});

test('the public state carries the table but no peer ids', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6]) });
  const view = publicState(state);
  assert.equal(view.phase, PHASE.TURN);
  assert.deepEqual(view.turn.roll, [1, 5, 2, 3, 4, 6]);
  assert.equal('peerId' in view.players[0], false);
  assert.ok(Array.isArray(view.log));
});

test('the log records the start, the keep, the roll and the bank', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 2, 3, 4], [1, 5, 5, 6, 6, 6]) });
  toggleSelection(state, { token: ADA, index: 0 });
  keepSelection(state, { token: ADA, rng: scripted([1, 5, 5, 6, 6, 6]) });
  pass(state, { token: ADA, rng: scripted([1, 5, 5, 6, 6, 6]) });
  const kinds = state.log.map((entry) => entry.kind);
  assert.ok(kinds.includes('start'));
  assert.ok(kinds.includes('keep'));
  assert.ok(kinds.includes('roll'));
  assert.ok(kinds.includes('bank'));
  assert.ok(state.log.length <= LOG_LIMIT);
});

test('score and pass: the dice picked in the last throw count when the turn ends', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [1, 1, 1, 5, 5, 5]) });
  toggleSelection(state, { token: ADA, index: 0 }); // the 1
  toggleSelection(state, { token: ADA, index: 1 }); // the 5
  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(findPlayer(state, ADA).score, 150, 'the kept dice are banked with the pot');
  assert.equal(activePlayer(state).token, GRACE, 'no extra throw was made');
  assert.equal(state.turn.turnPoints, 0);
});

test('score and pass adds the selection to a pot that was already earned', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [1, 1, 1, 5, 5]) });
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  keepSelection(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5]) }); // 150 in the pot, 4 dice left
  assert.equal(state.turn.turnPoints, 150);
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  toggleSelection(state, { token: ADA, index: 2 }); // three 1s = 1000
  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(findPlayer(state, ADA).score, 1150);
  assert.equal(activePlayer(state).token, GRACE);
});

test('passing with an invalid selection banks only the pot', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [1, 2, 3, 4]) });
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  keepSelection(state, { token: ADA, rng: scripted([1, 2, 3, 4]) });
  toggleSelection(state, { token: ADA, index: 0 }); // a 1
  toggleSelection(state, { token: ADA, index: 1 }); // and a 2 -> not a combination
  assert.equal(selectionScore([1, 2]), 0);
  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(findPlayer(state, ADA).score, 150);
});

test('Farkle is a two-player game: one player cannot start', () => {
  const state = lobbyWith(['Ada']);
  assert.equal(startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5]) }), false);
  assert.equal(state.phase, PHASE.LOBBY);
  addOrRejoinPlayer(state, { token: GRACE, name: 'Grace', peerId: 2 });
  assert.equal(startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [1, 1, 1, 5, 5, 5]) }), true);
});

test('a player who dropped does not count toward the two needed to start', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  markPeerDisconnected(state, 2);
  assert.equal(startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5]) }), false);
});

test('using all six dice raises a hot event with the pot that stays', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [6, 6, 6, 2, 2, 2]) });
  for (let i = 0; i < 6; i += 1) toggleSelection(state, { token: ADA, index: i });
  keepSelection(state, { token: ADA, rng: scripted([6, 6, 6, 2, 2, 2]) });
  assert.equal(state.event.kind, 'hot');
  assert.equal(state.event.name, 'Ada');
  assert.equal(state.event.points, 1500);
  assert.deepEqual(state.event.dice, [6, 6, 6, 2, 2, 2]);
  assert.equal(state.event.seq, 1);
});

test('a bust raises a bust event carrying the lost pot', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 5, 2, 3, 4, 6], [2, 3, 4], [1, 1, 1, 5, 5, 5]) });
  toggleSelection(state, { token: ADA, index: 0 });
  toggleSelection(state, { token: ADA, index: 1 });
  keepSelection(state, { token: ADA, rng: scripted([2, 3, 4, 6], [1, 1, 1, 5, 5, 5]) });
  assert.equal(state.event.kind, 'bust');
  assert.equal(state.event.name, 'Ada');
  assert.equal(state.event.points, 150);
  assert.deepEqual(state.event.dice, [2, 3, 4, 6]);
});

test('an opening bust is announced as a bust too', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([2, 3, 4, 6, 2, 3], [1, 1, 1, 5, 5, 5]) });
  assert.equal(state.event.kind, 'bust');
  assert.equal(state.event.opening, true);
  assert.equal(state.event.points, 0);
});

test('events count up and the newest one is on the public state', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  startGame(state, { rng: scripted([1, 1, 1, 5, 5, 5], [1, 5, 5, 6, 6, 6]) });
  assert.equal(publicState(state).event, null, 'a plain opening roll carries no event');

  toggleSelection(state, { token: ADA, index: 0 });
  keepSelection(state, { token: ADA, rng: scripted([1, 5, 5, 6, 6, 6]) });
  assert.equal(state.event, null, 'an ordinary re-roll is not an event');

  assert.equal(pass(state, { token: ADA, rng: scripted([1, 1, 1, 5, 5, 5]) }), 'next');
  assert.equal(state.event.kind, 'bank');
  assert.equal(state.event.seq, 1);
  assert.equal(state.event.points, 100);
  assert.equal(state.event.score, 100);
  assert.deepEqual(publicState(state).event, state.event);
});

test('banking past the target raises a win event', () => {
  const state = lobbyWith(['Ada', 'Grace']);
  setTarget(state, 2000);
  startGame(state, { rng: scripted([1, 1, 1, 1, 2, 2]) });
  for (let i = 0; i < 4; i += 1) toggleSelection(state, { token: ADA, index: i });
  keepSelection(state, { token: ADA, rng: scripted([1, 5]) });
  assert.equal(pass(state, { token: ADA }), 'win');
  assert.equal(state.event.kind, 'win');
  assert.equal(state.event.name, 'Ada');
  assert.equal(state.event.score, 2000);
});
