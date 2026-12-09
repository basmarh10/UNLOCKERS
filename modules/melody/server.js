// @ts-check
/**
 * Énigme « La mélodie » (Néo-Paris 2087, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * La porte du laboratoire s'ouvre avec la mélodie du Cartographe. Les auditeurs entendent
 * chacun un morceau de la mélodie sur leur téléphone (Web Audio, sans fichier). Le musicien
 * a 4 pads sonores, repérés par des formes : il retrouve les notes à l'oreille, guidé par
 * les auditeurs, compose la mélodie et l'envoie. Plus de joueurs = mélodie plus longue,
 * coupée entre plus d'auditeurs.
 *
 * Ce fichier n'est JAMAIS envoyé au client en entier : chaque auditeur ne reçoit que son morceau.
 */
import { controllerAt } from '../kit/pieces.js';
import { randInt } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {object} MelodyState
 * @property {number[]} notes      index des pads (0 à 3), dans l'ordre
 * @property {string} instanceId
 * @property {number} musicianIndex
 * @property {Slot} musician
 * @property {number} attempts
 * @property {boolean} solved
 */

export const PADS = 4;
/** Longueur de la mélodie selon le nombre de joueurs. */
// Alan, 09/12 : mélodie allongée (avant : 3, 4 et 5 notes), elle était trop simple.
export const lengthFor = (/** @type {number} */ n) => (n <= 2 ? 5 : n === 3 ? 6 : 7);

/**
 * @param {MelodyState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function musicianOf(state, slots) {
  return slots.includes(state.musician)
    ? state.musician
    : /** @type {Slot} */ (controllerAt(slots, state.musicianIndex));
}

/**
 * Morceaux consécutifs de la mélodie, chacun confié à un seul auditeur.
 * @param {MelodyState} state
 * @param {readonly Slot[]} slots
 * @returns {Record<string, { part: number, from: number, to: number }>}
 */
export function segments(state, slots) {
  const musician = musicianOf(state, slots);
  const listeners = slots.filter((s) => s !== musician);
  const total = state.notes.length;
  /** @type {Record<string, { part: number, from: number, to: number }>} */
  const result = {};
  let from = 0;
  listeners.forEach((slot, i) => {
    const size = Math.ceil((total - from) / (listeners.length - i));
    result[slot] = { part: i + 1, from, to: from + size - 1 };
    from += size;
  });
  return result;
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<MelodyState>} */
export default {
  setup({ slots, rng }) {
    const length = lengthFor(slots.length);
    /** @type {number[]} */
    const notes = [];
    while (notes.length < length) {
      const pad = randInt(rng, 0, PADS - 1);
      // Pas trois fois la même note d'affilée (trop facile, et peu musical).
      if (notes.length >= 2 && notes.at(-1) === pad && notes.at(-2) === pad) continue;
      notes.push(pad);
    }
    return {
      notes,
      instanceId: globalThis.crypto.randomUUID(),
      musicianIndex: 1,
      musician: /** @type {Slot} */ (controllerAt(slots, 1)),
      attempts: 0,
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const musician = musicianOf(state, slots);
    const base = {
      total: state.notes.length,
      musician,
      partCount: slots.length - 1,
      solved: state.solved,
    };
    if (slot === musician) {
      return {
        ...base,
        role: 'musician',
        pads: PADS,
        instanceId: state.instanceId,
        attempts: state.attempts,
      };
    }
    const segment = segments(state, slots)[slot];
    return {
      ...base,
      role: 'listener',
      part: segment.part,
      from: segment.from + 1,
      to: segment.to + 1,
      notes: state.notes.slice(segment.from, segment.to + 1),
    };
  },

  screenView(state) {
    return { total: state.notes.length, attempts: state.attempts, solved: state.solved };
  },

  /**
   * `{ type: 'submit', notes: number[] }` par le musicien : toute la mélodie d'un coup.
   * @param {MelodyState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const musician = slots ? musicianOf(state, slots) : state.musician;
    if (slot !== musician) throw new Error('Seul le musicien joue');
    const a = /** @type {{ type?: unknown, notes?: unknown }} */ (action ?? {});
    if (a.type !== 'submit' || !Array.isArray(a.notes)) throw new Error('Action inconnue');
    const notes = a.notes.map(Number);
    if (notes.some((p) => !Number.isInteger(p) || p < 0 || p >= PADS)) {
      throw new Error('Pad invalide');
    }
    const ok = notes.length === state.notes.length && notes.every((p, i) => p === state.notes[i]);
    const next = { ...state, attempts: state.attempts + 1, solved: ok };
    return { result: ok ? 'solved' : 'error', state: next };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: MelodyState) => string, solve: (state: MelodyState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const shapes = ['◆ (grave)', '● ', '▲ ', '■ (aigu)'];
    return `Mélodie : ${state.notes.map((p) => shapes[p].trim()).join(' → ')}`;
  },
  solve(state, slots) {
    return [[musicianOf(state, slots), { type: 'submit', notes: [...state.notes] }]];
  },
};
