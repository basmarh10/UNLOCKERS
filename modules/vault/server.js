// @ts-check
/**
 * Module final · Le coffre-fort (partie serveur). Fiche : docs/modules/vault.md.
 *
 * Chaque joueur tourne SON anneau, mais c'est un autre joueur qui connaît son symbole
 * (dérangement tiré au hasard), et seulement par une DESCRIPTION en mots (« le losange gravé
 * sur le flacon »), jamais par le dessin. Personne ne sait si son anneau est bon : ni le
 * téléphone ni l'écran ne le montrent. Quand toute l'équipe maintient le bouton en même
 * temps pendant ~1,5 s, le serveur vérifie le coffre :
 * - tout est juste : le coffre s'ouvre (`solved`) ;
 * - au moins un anneau faux : `error` (compté dans les erreurs de la partie), maintiens
 *   remis à zéro, et on annonce seulement COMBIEN d'anneaux sont faux, pas lesquels.
 *
 * Le maintien est suivi par le chrono du serveur (hook `tick`), jamais par le client.
 *
 * Pause : pendant une pause (déconnexion), le moteur n'appelle ni `tick` ni `handleAction`,
 * et aucun hook ne signale la reprise (`redistribute` n'est appelé que si le joueur ne
 * revient pas). Sans précaution, les maintiens d'avant la pause restaient actifs : un joueur
 * qui revenait pouvait ouvrir le coffre seul. Le module repère donc la pause par l'horloge :
 * tant que quelqu'un maintient, `tick` note l'heure de son passage (`lastBeat`) ; si plus de
 * PAUSE_GAP_MS se sont écoulées depuis (le chrono s'est arrêté), tous les maintiens sont
 * remis à zéro avant de faire quoi que ce soit (dans `tick` comme dans `handleAction`).
 *
 * ⚠️ Ce fichier contient la solution : il ne doit jamais être envoyé au client.
 */

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {import('@unlockers/shared/types.js').Rng} Rng
 */

/**
 * Un anneau du coffre (un par place présente).
 * @typedef {object} Ring
 * @property {number} position  Symbole courant sous le repère (index dans SYMBOLS)
 * @property {number} target    Symbole à placer sous le repère (solution)
 */

/**
 * Résultat de la dernière vérification ratée (affiché à toute l'équipe).
 * @typedef {object} VaultCheck
 * @property {number} attempt  Numéro de l'essai raté (1, 2, …)
 * @property {number} wrong    Nombre d'anneaux mal placés (jamais lesquels)
 */

/**
 * État interne du module.
 * @typedef {object} VaultState
 * @property {Partial<Record<Slot, Ring>>} rings      Anneau de chaque place présente
 * @property {Partial<Record<Slot, Slot>>} watches    Place → place dont elle connaît le symbole
 * @property {Partial<Record<Slot, boolean>>} holding Place → maintient le bouton
 * @property {number} holdSeconds Ticks de chrono où toute l'équipe maintenait (remis à 0 sinon)
 * @property {number} epoch       Augmente à chaque remise à zéro forcée des maintiens
 *   (vérification ratée, pause, redistribution) : le téléphone relâche alors son bouton.
 * @property {number | null} lastBeat Heure (ms) du dernier passage du chrono pendant qu'au
 *   moins une place maintient ; `null` si personne ne maintient.
 * @property {VaultCheck | null} check Dernière vérification ratée
 * @property {Slot[]} slots       Places présentes (mises à jour par `redistribute`)
 * @property {boolean} solved
 */

/**
 * Symboles gravés sur chaque anneau (8 positions), par identifiant. Les dessins sont dans
 * `glyphs.js` (téléphone et écran). Les paires qui se ressemblent sont espacées de 4 crans.
 */
export const SYMBOLS = Object.freeze([
  'compass-empty',
  'gear',
  'flask-diamond',
  'drone',
  'compass-needle',
  'wheel',
  'flask-cross',
  'lantern',
]);

