// @ts-check
/**
 * ÉCRAN DE TEST (dev uniquement, jamais livré dans le build).
 *
 * Il remplace provisoirement l'écran commun (Sara) et le lobby (Basma), qui n'existent
 * pas encore, pour pouvoir jouer avec de vrais téléphones : créer une salle, voir les
 * joueurs, lancer la partie, afficher l'armoire de la pharmacie. Il parle le contrat v1
 * comme un vrai écran (`screen:join`, `game:start`, `game:state`).
 * À supprimer quand la coquille Phaser et la scène Lobby seront livrées.
 */
import { EVENTS, GAME_STATUS } from '@unlockers/shared';
import { CAP_LABELS, SYMBOL_LABELS } from '@unlockers/modules/pharmacy/phone.js';
import { h } from './dom.js';
import { socket } from './net.js';

const root = /** @type {HTMLElement} */ (document.getElementById('dev'));
const ERRORS = {
  NOT_ENOUGH_PLAYERS: 'Il faut au moins 2 joueurs.',
  GAME_STARTED: 'La partie est déjà lancée.',
  GAME_NOT_FOUND: 'Salle introuvable (serveur redémarré ?). Créez une nouvelle salle.',
};

/** Salle en cours, gardée pour la retrouver si la page est rechargée. */
const ROOM_KEY = 'unlockers.dev-room';
/** @returns {{ code: string, joinUrl: string } | null} */
function savedRoom() {
  try {
    return JSON.parse(sessionStorage.getItem(ROOM_KEY) ?? 'null');
  } catch {
    return null;
  }
}

const state = {
  /** @type {string | null} */
  code: savedRoom()?.code ?? null,
  /** Lien pour rejoindre, construit par le serveur avec PUBLIC_URL (.env). */
  joinUrl: savedRoom()?.joinUrl ?? '',
  /** @type {any} */
  lobby: null,
  /** @type {any} */
  game: null,
  /** @type {any} */
  over: null,
  /** @type {string | null} */
  message: null,
};

async function createRoom() {
  state.message = null;
  try {
    const res = await fetch('/api/games', { method: 'POST' });
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    Object.assign(state, {
      code: body.code,
      joinUrl: body.joinUrl,
      lobby: null,
      game: null,
      over: null,
    });
    try {
      sessionStorage.setItem(ROOM_KEY, JSON.stringify({ code: body.code, joinUrl: body.joinUrl }));
    } catch {
      // Navigation privée : pas de reprise après rechargement.
    }
    socket.emit(EVENTS.SCREEN_JOIN, { code: body.code });
  } catch {
    state.message = 'Serveur injoignable : lancez « npm run dev » à la racine du dépôt.';
  }
  render();
}

socket.on('connect', () => {
  if (state.code) socket.emit(EVENTS.SCREEN_JOIN, { code: state.code });
});
socket.on(EVENTS.LOBBY_UPDATE, (payload) => {
  state.lobby = payload;
  render();
});
socket.on(EVENTS.GAME_STATE, (payload) => {
  state.game = payload;
  render();
});
socket.on(EVENTS.GAME_TICK, ({ timeLeft }) => {
  if (state.game) state.game.timeLeft = timeLeft;
  const el = document.getElementById('dev-timer');
  if (el) el.textContent = formatTime(timeLeft);
});
socket.on(EVENTS.MODULE_RESULT, ({ result, slot }) => {
  state.message =
    result === 'error'
      ? `Erreur de ${slot} !`
      : result === 'solved'
        ? `${slot} a résolu le module.`
        : null;
  if (result === 'error') {
    root.classList.remove('flash');
    void root.offsetWidth;
    root.classList.add('flash');
  }
  render();
});
socket.on(EVENTS.GAME_OVER, (payload) => {
  state.over = payload;
  render();
});
socket.on(EVENTS.ERROR, ({ code }) => {
  state.message = ERRORS[code] ?? `Erreur : ${code}`;
  if (code === 'GAME_NOT_FOUND') {
    state.code = null;
    try {
      sessionStorage.removeItem(ROOM_KEY);
    } catch {
      // rien à nettoyer
    }
  }
  render();
});

