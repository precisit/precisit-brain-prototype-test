// Oddsen — UI and jsflow networking. The host screen is the single source of
// truth: it holds the game state, rolls every die and validates every action.
// Phones send three things: their selection, "keep", and "bank".

import qrcode from './vendor/qrcode.mjs?v=4';
import {
  PHASE,
  TARGET_CHOICES,
  activePlayer,
  addOrRejoinPlayer,
  pass,
  cleanName,
  cleanToken,
  connectedPlayers,
  createGameState,
  findPlayer,
  keepSelection,
  markPeerDisconnected,
  publicState,
  ranking,
  sanitizeIncomingState,
  selectionPoints,
  selectedValues,
  setSelection,
  setTarget,
  skipTurn,
  startGame,
  winners,
} from './game.js?v=4';
import {
  DICE_COUNT,
  bustProbability,
  describeSelection,
  formatPercent,
} from './scoring.js?v=4';

// The same publishable jsflow app key as the other Precisit party games. It is
// public by design; the jsflow app allows https://precisit.github.io and
// localhost. Rooms are prefixed "oddsen-" so they never collide with the others.
const APP_KEY = 'pk_T8xAPJjv8dicMROlW1U3uIBUscIudu3aFvD3';
const SDK_URL = 'https://cdn.jsflow.com/v1.3.5/jsflow.js';
const ROOM_PREFIX = 'oddsen-';
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HOST_SAVE_PREFIX = 'oddsen:host:';
const TOKEN_PREFIX = 'oddsen:token:';
const NAME_KEY = 'oddsen:name';
const PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let host = null;
let play = null;

/* ---------------------------------------------------------------- helpers */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function splitMessage(data) {
  const text = typeof data === 'string' ? data : new TextDecoder().decode(data);
  const index = text.indexOf(':');
  return index < 0 ? [text, ''] : [text.slice(0, index), text.slice(index + 1)];
}

function parseJson(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function safeSend(room, id, text) {
  if (!room || !id) return;
  try {
    const pending = room.sendReliable(id, text);
    if (pending?.catch) pending.catch(() => {});
  } catch (error) {
    console.warn('send failed', error);
  }
}

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: the game still works, it just forgets this device */
  }
}

function randomCode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => ROOM_ALPHABET[byte % ROOM_ALPHABET.length]).join('');
}

function makeQrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

/* ------------------------------------------------------------------- dice */

function dieFaces(value) {
  const on = PIPS[value] ?? [];
  let cells = '';
  for (let i = 0; i < 9; i += 1) cells += `<i class="pip${on.includes(i) ? ' on' : ''}"></i>`;
  return cells;
}

function diceHtml(values, { selected = [], kept = [], tappable = false } = {}) {
  return values
    .map((value, index) => {
      const classes = ['die', kept.length ? 'small' : '', selected.includes(index) ? 'picked' : '', tappable ? 'tappable' : '']
        .filter(Boolean)
        .join(' ');
      const tag = tappable ? 'button' : 'span';
      const attrs = tappable ? ` type="button" data-die="${index}" aria-pressed="${selected.includes(index)}"` : '';
      return `<${tag} class="${classes}" data-value="${value}"${attrs}>${dieFaces(value)}</${tag}>`;
    })
    .join('');
}

/* -------------------------------------------------------------- networking */

async function importSdk() {
  return import(SDK_URL);
}

