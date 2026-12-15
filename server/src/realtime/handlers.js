// @ts-check
/**
 * Gestion des événements Socket.IO (contrat v1, `@unlockers/shared/events.js`).
 *
 * S1 : écran qui s'abonne à une salle, téléphones qui rejoignent / se reconnectent, lobby.
 * S2 : lancement de la partie, focus partagé, actions sur les modules, chrono, fin de partie.
 * S4 : pause sur déconnexion (60 s), reconnexion, redistribution, « Rejouer ».
 *
 * Rooms Socket.IO :
 * - `<code>` : toute la salle (écran + téléphones) → lobby:update, module:result, game:tick, game:over ;
 * - `<code>:screen` : les écrans seulement → game:state (contient les vues écran de tous les modules).
 * Chaque téléphone reçoit son propre `player:view`, envoyé socket par socket.
 */
import {
  ACTION_RESULT,
  DEFAULT_RULES,
  ERROR_CODES,
  EVENTS,
  GAME_STATUS,
  MIN_PLAYERS,
  PAUSE_REASON,
} from '@unlockers/shared';
import { GAME_EVENT } from '../db/store.js';
import { errorPayload } from '../errors.js';
import { Game } from '../game/Game.js';
import {
  moduleActionSchema,
  moduleFocusSchema,
  narrationSchema,
  playerJoinSchema,
  screenJoinSchema,
} from './schemas.js';

/**
 * Données attachées à chaque socket.
 * @typedef {object} SocketData
 * @property {'screen' | 'phone'} [role]
 * @property {string} [code]
 * @property {string} [playerId]
 */

/** @typedef {import('../rooms/Room.js').Room} Room */

/** Nom de la room Socket.IO qui ne contient que les écrans d'une salle. */
const screenRoom = (/** @type {string} */ code) => `${code}:screen`;

/**
 * Branche les gestionnaires d'événements sur le serveur Socket.IO.
 * @param {import('socket.io').Server} io
 * @param {object} deps
 * @param {import('../rooms/RoomManager.js').RoomManager} deps.rooms
 * @param {import('../db/store.js').GameStore} deps.store
 * @param {readonly import('../game/moduleLoader.js').ModuleEntry[]} deps.registry
 * @param {import('../game/Game.js').GameRules} deps.rules
 * @param {number} deps.tickMs
 * @param {number} deps.roomIdleMs délai sans aucune connexion avant de supprimer une salle
 * @param {number} deps.roomSweepMs intervalle entre deux vérifications des salles vides
 * @returns {{ dispose: () => void }}
 */
