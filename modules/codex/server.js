// @ts-check
/**
 * Énigme « Le codex miroir » (Florence 1503, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * Léonard écrit à l'envers et en italien. Le lecteur voit la page du codex en écriture
 * miroir ; le traducteur a le lexique italien → français ; la légende relie les noms
 * français aux pièces numérotées du croquis ;
 * l'opérateur actionne les pièces dans l'ordre. À 4 joueurs, une phrase piège s'ajoute.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt } from '../kit/pieces.js';
import { pick, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {object} CodexState
 * @property {string[]} parts        id des 6 pièces, dans l'ordre des numéros 1 à 6
 * @property {string[]} sequence     pièces à actionner, dans l'ordre
 * @property {string | null} decoy   pièce de la phrase piège (« non toccare ») ou null
 * @property {number} progress       nombre de pièces déjà bien actionnées
 * @property {{ part: number, revision: number, result: 'ok' | 'error' | 'solved' } | null} lastPress
 * @property {number} operatorIndex
 * @property {Slot} operator
 * @property {boolean} solved
 */

/** Pièces de la machine volante : nom italien (codex) et français (légende). */
export const PARTS = Object.freeze({
  leva: { it: 'leva', fr: 'levier' },
  ruota: { it: 'ruota', fr: 'roue' },
  corda: { it: 'corda', fr: 'corde' },
  vela: { it: 'vela', fr: 'voile' },
  vite: { it: 'vite', fr: 'vis' },
  ala: { it: 'ala', fr: 'aile' },
});
const ORDINALS = ['Prima', 'poi', 'poi', 'infine'];
/** Mots outils du lexique, en plus des pièces. */
export const WORDS = Object.freeze([
  { it: 'prima', fr: 'd’abord' },
  { it: 'poi', fr: 'ensuite' },
  { it: 'infine', fr: 'enfin' },
  { it: 'non toccare', fr: 'ne touchez pas' },
]);

/**
 * Texte de la page du codex (en clair : c'est le téléphone qui l'affiche en miroir).
 * @param {CodexState} state
 */
export function codexText(state) {
  const piece = (/** @type {string} */ id) =>
    `${id === 'ala' ? 'l’' : 'la '}${PARTS[id].it.toUpperCase()}`;
  const steps = state.sequence.map((id, i) => {
    const word = i === 0 ? ORDINALS[0] : i === state.sequence.length - 1 ? ORDINALS[3] : 'poi';
    return `${word} ${piece(id)}`;
  });
  const lines = [`${steps.join(', ')}.`];
  if (state.decoy) lines.push(`Non toccare ${piece(state.decoy)} !`);
  return lines;
}

/**
 * @param {CodexState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function operatorOf(state, slots) {
  return slots.includes(state.operator)
    ? state.operator
    : /** @type {Slot} */ (controllerAt(slots, state.operatorIndex));
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<CodexState>} */
const codex = {
  setup({ slots, rng }) {
    const n = slots.length;
    const ids = shuffle(rng, Object.keys(PARTS));
    const length = n <= 2 ? 3 : 4;
    const sequence = shuffle(rng, ids).slice(0, length);
    const decoy =
      n >= 4
        ? pick(
            rng,
            ids.filter((id) => !sequence.includes(id)),
          )
        : null;
    // L'opérateur : à 2 joueurs, celui qui a le lexique ; sinon le dernier.
    const operatorIndex = n <= 2 ? 1 : n - 1;
    return {
      parts: ids,
      sequence,
      decoy,
      progress: 0,
      lastPress: null,
      operatorIndex,
      operator: /** @type {Slot} */ (controllerAt(slots, operatorIndex)),
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const operator = operatorOf(state, slots);
    // À deux, le lecteur reçoit aussi la légende.
    const [reader, translator] = slots;
    const guide = controllerAt(slots, 2);
    /** @type {any} */
    const view = {
      reader,
      translator,
      guide,
      operator,
      progress: state.progress,
      total: state.sequence.length,
    };
    if (slot === reader) view.codex = codexText(state);
    if (slot === translator) {
      view.lexicon = [
        ...WORDS,
        ...state.parts
          .map((id) => ({ it: PARTS[id].it, fr: PARTS[id].fr }))
          .sort((a, b) => a.it.localeCompare(b.it)),
      ];
    }
    if (slot === guide) {
      view.legend = state.parts.map((id, i) => ({ id, number: i + 1, fr: PARTS[id].fr }));
    }
    if (slot === operator) {
      view.controls = { parts: state.parts, lastPress: state.lastPress ?? null };
    }
    return view;
  },

  screenView(state) {
    const active = state.sequence.slice(0, state.progress);
    return {
      parts: state.parts.map((id, i) => ({
        id,
        number: i + 1,
        active: active.includes(id),
      })),
      progress: state.progress,
      total: state.sequence.length,
      solved: state.solved,
      lastPress: state.lastPress ?? null,
    };
  },

  /**
   * `{ type: 'press', part: 1-6 }` par l'opérateur. Mauvaise pièce = erreur, et la machine
   * se remet à zéro (on recommence la séquence).
   * @param {CodexState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const operator = slots ? operatorOf(state, slots) : state.operator;
    if (slot !== operator) throw new Error('Seul l’opérateur actionne la machine');
    if (state.solved) throw new Error('La machine a déjà pris son envol');
    const a = /** @type {{ type?: unknown, part?: unknown }} */ (action ?? {});
    if (a.type !== 'press') throw new Error('Action inconnue');
    if (
      typeof a.part !== 'number' ||
      !Number.isInteger(a.part) ||
      a.part < 1 ||
      a.part > state.parts.length
    ) {
      throw new Error('Pièce invalide');
    }
    const correct = state.parts[a.part - 1] === state.sequence[state.progress];
    const progress = correct ? state.progress + 1 : 0;
    const solved = progress === state.sequence.length;
    const result = correct ? (solved ? 'solved' : 'ok') : 'error';
    const lastPress = { part: a.part, revision: (state.lastPress?.revision ?? 0) + 1, result };
    return { result, state: { ...state, progress, solved, lastPress } };
  },
};

export const { setup, viewFor, screenView, handleAction } = codex;
export default codex;

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: CodexState) => string, solve: (state: CodexState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const numbers = state.sequence.map((id) => `${state.parts.indexOf(id) + 1} (${PARTS[id].fr})`);
    const decoy = state.decoy ? ` · piège : ne pas toucher ${PARTS[state.decoy].fr}` : '';
    return `Appuyer sur ${numbers.join(' → ')}${decoy}. Texte : ${codexText(state).join(' ')}`;
  },
  solve(state, slots) {
    const operator = operatorOf(state, slots);
    return state.sequence
      .slice(state.progress)
      .map((id) => [operator, { type: 'press', part: state.parts.indexOf(id) + 1 }]);
  },
};