async function joinWithRetry(options, onWait) {
  const startedAt = Date.now();
  for (;;) {
    try {
      const { join } = await importSdk();
      return await join(options);
    } catch (error) {
      const retryable = ['room_full', 'rate', 'too_many_streams'].includes(error?.code);
      if (!retryable || Date.now() - startedAt > 30000) throw error;
      onWait?.(error);
      const wait = error.code === 'rate' ? 5000 : error.code === 'too_many_streams' ? 8000 : 2500;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

function joinErrorMessage(error) {
  switch (error?.code) {
    case 'room_full':
      return 'Rummet är fullt just nu. Försök igen om en stund.';
    case 'rate':
      return 'Många försöker ansluta samtidigt. Vänta en liten stund.';
    case 'unknown_app':
      return 'Speltjänsten känner inte igen appen. Öppna spelet från den publicerade länken.';
    case 'origin':
      return 'Den här adressen får inte använda speltjänsten. Öppna den publicerade länken.';
    case 'unsupported_browser':
      return 'Webbläsaren är för gammal. Använd Chrome eller Edge 137+, Safari 17+ eller Firefox 130+.';
    case 'worker_failed':
      return 'Anslutningen kunde inte startas. Försök gå med igen.';
    case 'too_many_rooms':
      return 'Speltjänsten är upptagen. Försök igen om en minut.';
    case 'too_many_streams':
      return 'För många öppna spel från det här nätverket. Stäng några flikar och försök igen.';
    case 'quota':
      return 'Speltjänsten är pausad just nu. Försök senare.';
    default:
      return error?.message ? String(error.message) : 'Kunde inte ansluta. Kolla nätverket och försök igen.';
  }
}

/* ------------------------------------------------------------------- host */

function hostStatus(kind, text) {
  const el = $('#host-status');
  if (!el) return;
  el.dataset.kind = kind;
  el.textContent = text;
}

function loadHostState(roomCode) {
  const raw = storageGet(HOST_SAVE_PREFIX + roomCode);
  if (!raw) return null;
  const parsed = parseJson(raw);
  if (!parsed || !Number.isFinite(parsed.savedAt)) return null;
  if (Date.now() - parsed.savedAt > 12 * 60 * 60 * 1000) return null;
  const state = parsed.state;
  if (!sanitizeIncomingState(state)) return null;
  state.log = Array.isArray(state.log) ? state.log : [];
  return state;
}

function saveHostState() {
  if (!host) return;
  storageSet(HOST_SAVE_PREFIX + host.roomCode, JSON.stringify({ savedAt: Date.now(), state: host.state }));
}

async function startHost() {
  const params = new URLSearchParams(location.search);
  let code = (params.get('r') ?? '').toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) code = randomCode();
  params.set('host', '');
  params.set('r', code);
  history.replaceState(null, '', `${location.pathname}?${params.toString()}`);

  const restored = loadHostState(code);
  host = {
    roomCode: code,
    state: restored ?? createGameState(),
    room: null,
    link: `${location.origin}${location.pathname}?play=${code}`,
    qr: '',
  };
  for (const player of host.state.players) {
    player.connected = false;
    player.peerId = null;
  }
  host.qr = makeQrSvg(host.link);
  showScreen('host');
  hostStatus('connecting', 'Ansluter…');
  renderHost();

  try {
    const { join } = await importSdk();
    host.room = await joinWithRetry({ app: APP_KEY, room: ROOM_PREFIX + code }, (error) => {
      hostStatus('waiting', error?.code === 'room_full' ? 'Rummet är fullt — försöker igen…' : 'Ansluter…');
    });
    attachHostRoom();
    hostStatus(host.room.peers().length ? 'live' : 'waiting', host.room.peers().length ? 'Live' : 'Väntar på spelare');
    renderHost();
  } catch (error) {
    console.error('host join failed', error);
    hostStatus('error', 'Kunde inte ansluta');
    $('#host-main').innerHTML = `
      <div class="panel error-panel">
        <h2>Kunde inte starta rummet</h2>
        <p>${esc(joinErrorMessage(error))}</p>
        <button class="btn" type="button" onclick="location.reload()">Försök igen</button>
      </div>`;
  }
}

function attachHostRoom() {
  host.room.on('state', (state) => {
    const labels = {
      connected: ['live', 'Live'],
      joining: ['waiting', 'Ansluter…'],
      away: ['waiting', 'Pausad'],
      superseded: ['error', 'Ersatt av annan flik'],
      evicted: ['error', 'Borttagen'],
      suspended: ['error', 'Tjänsten pausad'],
      left: ['error', 'Lämnat'],
    };
    const [kind, label] = labels[state] ?? ['waiting', 'Ansluter…'];
    hostStatus(kind, label);
  });

  host.room.on('peer', (id, up) => {
    if (up) {
      hostSendGreeting(id);
      return;
    }
    const player = markPeerDisconnected(host.state, id);
    if (player) hostPublish();
  });

  host.room.on('message', (from, data) => {
    const [kind, rest] = splitMessage(data);
    const payload = parseJson(rest);

    if (kind === 'join') {
      if (!payload) return;
      const result = addOrRejoinPlayer(host.state, { token: payload.token, name: payload.name, peerId: from });
      if (!result) {
        safeSend(host.room, from, 'full');
        return;
      }
      hostSendGreeting(from);
      hostPublish();
      return;
    }
    if (kind === 'sel' && payload) {
      if (setSelection(host.state, { token: payload.token, peerId: from, indices: payload.indices })) hostPublish();
      return;
    }
    if (kind === 'keep' && payload) {
      const outcome = keepSelection(host.state, { token: payload.token, peerId: from });
      if (outcome) hostPublish();
      return;
    }
    // 'bank' is the pre-score-and-pass word for the same action: a cached
    // phone from an older deploy still sends it, and must not be ignored.
    if ((kind === 'pass' || kind === 'bank') && payload) {
      if (pass(host.state, { token: payload.token, peerId: from })) hostPublish();
    }
  });

  host.room.on('error', (error) => {
    console.warn('jsflow room error', error);
    hostStatus('error', 'Anslutningsfel');
  });
}

function hostSendGreeting(id) {
  if (!id) return;
  safeSend(host.room, id, 'host');
  safeSend(host.room, id, `state:${JSON.stringify(publicState(host.state))}`);
}

function hostPublish() {
  saveHostState();
  const payload = `state:${JSON.stringify(publicState(host.state))}`;
  if (host.room) {
    for (const id of host.room.peers()) safeSend(host.room, id, payload);
  }
  renderHost();
}

function hostStart() {
  if (startGame(host.state)) hostPublish();
}

function hostSetTarget(target) {
  if (setTarget(host.state, target)) hostPublish();
}

function hostSkip() {
  if (skipTurn(host.state)) hostPublish();
}

function hostRestart() {
  const keep = host.state.players.map((player) => ({
    token: player.token,
    name: player.name,
    color: player.color,
    peerId: player.peerId,
    connected: player.connected,
    score: 0,
  }));
  const fresh = createGameState();
  fresh.players = keep;
  fresh.target = host.state.target;
  host.state = fresh;
  hostPublish();
}

function hostLeave() {
  if (host?.room) host.room.leave();
  storageSet(HOST_SAVE_PREFIX + host.roomCode, '');
  location.href = location.pathname;
}

/* ------------------------------------------------------------- host views */

function playerChipHtml(player, { active = false } = {}) {
  return `<li class="player-chip${player.connected ? '' : ' off'}${active ? ' active' : ''}">
    <span class="dot c${player.color}"></span>
    <span class="pname">${esc(player.name)}</span>
    <b class="pscore">${player.score}</b>
  </li>`;
}

function renderHostSide() {
  const code = $('#host-code');
  const url = $('#host-url');
  if (code) code.textContent = host.roomCode;
  if (url) url.textContent = host.link;
  const qrBox = $('#host-qr');
  if (qrBox && host.qr && !qrBox.firstChild) qrBox.innerHTML = host.qr;
  const list = $('#host-players');
  if (!list) return;
  const active = activePlayer(host.state)?.token ?? null;
  list.innerHTML = host.state.players.length
    ? host.state.players
        .map((player) => playerChipHtml(player, { active: player.token === active }))
        .join('')
    : '<li class="empty">Ingen har gått med än. Låt dem skanna QR-koden.</li>';
}

function targetButtonsHtml() {
  const current = host.state.target;
  return TARGET_CHOICES.map(
    (target) =>
      `<button class="btn${target === current ? ' btn-primary' : ''}" type="button" data-target="${target}">${target} p</button>`,
  ).join('');
}

function renderHost() {
  if (!host) return;
  renderHostSide();
  const main = $('#host-main');
  if (!main) return;
  const phase = host.state.phase;
  if (phase === PHASE.LOBBY) main.innerHTML = hostLobbyHtml();
  else if (phase === PHASE.TURN) main.innerHTML = hostTurnHtml();
  else main.innerHTML = hostOverHtml();
}

function hostLobbyHtml() {
  const connected = connectedPlayers(host.state).length;
  return `
    <div class="panel lobby-panel">
      <p class="eyebrow">Rum ${esc(host.roomCode)}</p>
      <h2>Väntar på spelare</h2>
      <p class="muted">Riktigt bordsspel enligt Kingdom Come: Deliverance: sex tärningar, turas om, samla poäng — eller fortsätt slå och riskera allt. Den som först når målet vinner.</p>
      <p class="label">Målpoäng</p>
      <div class="controls tight">${targetButtonsHtml()}</div>
      <p class="big-count">${connected} ${connected === 1 ? 'spelare' : 'spelare'} inne</p>
      <p class="muted small">Farkle är ett tvåspelarspel — minst två spelare behövs för att börja.</p>
      <div class="controls">
        <button class="btn btn-primary" type="button" data-act="start" ${connected >= 2 ? '' : 'disabled'}>Slå första kastet</button>
        <button class="btn btn-ghost" type="button" data-act="leave">Avsluta rummet</button>
      </div>
    </div>`;
}

function diceRowHtml(values, options = {}) {
  return `<div class="dice-row${values.length > 4 ? ' wrap' : ''}">${diceHtml(values, options)}</div>`;
}

function logHtml(log) {
  if (!log.length) return '';
  const rows = [...log]
    .slice(-4)
    .reverse()
    .map((entry) => `<li class="log-${esc(entry.kind)}">${esc(entry.text)}</li>`)
    .join('');
  return `<ul class="log">${rows}</ul>`;
}

function bustLine(dice) {
  if (dice <= 0) return '';
  const { p, busts, total } = bustProbability(dice);
  return `Kraschrisk med ${dice} ${dice === 1 ? 'tärning' : 'tärningar'}: <b>${formatPercent(p)}</b> (${busts} av ${total} utfall)`;
}

function hostTurnHtml() {
  const state = host.state;
  const turn = state.turn;
  const player = activePlayer(state);
  const selection = turn.selection;
  const picked = selectedValues(turn);
  const pickedPoints = selectionPoints(turn);
  return `
    <div class="panel turn-panel">
      <div class="round-row">
        <span class="pill">Tur</span>
        <span class="muted">mål ${state.target} p</span>
      </div>
      <h2 class="turn-name"><span class="dot c${player?.color ?? 0}"></span> ${esc(player?.name ?? '—')} slår</h2>
      <p class="pot">Pott i turen: <b>${turn.turnPoints} p</b>${turn.turnPoints > 0 && turn.roll.length <= 2 ? ` · ${bustLine(turn.roll.length)}` : ''}</p>
      ${turn.kept.length ? `<p class="label">Sparade (${turn.kept.length})</p>${diceRowHtml(turn.kept, { kept: turn.kept })}` : ''}
      <p class="label">Kastet${selection.length ? ` — ${esc(describeSelection(picked))} = ${pickedPoints} p` : ''}</p>
      ${diceRowHtml(turn.roll, { selected: selection })}
      <p class="muted">${turn.roll.length} av 6 tärningar kvar${turn.roll.length > 2 ? ` · ${bustLine(turn.roll.length)}` : ''}</p>
      ${logHtml(state.log)}
      <div class="controls">
        <button class="btn btn-ghost" type="button" data-act="skip">Hoppa över turen</button>
      </div>
    </div>`;
}

function standingsHtml(table, { highlight = null } = {}) {
  return `<ul class="standings">${table
    .map((player) => {
      const medal = player.place === 1 ? '🥇' : player.place === 2 ? '🥈' : player.place === 3 ? '🥉' : `${player.place}.`;
      const me = highlight && player.token === highlight;
      return `<li class="standing${me ? ' me' : ''}">
        <span class="medal">${medal}</span>
        <span class="dot c${player.color}"></span>
        <span class="pname">${esc(player.name)}</span>
        <b class="pscore">${player.score} p</b>
      </li>`;
    })
    .join('')}</ul>`;
}

function hostOverHtml() {
  const state = host.state;
  const table = ranking(state);
  const top = winners(state);
  const headline = top.length > 1
    ? `${top.map((player) => esc(player.name)).join(' & ')} delar segern`
    : `${esc(top[0]?.name ?? '—')} vinner`;
  return `
    <div class="panel over-panel">
      <p class="eyebrow">Slutresultat</p>
      <h2 class="winner">${headline}</h2>
      <p class="muted">${top[0]?.score ?? 0} av ${state.target} p.</p>
      ${standingsHtml(table)}
      ${logHtml(state.log)}
      <div class="controls">
        <button class="btn btn-primary" type="button" data-act="restart">Spela igen</button>
        <button class="btn btn-ghost" type="button" data-act="leave">Avsluta rummet</button>
      </div>
    </div>`;
}

/* ----------------------------------------------------------------- player */

function playerToken(code) {
  const key = TOKEN_PREFIX + code;
  const existing = storageGet(key);
  if (existing && cleanToken(existing)) return existing;
  const token = crypto.randomUUID();
  storageSet(key, token);
  return token;
}

function playerStatus(kind, text) {
  const el = $('#player-status');
  if (!el) return;
  el.dataset.kind = kind;
  el.textContent = text;
}

function startPlayer(code) {
  play = {
    code,
    token: playerToken(code),
    name: '',
    room: null,
    hostId: null,
    state: null,
    joinSentAt: 0,
    full: false,
  };
  showScreen('play');
  renderPlayerJoin(storageGet(NAME_KEY) ?? '');
}

function renderPlayerJoin(prefill) {
  const stage = $('#player-stage');
  if (!stage) return;
  playerStatus('waiting', `Rum ${play.code}`);
  stage.innerHTML = `
    <div class="panel join-panel">
      <p class="eyebrow">Rum ${esc(play.code)}</p>
      <h2>Vad heter du?</h2>
      <form id="play-join" class="name-form" autocomplete="off">
        <input id="play-name" name="name" maxlength="20" placeholder="Ditt namn" aria-label="Ditt namn" value="${esc(prefill)}" autofocus>
        <button class="btn btn-primary" type="submit">Gå med</button>
      </form>
      <p class="muted">Namnet syns på storskärmen. Inget konto, ingen app.</p>
    </div>`;
  $('#play-join')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = cleanName($('#play-name')?.value ?? '');
    if (!name) {
      $('#play-name')?.focus();
      return;
    }
    play.name = name;
    storageSet(NAME_KEY, name);
    const label = $('#player-name');
    if (label) label.textContent = name;
    await connectPlayer();
  });
}

