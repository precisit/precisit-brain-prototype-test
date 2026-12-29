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
} from './game.js?v=5';
import {
  DICE_COUNT,
  bustProbability,
  describeSelection,
  formatPercent,
} from './scoring.js?v=5';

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
const ROLE_WAIT_MS = 700;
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

/* --------------------------------------------------------------- lathund */

/** The cheat sheet: every scoring combination and the bust odds per die. */
function lathundHtml() {
  const riskRows = [1, 2, 3, 4, 5, 6]
    .map((dice) => {
      const { p, busts, total } = bustProbability(dice);
      return `<tr>
        <td>${dice} ${dice === 1 ? 'tärning' : 'tärningar'}</td>
        <td><b>${formatPercent(p)}</b></td>
        <td class="muted small">${busts} av ${total} utfall</td>
      </tr>`;
    })
    .join('');
  return `
    <p class="muted">Tärningsspelet från Kingdom Come: Deliverance. Sex tärningar, turas om, först till målpoängen vinner.</p>
    <h3>Så går en tur till</h3>
    <ol class="how">
      <li>Slå tärningarna i kastet. Varje kast måste ge poäng — annars är det krasch.</li>
      <li>Markera minst en poänggivande tärning och tryck <em>Spara och slå igen</em>: poängen läggs i potten och du slår de tärningar som är kvar.</li>
      <li>Eller tryck <em>Stanna</em>: de markerade tärningarna räknas in, potten läggs till din summa och turen går vidare till nästa spelare.</li>
      <li><b>Krasch:</b> ger kastet inga poänggivande tärningar nollställs potten och turen går vidare.</li>
      <li><b>Alla sex:</b> använder du alla sex tärningarna slås alla om igen — potten står kvar.</li>
      <li>Först till målpoängen vinner.</li>
    </ol>
    <h3>Poäng</h3>
    <table class="sheet">
      <thead><tr><th>Kombination</th><th>Poäng</th></tr></thead>
      <tbody>
        <tr><td>En etta</td><td>100</td></tr>
        <tr><td>En femma</td><td>50</td></tr>
        <tr><td>Tre ettor</td><td>1000</td></tr>
        <tr><td>Tre tvåor</td><td>200</td></tr>
        <tr><td>Tre treor</td><td>300</td></tr>
        <tr><td>Tre fyror</td><td>400</td></tr>
        <tr><td>Tre femmor</td><td>500</td></tr>
        <tr><td>Tre sexor</td><td>600</td></tr>
        <tr><td>Fyra lika</td><td>2 × tre lika</td></tr>
        <tr><td>Fem lika</td><td>4 × tre lika</td></tr>
        <tr><td>Sex lika</td><td>8 × tre lika</td></tr>
        <tr><td>Stege 1–2–3–4–5</td><td>500</td></tr>
        <tr><td>Stege 2–3–4–5–6</td><td>750</td></tr>
        <tr><td>Stege 1–2–3–4–5–6</td><td>1500</td></tr>
      </tbody>
    </table>
    <p class="muted small">Bara tärningar i samma kast kan bilda en kombination. Fyra fyror = 2 × 400 = 800 p, fem fyror = 1600 p, sex tvåor = 8 × 200 = 1600 p. En etta och en tvåa ger 100 p — tvåan får ligga kvar.</p>
    <h3>Kraschrisk</h3>
    <p class="muted small">Räknad på alla utfall för det antal tärningar du slår om.</p>
    <table class="sheet">
      <thead><tr><th>Tärningar i kastet</th><th>Kraschrisk</th><th></th></tr></thead>
      <tbody>${riskRows}</tbody>
    </table>`;
}

function openLathund() {
  const modal = $('#lathund');
  if (!modal) return;
  const body = $('#lathund-body', modal);
  if (body && !body.firstChild) body.innerHTML = lathundHtml();
  modal.hidden = false;
  document.body.classList.add('modal-open');
  $('[data-act="lathund-close"]', modal)?.focus();
}

function closeLathund() {
  const modal = $('#lathund');
  if (modal) modal.hidden = true;
  document.body.classList.remove('modal-open');
}

/* -------------------------------------------------------------------- fx */

const FX_MS = { bust: 2600, hot: 2500, win: 3200, bank: 1400 };
const fx = { seenSeq: 0, timer: null };
const rollMemory = { host: '', player: '' };

