// Pure game rules for Oddsen. No DOM, no network — everything here is
// deterministic given `now` and `rng`, so the tests can drive whole games.

import { buildDeck, correctSide, eventById, exactProbability } from './events.js';

export const PHASE = {
  LOBBY: 'lobby',
  QUESTION: 'question',
  REVEAL: 'reveal',
  OVER: 'over',
};

export const ROUNDS = 10;
export const QUESTION_MS = 12000;
export const REVEAL_MS = 11000;
export const MAX_PLAYERS = 16;
export const PLAYER_COLORS = 8;
export const SIDES = ['less', 'more'];

export function cleanName(value) {
  const text = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return text;
}

export function cleanToken(value) {
  const text = String(value ?? '');
  return /^[A-Za-z0-9_-]{8,64}$/.test(text) ? text : '';
}

export function createGameState() {
  return {
    phase: PHASE.LOBBY,
    round: 0,
    roundsTotal: ROUNDS,
    players: [],
    deck: [],
    current: null,
    history: [],
  };
}

export function findPlayer(state, token) {
  return state.players.find((player) => player.token === token) ?? null;
}

export function playerByPeer(state, peerId) {
  return state.players.find((player) => player.peerId === peerId) ?? null;
}

export function connectedPlayers(state) {
  return state.players.filter((player) => player.connected);
}

export function addOrRejoinPlayer(state, { token, name, peerId }) {
  const cleanT = cleanToken(token);
  if (!cleanT) return null;
  const existing = findPlayer(state, cleanT);
  if (existing) {
    const newName = cleanName(name);
    if (state.phase === PHASE.LOBBY && newName) existing.name = newName;
    existing.peerId = peerId;
    existing.connected = true;
    return { player: existing, rejoined: true };
  }
  if (state.players.length >= MAX_PLAYERS) return null;
  const newName = cleanName(name) || 'Spelare';
  const player = {
    token: cleanT,
    name: newName,
    color: state.players.length % PLAYER_COLORS,
    peerId,
    connected: true,
    score: 0,
    answer: null,
    lastRound: 0,
  };
  state.players.push(player);
  return { player, rejoined: false };
}

export function markPeerDisconnected(state, peerId) {
  const player = playerByPeer(state, peerId);
  if (!player) return null;
  player.connected = false;
  player.peerId = null;
  return player;
}

/** Re-attach a returning peer to the player it had before (new peer id). */
export function reconnectPeer(state, player, peerId) {
  player.peerId = peerId;
  player.connected = true;
}

function beginRound(state, now, eventId) {
  const event = eventById(eventId);
  for (const player of state.players) {
    player.answer = null;
    player.lastRound = 0;
  }
  state.current = {
    round: state.round,
    eventId: event.id,
    dice: event.dice,
    text: event.text,
    endsAt: now + QUESTION_MS,
    roll: null,
    happened: null,
    side: null,
    hits: null,
    total: null,
  };
  state.phase = PHASE.QUESTION;
}

export function startGame(state, { now, rng = Math.random, rounds = ROUNDS }) {
  if (state.phase !== PHASE.LOBBY) return false;
  if (!state.players.length) return false;
  state.roundsTotal = rounds;
  state.deck = buildDeck(rounds, rng);
  state.round = 0;
  state.history = [];
  state.round = 1;
  beginRound(state, now, state.deck[0]);
  return true;
}

export function submitAnswer(state, { token, peerId, side, now }) {
  if (state.phase !== PHASE.QUESTION) return false;
  if (!SIDES.includes(side)) return false;
  const player = findPlayer(state, token) ?? playerByPeer(state, peerId);
  if (!player || !player.connected) return false;
  if (player.peerId !== null && peerId !== undefined && player.peerId !== peerId) return false;
  if (player.answer) return false;
  if (now >= state.current.endsAt) return false;
  player.answer = side;
  return true;
}

export function allAnswered(state) {
  const players = connectedPlayers(state);
  return players.length > 0 && players.every((player) => player.answer !== null);
}

export function unansweredCount(state) {
  return connectedPlayers(state).filter((player) => player.answer === null).length;
}

export function rollDice(count, rng = Math.random) {
  const values = [];
  for (let i = 0; i < count; i += 1) values.push(1 + Math.floor(rng() * 6));
  return values;
}

export function resolveRound(state, { now, roll }) {
  if (state.phase !== PHASE.QUESTION) return false;
  const event = eventById(state.current.eventId);
  if (!event) return false;
  const values = Array.isArray(roll) && roll.length === event.dice ? roll : rollDice(event.dice);
  const happened = Boolean(event.test(values));
  const side = correctSide(event);
  const { hits, total } = exactProbability(event);

  for (const player of state.players) {
    const correct = player.answer === side;
    player.lastRound = correct ? 1 : 0;
    player.score += player.lastRound;
  }

  state.current = {
    ...state.current,
    roll: values,
    happened,
    side,
    hits,
    total,
    endsAt: now + REVEAL_MS,
  };
  state.phase = PHASE.REVEAL;
  state.history.push({
    round: state.current.round,
    eventId: event.id,
    text: event.text,
    dice: event.dice,
    roll: values,
    happened,
    side,
    hits,
    total,
  });
  return true;
}

export function nextRound(state, { now }) {
  if (state.phase !== PHASE.REVEAL && state.phase !== PHASE.QUESTION) return false;
  if (state.round >= state.roundsTotal) {
    state.phase = PHASE.OVER;
    state.current = null;
    return true;
  }
  state.round += 1;
  const nextId = state.deck[state.round - 1];
  beginRound(state, now, nextId);
  return true;
}

/** What the host clock does when a deadline passes: 'resolve', 'advance' or null. */
export function tick(state, now) {
  if (!state.current) return null;
  if (now < state.current.endsAt) return null;
  if (state.phase === PHASE.QUESTION) return 'resolve';
  if (state.phase === PHASE.REVEAL) return 'advance';
  return null;
}

export function ranking(state) {
  const sorted = [...state.players].sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name, 'sv'),
  );
  return sorted.map((player) => ({
    ...player,
    place: 1 + state.players.filter((other) => other.score > player.score).length,
  }));
}

export function winners(state) {
  const table = ranking(state);
  if (!table.length) return [];
  const best = table[0].score;
  return table.filter((player) => player.score === best);
}

/** The state that leaves the host: no peer ids, and answers only after the reveal. */
export function publicState(state, now = Date.now()) {
  const revealed = state.phase === PHASE.REVEAL || state.phase === PHASE.OVER;
  const remainingMs = state.current ? Math.max(0, state.current.endsAt - now) : 0;
  return {
    phase: state.phase,
    round: state.round,
    roundsTotal: state.roundsTotal,
    remainingMs,
    players: state.players.map((player) => ({
      token: player.token,
      name: player.name,
      color: player.color,
      score: player.score,
      connected: player.connected,
      answered: player.answer !== null,
      answer: revealed ? player.answer : null,
      lastRound: revealed ? player.lastRound : 0,
    })),
    current: state.current,
    history: state.history,
  };
}

export function sanitizeIncomingState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Object.values(PHASE).includes(raw.phase)) return null;
  if (!Array.isArray(raw.players)) return null;
  return raw;
}