async function connectPlayer() {
  const stage = $('#player-stage');
  if (stage) stage.innerHTML = `<div class="panel"><p class="muted">Ansluter till rum ${esc(play.code)}…</p></div>`;
  playerStatus('connecting', 'Ansluter…');
  try {
    const { join } = await importSdk();
    play.room = await joinWithRetry({ app: APP_KEY, room: ROOM_PREFIX + play.code }, () => {
      playerStatus('waiting', 'Ansluter…');
    });
    attachPlayerRoom();
    playerStatus('waiting', 'Letar efter värden…');
    renderPlayer();
  } catch (error) {
    console.error('player join failed', error);
    playerStatus('error', 'Kunde inte ansluta');
    if (stage) {
      stage.innerHTML = `
        <div class="panel error-panel">
          <h2>Kunde inte gå med</h2>
          <p>${esc(joinErrorMessage(error))}</p>
          <button class="btn" type="button" onclick="location.reload()">Försök igen</button>
        </div>`;
    }
  }
}

function attachPlayerRoom() {
  const { room } = play;
  room.on('state', (state) => {
    if (state === 'superseded' || state === 'evicted' || state === 'suspended') {
      playerStatus('error', 'Anslutningen bröts');
      return;
    }
    if (state === 'connected' && play.hostId) sendJoin();
  });

  room.on('peer', (id, up) => {
    if (up) {
      if (id === play.hostId) sendJoin();
      return;
    }
    if (id === play.hostId) {
      play.hostId = null;
      playerStatus('waiting', 'Letar efter värden…');
      renderPlayer();
    }
  });

  room.on('message', (from, data) => {
    const [kind, rest] = splitMessage(data);
    if (kind === 'host') {
      const reachable = play.hostId && play.room?.peers().includes(play.hostId);
      if (!play.hostId || play.hostId === from || !reachable) {
        play.hostId = from;
        playerStatus('live', 'Live');
        sendJoin();
      }
      return;
    }
    if (kind === 'full') {
      play.full = true;
      playerStatus('error', 'Rummet är fullt');
      renderPlayer();
      return;
    }
    if (kind === 'state' && from === play.hostId) {
      const incoming = sanitizeIncomingState(parseJson(rest));
      if (!incoming) return;
      play.state = incoming;
      if (!findPlayer(incoming, play.token)) sendJoin();
      renderPlayer();
    }
  });

  room.on('error', (error) => {
    console.warn('jsflow room error', error);
    playerStatus('error', 'Anslutningsfel');
  });
}

