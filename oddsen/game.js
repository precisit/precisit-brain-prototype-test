// Turn rules for Oddsen: Kingdom Come: Deliverance's dice game (Farkle).
// Pure state machine — the host passes `rng`, the tests pass a scripted one.

import { DICE_COUNT, isBust, selectionScore } from './scoring.js';

export const PHASE = {
  LOBBY: 'lobby',
  TURN: 'turn',
  OVER: 'over',
};

export const MAX_PLAYERS = 16;
export const PLAYER_COLORS = 8;
export const TARGET_CHOICES = [2000, 4000, 6000];
export const DEFAULT_TARGET = 4000;
export const LOG_LIMIT = 40;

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
    players: [],
    target: DEFAULT_TARGET,
    turnIndex: 0,
    turn: null,
    log: [],
    winner: null,
    event: null,
  };
}

/**
 * The last thing worth animating on every screen (a bust, a hot-dice re-roll,
 * a bank, a win). `seq` only ever grows within one game state, so a screen can
 * tell a fresh event from one it has already shown.
 */
function pushEvent(state, event) {
  const seq = (state.event?.seq ?? 0) + 1;
  state.event = { seq, ...event };
  return state.event;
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

export function activePlayer(state) {
  if (state.phase !== PHASE.TURN || !state.turn) return null;
  return findPlayer(state, state.turn.token);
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
  const player = {
    token: cleanT,
    name: cleanName(name) || 'Spelare',
    color: state.players.length % PLAYER_COLORS,
    peerId,
    connected: true,
    score: 0,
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

export function setTarget(state, target) {
  if (state.phase !== PHASE.LOBBY) return false;
  if (!TARGET_CHOICES.includes(Number(target))) return false;
  state.target = Number(target);
  return true;
}

export function rollDice(count, rng = Math.random) {
  const values = [];
  for (let i = 0; i < count; i += 1) values.push(1 + Math.floor(rng() * 6));
  return values;
}

function pushLog(state, entry) {
  state.log.push(entry);
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

function nameOf(state, token) {
  return findPlayer(state, token)?.name ?? '—';
}

/** Give the turn to the next connected player and roll their six dice. */
export function passTurn(state, { rng = Math.random, reason = 'bank' } = {}) {
  if (state.phase !== PHASE.TURN) return false;
  const players = state.players;
  if (!players.length) return false;

  for (let step = 1; step <= players.length; step += 1) {
    const index = (state.turnIndex + step) % players.length;
    const player = players[index];
    if (!player.connected) continue;
    state.turnIndex = index;
    return beginTurn(state, player, { rng, reason });
  }
  return false;
}

function beginTurn(state, player, { rng, reason }) {
  let roll = rollDice(DICE_COUNT, rng);
  let guard = 0;
  while (guard++ < state.players.length * 4 && isBust(roll)) {
    pushLog(state, { kind: 'bust', token: player.token, name: player.name, text: `${player.name} kraschade direkt med ${roll.join(' ')}`, dice: roll });
    pushEvent(state, { kind: 'bust', token: player.token, name: player.name, points: 0, dice: [...roll], opening: true });
    const next = state.players.findIndex((item) => item.token === player.token);
    const following = nextConnectedPlayer(state, next);
    if (!following) break;
    state.turnIndex = state.players.indexOf(following);
    player = following;
    roll = rollDice(DICE_COUNT, rng);
  }
  state.turn = {
    token: player.token,
    roll,
    kept: [],
    turnPoints: 0,
    selection: [],
  };
  state.phase = PHASE.TURN;
  pushLog(state, {
    kind: reason === 'bust' ? 'new-turn' : reason === 'start' ? 'start' : 'turn',
    token: player.token,
    name: player.name,
    text: `${player.name} slår${reason === 'start' ? ' igång' : ' vidare'} och får ${roll.join(' ')}`,
    dice: roll,
  });
  return true;
}

function nextConnectedPlayer(state, fromIndex) {
  const players = state.players;
  for (let step = 1; step <= players.length; step += 1) {
    const player = players[(fromIndex + step) % players.length];
    if (player.connected) return player;
  }
  return null;
}

export function startGame(state, { rng = Math.random } = {}) {
  if (state.phase !== PHASE.LOBBY) return false;
  // Farkle is a two-player game: nobody plays alone.
  if (connectedPlayers(state).length < 2) return false;
  state.log = [];
  state.winner = null;
  for (const player of state.players) player.score = 0;
  const firstIndex = state.players.findIndex((player) => player.connected);
  if (firstIndex < 0) return false;
  state.turnIndex = firstIndex;
  state.phase = PHASE.TURN;
  return beginTurn(state, state.players[firstIndex], { rng, reason: 'start' });
}

function isActive(state, token, peerId) {
  if (state.phase !== PHASE.TURN || !state.turn) return null;
  const player = findPlayer(state, token) ?? playerByPeer(state, peerId);
  if (!player || player.token !== state.turn.token) return null;
  return player;
}

export function toggleSelection(state, { token, peerId, index }) {
  if (!isActive(state, token, peerId)) return false;
  const turn = state.turn;
  if (!Number.isInteger(index) || index < 0 || index >= turn.roll.length) return false;
  const at = turn.selection.indexOf(index);
  if (at >= 0) turn.selection.splice(at, 1);
  else turn.selection.push(index);
  turn.selection.sort((a, b) => a - b);
  return true;
}

/** Replace the whole selection (the phone sends the dice it has tapped). */
export function setSelection(state, { token, peerId, indices }) {
  if (!isActive(state, token, peerId)) return false;
  if (!Array.isArray(indices)) return false;
  const turn = state.turn;
  const clean = [...new Set(indices)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < turn.roll.length)
    .sort((a, b) => a - b);
  if (clean.join(',') === turn.selection.join(',')) return true;
  turn.selection = clean;
  return true;
}

export function clearSelection(state, { token, peerId }) {
  if (!isActive(state, token, peerId)) return false;
  state.turn.selection = [];
  return true;
}

export function selectedValues(turn) {
  return turn.selection.map((index) => turn.roll[index]);
}

export function selectionPoints(turn) {
  return selectionScore(selectedValues(turn));
}

/**
 * Bank the chosen dice and roll again. Returns:
 * 'rolled' — same player keeps throwing, 'hot' — all six dice were used, they
 * all come back, 'bust' — the new roll has no scoring dice, turn is over,
 * 'over' — the player banked past the target (only via bank()), false — not allowed.
 */
export function keepSelection(state, { token, peerId, rng = Math.random }) {
  const player = isActive(state, token, peerId);
  if (!player) return false;
  const turn = state.turn;
  if (!turn.selection.length) return false;
  const values = selectedValues(turn);
  const points = selectionScore(values);
  if (!points) return false;

  turn.turnPoints += points;
  turn.kept.push(...values);
  turn.roll = turn.roll.filter((_, index) => !turn.selection.includes(index));
  turn.selection = [];
  pushLog(state, {
    kind: 'keep',
    token: player.token,
    name: player.name,
    text: `${player.name} sparar ${values.join(' ')} (+${points} p)`,
    points,
    dice: values,
  });

  let hot = false;
  if (turn.kept.length >= DICE_COUNT) {
    hot = true;
    turn.kept = [];
    turn.roll = rollDice(DICE_COUNT, rng);
    pushLog(state, { kind: 'hot', token: player.token, name: player.name, text: `${player.name} använde alla sex tärningar — alla slås om!`, dice: turn.roll });
    pushEvent(state, { kind: 'hot', token: player.token, name: player.name, points: turn.turnPoints, dice: [...turn.roll] });
  } else {
    turn.roll = rollDice(DICE_COUNT - turn.kept.length, rng);
  }

  if (isBust(turn.roll)) {
    pushLog(state, {
      kind: 'bust',
      token: player.token,
      name: player.name,
      text: `${player.name} kraschade med ${turn.roll.join(' ')} och förlorade ${turn.turnPoints} p`,
      points: turn.turnPoints,
      dice: turn.roll,
    });
    const lost = turn.turnPoints;
    pushEvent(state, { kind: 'bust', token: player.token, name: player.name, points: lost, dice: [...turn.roll] });
    state.turn = null;
    if (!passTurn(state, { rng, reason: 'bust' })) {
      state.phase = PHASE.OVER;
    }
    return { result: 'bust', lost };
  }

  pushLog(state, {
    kind: 'roll',
    token: player.token,
    name: player.name,
    text: `${turn.roll.length} ${turn.roll.length === 1 ? 'tärning' : 'tärningar'} kvar: ${turn.roll.join(' ')}`,
    dice: turn.roll,
  });
  return { result: hot ? 'hot' : 'rolled' };
}

/** Take the turn's points and end the turn. */
/**
 * KCD's "Score and pass": the chosen dice count, the pot is banked and the turn
 * ends. Passing with no selection just banks what the turn already earned.
 * Returns 'win', 'next' or false (nothing to bank).
 */
export function pass(state, { token, peerId, rng = Math.random }) {
  const player = isActive(state, token, peerId);
  if (!player) return false;
  const turn = state.turn;

  // The dice picked in this throw score even though the turn ends here.
  const values = selectedValues(turn);
  const bonus = selectionScore(values);
  if (bonus > 0) {
    turn.turnPoints += bonus;
    pushLog(state, {
      kind: 'keep',
      token: player.token,
      name: player.name,
      text: `${player.name} sparar ${values.join(' ')} (+${bonus} p)`,
      points: bonus,
      dice: values,
    });
  }
  if (turn.turnPoints <= 0) return false;

  const points = turn.turnPoints;
  player.score += points;
  pushLog(state, { kind: 'bank', token: player.token, name: player.name, text: `${player.name} säkrar ${points} p (totalt ${player.score})`, points });
  pushEvent(state, { kind: 'bank', token: player.token, name: player.name, points, score: player.score });
  state.turn = null;

  if (player.score >= state.target) {
    state.phase = PHASE.OVER;
    state.winner = player.token;
    pushLog(state, { kind: 'win', token: player.token, name: player.name, text: `${player.name} vinner med ${player.score} p` });
    pushEvent(state, { kind: 'win', token: player.token, name: player.name, points, score: player.score });
    return 'win';
  }
  return passTurn(state, { rng, reason: 'bank' }) ? 'next' : false;
}

/** Host rescue: give the turn to someone else without scoring. */
export function skipTurn(state, { rng = Math.random } = {}) {
  if (state.phase !== PHASE.TURN) return false;
  const current = state.turn?.token;
  if (current) {
    pushLog(state, { kind: 'skip', token: current, name: nameOf(state, current), text: `Turen hoppades över` });
  }
  state.turn = null;
  return passTurn(state, { rng, reason: 'bank' });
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
  if (!state.players.length) return [];
  const best = Math.max(...state.players.map((player) => player.score));
  return state.players.filter((player) => player.score === best);
}

/** What leaves the host: no peer ids, nothing else secret. */
export function publicState(state) {
  return {
    phase: state.phase,
    target: state.target,
    turnIndex: state.turnIndex,
    winner: state.winner,
    players: state.players.map((player) => ({
      token: player.token,
      name: player.name,
      color: player.color,
      score: player.score,
      connected: player.connected,
    })),
    turn: state.turn
      ? {
          token: state.turn.token,
          roll: [...state.turn.roll],
          kept: [...state.turn.kept],
          turnPoints: state.turn.turnPoints,
          selection: [...state.turn.selection],
        }
      : null,
    log: state.log.slice(-12),
    event: state.event ? { ...state.event } : null,
  };
}

export function sanitizeIncomingState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Object.values(PHASE).includes(raw.phase)) return null;
  if (!Array.isArray(raw.players)) return null;
  return raw;
}
