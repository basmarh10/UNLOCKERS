// @ts-check
/**
 * ÉCRAN DE TEST. Livré dans le build en attendant l'écran de Sara : le serveur le sert à `/`.
 *
 * Il remplace provisoirement l'écran commun (Sara) et le lobby (Basma), qui n'existent
 * pas encore, pour jouer avec de vrais téléphones sur le vrai serveur : créer une salle,
 * voir les joueurs, lancer la partie, afficher les modules en Phaser (leur screen.js).
 * Il parle le contrat v1 comme un vrai écran (`screen:join`, `game:start`, `game:state`).
 * À supprimer quand la coquille Phaser et la scène Lobby seront livrées.
 */
import { EVENTS } from '@unlockers/shared';
import { h } from './dom.js';
import { mountStage, resetStage, showOver, showResult, showState, showTime } from './dev-stage.js';
import { socket } from './net.js';

const root = /** @type {HTMLElement} */ (document.getElementById('dev'));
const stageEl = /** @type {HTMLElement} */ (document.getElementById('stage'));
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

/**
 * Adresse à taper à la main : sans `https://` ni `?code=…` (le code est affiché à part).
 * @param {string} url
 */
function shortJoinUrl(url) {
  return url.replace(/^https?:\/\//, '').replace(/[?#].*$/, '');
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
    resetStage();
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
  showState(payload);
  render();
});
socket.on(EVENTS.GAME_TICK, ({ timeLeft }) => showTime(timeLeft));
socket.on(EVENTS.MODULE_RESULT, (payload) => {
  const { result, slot } = payload;
  showResult(payload);
  state.message =
    result === 'error'
      ? `Erreur de ${slot} !`
      : result === 'solved'
        ? `${slot} a résolu le module.`
        : null;
  render();
});
socket.on(EVENTS.GAME_OVER, (payload) => {
  state.over = payload;
  showOver(payload);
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

function render() {
  const g = state.game;
  const players = state.lobby?.players ?? g?.players ?? [];
  stageEl.hidden = !g;
  if (g) mountStage(stageEl);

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
          "Provisoire : remplace l'écran commun de Sara et le lobby de Basma en attendant leur version. Le serveur, lui, est le vrai.",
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
      state.message && h('p', { class: 'banner' }, state.message),
      state.code &&
        h(
          'div',
          { class: 'dev-grid' },
          h(
            'section',
            { class: 'card' },
            h('p', { class: 'eyebrow' }, 'Code de salle'),
            h('p', { class: 'room-code' }, state.code),
            h('p', { class: 'note' }, 'Scannez le QR code avec le téléphone :'),
            h('img', {
              class: 'qr',
              src: `/api/games/${state.code}/qr`,
              alt: `QR code pour rejoindre la salle ${state.code}`,
            }),
            // Sans caméra, façon jackbox.tv : une adresse courte, puis le code à taper
            h('p', { class: 'note' }, 'Pas de caméra ? Allez sur'),
            h('p', { class: 'join-url' }, shortJoinUrl(state.joinUrl)),
            h('p', { class: 'note' }, `et entrez le code ${state.code}`),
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
            state.over &&
              h(
                'p',
                { class: 'note' },
                '« Rejouer » n’existe pas encore côté serveur : créez une nouvelle salle, les joueurs rejoignent avec le nouveau code.',
              ),
            state.over &&
              h(
                'button',
                { class: 'btn primary', type: 'button', onclick: createRoom },
                'Nouvelle salle',
              ),
          ),
        ),
    ),
  );
}

render();
