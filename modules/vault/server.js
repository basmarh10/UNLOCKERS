// @ts-check
/**
 * Module final · Le coffre-fort (partie serveur). Fiche : docs/modules/vault.md.
 *
 * Chaque joueur tourne SA molette, mais la cible de chacun est affichée sur le téléphone
 * d'un autre (dérangement tiré au hasard). Une fois tous les anneaux alignés, tout le monde
 * maintient le bouton en même temps pendant 3 s : le coffre s'ouvre.
 *
 * Le maintien est suivi par le chrono du serveur (hook `tick`), jamais par le client.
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
 * État interne du module.
 * @typedef {object} VaultState
 * @property {Partial<Record<Slot, Ring>>} rings      Anneau de chaque place présente
 * @property {Partial<Record<Slot, Slot>>} watches    Place → place dont elle voit la cible
 * @property {Partial<Record<Slot, boolean>>} holding Place → maintient le bouton
 * @property {number} holdSeconds Secondes de maintien simultané (tous alignés + tous maintiennent)
 * @property {Slot[]} slots       Places présentes (mises à jour par `redistribute`)
 * @property {boolean} solved
 */

/** Symboles gravés sur chaque anneau (8 positions). */
export const SYMBOLS = Object.freeze(['●', '▲', '■', '◆', '★', '✚', '☾', '♣']);

/** Durée du maintien simultané pour ouvrir le coffre, en secondes de chrono. */
export const HOLD_SECONDS = 3;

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
 * Tous les anneaux sont alignés et toutes les places maintiennent.
 * @param {VaultState} state
 */
export const allSynced = (state) =>
  state.slots.length > 0 && state.slots.every((s) => state.holding[s] && isAligned(state, s));

/** @param {VaultState} state */
const holdingCount = (state) => state.slots.filter((s) => state.holding[s]).length;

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
            position: ring.position,
            symbol: SYMBOLS[ring.position],
            aligned: isAligned(state, slot),
            holding: Boolean(state.holding[slot]),
          }
        : null,
      // « Cible de <agent de watched> : ● » ; le nom de l'agent est affiché par le téléphone
      target:
        watched && watchedRing ? { slot: watched, symbol: SYMBOLS[watchedRing.target] } : null,
      team: { holding: holdingCount(state), total: state.slots.length },
      holdSeconds: state.holdSeconds,
      holdRequired: HOLD_SECONDS,
      opened: state.solved,
    };
  },

  screenView(state) {
    return {
      symbols: [...SYMBOLS],
      // Un anneau par place présente ; l'écran les dessine de l'extérieur (P4) vers l'intérieur (P1)
      rings: state.slots.map((slot) => {
        const ring = /** @type {Ring} */ (state.rings[slot]);
        return {
          slot,
          position: ring.position,
          symbol: SYMBOLS[ring.position],
          aligned: isAligned(state, slot),
          holding: Boolean(state.holding[slot]),
        };
      }),
      holding: holdingCount(state),
      total: state.slots.length,
      holdSeconds: state.holdSeconds,
      holdRequired: HOLD_SECONDS,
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
    const ring = state.rings[slot];
    if (!ring || !state.slots.includes(slot)) refuse(`${slot} n'a pas d'anneau`);
    const a = /** @type {{ type?: unknown, dir?: unknown, down?: unknown } | null} */ (action);

    switch (a?.type) {
      case 'turn': {
        if (a.dir !== 1 && a.dir !== -1) refuse('dir doit valoir 1 ou -1');
        if (state.holding[slot]) refuse('relâcher le bouton avant de tourner');
        const position = (ring.position + a.dir + SYMBOLS.length) % SYMBOLS.length;
        return {
          result: 'ok',
          state: { ...state, rings: { ...state.rings, [slot]: { ...ring, position } } },
        };
      }
      case 'hold': {
        if (typeof a.down !== 'boolean') refuse('down doit être un booléen');
        if (a.down) {
          // Bouton grisé sur le téléphone tant que l'anneau n'est pas aligné
          if (!isAligned(state, slot)) refuse('anneau pas aligné');
          return { result: 'ok', state: { ...state, holding: { ...state.holding, [slot]: true } } };
        }
        if (!state.holding[slot]) return { result: 'ok', state };
        // Relâcher pendant que toute l'équipe maintenait : le compte à rebours est raté
        const failed = allSynced(state);
        return {
          result: failed ? 'error' : 'ok',
          state: { ...state, holding: { ...state.holding, [slot]: false }, holdSeconds: 0 },
        };
      }
      default:
        return refuse('action inconnue');
    }
  },

  /** Chaque seconde : compte le maintien simultané ; 3 s → coffre ouvert. */
  tick(state) {
    if (state.solved) return null;
    if (!allSynced(state)) {
      return state.holdSeconds === 0 ? null : { result: 'ok', state: { ...state, holdSeconds: 0 } };
    }
    const holdSeconds = state.holdSeconds + 1;
    const solved = holdSeconds >= HOLD_SECONDS;
    return { result: solved ? 'solved' : 'ok', state: { ...state, holdSeconds, solved } };
  },

  /** Un joueur est parti : on retire son anneau et on tire un nouveau dérangement. */
  redistribute(state, slots, rng) {
    const present = slots.filter((s) => state.rings[s]);
    return {
      ...state,
      rings: Object.fromEntries(present.map((s) => [s, state.rings[s]])),
      watches: derangement(present, rng),
      holding: {},
      holdSeconds: 0,
      slots: present,
    };
  },
};
