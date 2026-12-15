// @ts-check
/**
 * Une partie en cours : machine à états, modules, focus partagé, erreurs et chrono.
 *
 *   LOBBY ──start()──> PLAYING ──> WON | LOST
 *
 * Pendant PLAYING, une déconnexion met la partie en pause (`pause`) : chrono, actions et
 * focus sont gelés jusqu'au retour du joueur (`playerBack`) ou à son départ définitif
 * (`dropSlot`, ses infos sont redistribuées aux places restantes).
 *
 * Cette classe ne connaît pas Socket.IO : elle applique les règles et renvoie des
 * résultats ; `realtime/handlers.js` se charge de diffuser. Le serveur fait autorité :
 * toute action est validée ici, jamais côté client.
 *
 * Règles : docs/PLAN.md (Règles du jeu, Focus partagé).
 */
import {
  ACTION_RESULT,
  DEFAULT_RULES,
  END_REASON,
  ERROR_CODES,
  GAME_RESULT,
  GAME_STATUS,
  MIN_PLAYERS,
  MODULE_STATUS,
} from '@unlockers/shared';
import { pickModules, pickStory } from './moduleLoader.js';
import { createRng, randomSeed } from './rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {import('@unlockers/shared/types.js').ErrorCode} ErrorCode
 * @typedef {import('@unlockers/shared/types.js').ModuleStatus} ModuleStatus
 * @typedef {import('./moduleLoader.js').ModuleEntry} ModuleEntry
 */

/**
 * Un module dans une partie (état interne côté serveur, jamais envoyé tel quel).
 * @typedef {object} GameModule
 * @property {string} id
 * @property {boolean} isFinal
 * @property {ModuleStatus} status
 * @property {any} state      État renvoyé par `setup` puis `handleAction`
 * @property {number | null} solvedAt  Moment de la résolution (ms), pour la sauvegarde
 * @property {ModuleEntry['server']} definition
 */

/**
 * @typedef {object} GameRules
 * @property {number} durationSeconds
 * @property {number} maxErrors
 * @property {number} regularModuleCount
 * @property {number} focusCooldownMs
 * @property {number} [reconnectGraceMs] délai pour revenir après une déconnexion (60 s)
 * @property {number} [moduleSeconds] mode histoire : temps par énigme, une énigme à la fois
 *   dans l'ordre des époques (0 ou absent = mode d'origine, chrono global)
 * @property {string[] | null} [epochs] mode histoire : époques jouées (toutes si absent)
 * @property {number} [revealSeconds] mode histoire : secondes d'affichage d'une énigme résolue
 */

/**
 * Résultat produit par le chrono d'un module (hook `tick`), à diffuser en `module:result`.
 * @typedef {{ moduleId: string, result: import('@unlockers/shared/types.js').ActionResult }} TickResult
 */

/** @typedef {{ ok: false, code: ErrorCode }} Refusal */

/** Mode histoire : secondes pendant lesquelles une énigme résolue reste à l'écran. */
export const STORY_REVEAL_SECONDS = 4;
const NARRATION_HOLD_MAX_MS = 150_000;