/**
 * Ce que lit le joueur qui connaît le symbole d'un autre : une description, jamais le dessin.
 * Objets vus dans les époques du jeu.
 * @type {Readonly<Record<string, string>>}
 */
export const CLUES = Object.freeze({
  'compass-empty': 'la boussole sans aiguille',
  'compass-needle': 'la boussole dont l’aiguille montre le nord',
  'flask-diamond': 'le losange gravé sur le flacon',
  'flask-cross': 'la croix gravée sur le flacon',
  wheel: 'la roue à rayons de la machine de Léonard',
  gear: 'l’engrenage denté de l’atelier de Florence',
  lantern: 'la lanterne du gardien, mèche allumée',
  drone: 'le drone de patrouille et ses quatre hélices',
});

/**
 * Ticks de chrono où toute l'équipe doit maintenir avant la vérification. Le premier tick
 * arrive entre 0 et 1 s après le dernier appui, le deuxième 1 s plus tard : la fenêtre de
 * maintien simultané dure donc de 1 à 2 s, ~1,5 s en moyenne.
 */
export const HOLD_SECONDS = 2;

/**
 * Au-delà de cet écart depuis le dernier passage du chrono (normalement 1 s), on considère
 * que la partie a été en pause : les maintiens sont remis à zéro.
 */
export const PAUSE_GAP_MS = 2000;

// ─── Outils ─────────────────────────────────────────────────────────────────

/**
 * @param {number} max
 * @param {Rng} rng
 */
const randomInt = (max, rng) => Math.floor(rng() * max);

/**
 * Dérangement : chaque place reçoit la cible d'une AUTRE place (permutation sans point fixe).
 * Mélange de Fisher-Yates recommencé tant qu'une place tombe sur elle-même.
 * @param {readonly Slot[]} slots
 * @param {Rng} rng
 * @returns {Partial<Record<Slot, Slot>>}
 */
export function derangement(slots, rng) {
  if (slots.length < 2) return {};
  for (;;) {
    const order = [...slots];
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1, rng);
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.every((s, i) => s !== slots[i])) {
      return Object.fromEntries(slots.map((s, i) => [s, order[i]]));
    }
  }
}

/**
 * @param {VaultState} state
 * @param {Slot} slot
 */
const isAligned = (state, slot) => {
  const ring = state.rings[slot];
  return Boolean(ring) && ring?.position === ring?.target;
};

/**
 * Nombre d'anneaux mal placés (annoncé après une vérification ratée, jamais lesquels).
 * @param {VaultState} state
 */
export const wrongCount = (state) => state.slots.filter((s) => !isAligned(state, s)).length;

/**
 * Toutes les places présentes maintiennent le bouton.
 * @param {VaultState} state
 */
export const allHolding = (state) =>
  state.slots.length > 0 && state.slots.every((s) => state.holding[s]);

/** @param {VaultState} state */
const holdingCount = (state) => state.slots.filter((s) => state.holding[s]).length;

/**
 * Remise à zéro forcée des maintiens (le téléphone relâche son bouton en voyant `epoch`).
 * @param {VaultState} state
 * @returns {VaultState}
 */
const clearHolds = (state) => ({
  ...state,
  holding: {},
  holdSeconds: 0,
  lastBeat: null,
  epoch: state.epoch + 1,
});

/**
 * Le chrono s'est arrêté (pause) depuis que quelqu'un maintient : maintiens périmés.
 * @param {VaultState} state
 * @param {number} now
 */
const isStale = (state, now) => state.lastBeat !== null && now - state.lastBeat > PAUSE_GAP_MS;

/**
 * Refus d'une action : le moteur la transforme en `INVALID_ACTION`, sans compter d'erreur.
 * @param {string} reason
 * @returns {never}
 */
function refuse(reason) {
  throw new Error(`vault : ${reason}`);
}