function fxContent(event) {
  const name = esc(event.name ?? '');
  const points = Number(event.points) || 0;
  const score = Number(event.score) || 0;
  if (event.kind === 'bust') {
    return {
      icon: '💥',
      title: 'Krasch!',
      sub: points > 0
        ? `${name} förlorade potten på ${points} p`
        : `${name} fick inga poänggivande tärningar — turen går vidare`,
    };
  }
  if (event.kind === 'hot') {
    return {
      icon: '⚡',
      title: 'Alla sex tärningar!',
      sub: `${name} använde alla sex — alla slås om. ${points} p står kvar i potten.`,
    };
  }
  if (event.kind === 'win') {
    return { icon: '🏆', title: `${name} vinner!`, sub: `${score} p` };
  }
  if (event.kind === 'bank') {
    return { icon: '✅', title: `${name} säkrar ${points} p`, sub: `totalt ${score} p` };
  }
  return null;
}

function showFx(event) {
  const layer = $('#fx-layer');
  const content = fxContent(event);
  if (!layer || !content) return;
  layer.innerHTML = `
    <div class="fx fx-${esc(event.kind)}" role="status">
      <span class="fx-icon" aria-hidden="true">${content.icon}</span>
      <strong class="fx-title">${content.title}</strong>
      <span class="fx-sub">${content.sub}</span>
    </div>`;
  const node = layer.firstElementChild;
  clearTimeout(fx.timer);
  fx.timer = setTimeout(() => {
    node?.classList.add('out');
    fx.timer = setTimeout(() => {
      layer.innerHTML = '';
    }, 320);
  }, FX_MS[event.kind] ?? 2000);
}

/** Play the effect once per event, on every screen that renders the state. */
function syncFx(state) {
  const event = state?.event ?? null;
  if (!event) {
    fx.seenSeq = 0;
    return;
  }
  if (event.seq <= fx.seenSeq) return;
  fx.seenSeq = event.seq;
  showFx(event);
}

