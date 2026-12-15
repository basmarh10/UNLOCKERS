// @ts-check
/**
 * Page téléphone : rejoindre → lobby → partie → fin.
 * Le téléphone ne fait qu'afficher et envoyer des actions : le serveur fait autorité.
 * Contrat : docs/PLAN.md (Contrat d'événements Socket.IO v1).
 */
import {
  DEFAULT_RULES,
  ERROR_CODES,
  EVENTS,
  GAME_STATUS,
  MODULE_STATUS,
  NICKNAME_MAX_LENGTH,
  PAUSE_REASON,
  ROOM_CODE_LENGTH,
  isValidRoomCode,
  normalizeRoomCode,
} from '@unlockers/shared';
import { h } from './dom.js';
import { sfx } from '@unlockers/modules/kit/audio.js';
import { MODULE_EPOCHS, MODULE_NAMES, PHONE_MODULES } from './modules.js';
import { LORE_DETAILS, NARRATION, narrate, stopNarration } from './narration.js';
import { closeInterlude, showEpoch, showNext } from './interlude.js';
import { loadSession, saveSession, socket } from './net.js';

/** Messages lisibles pour les codes d'erreur du serveur. */
const ERROR_TEXT = {
  [ERROR_CODES.GAME_NOT_FOUND]: 'Aucune partie avec ce code.',
  [ERROR_CODES.GAME_FULL]: 'La partie est complète (4 joueurs).',
  [ERROR_CODES.GAME_STARTED]: 'La partie a déjà commencé.',
  [ERROR_CODES.NOT_ENOUGH_PLAYERS]: 'Il faut au moins 2 joueurs.',
  [ERROR_CODES.NOT_FOCUSED]: "Ce module n'est pas celui de l'équipe.",
  [ERROR_CODES.FOCUS_COOLDOWN]: 'Attendez 2 secondes avant de changer de module.',
  [ERROR_CODES.MODULE_LOCKED]: 'Ce module est encore verrouillé.',
  [ERROR_CODES.INVALID_ACTION]: 'Action refusée.',
  [ERROR_CODES.INVALID_PAYLOAD]: 'Données invalides : vérifiez le code et le pseudo.',
};
const END_TEXT = {
  final_solved: 'Tous les modules sont résolus.',
  time_up: 'Le temps est écoulé.',
  too_many_errors: "Trop d'erreurs.",
  not_enough_players: 'Plus assez de joueurs.',
};

/** @typedef {keyof typeof NARRATION} Voice */
/** @typedef {'erreur' | 'derniere-chance' | 'trente-secondes'} AlertVoice */

const EPOCH_TRANSITION_MS = 8000;
const NEXT_TRANSITION_MS = 2500;

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const toastEl = /** @type {HTMLElement} */ (document.getElementById('toast'));

/** Conteneur DOM de chaque module, réutilisé d'un rendu à l'autre. @type {Map<string, HTMLElement>} */
const moduleBoxes = new Map();

const params = new URLSearchParams(location.search);
const saved = loadSession();
const urlCode = normalizeRoomCode(params.get('code') ?? '');

const state = {
  /** @type {'join' | 'lobby' | 'game' | 'end'} */
  page: 'join',
  code: urlCode || saved?.code || '',
  nickname: saved?.nickname ?? '',
  /** @type {string | undefined} */
  playerId: saved && (!urlCode || saved.code === urlCode) ? saved.playerId : undefined,
  /** @type {string | null} */
  slot: null,
  joining: false,
  /** @type {string | null} */
  joinError: null,
  /** @type {import('@unlockers/shared/types.js').LobbyUpdatePayload | null} */
  lobby: null,
  /** @type {any} */
  view: null,
  /** @type {number | null} */
  timeLeft: null,
  errors: 0,
  /** @type {any} */
  over: null,
  /** @type {string | null} */
  pause: null,
};

// ─── Réseau ─────────────────────────────────────────────────────────────────

function join() {
  state.joining = true;
  state.joinError = null;
  socket.emit(EVENTS.PLAYER_JOIN, {
    code: state.code,
    nickname: state.nickname,
    ...(state.playerId ? { playerId: state.playerId } : {}),
  });
  render();
}

// À chaque (re)connexion, on reprend sa place si on en avait une.
socket.on('connect', () => {
  if (state.playerId && state.code && state.nickname) join();
});

socket.on(EVENTS.PLAYER_JOINED, ({ playerId, slot }) => {
  state.joining = false;
  state.playerId = playerId;
  state.slot = slot;
  saveSession({ code: state.code, nickname: state.nickname, playerId });
  if (state.page === 'join') state.page = 'lobby';
  requestWakeLock();
  render();
});