export class Game {
  /**
   * @param {import('../rooms/Room.js').Room} room
   * @param {object} options
   * @param {readonly ModuleEntry[]} options.registry modules disponibles (déjà validés)
   * @param {GameRules} options.rules
   * @param {number} [options.seed] graine de la partie (tirée au hasard sinon)
   * @param {() => number} [options.now] horloge en ms (injectable pour les tests)
   */
  constructor(room, { registry, rules, seed = randomSeed(), now = Date.now }) {
    this.room = room;
    this.registry = registry;
    this.rules = rules;
    this.seed = seed;
    this.now = now;

    this.timeLeft = rules.durationSeconds;
    this.errors = 0;
    /** @type {GameModule[]} */
    this.modules = [];
    /** @type {string | null} */
    this.focusedModuleId = null;
    /** Moment du dernier changement de focus demandé par un joueur. */
    this.lastFocusAt = -Infinity;
    /** @type {Slot[]} places présentes au lancement */
    this.slots = [];
    /** @type {import('@unlockers/shared/types.js').GameOverPayload | null} */
    this.over = null;
    /** Horodatages (ms) du lancement et de la fin, pour la sauvegarde. @type {number | null} */
    this.startedAt = null;
    /** Secondes de jeu réellement écoulées (hors pauses), pour le bilan du mode histoire. */
    this.elapsed = 0;
    /** Mode histoire : secondes restantes de révélation de l'énigme qu'on vient de résoudre. */
    this.revealLeft = 0;
    /** @type {number | null} */
    this.endedAt = null;
    /** Aléatoire de la partie (créé au lancement, réutilisé pour la redistribution). */
    this.rng = createRng(seed);
    /** Joueurs déconnectés qu'on attend : place → échéance (ms). @type {Map<Slot, number>} */
    this.waitingFor = new Map();
    /** Pause demandée depuis l'écran commun (bouton PAUSE ou touche P). */
    this.manualPause = false;
    /** Début du récit en ms. @type {number | null} */
    this.narrationHoldSince = null;
    /** Résultats produits par les modules lors du dernier `tick()`. @type {TickResult[]} */
    this.tickResults = [];
    /** Des infos ont été redistribuées depuis le début de la pause en cours (`game:resumed`). */
    this.redistributedInPause = false;
  }

  /** La partie est en pause : pause manuelle, ou joueur déconnecté qu'on attend encore. */
  get isPaused() {
    return this.manualPause || this.waitingFor.size > 0;
  }

  get isNarrating() {
    return this.narrationHoldSince !== null;
  }

  /** @param {boolean} active */
  setNarrationHold(active) {
    if (active === this.isNarrating || (active && !this.isPlaying)) return false;
    this.narrationHoldSince = active ? this.now() : null;
    return true;
  }

  /** Mode histoire : énigmes dans l'ordre des époques, chrono par énigme. */
  get isStory() {
    return (this.rules.moduleSeconds ?? 0) > 0;
  }

  get isPlaying() {
    return this.room.status === GAME_STATUS.PLAYING;
  }

  /**
   * @param {string | null} id
   * @returns {GameModule | undefined}
   */
  moduleById(id) {
    return this.modules.find((m) => m.id === id);
  }

  /**
   * LOBBY → PLAYING : génère les modules et met le premier en focus.
   *
   * Je passe par `publicPlayers()` parce qu'il trie par place : l'ordre de `slots` compte,
   * les modules distribuent leurs infos selon le rang dans ce tableau. Seuls les joueurs
   * connectés reçoivent une place dans la partie.
   * Je recrée le rng à partir de la graine juste avant `pickModules` et les `setup` : comme
   * ça, même graine = mêmes modules et mêmes énigmes, ce qui permet de rejouer exactement
   * une partie où un bug est apparu.
   * @returns {{ ok: true } | Refusal}
   */
  start() {
    if (this.room.status !== GAME_STATUS.LOBBY)
      return { ok: false, code: ERROR_CODES.GAME_STARTED };
    const players = this.room.publicPlayers().filter((p) => p.connected);
    if (players.length < MIN_PLAYERS) return { ok: false, code: ERROR_CODES.NOT_ENOUGH_PLAYERS };

    const rng = createRng(this.seed);
    this.rng = rng;
    this.waitingFor.clear();
    this.manualPause = false;
    this.narrationHoldSince = null;
    this.slots = players.map((p) => p.slot);
    const story = this.isStory;
    const picked = story
      ? pickStory(this.registry, {
          playerCount: this.slots.length,
          rng,
          epochs: this.rules.epochs,
        })
      : pickModules(this.registry, {
          playerCount: this.slots.length,
          rng,
          count: this.rules.regularModuleCount,
        });
    this.modules = picked.map(({ config, server }) => ({
      id: config.id,
      isFinal: config.isFinal,
      status: config.isFinal || story ? MODULE_STATUS.LOCKED : MODULE_STATUS.ACTIVE,
      state: server.setup({ slots: [...this.slots], rng }),
      solvedAt: null,
      definition: server,
    }));
    // Mode histoire : une seule énigme ouverte à la fois, la première de la trame.
    const first = this.modules.find((m) => !m.isFinal);
    if (story && first) first.status = MODULE_STATUS.ACTIVE;
    // Aucun module normal disponible (début du projet, tests) : le final est jouable tout de suite
    if (this.modules.every((m) => m.isFinal)) {
      for (const m of this.modules) m.status = MODULE_STATUS.ACTIVE;
    }
    this.timeLeft = story ? (this.rules.moduleSeconds ?? 0) : this.rules.durationSeconds;
    this.errors = 0;
    this.over = null;
    this.startedAt = this.now();
    this.elapsed = 0;
    this.revealLeft = 0;
    this.endedAt = null;
    this.lastFocusAt = -Infinity;
    this.focusedModuleId = this.nextActiveModuleId();
    this.room.status = GAME_STATUS.PLAYING;
    return { ok: true };
  }