function sendJoin() {
  if (!play?.room || !play.hostId) return;
  const now = performance.now();
  if (now - play.joinSentAt < 500) return;
  play.joinSentAt = now;
  safeSend(play.room, play.hostId, `join:${JSON.stringify({ token: play.token, name: play.name })}`);
}

function sendAction(kind, extra = {}) {
  if (!play?.room || !play.hostId) return;
  safeSend(play.room, play.hostId, `${kind}:${JSON.stringify({ token: play.token, ...extra })}`);
}

function playerToggleDie(index) {
  if (!play?.state?.turn) return;
  const selection = play.state.turn.selection;
  const next = selection.includes(index)
    ? selection.filter((item) => item !== index)
    : [...selection, index];
  next.sort((a, b) => a - b);
  // Paint the tap at once; the host's state confirms it a moment later.
  play.state.turn.selection = next;
  renderPlayer();
  sendAction('sel', { indices: next });
}

function renderPlayer() {
  if (!play) return;
  const stage = $('#player-stage');
  if (!stage) return;
  const label = $('#player-name');
  if (label && play.name) label.textContent = play.name;

  if (play.full) {
    stage.innerHTML = `
      <div class="panel error-panel">
        <h2>Rummet är fullt</h2>
        <p>Spelet har redan så många spelare som det får plats. Vänta tills värden startar ett nytt rum.</p>
      </div>`;
    return;
  }
  if (!play.room || !play.state) {
    stage.innerHTML = `<div class="panel"><p class="muted">Ansluter till rum ${esc(play.code)}…</p></div>`;
    return;
  }

  const state = play.state;
  const me = findPlayer(state, play.token);
  if (!me) {
    stage.innerHTML = `<div class="panel"><p class="muted">Väntar på att värden ska släppa in dig…</p></div>`;
    return;
  }
  const table = ranking(state);

  if (state.phase === PHASE.LOBBY) {
    const count = connectedPlayers(state).length;
    stage.innerHTML = `
      <div class="panel center">
        <p class="eyebrow">Du är med</p>
        <h2>Hej ${esc(me.name)}!</h2>
        <p class="muted">${count} inne i rum ${esc(play.code)} · mål ${state.target} p. Väntar på att värden slår första kastet.</p>
      </div>`;
    return;
  }

  if (state.phase === PHASE.TURN) {
    const turn = state.turn;
    const owner = findPlayer(state, turn.token);
    const mine = turn.token === play.token;
    if (!mine) {
      stage.innerHTML = `
        <div class="panel play-panel center">
          <p class="eyebrow">Väntar på din tur</p>
          <h2 class="turn-name"><span class="dot c${owner?.color ?? 0}"></span> ${esc(owner?.name ?? '—')} slår</h2>
          ${turn.kept.length ? `<p class="label">Sparade</p>${diceRowHtml(turn.kept, { kept: turn.kept })}` : ''}
          ${diceRowHtml(turn.roll)}
          <p class="pot">Pott i turen: <b>${turn.turnPoints} p</b></p>
          ${standingsHtml(table, { highlight: play.token })}
        </div>`;
      return;
    }

    const selection = turn.selection;
    const picked = selectedValues(turn);
    const pickedPoints = selectionPoints(turn);
    const keptTotal = turn.kept.length;
    const afterKeep = DICE_COUNT - keptTotal - selection.length;
    const canKeep = pickedPoints > 0;
    const potWithPick = turn.turnPoints + pickedPoints;
    const canPass = potWithPick > 0;
    const risk = afterKeep > 0 ? afterKeep : DICE_COUNT;
    stage.innerHTML = `
      <div class="panel play-panel">
        <div class="round-row">
          <span class="pill">Din tur</span>
          <span class="muted">mål ${state.target} p</span>
        </div>
        ${keptTotal ? `<p class="label">Sparade (${keptTotal})</p>${diceRowHtml(turn.kept, { kept: turn.kept })}` : ''}
        <p class="pot">Pott: <b>${turn.turnPoints} p</b> · ${turn.roll.length} ${turn.roll.length === 1 ? 'tärning' : 'tärningar'} i kastet</p>
        ${diceRowHtml(turn.roll, { selected: selection, tappable: true })}
        <p class="selected-line">${selection.length ? `Valt: ${esc(describeSelection(picked))} = <b>${pickedPoints} p</b>` : 'Tryck på tärningarna du vill spara.'}</p>
        <div class="action-buttons">
          <button class="btn btn-primary" type="button" data-act="keep" ${canKeep ? '' : 'disabled'}>
            ${canKeep ? `Spara ${pickedPoints} p och slå igen` : 'Spara och slå igen'}
          </button>
          <button class="btn" type="button" data-act="pass" ${canPass ? '' : 'disabled'}>
            ${canPass ? `Stanna — säkra ${potWithPick} p` : 'Stanna'}
          </button>
        </div>
        <p class="muted small">${canKeep ? bustLine(risk) : canPass ? 'Stanna räknar in valda tärningar — markera dem först om du vill ha deras poäng.' : 'Markera tärningarna du vill spara.'}</p>
        ${standingsHtml(table, { highlight: play.token })}
      </div>`;
    return;
  }

  // OVER
  const top = winners(state);
  const iWon = top.some((player) => player.token === play.token);
  const headline = iWon
    ? (top.length > 1 ? 'Delad seger!' : 'Du vann!')
    : `${esc(top[0]?.name ?? '—')} vann`;
  const mine = table.find((player) => player.token === play.token);
  stage.innerHTML = `
    <div class="panel center over-panel">
      <p class="eyebrow">Slutresultat</p>
      <h2 class="winner">${headline}</h2>
      ${mine ? `<p class="place">Du kom <b>${mine.place}:a</b> med <b>${mine.score} p</b>.</p>` : ''}
      ${standingsHtml(table, { highlight: play.token })}
      <p class="muted small">Väntar på att värden startar en ny omgång.</p>
    </div>`;
}