// ─── Contrat du module ──────────────────────────────────────────────────────

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<VaultState>} */
export default {
  setup({ slots, rng }) {
    /** @type {Partial<Record<Slot, Ring>>} */
    const rings = {};
    for (const slot of slots) {
      const target = randomInt(SYMBOLS.length, rng);
      // Départ ≠ cible : chaque anneau doit être tourné au moins une fois
      const position = (target + 1 + randomInt(SYMBOLS.length - 1, rng)) % SYMBOLS.length;
      rings[slot] = { position, target };
    }
    return {
      rings,
      watches: derangement(slots, rng),
      holding: {},
      holdSeconds: 0,
      epoch: 0,
      lastBeat: null,
      check: null,
      slots: [...slots],
      solved: false,
    };
  },

  viewFor(state, slot) {
    const ring = state.rings[slot];
    const watched = state.watches[slot];
    const watchedRing = watched ? state.rings[watched] : undefined;
    return {
      symbols: [...SYMBOLS],
      dial: ring
        ? {
            slot, // pour la couleur de son anneau (la même que sur l'écran)
            position: ring.position,
            symbol: SYMBOLS[ring.position],
            // Toujours vrai : l'anneau est enclenché sur un cran. Ne dit RIEN de la solution
            // (aucun retour individuel) ; gardé pour server/tests/fullgame.socket.test.js.
            aligned: true,
            holding: Boolean(state.holding[slot]),
          }
        : null,
      // Le téléphone n'affiche que `clue` ; `symbol` sert aux tests de bout en bout.
      target:
        watched && watchedRing
          ? {
              slot: watched,
              symbol: SYMBOLS[watchedRing.target],
              clue: CLUES[SYMBOLS[watchedRing.target]],
            }
          : null,
      team: { holding: holdingCount(state), total: state.slots.length },
      holdSeconds: state.holdSeconds,
      holdRequired: HOLD_SECONDS,
      epoch: state.epoch,
      check: state.check,
      opened: state.solved,
    };
  },

  screenView(state) {
    return {
      symbols: [...SYMBOLS],
      // Un anneau par place présente ; l'écran les dessine de l'extérieur (P4) vers
      // l'intérieur (P1). Aucune indication de l'anneau juste.
      rings: state.slots.map((slot) => {
        const ring = /** @type {Ring} */ (state.rings[slot]);
        return {
          slot,
          position: ring.position,
          symbol: SYMBOLS[ring.position],
          holding: Boolean(state.holding[slot]),
        };
      }),
      holding: holdingCount(state),
      total: state.slots.length,
      holdSeconds: state.holdSeconds,
      holdRequired: HOLD_SECONDS,
      check: state.check,
      opened: state.solved,
    };
  },

  /**
   * @param {VaultState} state
   * @param {Slot} slot
   * @param {unknown} action
   */
  handleAction(state, slot, action) {
    if (state.solved) refuse('coffre déjà ouvert');
    if (!state.rings[slot] || !state.slots.includes(slot)) refuse(`${slot} n'a pas d'anneau`);
    const a = /** @type {{ type?: unknown, dir?: unknown, down?: unknown } | null} */ (action);
    // Première action après une pause : les maintiens d'avant ne comptent plus.
    const now = Date.now();
    const s = isStale(state, now) ? clearHolds(state) : state;
    const ring = /** @type {Ring} */ (s.rings[slot]);

    switch (a?.type) {
      case 'turn': {
        if (a.dir !== 1 && a.dir !== -1) refuse('dir doit valoir 1 ou -1');
        if (s.holding[slot]) refuse('relâcher le bouton avant de tourner');
        const position = (ring.position + a.dir + SYMBOLS.length) % SYMBOLS.length;
        return {
          result: 'ok',
          state: { ...s, rings: { ...s.rings, [slot]: { ...ring, position } } },
        };
      }
      case 'hold': {
        if (typeof a.down !== 'boolean') refuse('down doit être un booléen');
        if (a.down) {
          // Accepté que l'anneau soit juste ou non : on ne le saura qu'à la vérification.
          if (s.holding[slot]) return { result: 'ok', state: s };
          return {
            result: 'ok',
            state: {
              ...s,
              holding: { ...s.holding, [slot]: true },
              lastBeat: s.lastBeat ?? now,
            },
          };
        }
        if (!s.holding[slot]) return { result: 'ok', state: s };
        // Relâcher avant la vérification n'est pas une erreur : le compte repart de zéro.
        const holding = { ...s.holding, [slot]: false };
        const anyone = s.slots.some((p) => holding[p]);
        return {
          result: 'ok',
          state: { ...s, holding, holdSeconds: 0, lastBeat: anyone ? s.lastBeat : null },
        };
      }
      default:
        return refuse('action inconnue');
    }
  },

  /**
   * Chaque seconde : repère une pause, compte le maintien simultané, puis vérifie le coffre
   * au bout de HOLD_SECONDS ticks. Tant que quelqu'un maintient, renvoie toujours l'état
   * (avec l'heure du passage) pour que la pause suivante soit repérée.
   */
  tick(state) {
    if (state.solved) return null;
    if (!state.slots.some((s) => state.holding[s])) {
      if (state.holdSeconds === 0 && state.lastBeat === null) return null;
      return { result: 'ok', state: { ...state, holdSeconds: 0, lastBeat: null } };
    }
    const now = Date.now();
    if (isStale(state, now)) return { result: 'ok', state: clearHolds(state) };
    if (!allHolding(state)) {
      return { result: 'ok', state: { ...state, holdSeconds: 0, lastBeat: now } };
    }
    const holdSeconds = state.holdSeconds + 1;
    if (holdSeconds < HOLD_SECONDS) {
      return { result: 'ok', state: { ...state, holdSeconds, lastBeat: now } };
    }
    const wrong = wrongCount(state);
    if (wrong === 0) {
      return { result: 'solved', state: { ...state, holdSeconds, lastBeat: now, solved: true } };
    }
    return {
      result: 'error',
      state: {
        ...clearHolds(state),
        check: { attempt: (state.check?.attempt ?? 0) + 1, wrong },
      },
    };
  },

  /** Un joueur est parti : on retire son anneau et on tire un nouveau dérangement. */
  redistribute(state, slots, rng) {
    const present = slots.filter((s) => state.rings[s]);
    return {
      ...clearHolds(state),
      rings: Object.fromEntries(present.map((s) => [s, state.rings[s]])),
      watches: derangement(present, rng),
      // L'ancien décompte parlait aussi de l'anneau retiré
      check: null,
      slots: present,
    };
  },
};