  /**
   * Un joueur met un module en focus pour toute l'équipe.
   * @param {Slot} _slot place qui demande (n'importe laquelle)
   * @param {string} moduleId
   * @returns {{ ok: true, changed: boolean } | Refusal}
   */
  focus(_slot, moduleId) {
    if (!this.isPlaying || this.isPaused || this.isNarrating)
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    const module = this.moduleById(moduleId);
    if (!module) return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    if (module.status === MODULE_STATUS.LOCKED)
      return { ok: false, code: ERROR_CODES.MODULE_LOCKED };
    if (module.status === MODULE_STATUS.SOLVED)
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    if (moduleId === this.focusedModuleId) return { ok: true, changed: false };

    const now = this.now();
    if (now - this.lastFocusAt < this.rules.focusCooldownMs) {
      return { ok: false, code: ERROR_CODES.FOCUS_COOLDOWN };
    }
    this.lastFocusAt = now;
    this.focusedModuleId = moduleId;
    return { ok: true, changed: true };
  }

  /**
   * Action d'un joueur sur le module en focus.
   *
   * Si le module lance une exception, j'ai choisi de refuser l'action sans compter d'erreur :
   * un message mal formé ou un bug dans un module ne doit pas coûter une vie à l'équipe.
   * Une vraie mauvaise réponse, c'est au module de la signaler avec `result: 'error'`.
   * Je passe une copie de `slots` pour qu'un module ne puisse pas modifier la liste de la
   * partie par accident.
   * @param {Slot} slot
   * @param {string} moduleId
   * @param {unknown} action contenu libre, interprété par le module
   * @returns {{ ok: true, result: import('@unlockers/shared/types.js').ActionResult } | Refusal}
   */
  act(slot, moduleId, action) {
    if (!this.isPlaying || this.isPaused || this.isNarrating)
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    if (!this.slots.includes(slot)) return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    const module = this.moduleById(moduleId);
    if (!module) return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    if (module.status === MODULE_STATUS.LOCKED)
      return { ok: false, code: ERROR_CODES.MODULE_LOCKED };
    if (moduleId !== this.focusedModuleId) return { ok: false, code: ERROR_CODES.NOT_FOCUSED };
    if (module.status !== MODULE_STATUS.ACTIVE)
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };

