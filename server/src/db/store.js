// @ts-check
/**
 * Interface de sauvegarde utilisée par le serveur. Le jeu tourne en mémoire ;
 * le store écrit en base aux moments clés (création, joueur, lancement, module résolu,
 * erreur, fin), jamais à chaque seconde.
 *
 * `nullStore` ne sauvegarde rien : utilisé par défaut (tests, mock).
 */

/** Types d'événements écrits dans `game_events` (historique d'une partie). */
export const GAME_EVENT = Object.freeze({
  CREATED: 'game_created',
  PLAYER_JOINED: 'player_joined',
  PLAYER_RECONNECTED: 'player_reconnected',
  PLAYER_DISCONNECTED: 'player_disconnected',
  /** Joueur pas revenu dans les 60 s : retiré, ses infos redistribuées. */
  PLAYER_DROPPED: 'player_dropped',
  PAUSED: 'game_paused',
  RESUMED: 'game_resumed',
  /** « Rejouer » : `payload.previous` = résultat de la manche précédente. */
  RESTARTED: 'game_restarted',
  STARTED: 'game_started',
  MODULE_ERROR: 'module_error',
  MODULE_SOLVED: 'module_solved',
  OVER: 'game_over',
});

/** @typedef {typeof GAME_EVENT[keyof typeof GAME_EVENT]} GameEventType */

/**
 * @typedef {object} GameStore
 * @property {(room: import('../rooms/Room.js').Room) => void} saveGame
 *   Partie : statut, et une fois lancée graine, erreurs, résultat, dates.
 * @property {(room: import('../rooms/Room.js').Room, player: import('../rooms/Room.js').Player) => void} savePlayer
 * @property {(room: import('../rooms/Room.js').Room) => void} saveModules
 *   Remplace l'état sauvegardé des modules de la partie en cours.
 * @property {(room: import('../rooms/Room.js').Room, type: GameEventType, payload?: unknown) => void} logEvent
 *   Ajoute une ligne à l'historique.
 */

/** @type {GameStore} */
export const nullStore = {
  saveGame() {},
  savePlayer() {},
  saveModules() {},
  logEvent() {},
};

/** @type {ReadonlyArray<keyof GameStore>} */
const METHODS = ['saveGame', 'savePlayer', 'saveModules', 'logEvent'];

/**
 * Enveloppe un store pour qu'une erreur de base de données ne fasse jamais planter une partie.
 * Les méthodes absentes deviennent des fonctions vides.
 *
 * J'ai préféré envelopper le store une fois ici plutôt que de mettre des try/catch partout
 * dans `handlers.js` : on ne peut pas en oublier un. Attention : ce try/catch ne protège que
 * parce que better-sqlite3 est synchrone. Avec un driver asynchrone, une promesse rejetée
 * passerait à travers sans être attrapée.
 * @param {Partial<GameStore>} store
 * @returns {GameStore}
 */
export function safeStore(store) {
  /** @param {keyof GameStore} name */
  const wrap =
    (name) =>
    (/** @type {any[]} */ ...args) => {
      try {
        /** @type {any} */ (store[name])?.(...args);
      } catch (err) {
        console.error(`[db] ${name} a échoué :`, err);
      }
    };
  return /** @type {GameStore} */ (Object.fromEntries(METHODS.map((name) => [name, wrap(name)])));
}