socket.on(EVENTS.LOBBY_UPDATE, (payload) => {
  state.lobby = payload;
  if (state.page === 'lobby') render();
});

const transition = {
  epoch: /** @type {string | null} */ (null),
  focused: /** @type {string | null} */ (null),
  story: false,
  version: 0,
  after: /** @type {Voice | null} */ (null),
  alerts: /** @type {AlertVoice[]} */ ([]),
  puzzleErrors: 0,
  warned: false,
};

function cancelTransition() {
  transition.version += 1;
  closeInterlude();
}

socket.on('disconnect', () => {
  cancelTransition();
  stopNarration();
});

/**
 * Le bouton lance une écoute locale qui peut continuer après la fermeture de l'interlude.
 * @param {(options: import('./interlude.js').InterludeOptions) => Promise<void>} show
 * @param {Voice} key
 * @param {number} completion
 */
function showTransition(show, key, completion) {
  return show({ text: NARRATION[key], completion, replay: (onCaption) => narrate(key, onCaption) });
}

/**
 * Annonce la résolution, puis le saut temporel si l'époque change.
 * @param {string | null} focused
 * @param {boolean} previousSolved
 */
async function announce(focused, previousSolved) {
  if (!focused || focused === transition.focused) return;
  const previous = transition.focused;
  const epoch = MODULE_EPOCHS[focused];
  const newEpoch = epoch && epoch !== transition.epoch;
  const after = /** @type {Voice} */ (`apres-${previous}`);
  cancelTransition();
  const version = transition.version;
  transition.focused = focused;
  if (epoch) transition.epoch = epoch;
  transition.after = transition.story && previousSolved && NARRATION[after] ? after : null;
  transition.alerts = [];
  transition.puzzleErrors = 0;
  transition.warned = false;
  if (state.view?.paused) return;

  if (transition.story && previousSolved) {
    const key = transition.after ?? /** @type {Voice} */ (focused);
    await showTransition(
      (options) => showNext(MODULE_NAMES[focused] ?? focused, options),
      key,
      NEXT_TRANSITION_MS,
    );
  }
  if (newEpoch && version === transition.version) {
    const key = /** @type {Voice} */ (`epoque-${epoch}`);
    const call = {
      agents: (state.lobby?.players ?? []).map((p) => ({ slot: p.slot, name: p.nickname })),
      self: state.slot,
    };
    await showTransition(
      (options) => showEpoch(epoch, { ...options, call }),
      key,
      EPOCH_TRANSITION_MS,
    );
  }
}

socket.on(EVENTS.PLAYER_VIEW, (payload) => {
  state.view = payload;
  if (payload.status === GAME_STATUS.PLAYING) {
    if (state.page !== 'game') {
      stopNarration();
      state.errors = 0;
      state.over = null;
      moduleBoxes.clear(); // nouvelle partie : on repart de conteneurs vides
      transition.epoch = null;
      transition.focused = null;
      transition.story = false;
    }
    state.page = 'game';
    // Garder le mode histoire jusqu'à la fin, même quand le final est déverrouillé.
    const modules = payload.modules ?? [];
    transition.story ||=
      modules.some((/** @type {any} */ m) => m.status === MODULE_STATUS.LOCKED) &&
      modules.filter((/** @type {any} */ m) => m.status === MODULE_STATUS.ACTIVE).length <= 1;
    const previousSolved = modules.some(
      (/** @type {any} */ m) => m.id === transition.focused && m.status === MODULE_STATUS.SOLVED,
    );
    void announce(payload.focusedModuleId ?? null, previousSolved);
  }
  // Le serveur envoie l'état de l'équipe : il fait foi (reconnexion, autre téléphone).
  if (typeof payload.errors === 'number') state.errors = payload.errors;
  if (typeof payload.timeLeft === 'number') state.timeLeft = payload.timeLeft;
  if (payload.paused === false) state.pause = null;
  render();
});

socket.on(EVENTS.GAME_TICK, ({ timeLeft }) => {
  const crossed = state.timeLeft !== null && state.timeLeft >= 30 && timeLeft > 0 && timeLeft < 30;
  state.timeLeft = timeLeft;
  if (
    state.page === 'game' &&
    transition.story &&
    transition.focused &&
    !transition.warned &&
    crossed
  ) {
    transition.warned = true;
    transition.alerts.push('trente-secondes');
    render();
  }
  const el = document.getElementById('timer');
  if (el) {
    el.textContent = formatTime(timeLeft);
    el.classList.toggle('urgent', timeLeft <= 30);
  }
});