    let outcome;
    try {
      outcome = module.definition.handleAction(module.state, slot, action, [...this.slots]);
    } catch {
      // Le module refuse l'action (mal formée, mauvaise place…) : pas d'erreur comptée.
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    }
    const { result, state } = outcome;
    if (!Object.values(ACTION_RESULT).includes(result)) {
      return { ok: false, code: ERROR_CODES.INVALID_ACTION };
    }
    module.state = state;
    this.applyResult(module, result);
    return { ok: true, result };
  }

  /**
   * Conséquences d'un résultat sur la partie : erreur comptée, module résolu.
   * @param {GameModule} module
   * @param {import('@unlockers/shared/types.js').ActionResult} result
   */
  applyResult(module, result) {
    if (result === ACTION_RESULT.ERROR) {
      this.errors += 1;
      if (this.errors >= this.rules.maxErrors) {
        this.finish(GAME_RESULT.LOST, END_REASON.TOO_MANY_ERRORS);
      }
    } else if (result === ACTION_RESULT.SOLVED) {
      this.solve(module);
    }
  }

  /**
   * Une seconde passe (rien pendant une pause). Les modules qui ont un hook `tick` sont
   * appelés ; leurs résultats sont dans `tickResults`. Renvoie `true` si cette seconde
   * termine la partie (chrono à 0, ou module final résolu par son chrono).
   *
   * La pause gèle le chrono et les minuteries, dont les pièges des ordres croisés.
   * Attention à l'ordre : je fais tourner les modules AVANT de tester le chrono. Si le final
   * s'ouvre pendant la toute dernière seconde, `over` est déjà « gagné » et on ne le
   * transforme pas en défaite au temps (`finish` ignore le deuxième appel).
   * @returns {boolean}
   */
  tick() {
    this.tickResults = [];
    // Sécurité si l'écran ne signale jamais la fin de l'histoire.
    if (
      this.narrationHoldSince !== null &&
      this.now() - this.narrationHoldSince >= NARRATION_HOLD_MAX_MS
    )
      this.narrationHoldSince = null;
    if (!this.isPlaying || this.isPaused || this.isNarrating) return false;
    this.elapsed += 1;
    // Mode histoire : l'énigme résolue reste affichée quelques secondes (révélation, animation),
    // chrono figé, puis on ouvre la suivante.
    if (this.revealLeft > 0) {
      this.revealLeft -= 1;
      if (this.revealLeft === 0) this.advanceStory();
      return false;
    }
    this.timeLeft = Math.max(0, this.timeLeft - 1);
    this.tickModules();
    if (this.over) return true;
    if (this.timeLeft > 0) return false;
    this.finish(GAME_RESULT.LOST, END_REASON.TIME_UP);
    return true;
  }

  /** Appelle le hook `tick` des modules actifs (ex. pièges des ordres croisés). */
  tickModules() {
    for (const module of this.modules) {
      if (this.over) return;
      if (module.status !== MODULE_STATUS.ACTIVE || !module.definition.tick) continue;
      let outcome;
      try {
        outcome = module.definition.tick(module.state, [...this.slots]);
      } catch (err) {
        console.error(`[game] tick du module ${module.id} a échoué :`, err);
        continue;
      }
      if (!outcome || !Object.values(ACTION_RESULT).includes(outcome.result)) continue;
      module.state = outcome.state;
      this.tickResults.push({ moduleId: module.id, result: outcome.result });
      this.applyResult(module, outcome.result);
    }
  }

  /**
   * Démo : valide l'énigme affichée comme si les joueurs l'avaient résolue.
   * Refusé pendant une pause, pendant le récit de Kleïs ou sans énigme active.
   * @returns {string | null} id de l'énigme validée
   */
  skipFocused() {
    if (!this.isPlaying || this.isPaused || this.isNarrating) return null;
    const module = this.focusedModuleId ? this.moduleById(this.focusedModuleId) : null;
    if (!module || module.status !== MODULE_STATUS.ACTIVE) return null;
    this.solve(module);
    return module.id;
  }

  // ─── Pauses ─────────────────────────────────────────────────────────────────

  /** Pause manuelle. @returns {boolean} `true` si la partie vient de passer en pause */
  pauseManually() {
    if (!this.isPlaying || this.manualPause) return false;
    if (!this.isPaused) this.redistributedInPause = false;
    this.manualPause = true;
    return true;
  }

  /** Fin de la pause manuelle. @returns {boolean} `true` si la partie repart vraiment */
  resumeManually() {
    if (!this.isPlaying || !this.manualPause) return false;
    this.manualPause = false;
    return !this.isPaused;
  }

  /**
   * Un joueur de la partie se déconnecte : pause jusqu'à son retour ou l'échéance.
   * @param {Slot} slot
   * @returns {number | null} échéance (ms), ou `null` si rien à faire (pas en partie, place inconnue)
   *
   * Plusieurs joueurs peuvent être attendus en même temps : la partie reste en pause tant que
   * `waitingFor` n'est pas vide. Je ne remets `redistributedInPause` à zéro qu'au début d'une
   * NOUVELLE pause, pour que `game:resumed` annonce une redistribution même si elle a eu lieu
   * pendant qu'on attendait encore quelqu'un d'autre.
   */
  pause(slot) {
    if (!this.isPlaying || !this.slots.includes(slot)) return null;
    if (!this.isPaused) this.redistributedInPause = false;
    const deadline = this.now() + (this.rules.reconnectGraceMs ?? DEFAULT_RULES.reconnectGraceMs);
    this.waitingFor.set(slot, deadline);
    return deadline;
  }

  /**
   * Le joueur revient à temps.
   * @param {Slot} slot
   * @returns {boolean} `true` si la partie reprend (plus personne à attendre)
   */
  playerBack(slot) {
    if (!this.waitingFor.delete(slot)) return false;
    return this.isPlaying && !this.isPaused;
  }

  /**
   * Le joueur n'est pas revenu à temps : on continue sans lui, ses infos sont redistribuées
   * aux places restantes. Moins de 2 places → défaite.
   * @param {Slot} slot
   * @returns {{ resumed: boolean }} `resumed` : la partie repart (plus personne à attendre)
   *
   * Je retire la place de `slots` AVANT d'appeler `redistribute` : les modules reçoivent
   * directement la nouvelle liste et redonnent les infos selon le rang de chacun.
   * Les modules résolus ne sont pas touchés (plus rien à lire dessus).
   * Si un module plante pendant la redistribution, je le note dans la console et je continue :
   * je préfère un module un peu bancal à une partie bloquée en pause pour tout le monde.
   * Cas limite : si un autre joueur est encore attendu, `resumed` vaut `false` et la pause
   * continue.
   */
  dropSlot(slot) {
    this.waitingFor.delete(slot);
    if (!this.isPlaying || !this.slots.includes(slot)) return { resumed: false };
    this.slots = this.slots.filter((s) => s !== slot);
    if (this.slots.length < MIN_PLAYERS) {
      this.waitingFor.clear();
      this.finish(GAME_RESULT.LOST, END_REASON.NOT_ENOUGH_PLAYERS);
      return { resumed: false };
    }
    this.redistributedInPause = true;
    for (const module of this.modules) {
      if (module.status === MODULE_STATUS.SOLVED || !module.definition.redistribute) continue;
      try {
        module.state = module.definition.redistribute(module.state, [...this.slots], this.rng);
      } catch (err) {
        console.error(`[game] redistribution du module ${module.id} a échoué :`, err);
      }
    }
    return { resumed: !this.isPaused };
  }

  /** Joueurs attendus, pour `game:state`. */
  pausedSlots() {
    return [...this.waitingFor.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([slot, resumeDeadline]) => ({ slot, resumeDeadline }));
  }

  /**
   * Module résolu : déverrouille le final si besoin, déplace le focus, détecte la victoire.
   * @param {GameModule} module
   */
  solve(module) {
    module.status = MODULE_STATUS.SOLVED;
    module.solvedAt = this.now();
    const regular = this.modules.filter((m) => !m.isFinal);
    const final = this.modules.find((m) => m.isFinal);
    const regularDone = regular.every((m) => m.status === MODULE_STATUS.SOLVED);

    // Victoire : module final résolu, ou (tant qu'il n'existe pas) tous les modules résolus.
    if (module.isFinal || (!final && regularDone)) {
      this.finish(GAME_RESULT.WON, END_REASON.FINAL_SOLVED);
      return;
    }
    if (this.isStory) {
      // Mode histoire : le focus reste sur l'énigme résolue pendant la révélation (voir tick).
      const reveal = this.rules.revealSeconds ?? STORY_REVEAL_SECONDS;
      if (reveal > 0) {
        this.revealLeft = reveal;
        return;
      }
      this.advanceStory();
      return;
    } else if (regularDone && final?.status === MODULE_STATUS.LOCKED)
      final.status = MODULE_STATUS.ACTIVE;
    // Déplacement automatique : ne compte pas dans le délai de focus des joueurs.
    this.focusedModuleId = this.nextActiveModuleId();
  }

  /**
   * Mode histoire : ouvre l'énigme suivante de la trame (ou le final), relance le chrono et
   * déplace le focus. Ajoute un résultat `ok` pour que le serveur diffuse le nouvel état.
   */
  advanceStory() {
    this.revealLeft = 0;
    const final = this.modules.find((m) => m.isFinal);
    const next = this.modules.find((m) => m.status === MODULE_STATUS.LOCKED && !m.isFinal);
    if (next) next.status = MODULE_STATUS.ACTIVE;
    else if (final?.status === MODULE_STATUS.LOCKED) {
      final.status = MODULE_STATUS.ACTIVE;
      // L'énigme finale repart avec un compteur d'erreurs vierge.
      this.errors = 0;
    }
    this.timeLeft = this.rules.moduleSeconds ?? this.timeLeft;
    this.focusedModuleId = this.nextActiveModuleId();
    if (this.focusedModuleId)
      this.tickResults.push({ moduleId: this.focusedModuleId, result: ACTION_RESULT.OK });
  }

  /** Premier module actif (ordre de la partie : normaux puis final). */
  nextActiveModuleId() {
    return this.modules.find((m) => m.status === MODULE_STATUS.ACTIVE)?.id ?? null;
  }

  /**
   * @param {import('@unlockers/shared/types.js').GameResult} result
   * @param {import('@unlockers/shared/types.js').EndReason} reason
   */
  finish(result, reason) {
    if (this.over) return;
    this.waitingFor.clear();
    this.manualPause = false;
    this.narrationHoldSince = null;
    this.room.status = result === GAME_RESULT.WON ? GAME_STATUS.WON : GAME_STATUS.LOST;
    this.endedAt = this.now();
    this.over = {
      result,
      reason,
      time: this.isStory ? this.elapsed : this.rules.durationSeconds - this.timeLeft,
      errors: this.errors,
    };
  }

  /**
   * Données de `game:state` (écran commun).
   * @returns {import('@unlockers/shared/types.js').GameStatePayload}
   */
  gameState() {
    return {
      status: this.room.status,
      timeLeft: this.timeLeft,
      errors: this.errors,
      maxErrors: this.rules.maxErrors,
      focusedModuleId: this.focusedModuleId,
      modules: this.modules.map((m) => ({
        id: m.id,
        status: m.status,
        view: m.definition.screenView(m.state),
      })),
      players: this.room.publicPlayers(),
      paused: this.pausedSlots(),
      manualPause: this.manualPause,
      narrating: this.isNarrating,
    };
  }

  /**
   * Données de `player:view` pour une place : sa vue du module en focus uniquement.
   * @param {Slot} slot
   * @returns {import('@unlockers/shared/types.js').PlayerViewPayload}
   */
  playerView(slot) {
    const focused = this.moduleById(this.focusedModuleId);
    return {
      status: this.room.status,
      focusedModuleId: this.focusedModuleId,
      modules: this.modules.map(({ id, status }) => ({ id, status })),
      view:
        focused && this.slots.includes(slot)
          ? focused.definition.viewFor(focused.state, slot, [...this.slots])
          : null,
      paused: this.isPaused,
      narrating: this.isNarrating,
      timeLeft: this.timeLeft,
      errors: this.errors,
      maxErrors: this.rules.maxErrors,
    };
  }
}