export function registerHandlers(
  io,
  { rooms, store, registry, rules, tickMs, roomIdleMs, roomSweepMs },
) {
  /** Chronos en cours : code de salle → intervalle. */
  const timers = new Map();
  /** Attentes de reconnexion : `<code>:<slot>` → minuteur de 60 s. */
  const graceTimers = new Map();
  const graceMs = rules.reconnectGraceMs ?? DEFAULT_RULES.reconnectGraceMs;
  const graceKey = (/** @type {string} */ code, /** @type {string} */ slot) => `${code}:${slot}`;

  const clearGrace = (/** @type {string} */ code, /** @type {string} */ slot) => {
    clearTimeout(graceTimers.get(graceKey(code, slot)));
    graceTimers.delete(graceKey(code, slot));
  };

  /** Annule toutes les attentes de reconnexion d'une salle (fin de partie, Rejouer). */
  const clearRoomGrace = (/** @type {string} */ code) => {
    for (const key of [...graceTimers.keys()]) {
      if (key.startsWith(`${code}:`)) {
        clearTimeout(graceTimers.get(key));
        graceTimers.delete(key);
      }
    }
  };

  /**
   * Un autre socket est-il encore connecté pour ce joueur ? (Le téléphone s'est reconnecté
   * sur un nouveau socket avant que le serveur ne remarque la coupure de l'ancien.)
   * Sur mobile, c'est le cas le plus fréquent : quand le réseau coupe sans prévenir, le
   * serveur ne s'en aperçoit qu'au ping raté (jusqu'à ~45 s avec les réglages par défaut de
   * Socket.IO), souvent bien après le retour du téléphone.
   * @param {string} code
   * @param {string} playerId
   * @param {string} exceptSocketId
   */
  const hasOtherSocket = (code, playerId, exceptSocketId) => {
    for (const id of io.sockets.adapter.rooms.get(code) ?? []) {
      if (id === exceptSocketId) continue;
      const other = io.sockets.sockets.get(id);
      if (other?.data.role === 'phone' && other.data.playerId === playerId) return true;
    }
    return false;
  };

  /** Diffuse le lobby à toute la salle (écran + téléphones). */
  const broadcastLobby = (/** @type {Room} */ room) =>
    io.to(room.code).emit(EVENTS.LOBBY_UPDATE, room.toLobbyUpdate());

  /**
   * Envoie à un téléphone sa vue (s'il occupe une place dans la partie en cours).
   * @param {import('socket.io').Socket} socket
   * @param {Room} room
   */
  const sendPlayerView = (socket, room) => {
    const data = /** @type {SocketData} */ (socket.data);
    const player = data.playerId ? room.getPlayer(data.playerId) : undefined;
    if (!room.game || !player) return;
    socket.emit(EVENTS.PLAYER_VIEW, room.game.playerView(player.slot));
  };

  /** Envoie l'état complet : game:state aux écrans, player:view à chaque téléphone. */
  const broadcastGame = (/** @type {Room} */ room) => {
    if (!room.game) return;
    io.to(screenRoom(room.code)).emit(EVENTS.GAME_STATE, room.game.gameState());
    const socketIds = io.sockets.adapter.rooms.get(room.code) ?? new Set();
    for (const id of socketIds) {
      const socket = io.sockets.sockets.get(id);
      if (socket?.data.role === 'phone') sendPlayerView(socket, room);
    }
  };

  const stopTimer = (/** @type {string} */ code) => {
    clearInterval(timers.get(code));
    timers.delete(code);
  };

  /** Fin de partie : arrête le chrono, annonce le résultat, sauvegarde. */
  const endGame = (/** @type {Room} */ room) => {
    stopTimer(room.code);
    clearRoomGrace(room.code);
    if (!room.game?.over) return;
    io.to(room.code).emit(EVENTS.GAME_OVER, room.game.over);
    broadcastGame(room);
    store.saveGame(room);
    store.saveModules(room);
    store.logEvent(room, GAME_EVENT.OVER, room.game.over);
  };

  /**
   * Démarre le chrono de la salle : game:tick chaque seconde, game:over à 0.
   *
   * Un `setInterval` par salle, mais c'est `Game.tick()` qui décide de tout ; ici je ne fais
   * que diffuser. J'arrête d'abord l'ancien chrono : sans ça, « Rejouer » empilerait deux
   * intervalles et le temps filerait deux fois plus vite.
   * Pendant une pause, je laisse l'intervalle tourner à vide plutôt que de l'arrêter : c'est
   * plus simple que de le relancer au bon moment, et on ne risque pas d'en oublier un.
   * `tickMs` n'est différent de 1000 que dans les tests (partie de 5 min jouée en quelques ms).
   */
  const startTimer = (/** @type {Room} */ room) => {
    stopTimer(room.code);
    const timer = setInterval(() => {
      const game = room.game;
      if (!game) return stopTimer(room.code);
      const wasNarrating = game.isNarrating;
      const ended = game.tick();
      if (game.isNarrating) return;
      if (!game.isPaused) io.to(room.code).emit(EVENTS.GAME_TICK, { timeLeft: game.timeLeft });
      // Résultats du chrono d'un module (ex. collision avec un drone).
      // Un `ok` (compte à rebours qui avance) ne passe que par game:state / player:view :
      // pas de module:result, sinon animations et vibrations à chaque seconde.
      for (const { moduleId, result } of game.tickResults) {
        if (result === ACTION_RESULT.OK) continue;
        io.to(room.code).emit(EVENTS.MODULE_RESULT, { moduleId, slot: null, result });
        store.logEvent(
          room,
          result === ACTION_RESULT.SOLVED ? GAME_EVENT.MODULE_SOLVED : GAME_EVENT.MODULE_ERROR,
          { moduleId, slot: null, errors: game.errors },
        );
      }
      if (ended) endGame(room);
      else if (game.tickResults.length > 0) {
        store.saveGame(room);
        store.saveModules(room);
        broadcastGame(room);
      } else if (wasNarrating) broadcastGame(room);
    }, tickMs);
    timers.set(room.code, timer);
  };

  /**
   * Lance une nouvelle partie dans la salle (« Lancer » ou « Rejouer »).
   * @param {Room} room
   * @returns {import('@unlockers/shared/types.js').ErrorCode | null} code d'erreur, ou null si lancée
   */
  const launchGame = (room) => {
    const game = new Game(room, { registry, rules });
    const started = game.start();
    if (!started.ok) return started.code;

    room.game = game;
    store.saveGame(room);
    store.saveModules(room);
    store.logEvent(room, GAME_EVENT.STARTED, {
      seed: game.seed,
      slots: game.slots,
      modules: game.modules.map((m) => m.id),
    });
    broadcastLobby(room); // canStart repasse à false
    broadcastGame(room);
    startTimer(room);
    return null;
  };

  /** La partie repart après une pause : prévient tout le monde et renvoie l'état complet. */
  const resumeGame = (/** @type {Room} */ room) => {
    const game = room.game;
    if (!game) return;
    const payload = { redistributed: game.redistributedInPause };
    io.to(room.code).emit(EVENTS.GAME_RESUMED, payload);
    store.logEvent(room, GAME_EVENT.RESUMED, payload);
    broadcastGame(room);
  };

  /**
   * 60 s sans retour : le joueur est retiré, la partie continue sans lui (infos
   * redistribuées) ou s'arrête s'il reste moins de 2 joueurs.
   * @param {Room} room
   * @param {string} playerId
   */
  const dropPlayer = (room, playerId) => {
    const player = room.getPlayer(playerId);
    const game = room.game;
    if (!player || player.connected || !game) return;
    clearGrace(room.code, player.slot);
    room.remove(playerId);
    store.savePlayer(room, player);
    store.logEvent(room, GAME_EVENT.PLAYER_DROPPED, { slot: player.slot });

    const { resumed } = game.dropSlot(player.slot);
    broadcastLobby(room);
    if (game.over) return endGame(room);
    if (resumed) resumeGame(room);
    else broadcastGame(room);
  };

  /**
   * Déconnexion d'un joueur en pleine partie : pause et attente de 60 s.
   * @param {Room} room
   * @param {import('../rooms/Room.js').Player} player
   */
  const pauseForPlayer = (room, player) => {
    const game = room.game;
    const resumeDeadline = game?.pause(player.slot);
    if (!game || !resumeDeadline) return;
    const payload = {
      reason: PAUSE_REASON.PLAYER_DISCONNECTED,
      slot: player.slot,
      resumeDeadline,
    };
    io.to(room.code).emit(EVENTS.GAME_PAUSED, payload);
    store.logEvent(room, GAME_EVENT.PAUSED, payload);
    clearGrace(room.code, player.slot);
    graceTimers.set(
      graceKey(room.code, player.slot),
      setTimeout(() => dropPlayer(room, player.playerId), graceMs),
    );
  };

  /**
   * Le joueur `playerId` n'a plus de connexion dans la salle `code` : son socket s'est fermé,
   * ou il est parti rejoindre une autre salle avec le même socket. Dans les deux cas, c'est
   * une déconnexion : place libérée en lobby, pause de 60 s en partie.
   * @param {string} code
   * @param {string} playerId
   * @param {string} socketId socket qui s'en va (ignoré par `hasOtherSocket`)
   */
  const releasePlayer = (code, playerId, socketId) => {
    const room = rooms.get(code);
    if (!room) return;
    // Déjà revenu sur un autre socket : l'ancien qui se ferme ne compte pas
    if (hasOtherSocket(room.code, playerId, socketId)) return;
    const player = room.disconnect(playerId);
    if (!player) return;
    store.savePlayer(room, player);
    store.logEvent(room, GAME_EVENT.PLAYER_DISCONNECTED, { slot: player.slot });
    broadcastLobby(room);
    // En partie : pause et attente de 60 s ; l'écran affiche « P2 déconnecté… »
    if (room.status === GAME_STATUS.PLAYING) pauseForPlayer(room, player);
    if (room.game) broadcastGame(room);
  };

  /** Salles sans aucun socket : code → depuis quand (ms). */
  const emptySince = new Map();

  /**
   * Supprime les salles où plus personne n'est connecté depuis `roomIdleMs`.
   *
   * Revue du 08/12 : chaque chargement de l'écran crée une salle (POST /api/games) et rien ne
   * les supprimait, donc la mémoire grossissait jusqu'au redémarrage. Je me base sur les
   * sockets présents dans la room Socket.IO plutôt que sur le statut : une salle « playing »
   * sans personne a de toute façon fini en défaite au bout des 60 s de grâce.
   * Le compteur ne démarre qu'au premier passage où la salle est vide, donc une salle tout
   * juste créée (l'écran n'a pas encore fait screen:join) a au moins `roomIdleMs` devant elle.
   * La base garde l'historique : seule la copie en mémoire disparaît, et un téléphone qui
   * revient ensuite reçoit GAME_NOT_FOUND.
   */
  const sweepRooms = () => {
    const now = Date.now();
    for (const room of [...rooms.rooms.values()]) {
      if ((io.sockets.adapter.rooms.get(room.code)?.size ?? 0) > 0) {
        emptySince.delete(room.code);
        continue;
      }
      const since = emptySince.get(room.code) ?? now;
      emptySince.set(room.code, since);
      if (now - since < roomIdleMs) continue;
      stopTimer(room.code);
      clearRoomGrace(room.code);
      emptySince.delete(room.code);
      rooms.delete(room.code);
    }
  };
  const sweeper = setInterval(sweepRooms, roomSweepMs);
  sweeper.unref?.(); // ne doit pas empêcher Node de s'arrêter

  io.on('connection', (socket) => {
    const data = /** @type {SocketData} */ (socket.data);
    const fail = (/** @type {import('@unlockers/shared/types.js').ErrorCode} */ code) =>
      socket.emit(EVENTS.ERROR, errorPayload(code));

    const currentScreenRoom = () => {
      if (data.role !== 'screen' || !data.code || !socket.rooms.has(screenRoom(data.code))) return;
      return rooms.get(data.code);
    };

    /** Salle et place du téléphone qui envoie l'événement (undefined si pas un joueur). */
    const currentPlayer = () => {
      if (data.role !== 'phone' || !data.code || !data.playerId) return undefined;
      const room = rooms.get(data.code);
      const player = room?.getPlayer(data.playerId);
      return room && player ? { room, player } : undefined;
    };

    socket.on(EVENTS.SCREEN_JOIN, (payload) => {
      const parsed = screenJoinSchema.safeParse(payload);
      if (!parsed.success) return fail(ERROR_CODES.INVALID_PAYLOAD);
      // Un socket garde le rôle qu'il a pris en premier. Revue du 08/12 : sans ce refus, un
      // téléphone pouvait se déclarer écran, lancer la partie et lire game:state (les vues
      // écran de tous les modules). Attention : ça n'empêche pas un client neuf de faire
      // screen:join avec le code ; pour ça il faudrait une clé d'écran (à voir avec Sara).
      if (data.role === 'phone') return fail(ERROR_CODES.INVALID_ACTION);
      const room = rooms.get(parsed.data.code);
      if (!room) return fail(ERROR_CODES.GAME_NOT_FOUND);

      // Écran qui passe à une autre salle : il ne doit plus recevoir les messages de l'ancienne
      // (socket.leave ne prend qu'une room à la fois, contrairement à socket.join)
      if (data.code && data.code !== room.code) {
        socket.leave(data.code);
        socket.leave(screenRoom(data.code));
      }
      data.role = 'screen';
      data.code = room.code;
      socket.join([room.code, screenRoom(room.code)]);
      // Règle de reconnexion : on renvoie tout de suite l'état complet
      socket.emit(EVENTS.LOBBY_UPDATE, room.toLobbyUpdate());
      if (room.game) socket.emit(EVENTS.GAME_STATE, room.game.gameState());
    });

    // Sert à la fois à rejoindre et à revenir : c'est le playerId qui fait la différence,
    // jamais le pseudo (deux joueurs peuvent s'appeler pareil).
    // Attention à l'ordre : je remplis `data` et je rejoins la room AVANT de diffuser, sinon
    // le téléphone qui revient raterait son propre lobby:update.
    // Cas vu en partie test (coupure de ~10 s) : socket.io-client renvoie les actions tapées
    // pendant la coupure AVANT ce player:join. Elles arrivent sur un socket que je ne connais
    // pas encore et reçoivent INVALID_ACTION. C'est normal ici ; c'est au téléphone de ne pas
    // prendre cette erreur pour un échec de reconnexion (server/tests/reconnect10s.socket.test.js).
    socket.on(EVENTS.PLAYER_JOIN, (payload) => {
      const parsed = playerJoinSchema.safeParse(payload);
      if (!parsed.success) return fail(ERROR_CODES.INVALID_PAYLOAD);
      if (data.role === 'screen') return fail(ERROR_CODES.INVALID_ACTION);
      const room = rooms.get(parsed.data.code);
      if (!room) return fail(ERROR_CODES.GAME_NOT_FOUND);

      // Un socket déjà placé dans cette salle garde sa place (double clic, renvoi)
      const playerId =
        data.role === 'phone' && data.code === room.code ? data.playerId : parsed.data.playerId;
      const result = room.join({ nickname: parsed.data.nickname, playerId });
      if (!result.ok) return fail(result.code);

      const { player } = result;
      // Même socket, autre salle (ex. le joueur tape un nouveau code sans recharger la page).
      // Revue du 08/12 : avant, il restait « connecté » dans l'ancienne salle (joueur fantôme qui
      // comptait pour « Lancer ») et recevait encore ses messages. Je ne libère l'ancienne place
      // qu'ici, APRÈS l'accord de la nouvelle salle : si elle refuse, le joueur garde sa place.
      const previous =
        data.role === 'phone' && data.code && data.playerId && data.code !== room.code
          ? { code: data.code, playerId: data.playerId }
          : null;
      data.role = 'phone';
      data.code = room.code;
      data.playerId = player.playerId;
      if (previous) {
        socket.leave(previous.code);
        releasePlayer(previous.code, previous.playerId, socket.id);
      }
      socket.join(room.code);
      store.savePlayer(room, player);
      store.logEvent(
        room,
        result.reconnected ? GAME_EVENT.PLAYER_RECONNECTED : GAME_EVENT.PLAYER_JOINED,
        { slot: player.slot, nickname: player.nickname },
      );

      socket.emit(EVENTS.PLAYER_JOINED, { playerId: player.playerId, slot: player.slot });
      broadcastLobby(room);
      // Reconnexion en cours de partie : vue complète tout de suite, l'écran voit le retour
      if (room.game) {
        clearGrace(room.code, player.slot);
        if (room.game.playerBack(player.slot)) return resumeGame(room);
        sendPlayerView(socket, room);
        io.to(screenRoom(room.code)).emit(EVENTS.GAME_STATE, room.game.gameState());
      }
    });

    socket.on(EVENTS.GAME_START, () => {
      if (data.role !== 'screen' || !data.code) return fail(ERROR_CODES.GAME_NOT_FOUND);
      const room = rooms.get(data.code);
      if (!room) return fail(ERROR_CODES.GAME_NOT_FOUND);
      if (room.status !== GAME_STATUS.LOBBY) return fail(ERROR_CODES.GAME_STARTED);
      const error = launchGame(room);
      if (error) fail(error);
    });

    socket.on(EVENTS.GAME_NARRATION, (payload) => {
      const room = currentScreenRoom();
      if (!room?.game) return fail(ERROR_CODES.INVALID_ACTION);
      const parsed = narrationSchema.safeParse(payload);
      if (!parsed.success) return fail(ERROR_CODES.INVALID_PAYLOAD);
      if (room.game.setNarrationHold(parsed.data.active)) broadcastGame(room);
    });

    // Démo : l'écran commun valide l'énigme affichée (Ctrl + Maj + V).
    socket.on(EVENTS.GAME_SKIP, () => {
      const room = currentScreenRoom();
      const game = room?.game;
      if (!room || !game) return fail(ERROR_CODES.INVALID_ACTION);
      const moduleId = game.skipFocused();
      if (!moduleId) return fail(ERROR_CODES.INVALID_ACTION);
      io.to(room.code).emit(EVENTS.MODULE_RESULT, {
        moduleId,
        slot: null,
        result: ACTION_RESULT.SOLVED,
      });
      store.saveGame(room);
      store.saveModules(room);
      store.logEvent(room, GAME_EVENT.MODULE_SOLVED, { moduleId, slot: null, skipped: true });
      if (game.over) endGame(room);
      else broadcastGame(room);
    });

    socket.on(EVENTS.GAME_PAUSE, () => {
      const room = currentScreenRoom();
      if (!room?.game) return fail(ERROR_CODES.INVALID_ACTION);
      if (!room.game.pauseManually()) return;
      const payload = { reason: PAUSE_REASON.MANUAL, slot: null };
      io.to(room.code).emit(EVENTS.GAME_PAUSED, payload);
      store.logEvent(room, GAME_EVENT.PAUSED, payload);
      broadcastGame(room);
    });

    socket.on(EVENTS.GAME_RESUME, () => {
      const room = currentScreenRoom();
      if (!room?.game) return fail(ERROR_CODES.INVALID_ACTION);
      if (room.game.resumeManually()) resumeGame(room);
      else broadcastGame(room);
    });

    // « Rejouer » : même salle, mêmes joueurs, nouveaux modules. Les joueurs déconnectés
    // libèrent leur place ; s'il reste moins de 2 joueurs, on retourne au lobby.
    socket.on(EVENTS.GAME_RESTART, () => {
      if (data.role !== 'screen' || !data.code) return fail(ERROR_CODES.GAME_NOT_FOUND);
      const room = rooms.get(data.code);
      if (!room) return fail(ERROR_CODES.GAME_NOT_FOUND);
      if (room.status === GAME_STATUS.PLAYING) return fail(ERROR_CODES.GAME_STARTED);
      if (room.status === GAME_STATUS.LOBBY) return fail(ERROR_CODES.INVALID_ACTION);

      const previous = room.game?.over ?? null;
      stopTimer(room.code);
      clearRoomGrace(room.code);
      const gone = room.resetForRestart();
      store.logEvent(room, GAME_EVENT.RESTARTED, {
        previous,
        removed: gone.map((p) => p.slot),
      });
      if (room.connectedCount < MIN_PLAYERS || launchGame(room)) {
        store.saveGame(room);
        broadcastLobby(room);
      }
    });

    socket.on(EVENTS.MODULE_FOCUS, (payload) => {
      const parsed = moduleFocusSchema.safeParse(payload);
      if (!parsed.success) return fail(ERROR_CODES.INVALID_PAYLOAD);
      const current = currentPlayer();
      const game = current?.room.game;
      if (!current || !game) return fail(ERROR_CODES.INVALID_ACTION);

      const { room, player } = current;
      const outcome = game.focus(player.slot, parsed.data.moduleId);
      if (!outcome.ok) return fail(outcome.code);
      if (outcome.changed) broadcastGame(room);
    });

    socket.on(EVENTS.MODULE_ACTION, (payload) => {
      const parsed = moduleActionSchema.safeParse(payload);
      if (!parsed.success) return fail(ERROR_CODES.INVALID_PAYLOAD);
      const current = currentPlayer();
      const game = current?.room.game;
      if (!current || !game) return fail(ERROR_CODES.INVALID_ACTION);

      const { room, player } = current;
      const { moduleId, action } = parsed.data;
      const outcome = game.act(player.slot, moduleId, action);
      if (!outcome.ok) return fail(outcome.code);

      io.to(room.code).emit(EVENTS.MODULE_RESULT, {
        moduleId,
        slot: player.slot,
        result: outcome.result,
      });
      // Moments clés seulement : une erreur ou un module résolu (pas chaque appui de bouton)
      if (outcome.result !== ACTION_RESULT.OK) {
        store.saveGame(room);
        store.saveModules(room);
        store.logEvent(
          room,
          outcome.result === ACTION_RESULT.SOLVED
            ? GAME_EVENT.MODULE_SOLVED
            : GAME_EVENT.MODULE_ERROR,
          { moduleId, slot: player.slot, errors: game.errors },
        );
      }
      if (game.over) endGame(room);
      else broadcastGame(room);
    });

    // En lobby, `room.disconnect` libère la place tout de suite (pas de pause avant le
    // lancement) : un joueur qui coupe pendant le lobby revient comme un nouveau joueur, et
    // peut-être sur une autre place. En partie, il garde sa place et j'arme le minuteur de 60 s.
    socket.on('disconnect', () => {
      if (data.role !== 'phone' || !data.code || !data.playerId) return;
      releasePlayer(data.code, data.playerId, socket.id);
    });
  });

  return {
    /** Arrête tous les chronos (fermeture du serveur, fin des tests). */
    dispose() {
      clearInterval(sweeper);
      for (const code of [...timers.keys()]) stopTimer(code);
      for (const timer of graceTimers.values()) clearTimeout(timer);
      graceTimers.clear();
    },
  };
}