/** @param {number} seconds */
function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Armoire de la pharmacie (stand-in HTML de modules/pharmacy/screen.js, qui sera en Phaser). */
function pharmacyScreen(/** @type {any} */ view, /** @type {string} */ status) {
  return h(
    'div',
    { class: `cabinet ${status}` },
    h('p', { class: 'cabinet-title' }, '藥房 · PHARMACIE'),
    h(
      'div',
      { class: 'shelves' },
      view.bottles.map((/** @type {any} */ b) =>
        h(
          'div',
          { class: 'bottle' },
          h('span', { class: 'cap', style: `background:${CAP_LABELS[b.color]?.css}` }),
          h('span', { class: 'label' }, SYMBOL_LABELS[b.symbol]?.glyph ?? '?'),
          h('span', { class: 'num' }, `N° ${b.index}`),
        ),
      ),
    ),
  );
}

function render() {
  const g = state.game;
  const players = state.lobby?.players ?? g?.players ?? [];
  const joinUrl = state.joinUrl;
  const playing = g && g.status === GAME_STATUS.PLAYING;

  // h() ignore false et null, mais pas replaceChildren : on enveloppe donc dans un div.
  root.replaceChildren(
    h(
      'div',
      { class: 'dev-body' },
      h(
        'header',
        { class: 'dev-head' },
        h('h1', {}, 'Écran de test'),
        h(
          'p',
          { class: 'note' },
          "Provisoire : remplace l'écran commun de Sara et le lobby de Basma en attendant leur version.",
        ),
      ),
      !state.code &&
        h(
          'div',
          { class: 'card' },
          h(
            'button',
            { class: 'btn primary', type: 'button', onclick: createRoom },
            'Créer une salle',
          ),
        ),
      state.code &&
        h(
          'div',
          { class: 'dev-grid' },
          h(
            'section',
            { class: 'card' },
            h('p', { class: 'eyebrow' }, 'Code de salle'),
            h('p', { class: 'room-code' }, state.code),
            h('p', { class: 'note' }, 'Sur les téléphones (même Wi-Fi) :'),
            h('p', { class: 'join-url' }, joinUrl),
            h('img', {
              class: 'qr',
              src: `/api/games/${state.code}/qr`,
              alt: `QR code pour rejoindre la salle ${state.code}`,
            }),
          ),
          h(
            'section',
            { class: 'card' },
            h('p', { class: 'eyebrow' }, `Joueurs (${players.length}/4)`),
            h(
              'ul',
              { class: 'players' },
              players.map((/** @type {any} */ p) =>
                h(
                  'li',
                  { class: p.connected ? '' : 'off' },
                  h('span', { class: 'slot' }, p.slot),
                  p.nickname,
                ),
              ),
            ),
            !g &&
              h(
                'button',
                {
                  class: 'btn primary',
                  type: 'button',
                  disabled: !state.lobby?.canStart,
                  onclick: () => socket.emit(EVENTS.GAME_START, {}),
                },
                state.lobby?.canStart ? 'Lancer la partie' : 'En attente de 2 joueurs',
              ),
            g &&
              h(
                'p',
                { class: 'hud-line' },
                h('span', { id: 'dev-timer', class: 'timer' }, formatTime(g.timeLeft)),
                h('span', {}, `Erreurs : ${g.errors}/${g.maxErrors}`),
              ),
          ),
        ),
      state.message && h('p', { class: 'banner' }, state.message),
      playing &&
        g.modules.map((/** @type {any} */ m) =>
          m.id === 'pharmacy'
            ? pharmacyScreen(m.view, m.status)
            : h('pre', { class: 'raw' }, JSON.stringify(m, null, 2)),
        ),
      state.over &&
        h(
          'section',
          { class: `card over ${state.over.result}` },
          h('h2', {}, state.over.result === 'won' ? 'Mission réussie' : 'Mission échouée'),
          h('p', {}, `Temps : ${formatTime(state.over.time)} · Erreurs : ${state.over.errors}`),
          h(
            'p',
            { class: 'note' },
            '« Rejouer » n’existe pas encore côté serveur : créez une nouvelle salle, les joueurs rejoignent avec le nouveau code.',
          ),
          h(
            'button',
            { class: 'btn primary', type: 'button', onclick: createRoom },
            'Nouvelle salle',
          ),
        ),
    ),
  );
}

render();
