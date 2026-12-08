// @ts-check
import { EVENTS, GAME_STATUS } from '@unlockers/shared';
import {
  LOBBY_SCENE_KEY,
  GAME_SCENE_KEY,
  END_SCENE_KEY,
  CONNECTING_SCENE_KEY,
} from './scenes/index.js';
import { HOLD_MS } from './scenes/endSequence.js';
import { playLaunch, stopEndJingle } from './audio.js';

/**
 * Bascule entre les scènes selon les événements du serveur (mock ou vrai).
 *
 * Ce routeur ne décide que de la scène active : une fois une scène démarrée, elle lit
 * elle-même le socket partagé pour ses mises à jour en direct (ce n'est pas au routeur
 * de republier chaque `game:state`).
 *
 * Règles (voir docs/PLAN.md et `server/src/realtime/handlers.js`) :
 * - la scène Fin ne s'ouvre que sur `game:over`, jamais sur un statut ;
 * - un `lobby:update` pendant une partie (ex. déconnexion d'un joueur) ne fait pas
 *   quitter la scène Jeu : elle gère elle-même l'affichage via `game:state` ;
 * - un `lobby:update` après la fin ne fait pas non plus quitter la scène Fin, SAUF si
 *   c'est elle qui a demandé `game:restart` (clic sur « Rejouer ») — sinon une simple
 *   déconnexion après la partie renverrait l'écran au lobby par erreur ;
 * - après « Rejouer », qu'on reçoive un `lobby:update` (mock) ou directement un
 *   `game:state` "playing" (vrai serveur, plus tard), le routeur réagit pareil.
 *
 * @param {import('phaser').Game} game
 * @param {import('socket.io-client').Socket} socket
 * @param {import('./room.js').ScreenRoom} [room] salle suivie (code, lien) pour la scène Lobby
 */
export function createSceneRouter(game, socket, room) {
  /** Scène actuellement affichée. */
  let activeKey = CONNECTING_SCENE_KEY;
  /** Dernier `game:state` reçu : fournit `maxErrors`/`players` à la scène Fin. */
  let lastGameState = null;
  /** Vrai entre un `game:state` "playing" et le `game:over` qui suit. */
  let gameInProgress = false;
  /** Vrai seulement si la scène Fin a elle-même émis `game:restart`. */
  let restartRequested = false;

  /** @param {string} key @param {unknown} [data] */
  const goTo = (key, data) => {
    if (activeKey === key) return;
    game.scene.stop(activeKey);
    game.scene.start(key, data);
    activeKey = key;
  };

  socket.on(EVENTS.LOBBY_UPDATE, (payload) => {
    if (gameInProgress) return; // partie en cours : géré par la scène Jeu, pas par le routeur
    if (activeKey === END_SCENE_KEY && !restartRequested) return; // déconnexion après la fin, pas un Rejouer
    restartRequested = false;
    goTo(LOBBY_SCENE_KEY, { ...payload, socket, room });
  });

  socket.on(EVENTS.GAME_STATE, (state) => {
    lastGameState = state;
    if (state.status !== GAME_STATUS.PLAYING) return;
    // Lobby -> Jeu (premier lancement) ou Fin -> Jeu (après « Rejouer », vrai serveur : pas de
    // lobby entre les deux) sont de vrais lancements ; Connexion -> Jeu (page rechargée en
    // pleine partie) n'en est pas un.
    if (activeKey === LOBBY_SCENE_KEY || activeKey === END_SCENE_KEY) playLaunch();
    gameInProgress = true;
    restartRequested = false;
    goTo(GAME_SCENE_KEY, { state, socket });
  });

  socket.on(EVENTS.GAME_OVER, (over) => {
    // Le socket passé à la scène Fin note les `game:restart` qu'elle envoie : c'est ce qui
    // permet au routeur de distinguer un vrai clic sur « Rejouer » d'une simple déconnexion.
    const endSocket = {
      emit(event, data) {
        if (event === EVENTS.GAME_RESTART) {
          restartRequested = true;
          stopEndJingle(); // « Rejouer » avant la fin du jingle : coupure nette
        }
        socket.emit(event, data);
      },
    };
    // La scène Jeu reste affichée le temps de jouer l'explosion/la victoire (endSequence.js) :
    // gameInProgress ne repasse à faux qu'au moment du vrai changement de scène, sinon une
    // déconnexion de téléphone pendant ce délai ferait sauter au lobby avant la scène Fin.
    const hold = HOLD_MS[over.result] ?? HOLD_MS.lost;
    setTimeout(() => {
      gameInProgress = false;
      goTo(END_SCENE_KEY, {
        over,
        maxErrors: lastGameState?.maxErrors,
        players: lastGameState?.players,
        socket: endSocket,
      });
    }, hold);
  });

  // Lecture seule, pour connectionBanner.js : quelle scène est affichée en ce moment.
  return { getActiveKey: () => activeKey };
}