socket.on(EVENTS.MODULE_RESULT, ({ moduleId, result }) => {
  if (result === 'error') {
    state.errors += 1;
    if (state.page === 'game' && transition.story && moduleId === transition.focused) {
      transition.puzzleErrors += 1;
      if (transition.puzzleErrors === 1) transition.alerts.push('erreur');
      if (transition.puzzleErrors === 2) transition.alerts.push('derniere-chance');
    }
    vibrate([120, 60, 120]);
    sfx.error();
    toast('Erreur : instabilité temporelle', 'bad');
    app.classList.remove('shake');
    void app.offsetWidth;
    app.classList.add('shake');
  } else if (result === 'solved') {
    vibrate(80);
    sfx.success();
    toast('Module résolu', 'good');
  }
});

socket.on(EVENTS.GAME_PAUSED, ({ reason, slot }) => {
  cancelTransition(); // Le bandeau de pause doit rester visible.
  state.pause =
    reason === PAUSE_REASON.MANUAL
      ? "Partie en pause. Elle reprendra depuis l'écran commun."
      : `${slot} est déconnecté. Partie en pause.`;
  render();
});
socket.on(EVENTS.GAME_RESUMED, () => {
  state.pause = null;
  render();
});

socket.on(EVENTS.GAME_OVER, (payload) => {
  cancelTransition();
  stopNarration();
  state.over = payload;
  state.page = 'end';
  vibrate(payload.result === 'won' ? [60, 40, 60, 40, 200] : 400);
  render();
});

/**
 * Erreurs qui veulent vraiment dire « ta place n'existe plus » pendant une (re)connexion.
 * Les autres (ex. INVALID_ACTION d'une action tapée pendant la coupure, renvoyée par
 * socket.io avant player:join) ne doivent pas effacer la session (bug signalé par Basma).
 */
const JOIN_FATAL = new Set(['GAME_NOT_FOUND', 'GAME_STARTED', 'GAME_FULL', 'INVALID_PAYLOAD']);

socket.on(EVENTS.ERROR, ({ code }) => {
  const text = ERROR_TEXT[code] ?? 'Erreur inconnue.';
  if (state.joining && !JOIN_FATAL.has(code)) return;
  if (state.joining) {
    state.joining = false;
    // Reconnexion impossible (partie disparue, serveur redémarré) : on repart de zéro.
    state.playerId = undefined;
    saveSession(null);
    state.page = 'join';
    state.joinError = text;
    render();
  } else {
    toast(text, 'bad');
  }
});

// ─── Outils navigateur ──────────────────────────────────────────────────────

/** @param {number | number[]} pattern */
function vibrate(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Pas de vibration (iPhone, navigateur de bureau) : rien à faire.
  }
}

/** Empêche la mise en veille pendant la partie (si le navigateur le permet). */
async function requestWakeLock() {
  try {
    // @ts-ignore API récente, absente des types de base
    await navigator.wakeLock?.request('screen');
  } catch {
    // Refusé (batterie faible, onglet caché) : on continue sans.
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.page === 'game') requestWakeLock();
});

let toastTimer = 0;
/**
 * @param {string} text
 * @param {'good' | 'bad'} [tone]
 */
function toast(text, tone) {
  toastEl.textContent = text;
  toastEl.className = `toast show ${tone ?? ''}`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.className = 'toast'), 2200);
}