/**
 * Aide au bac à sable (jamais utilisée par le serveur de jeu).
 * @type {{ solution: (state: VaultState) => string, solve: (state: VaultState) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    return state.slots
      .map((slot) => {
        const ring = /** @type {Ring} */ (state.rings[slot]);
        const id = SYMBOLS[ring.target];
        return `${slot} → ${CLUES[id]} (cran ${ring.target})`;
      })
      .join(' · ');
  },

  solve(state) {
    if (state.solved) return [];
    /** @type {[Slot, unknown][]} */
    const steps = [];
    // On ne peut pas tourner en maintenant : d'abord tout relâcher
    for (const slot of state.slots) {
      if (state.holding[slot]) steps.push([slot, { type: 'hold', down: false }]);
    }
    for (const slot of state.slots) {
      const ring = /** @type {Ring} */ (state.rings[slot]);
      const forward = (ring.target - ring.position + SYMBOLS.length) % SYMBOLS.length;
      const dir = forward <= SYMBOLS.length / 2 ? 1 : -1;
      const count = dir === 1 ? forward : SYMBOLS.length - forward;
      for (let i = 0; i < count; i += 1) steps.push([slot, { type: 'turn', dir }]);
    }
    // Ensuite tout le monde maintient : le chrono vérifie et ouvre le coffre
    for (const slot of state.slots) steps.push([slot, { type: 'hold', down: true }]);
    return steps;
  },
};