/* ---------------------------------------------------------------- screens */

function showScreen(name) {
  for (const screen of ['landing', 'host', 'play']) {
    const el = $(`#screen-${screen}`);
    if (el) el.hidden = screen !== name;
  }
  document.body.dataset.screen = name;
}

function boot() {
  const params = new URLSearchParams(location.search);
  const playCode = (params.get('play') ?? '').toUpperCase();

  if (params.has('host')) {
    startHost();
  } else if (/^[A-Z0-9]{4}$/.test(playCode)) {
    startPlayer(playCode);
  } else {
    showScreen('landing');
    $('#join-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const code = ($('#join-code')?.value ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) {
        $('#join-code')?.focus();
        return;
      }
      location.href = `${location.pathname}?play=${code}`;
    });
  }

  document.addEventListener('click', (event) => {
    const die = event.target.closest?.('[data-die]');
    if (die && !die.disabled) {
      playerToggleDie(Number(die.dataset.die));
      return;
    }
    const target = event.target.closest?.('[data-target]');
    if (target) {
      hostSetTarget(Number(target.dataset.target));
      return;
    }
    const act = event.target.closest?.('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'start') hostStart();
    else if (act === 'skip') hostSkip();
    else if (act === 'restart') hostRestart();
    else if (act === 'leave') hostLeave();
    else if (act === 'keep') sendAction('keep');
    else if (act === 'pass') sendAction('pass');
  });

  window.__oddsen = { get host() { return host; }, get play() { return play; } };
}

boot();
