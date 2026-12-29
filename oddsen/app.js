// Oddsen — UI and jsflow networking. The host screen is the single source of
// truth: it owns the game state, rolls the dice and broadcasts the result.
// Phones send one thing: their answer.

import qrcode from './vendor/qrcode.mjs';
import {
  PHASE,
  QUESTION_MS,
  REVEAL_MS,
  addOrRejoinPlayer,
  allAnswered,
  cleanName,
  cleanToken,
  connectedPlayers,
  createGameState,
  findPlayer,
  markPeerDisconnected,
  nextRound,
  publicState,
  ranking,
  resolveRound,
  rollDice,
  sanitizeIncomingState,
  startGame,
  submitAnswer,
  tick,
  unansweredCount,
  winners,
} from './game.js';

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
const DICE_FLICKER_MS = 1200;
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

function safeBroadcast(room, text) {
  if (!room) return;
  try {
    room.broadcast(text);
  } catch (error) {
    console.warn('broadcast failed', error);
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

function formatPercent(hits, total) {
  const percent = (100 * hits) / total;
  return `${percent.toFixed(1).replace('.', ',')} %`;
}

function plural(n, one, many) {
  return n === 1 ? one : many;
}

function ordinal(place) {
  return `${place}:a`;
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

function diceHtml(values, extra = '') {
  return values
    .map((value) => `<span class="die ${extra}" data-value="${value}">${dieFaces(value)}</span>`)
    .join('');
}

function diceRowHtml(count, extra = '') {
  return Array.from({ length: count }, () => `<span class="die ${extra}" data-value="?">${dieFaces(0)}</span>`).join('');
}

function setDieFace(el, value) {
  if (el.dataset.value === String(value)) return;
  el.dataset.value = String(value);
  el.innerHTML = dieFaces(value);
}

function flickerDice(root, values) {
  const dice = $$('.die', root);
  if (!dice.length) return;
  const started = performance.now();
  for (const die of dice) die.classList.add('rolling');
  const timer = setInterval(() => {
    if (performance.now() - started > DICE_FLICKER_MS) {
      clearInterval(timer);
      dice.forEach((die, index) => {
        setDieFace(die, values[index] ?? 1);
        die.classList.remove('rolling');
        die.classList.add('settled');
      });
      return;
    }
    for (const die of dice) setDieFace(die, 1 + Math.floor(Math.random() * 6));
  }, 70);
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
      return 'Spelttjänsten känner inte igen appen. Öppna spelet från den publicerade länken.';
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
  if (Date.now() - parsed.savedAt > 8 * 60 * 60 * 1000) return null;
  const state = parsed.state;
  if (!sanitizeIncomingState(state)) return null;
  state.players = Array.isArray(state.players) ? state.players : [];
  state.deck = Array.isArray(state.deck) ? state.deck : [];
  state.history = Array.isArray(state.history) ? state.history : [];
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
    lastClock: 0,
    animatedRound: 0,
    loop: 0,
  };
  for (const player of host.state.players) {
    player.connected = false;
    player.peerId = null;
  }
  // A reload in the middle of a round must not leave the round hanging.
  if (host.state.current) {
    const grace = host.state.phase === PHASE.QUESTION ? QUESTION_MS : REVEAL_MS;
    host.state.current.endsAt = Date.now() + grace;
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
    host.loop = setInterval(hostLoop, 200);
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
    if (kind === 'join') {
      const payload = parseJson(rest);
      if (!payload) return;
      const result = addOrRejoinPlayer(host.state, {
        token: payload.token,
        name: payload.name,
        peerId: from,
      });
      if (!result) {
        safeSend(host.room, from, 'full');
        return;
      }
      hostSendGreeting(from);
      hostPublish();
      return;
    }
    if (kind === 'answer') {
      const payload = parseJson(rest);
      if (!payload) return;
      const now = Date.now();
      const accepted = submitAnswer(host.state, {
        token: payload.token,
        peerId: from,
        side: payload.side,
        now,
      });
      if (!accepted) return;
      if (allAnswered(host.state)) {
        resolveRound(host.state, { now, roll: rollDice(host.state.current.dice) });
      }
      hostPublish();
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
  safeSend(host.room, id, `state:${JSON.stringify(publicState(host.state, Date.now()))}`);
}

function hostPublish() {
  saveHostState();
  const payload = `state:${JSON.stringify(publicState(host.state, Date.now()))}`;
  if (host.room) {
    for (const id of host.room.peers()) safeSend(host.room, id, payload);
  }
  renderHost();
}

function hostLoop() {
  if (!host?.state) return;
  const now = Date.now();
  const action = tick(host.state, now);
  if (action === 'resolve') {
    resolveRound(host.state, { now, roll: rollDice(host.state.current.dice) });
    hostPublish();
  } else if (action === 'advance') {
    nextRound(host.state, { now });
    hostPublish();
  }
  if (host.state.current && now - host.lastClock > 400) {
    host.lastClock = now;
    safeBroadcast(host.room, `clock:${JSON.stringify({ ms: Math.max(0, host.state.current.endsAt - now) })}`);
  }
  paintTimer();
}

function hostStart() {
  if (!startGame(host.state, { now: Date.now() })) return;
  host.animatedRound = 0;
  hostPublish();
}

function hostRevealNow() {
  if (host.state.phase !== PHASE.QUESTION) return;
  resolveRound(host.state, { now: Date.now(), roll: rollDice(host.state.current.dice) });
  hostPublish();
}

function hostNext() {
  if (nextRound(host.state, { now: Date.now() })) hostPublish();
}

function hostRestart() {
  const keep = host.state.players.map((player) => ({
    token: player.token,
    name: player.name,
    color: player.color,
    peerId: player.peerId,
    connected: player.connected,
    score: 0,
    answer: null,
    lastRound: 0,
  }));
  const fresh = createGameState();
  fresh.players = keep;
  host.state = fresh;
  host.animatedRound = 0;
  hostPublish();
}

function hostLeave() {
  // Restart the room with a new code so a stale QR does not send old phones here.
  if (host?.room) host.room.leave();
  clearInterval(host?.loop);
  storageSet(HOST_SAVE_PREFIX + host.roomCode, '');
  location.href = location.pathname;
}

/* ------------------------------------------------------------- host views */

function playerChipHtml(player) {
  const cls = player.connected ? '' : ' off';
  return `<li class="player-chip${cls}">
    <span class="dot c${player.color}"></span>
    <span class="pname">${esc(player.name)}</span>
    <b class="pscore">${player.score}</b>
  </li>`;
}

function renderHostSide() {
  const list = $('#host-players');
  const code = $('#host-code');
  const url = $('#host-url');
  if (code) code.textContent = host.roomCode;
  if (url) url.textContent = host.link;
  const qrBox = $('#host-qr');
  if (qrBox && host.qr && !qrBox.firstChild) qrBox.innerHTML = host.qr;
  if (!list) return;
  const players = host.state.players;
  list.innerHTML = players.length
    ? players.map(playerChipHtml).join('')
    : '<li class="empty">Ingen har gått med än. Låt dem skanna QR-koden.</li>';
}

function renderHost() {
  if (!host) return;
  renderHostSide();
  const main = $('#host-main');
  if (!main) return;
  const phase = host.state.phase;
  if (phase === PHASE.LOBBY) main.innerHTML = hostLobbyHtml();
  else if (phase === PHASE.QUESTION) main.innerHTML = hostQuestionHtml();
  else if (phase === PHASE.REVEAL) main.innerHTML = hostRevealHtml();
  else main.innerHTML = hostOverHtml();

  if (phase === PHASE.REVEAL && host.state.current) {
    const round = host.state.current.round;
    if (host.animatedRound !== round) {
      host.animatedRound = round;
      const row = $('#host-dice', main);
      if (row) flickerDice(row, host.state.current.roll);
    }
  }
  paintTimer();
}

function hostLobbyHtml() {
  const connected = connectedPlayers(host.state).length;
  return `
    <div class="panel lobby-panel">
      <p class="eyebrow">Rum ${esc(host.roomCode)}</p>
      <h2>Väntar på spelare</h2>
      <p class="muted">Alla skannar QR-koden och skriver sitt namn. Spelet blir tio ronder: varje runda gissar ni om händelsen sker mer eller mindre än hälften av gångerna, och sedan slår vi tärningarna.</p>
      <p class="big-count">${connected} ${plural(connected, 'spelare', 'spelare')} inne</p>
      <div class="controls">
        <button class="btn btn-primary" type="button" data-act="start" ${connected ? '' : 'disabled'}>Starta spelet</button>
        <button class="btn btn-ghost" type="button" data-act="leave">Avsluta rummet</button>
      </div>
    </div>`;
}

function hostQuestionHtml() {
  const current = host.state.current;
  const waiting = unansweredCount(host.state);
  const total = connectedPlayers(host.state).length;
  return `
    <div class="panel question-panel">
      <div class="round-row">
        <span class="pill">Rond ${current.round} / ${host.state.roundsTotal}</span>
        <span class="timer-text"><b data-countdown>0</b> s</span>
      </div>
      <div class="timebar"><span class="timebar-fill" data-bar></span></div>
      <h2 class="question">${esc(current.text)}</h2>
      <p class="ask">Vad tror ni — händer det <em>mer</em> eller <em>mindre</em> än hälften av gångerna?</p>
      <div class="dice-row inactive">${diceRowHtml(current.dice)}</div>
      <p class="muted">${waiting === 0 ? 'Alla har svarat.' : `${total - waiting} av ${total} har svarat`}</p>
      <div class="controls">
        <button class="btn btn-primary" type="button" data-act="reveal">Visa svaret nu</button>
      </div>
    </div>`;
}

function revealStamp(happened) {
  return `<div class="stamp ${happened ? 'yes' : 'no'}">${happened ? 'Det hände' : 'Det hände inte'}</div>`;
}

function probabilityLine(current) {
  const side = current.side === 'more' ? 'mer än hälften' : 'mindre än hälften';
  return `<b>${current.hits} av ${current.total}</b> utfall = <b>${formatPercent(current.hits, current.total)}</b> → ${side}`;
}

function hostRevealHtml() {
  const state = host.state;
  const current = state.current;
  const rows = state.players
    .map((player) => {
      const correct = player.answer === current.side;
      const answer = player.answer === 'more' ? 'mer' : 'mindre';
      return `<li class="result-chip ${correct ? 'good' : 'bad'}">
        <span class="dot c${player.color}"></span>
        <span class="pname">${esc(player.name)}</span>
        <span class="answer">${answer}</span>
        <b class="verdict">${correct ? '✓' : '✗'}</b>
      </li>`;
    })
    .join('');
  const sum = current.roll.reduce((total, value) => total + value, 0);
  const last = current.round >= state.roundsTotal;
  return `
    <div class="panel reveal-panel">
      <div class="round-row">
        <span class="pill">Rond ${current.round} / ${state.roundsTotal}</span>
        <span class="timer-text">nästa rond om <b data-countdown>0</b> s</span>
      </div>
      <h2 class="question small">${esc(current.text)}</h2>
      <div class="dice-row" id="host-dice">${diceHtml(current.roll)}</div>
      <p class="sum">Summa ${sum} · ${current.dice} tärningar</p>
      ${revealStamp(current.happened)}
      <p class="prob">${probabilityLine(current)}</p>
      <ul class="results">${rows || '<li class="empty">Ingen spelare.</li>'}</ul>
      <div class="controls">
        <button class="btn btn-primary" type="button" data-act="next">${last ? 'Visa slutresultatet' : 'Nästa runda'}</button>
      </div>
    </div>`;
}

function standingsHtml(table, { highlight = null, limit = 0 } = {}) {
  const rows = (limit ? table.slice(0, limit) : table)
    .map((player) => {
      const me = highlight && player.token === highlight;
      const medal = player.place === 1 ? '🥇' : player.place === 2 ? '🥈' : player.place === 3 ? '🥉' : `${player.place}.`;
      return `<li class="standing${me ? ' me' : ''}">
        <span class="medal">${medal}</span>
        <span class="dot c${player.color}"></span>
        <span class="pname">${esc(player.name)}</span>
        <b class="pscore">${player.score} p</b>
      </li>`;
    })
    .join('');
  return `<ul class="standings">${rows}</ul>`;
}

function historyHtml(history) {
  if (!history.length) return '';
  const rows = [...history]
    .reverse()
    .map((item) => {
      const side = item.side === 'more' ? 'mer' : 'mindre';
      return `<li>
        <span class="h-round">${item.round}</span>
        <span class="h-text">${esc(item.text)}</span>
        <span class="h-p">${item.hits}/${item.total} = ${formatPercent(item.hits, item.total)} → ${side}</span>
        <span class="h-dice">${item.roll.join(' ')}</span>
      </li>`;
    })
    .join('');
  return `<details class="history"><summary>Ronderna som varit (${history.length})</summary><ol>${rows}</ol></details>`;
}

function hostOverHtml() {
  const state = host.state;
  const table = ranking(state);
  const top = winners(state);
  const headline = top.length > 1
    ? `${top.map((player) => esc(player.name)).join(' & ')} delar segern`
    : `${esc(top[0]?.name ?? '—')} vinner`;
  const score = top[0]?.score ?? 0;
  return `
    <div class="panel over-panel">
      <p class="eyebrow">Slutresultat</p>
      <h2 class="winner">${headline}</h2>
      <p class="muted">${score} av ${state.roundsTotal} rätt.</p>
      ${standingsHtml(table)}
      ${historyHtml(state.history)}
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
    clock: null,
    joinSentAt: 0,
    pending: null,
    animatedRound: 0,
    full: false,
  };
  showScreen('play');
  const savedName = storageGet(NAME_KEY);
  renderPlayerJoin(savedName ?? '');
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
  const form = $('#play-join');
  form?.addEventListener('submit', async (event) => {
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
  if (stage) {
    stage.innerHTML = `<div class="panel"><p class="muted">Ansluter till rum ${esc(play.code)}…</p></div>`;
  }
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
    if (kind === 'state') {
      if (from !== play.hostId) return;
      const incoming = sanitizeIncomingState(parseJson(rest));
      if (!incoming) return;
      play.state = incoming;
      play.clock = { ms: incoming.remainingMs ?? 0, at: performance.now() };
      if (play.pending && play.pending.round !== incoming.round) play.pending = null;
      if (!findPlayer(incoming, play.token)) sendJoin();
      renderPlayer();
      return;
    }
    if (kind === 'clock') {
      if (from !== play.hostId) return;
      const payload = parseJson(rest);
      if (!payload) return;
      play.clock = { ms: Number(payload.ms) || 0, at: performance.now() };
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

function playerAnswer(side) {
  if (!play?.state || !play.hostId) return;
  if (play.state.phase !== PHASE.QUESTION) return;
  const me = findPlayer(play.state, play.token);
  if (me?.answered || play.pending) return;
  play.pending = { round: play.state.round, side };
  safeSend(play.room, play.hostId, `answer:${JSON.stringify({ token: play.token, side })}`);
  renderPlayer();
}

function playerRemaining() {
  if (!play?.state?.current || !play.clock) return 0;
  return Math.max(0, play.clock.ms - (performance.now() - play.clock.at));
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
    stage.innerHTML = `
      <div class="panel center">
        <p class="eyebrow">Du är med</p>
        <h2>Hej ${esc(me.name)}!</h2>
        <p class="muted">${connectedPlayers(state).length} ${plural(connectedPlayers(state).length, 'spelare', 'spelare')} inne i rum ${esc(play.code)}. Väntar på att värden trycker igång.</p>
      </div>`;
    return;
  }

  if (state.phase === PHASE.QUESTION) {
    const current = state.current;
    const answered = me.answered ? me.answer : play.pending?.side ?? null;
    const locked = Boolean(answered);
    stage.innerHTML = `
      <div class="panel play-panel">
        <div class="round-row">
          <span class="pill">Rond ${current.round} / ${state.roundsTotal}</span>
          <span class="timer-text"><b data-countdown>0</b> s</span>
        </div>
        <div class="timebar"><span class="timebar-fill" data-bar></span></div>
        <h2 class="question">${esc(current.text)}</h2>
        <p class="ask">Händer det mer eller mindre än hälften av gångerna?</p>
        <div class="answer-buttons">
          <button class="answer-btn less${answered === 'less' ? ' picked' : ''}" type="button" data-side="less" ${locked ? 'disabled' : ''}>
            <span class="ab-mark">▼</span>
            <span class="ab-title">Mindre än hälften</span>
          </button>
          <button class="answer-btn more${answered === 'more' ? ' picked' : ''}" type="button" data-side="more" ${locked ? 'disabled' : ''}>
            <span class="ab-mark">▲</span>
            <span class="ab-title">Mer än hälften</span>
          </button>
        </div>
        ${locked ? `<p class="locked">Ditt svar är låst: <b>${answered === 'more' ? 'mer än hälften' : 'mindre än hälften'}</b></p>` : '<p class="muted">Tryck på ditt svar — det går inte att ångra.</p>'}
      </div>`;
    return;
  }

  if (state.phase === PHASE.REVEAL) {
    const current = state.current;
    const myAnswer = me.answer;
    const correct = myAnswer === current.side;
    const answered = myAnswer !== null;
    stage.innerHTML = `
      <div class="panel play-panel">
        <div class="round-row">
          <span class="pill">Rond ${current.round} / ${state.roundsTotal}</span>
          <span class="muted small">${me.score} poäng</span>
        </div>
        <h2 class="question small">${esc(current.text)}</h2>
        <div class="dice-row compact" id="play-dice">${diceHtml(current.roll)}</div>
        ${revealStamp(current.happened)}
        <p class="prob">${probabilityLine(current)}</p>
        <div class="verdict-card ${!answered ? 'none' : correct ? 'good' : 'bad'}">
          <b>${!answered ? 'Inget svar' : correct ? 'Rätt! +1 poäng' : 'Fel svar'}</b>
          <span>${answered ? `Du svarade ${myAnswer === 'more' ? 'mer' : 'mindre'} än hälften.` : 'Tiden rann ut.'}</span>
        </div>
        ${standingsHtml(table, { highlight: play.token, limit: 5 })}
        <p class="muted small">Nästa rond om <b data-countdown>0</b> s</p>
      </div>`;
    if (play.animatedRound !== current.round) {
      play.animatedRound = current.round;
      const row = $('#play-dice', stage);
      if (row) flickerDice(row, current.roll);
    }
    return;
  }

  // OVER
  const mine = table.find((player) => player.token === play.token);
  const top = winners(state);
  const iWon = top.some((player) => player.token === play.token);
  const headline = iWon
    ? (top.length > 1 ? 'Delad seger!' : 'Du vann!')
    : `${esc(top[0]?.name ?? '—')} vann`;
  stage.innerHTML = `
    <div class="panel center over-panel">
      <p class="eyebrow">Slutresultat</p>
      <h2 class="winner">${headline}</h2>
      ${mine ? `<p class="place">Du kom <b>${ordinal(mine.place)}</b> med <b>${mine.score}</b> av ${state.roundsTotal} rätt.</p>` : ''}
      ${standingsHtml(table, { highlight: play.token })}
      ${historyHtml(state.history)}
      <p class="muted small">Väntar på att värden startar en ny omgång.</p>
    </div>`;
}

/* -------------------------------------------------------------- timer loop */

function paintTimer() {
  let remaining = 0;
  let total = QUESTION_MS;
  let active = false;
  let root = null;

  if (host && host.state?.current && document.getElementById('screen-host')?.hidden === false) {
    root = $('#host-main');
    active = host.state.phase === PHASE.QUESTION || host.state.phase === PHASE.REVEAL;
    remaining = Math.max(0, host.state.current.endsAt - Date.now());
    total = host.state.phase === PHASE.QUESTION ? QUESTION_MS : REVEAL_MS;
  } else if (play && play.state?.current && document.getElementById('screen-play')?.hidden === false) {
    root = $('#player-stage');
    active = play.state.phase === PHASE.QUESTION || play.state.phase === PHASE.REVEAL;
    remaining = playerRemaining();
    total = play.state.phase === PHASE.QUESTION ? QUESTION_MS : REVEAL_MS;
  }
  if (!root) return;
  const seconds = active ? Math.max(0, Math.ceil(remaining / 1000)) : 0;
  for (const el of $$('[data-countdown]', root)) el.textContent = String(seconds);
  const ratio = active && total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  for (const bar of $$('[data-bar]', root)) {
    bar.style.width = `${(ratio * 100).toFixed(1)}%`;
    bar.dataset.low = remaining <= 3000 ? 'true' : 'false';
  }
}

function frame() {
  paintTimer();
  requestAnimationFrame(frame);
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
  requestAnimationFrame(frame);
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
    const target = event.target.closest?.('[data-act]');
    if (target) {
      const act = target.dataset.act;
      if (act === 'start') hostStart();
      else if (act === 'reveal') hostRevealNow();
      else if (act === 'next') hostNext();
      else if (act === 'restart') hostRestart();
      else if (act === 'leave') hostLeave();
      return;
    }
    const side = event.target.closest?.('[data-side]');
    if (side) playerAnswer(side.dataset.side);
  });

  window.__oddsen = { get host() { return host; }, get play() { return play; } };
}

boot();