/** @param {number | null} seconds */
function formatTime(seconds) {
  if (seconds === null) return '--:--';
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

// ─── Pages ──────────────────────────────────────────────────────────────────

function joinPage() {
  const codeInput = /** @type {HTMLInputElement} */ (
    h('input', {
      id: 'code',
      class: 'input code',
      value: state.code,
      maxlength: ROOM_CODE_LENGTH,
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false',
      placeholder: 'K7QF',
      required: true,
    })
  );
  const nickInput = /** @type {HTMLInputElement} */ (
    h('input', {
      id: 'nickname',
      class: 'input',
      value: state.nickname,
      maxlength: NICKNAME_MAX_LENGTH,
      autocomplete: 'nickname',
      placeholder: 'Votre pseudo',
      required: true,
    })
  );
  const onSubmit = (/** @type {Event} */ event) => {
    event.preventDefault();
    const code = normalizeRoomCode(codeInput.value);
    const nickname = nickInput.value.trim();
    if (!isValidRoomCode(code)) {
      state.joinError = `Le code fait ${ROOM_CODE_LENGTH} caractères (lettres et chiffres).`;
      return render();
    }
    if (!nickname) {
      state.joinError = 'Choisissez un pseudo.';
      return render();
    }
    state.code = code;
    state.nickname = nickname;
    state.playerId = undefined;
    join();
  };
  return h(
    'section',
    { class: 'page' },
    h('header', { class: 'brand' }, h('h1', {}, 'UNLOCKERS'), h('p', {}, 'Agence des Lignes')),
    h(
      'form',
      { class: 'card form', onsubmit: onSubmit },
      h('label', { for: 'code' }, 'Code de salle'),
      codeInput,
      h('label', { for: 'nickname' }, 'Pseudo'),
      nickInput,
      state.joinError && h('p', { class: 'error', role: 'alert' }, state.joinError),
      h(
        'button',
        { class: 'btn primary', type: 'submit', disabled: state.joining },
        state.joining ? 'Connexion…' : 'Rejoindre',
      ),
    ),
    h('p', { class: 'note' }, "Le code s'affiche sur l'écran commun, ou scannez le QR code."),
  );
}

function lobbyPage() {
  const players = state.lobby?.players ?? [];
  return h(
    'section',
    { class: 'page' },
    h(
      'header',
      { class: 'brand small' },
      h('h1', {}, 'UNLOCKERS'),
      h('p', {}, `Salle ${state.code}`),
    ),
    h(
      'div',
      { class: 'card' },
      h('p', { class: 'eyebrow' }, 'Vous êtes'),
      h('p', { class: 'me' }, h('span', { class: 'slot' }, state.slot ?? '…'), state.nickname),
    ),
    h(
      'div',
      { class: 'card' },
      h('p', { class: 'eyebrow' }, `Agents dans la salle (${players.length}/4)`),
      h(
        'ul',
        { class: 'players' },
        players.map((p) =>
          h(
            'li',
            { class: p.connected ? '' : 'off' },
            h('span', { class: 'slot' }, p.slot),
            p.nickname,
            !p.connected && h('em', {}, ' (déconnecté)'),
          ),
        ),
      ),
    ),
    h(
      'p',
      { class: 'note center' },
      state.lobby?.canStart
        ? "Prêts. La partie se lance depuis l'écran commun."
        : "En attente d'au moins 2 joueurs.",
    ),
    h(
      'div',
      { class: 'card lore' },
      h('p', { class: 'eyebrow' }, 'Briefing'),
      h('p', {}, 'L’Agence des Lignes et ses agents, les Unlockers.'),
      h(
        'button',
        { type: 'button', class: 'btn', onclick: () => narrate('agence') },
        '🔊 Écouter le briefing',
      ),
      h(
        'details',
        {},
        h('summary', {}, 'En savoir plus sur le lore'),
        LORE_DETAILS.map((p) => h('p', {}, p)),
      ),
    ),
  );
}

/** @param {Voice} key @param {string} label */
function voiceMessage(key, label) {
  return h(
    'div',
    {},
    h('p', {}, NARRATION[key]),
    h('button', { type: 'button', class: 'link-btn', onclick: () => narrate(key) }, `🔊 ${label}`),
  );
}

function gamePage() {
  const payload = state.view;
  const narrating = payload?.narrating === true;
  const focused = payload?.focusedModuleId ?? null;
  const story = transition.story;
  const epoch =
    (story ? transition.epoch : focused && MODULE_EPOCHS[focused]) ||
    ((payload?.modules ?? []).map((/** @type {any} */ m) => MODULE_EPOCHS[m.id]).find(Boolean) ??
      null);
  const epochKey = /** @type {Voice} */ (`epoque-${epoch}`);
  const maxErrors = payload?.maxErrors ?? DEFAULT_RULES.maxErrors;
  const lamps = Array.from({ length: maxErrors }, (_, i) =>
    h('i', { class: i < state.errors ? 'on' : '' }),
  );
  // Le module garde son conteneur pour mettre à jour son DOM à chaque rendu.
  const key = focused ?? '_none';
  let container = moduleBoxes.get(key);
  if (!container) {
    container = h('div', { class: 'module' });
    moduleBoxes.set(key, container);
  }
  container.inert = narrating;
  const renderer = focused ? PHONE_MODULES[focused] : null;
  if (renderer && payload.view) {
    renderer.render(container, payload.view, (action) => {
      // Pendant une coupure, on n'empile pas d'actions : socket.io les renverrait avant
      // la reconnexion, et le serveur les refuserait.
      if (!socket.connected) {
        toast('Connexion perdue, reconnexion en cours…', 'bad');
        return;
      }
      socket.emit(EVENTS.MODULE_ACTION, { moduleId: focused, action });
    });
  } else if (focused) {
    container.replaceChildren(h('pre', { class: 'raw' }, JSON.stringify(payload.view, null, 2)));
  } else {
    container.replaceChildren(h('p', { class: 'note' }, 'Aucun module actif.'));
  }

  const modules = payload?.modules ?? [];
  const solvedCount = modules.filter(
    (/** @type {any} */ m) => m.status === MODULE_STATUS.SOLVED,
  ).length;
  return h(
    'section',
    { class: 'page game' },
    h(
      'header',
      { class: 'hud' },
      h('span', { class: 'me' }, h('span', { class: 'slot' }, state.slot ?? ''), state.nickname),
      h(
        'span',
        {
          id: 'timer',
          class: `timer ${state.timeLeft !== null && state.timeLeft <= 30 ? 'urgent' : ''}`,
        },
        formatTime(state.timeLeft),
      ),
      h('span', { class: 'lamps', 'aria-label': `${state.errors} erreur(s)` }, lamps),
    ),
    state.pause && h('p', { class: 'banner' }, state.pause),
    narrating &&
      h('p', { class: 'banner' }, "Kleïs parle : écoutez l'écran commun. Le chrono est gelé."),
    story &&
      h(
        'p',
        { class: 'note story-progress' },
        `Énigme ${Math.min(modules.length, solvedCount + 1)} sur ${modules.length}`,
      ),
    !story &&
      modules.length > 1 &&
      h(
        'nav',
        { class: 'tabs', 'aria-label': 'Modules' },
        modules.map((/** @type {any} */ m) =>
          h(
            'button',
            {
              type: 'button',
              class: 'tab',
              'aria-pressed': String(m.id === focused),
              disabled: narrating || m.status !== MODULE_STATUS.ACTIVE,
              onclick: () => socket.emit(EVENTS.MODULE_FOCUS, { moduleId: m.id }),
            },
            MODULE_NAMES[m.id] ?? m.id,
            m.status === MODULE_STATUS.SOLVED ? ' ✓' : '',
          ),
        ),
      ),
    h(
      'div',
      { class: 'module-head' },
      h('h2', { class: 'module-title' }, focused ? (MODULE_NAMES[focused] ?? focused) : ''),
      focused &&
        focused in NARRATION &&
        h(
          'button',
          {
            type: 'button',
            class: 'icon-btn',
            'aria-label': 'Écouter le briefing de l’énigme',
            onclick: () => narrate(/** @type {any} */ (focused)),
          },
          '🔊',
        ),
    ),
    !story &&
      NARRATION[epochKey] &&
      h(
        'button',
        {
          type: 'button',
          class: 'link-btn',
          onclick: () => narrate(epochKey),
        },
        '🔊 Briefing de l’époque',
      ),
    container,
    story &&
      (NARRATION[epochKey] || transition.after || transition.alerts.length > 0) &&
      h(
        'div',
        { class: 'card lore' },
        h(
          'details',
          {
            id: 'relay-messages',
            open: document.getElementById('relay-messages')?.hasAttribute('open'),
          },
          h('summary', {}, 'Messages de Kleïs'),
          transition.after && voiceMessage(transition.after, 'Après la dernière énigme'),
          NARRATION[epochKey] && voiceMessage(epochKey, 'Briefing de l’époque'),
          transition.alerts.map((key) => voiceMessage(key, 'Réécouter l’alerte')),
        ),
      ),
  );
}

function endPage() {
  const over = state.over;
  const won = over?.result === 'won';
  return h(
    'section',
    { class: `page end ${won ? 'won' : 'lost'}` },
    h('h1', {}, won ? 'Mission réussie' : 'Mission échouée'),
    h('p', {}, END_TEXT[over?.reason] ?? ''),
    h(
      'p',
      { class: 'note' },
      `Temps joué : ${formatTime(over?.time ?? 0)} · Erreurs : ${over?.errors ?? state.errors}`,
    ),
    h('p', { class: 'note' }, "Regardez l'écran commun pour la suite."),
    voiceMessage(won ? 'victoire' : 'defaite', 'Réécouter Kleïs'),
  );
}

function render() {
  const epoch = state.page === 'game' && MODULE_EPOCHS[state.view?.focusedModuleId];
  if (epoch) document.documentElement.dataset.epoch = epoch;
  else delete document.documentElement.dataset.epoch;
  const pages = { join: joinPage, lobby: lobbyPage, game: gamePage, end: endPage };
  const scroll = window.scrollY;
  app.replaceChildren(pages[state.page]());
  if (state.page === 'game') window.scrollTo(0, scroll);
}

render();