/** Shake the freshly rolled dice once, then let them settle. */
function animateDice(container, surface, values) {
  if (!container || !Array.isArray(values) || !values.length) return;
  const key = `${values.length}:${values.join(',')}`;
  if (rollMemory[surface] === key) return;
  rollMemory[surface] = key;
  const dice = $$('.die:not(.small)', container);
  if (!dice.length) return;
  dice.forEach((die, index) => {
    die.classList.add('rolling');
    die.style.animationDelay = `${index * 45}ms`;
  });
  clearTimeout(animateDice.timer);
  animateDice.timer = setTimeout(() => {
    dice.forEach((die) => {
      die.classList.remove('rolling');
      die.style.animationDelay = '';
      die.classList.add('settled');
    });
  }, 420);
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  // A restored game must not replay the last bust/hot effect on load.
  if (restored?.event) fx.seenSeq = restored.event.seq ?? 0;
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
    // Peers that connected before we became the table deserve a greeting too.
    for (const id of host.room.peers()) hostSendGreeting(id);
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
    if (kind === 'ping') {
      safeSend(host.room, from, `state:${JSON.stringify(publicState(host.state))}`);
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
  if (host.duel && play?.local) {
    play.state = host.state;
    renderPlayer();
  } else {
    renderHost();
  }
}

function hostStart() {
  if (!startGame(host.state)) return;
  hostPublish();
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
  else if (phase === PHASE.TURN) {
    main.innerHTML = hostTurnHtml();
    animateDice(main, 'host', host.state.turn.roll);
  }
  else main.innerHTML = hostOverHtml();
  syncFx(host.state);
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

function logHtml(log, count = 4) {
  if (!log.length) return '';
  const rows = [...log]
    .slice(-count)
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
    if (kind === 'ping') {
      // A spectator (Mira's result watcher) asks for the board.
      if (play.state) safeSend(room, from, `state:${JSON.stringify(publicState(play.state))}`);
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
  if (play?.local) {
    // Duel: this browser is the table, so its own moves go straight into the state.
    const token = play.token;
    if (kind === 'sel') setSelection(host.state, { token, indices: extra.indices });
    else if (kind === 'keep') keepSelection(host.state, { token });
    else if (kind === 'pass') pass(host.state, { token });
    hostPublish();
    return;
  }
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
    if (play.local) {
      stage.innerHTML = `
        <div class="panel">
          <p class="eyebrow">Utmaning · rum ${esc(play.code)}</p>
          <h2>${count >= 2 ? 'Båda är med' : 'Väntar på motståndaren'}</h2>
          <p class="muted">${count} av 2 inne · mål ${state.target} p. Motståndaren öppnar samma länk och skriver sitt namn.</p>
          <p class="label">Målpoäng</p>
          <div class="controls tight">${targetButtonsHtml()}</div>
          ${standingsHtml(table, { highlight: play.token })}
          <div class="controls">
            <button class="btn btn-primary" type="button" data-act="start" ${count >= 2 ? '' : 'disabled'}>Slå första kastet</button>
          </div>
        </div>`;
      return;
    }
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
          ${logHtml(state.log, 2)}
          ${standingsHtml(table, { highlight: play.token })}
        </div>`;
      animateDice(stage, 'player', turn.roll);
      syncFx(state);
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
        ${logHtml(state.log, 2)}
        ${standingsHtml(table, { highlight: play.token })}
      </div>`;
    animateDice(stage, 'player', turn.roll);
    syncFx(state);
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
      ${play.local
        ? `<div class="controls"><button class="btn btn-primary" type="button" data-act="restart">Spela igen</button></div>`
        : '<p class="muted small">Väntar på att värden startar en ny omgång.</p>'}
    </div>`;
  syncFx(state);
}


/* ------------------------------------------------------------------- duel */

/** ?duel=CODE — the same link for both players; the first one becomes the table. */
function startDuel(code) {
  play = {
    code,
    token: playerToken(code),
    name: '',
    room: null,
    hostId: null,
    state: null,
    joinSentAt: 0,
    full: false,
    local: false,
  };
  showScreen('play');
  renderDuelJoin(storageGet(NAME_KEY) ?? '');
}

function renderDuelJoin(prefill) {
  const stage = $('#player-stage');
  if (!stage) return;
  playerStatus('waiting', `Rum ${play.code}`);
  stage.innerHTML = `
    <div class="panel join-panel">
      <p class="eyebrow">Utmaning · rum ${esc(play.code)}</p>
      <h2>Vad heter du?</h2>
      <form id="play-join" class="name-form" autocomplete="off">
        <input id="play-name" name="name" maxlength="20" placeholder="Ditt namn" aria-label="Ditt namn" value="${esc(prefill)}" autofocus>
        <button class="btn btn-primary" type="submit">Gå med</button>
      </form>
      <p class="muted">Din motståndare öppnar samma länk. Den som öppnar först blir bordet och slår tärningarna.</p>
    </div>`;
  $('#play-join')?.addEventListener('submit', (event) => {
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
    connectDuel();
  });
}

async function connectDuel() {
  const stage = $('#player-stage');
  if (stage) stage.innerHTML = `<div class="panel"><p class="muted">Ansluter till matchen…</p></div>`;
  playerStatus('connecting', 'Ansluter…');
  let room;
  try {
    const { join } = await importSdk();
    room = await joinWithRetry({ app: APP_KEY, room: ROOM_PREFIX + play.code }, () => {
      playerStatus('waiting', 'Ansluter…');
    });
  } catch (error) {
    console.error('duel join failed', error);
    playerStatus('error', 'Kunde inte ansluta');
    if (stage) {
      stage.innerHTML = `
        <div class="panel error-panel">
          <h2>Kunde inte gå med</h2>
          <p>${esc(joinErrorMessage(error))}</p>
          <button class="btn" type="button" onclick="location.reload()">Försök igen</button>
        </div>`;
    }
    return;
  }
  play.room = room;

  // peersAtJoin.present is how many peers the service already had when it let
  // us in: 0 means we are the first, so we are the table. Anyone who comes
  // later waits for the table's greeting instead.
  const first = room.peersAtJoin ? room.peersAtJoin.present === 0 : null;

  let greetedBy = null;
  const probe = (from, data) => {
    if (greetedBy === null && splitMessage(data)[0] === 'host') greetedBy = from;
  };
  const waitForGreeting = async (ms) => {
    for (let waited = 0; waited < ms && greetedBy === null; waited += 250) await sleep(250);
  };
  room.on('message', probe);

  if (first !== true) {
    // Somebody was already in the room: give their table three seconds to
    // greet us. If nobody does, the room has no table (a closed tab, a
    // reload): the lowest peer id takes over, the rest keep waiting for it.
    await waitForGreeting(3000);
    for (let round = 0; round < 3 && greetedBy === null; round += 1) {
      const peers = room.peers();
      if (peers.length === 0 || room.id <= Math.min(...peers)) break;
      await waitForGreeting(3000);
    }
  }
  room.off('message', probe);

  if (greetedBy !== null) {
    play.hostId = greetedBy;
    attachPlayerRoom();
    playerStatus('live', 'Live');
    sendJoin();
    renderPlayer();
    return;
  }
  becomeDuelHost(room);
}

function becomeDuelHost(room) {
  host = {
    roomCode: play.code,
    state: createGameState(),
    room,
    link: `${location.origin}${location.pathname}?duel=${play.code}`,
    qr: '',
    duel: true,
  };
  addOrRejoinPlayer(host.state, { token: play.token, name: play.name, peerId: room.id });
  play.local = true;
  play.hostId = null;
  play.state = host.state;
  attachHostRoom();
  for (const id of room.peers()) hostSendGreeting(id);
  playerStatus('live', 'Bordet');
  hostPublish();
}


/* ------------------------------------------------------------------ watch */

/** ?watch=CODE — a read-only spectator: no name, no moves, just the board. */
function startWatch(code) {
  play = {
    code,
    token: 'watcher-0000',
    name: '',
    room: null,
    hostId: null,
    state: null,
    joinSentAt: 0,
    full: false,
    local: false,
    watch: true,
  };
  showScreen('play');
  const label = $('#player-name');
  if (label) label.textContent = `Oddsen ${code}`;
  playerStatus('waiting', 'Tittar');
  connectWatch();
}

async function connectWatch() {
  const stage = $('#player-stage');
  if (stage) stage.innerHTML = '<div class="panel center"><p class="muted">Letar efter bordet…</p></div>';
  try {
    const { join } = await importSdk();
    const room = await joinWithRetry({ app: APP_KEY, room: ROOM_PREFIX + play.code });
    play.room = room;
    room.on('message', (from, data) => {
      const [kind, rest] = splitMessage(data);
      if (kind === 'host') {
        play.hostId = from;
        return;
      }
      if (kind !== 'state') return;
      const incoming = sanitizeIncomingState(parseJson(rest));
      if (!incoming) return;
      play.state = incoming;
      renderWatch();
    });
    playerStatus('live', 'Tittar');
    renderWatch();
    safeBroadcast(room, 'ping');
  } catch (error) {
    console.error('watch join failed', error);
    playerStatus('error', 'Kunde inte ansluta');
    if (stage) stage.innerHTML = `<div class="panel error-panel"><h2>Kunde inte titta</h2><p>${esc(joinErrorMessage(error))}</p></div>`;
  }
}

function renderWatch() {
  const stage = $('#player-stage');
  if (!stage) return;
  const state = play.state;
  if (!state) {
    stage.innerHTML = '<div class="panel center"><p class="muted">Väntar på bordet…</p></div>';
    return;
  }
  const table = ranking(state);
  const over = state.phase === PHASE.OVER && state.winner;
  if (over) {
    const win = table[0];
    document.title = `RESULTAT: ${win.name} vinner`;
    stage.innerHTML = `
      <div class="panel center">
        <p class="eyebrow">Slutresultat</p>
        <h2 class="winner">RESULTAT: ${esc(win.name)} vinner</h2>
        ${standingsHtml(table)}
        <p class="muted">mål ${state.target} p</p>
      </div>`;
    return;
  }
  const turn = state.turn ? findPlayer(state, state.turn.token) : null;
  document.title = `Oddsen live — ${table.map((player) => `${player.name} ${player.score}`).join(' – ')}`;
  stage.innerHTML = `
    <div class="panel center">
      <p class="eyebrow">Live · rum ${esc(play.code)}</p>
      <h2>${table.map((player) => `${esc(player.name)} ${player.score}`).join(' – ')}</h2>
      <p class="muted">mål ${state.target} p · ${turn ? `${esc(turn.name)} slår` : state.phase === PHASE.LOBBY ? 'väntar i lobbyn' : '…'}</p>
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

  const duelCode = (params.get('duel') ?? '').toUpperCase();
  const watchCode = (params.get('watch') ?? '').toUpperCase();

  if (params.has('watch') && /^[A-Z0-9]{4}$/.test(watchCode)) {
    startWatch(watchCode);
  } else if (params.has('host')) {
    startHost();
  } else if (/^[A-Z0-9]{4}$/.test(duelCode)) {
    startDuel(duelCode);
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
    else if (act === 'lathund') openLathund();
    else if (act === 'lathund-close') closeLathund();
  });

  $('#lathund')?.addEventListener('click', (event) => {
    if (event.target.id === 'lathund') closeLathund();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeLathund();
  });

  window.__oddsen = { get host() { return host; }, get play() { return play; } };
}

boot();
