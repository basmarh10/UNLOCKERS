// @ts-check
/**
 * Énigme « Le boulier » (Shanghai 1941, Alan).
 * Génère le registre en chiffres de Suzhou et répartit les pièces.
 * Vérifie le lot saisi sur le boulier du Dr Kuroda.
 */
import { distribute } from '../kit/pieces.js';
import { randInt, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {{ name: string, number: string }} LedgerEntry
 * @typedef {'ok' | 'error' | 'solved'} Result
 * @typedef {{ code: number[], ledger: LedgerEntry[], rods: number[], attempts: number,
 *   solved: boolean, lastResult?: Result }} AbacusState
 */

const PIECES = /** @type {const} */ (['ledger', 'table', 'telegram', 'abacus']);
const SUZHOU = [...'〇〡〢〣〤〥〦〧〨〩'];
const LYING = [...'一二三'];
const SERUM = "Sérum de l'Aube";
const DECOYS = ['Quinine', 'Sulfamide', 'Morphine', 'Iode', 'Sérum antitétanique', 'Aspirine'];
const RULE =
  "1, 2 et 3 s'écrivent couchés (一 二 三) quand ils suivent un autre 1, 2 ou 3 écrit debout, pour ne pas les confondre.";
const TELEGRAM =
  "Lot expédié à Nankin par le train de nuit. Même produit que la chambre 12. Ne pas l'inscrire sous son vrai nom. Rubrique : le remède de l'aube.";

/** @param {readonly number[]} digits */
export function suzhou(digits) {
  // Dans une suite de 1, 2 ou 3, les formes debout et couchées alternent.
  let upright = false;
  return digits
    .map((digit) => {
      const small = digit >= 1 && digit <= 3;
      const lying = small && upright;
      upright = small && !lying;
      return lying ? LYING[digit - 1] : SUZHOU[digit];
    })
    .join('');
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<AbacusState>} */
const abacus = {
  setup({ rng }) {
    const code = [randInt(rng, 1, 9), ...Array.from({ length: 3 }, () => randInt(rng, 0, 9))];
    const decoys = shuffle(rng, DECOYS)
      .slice(0, 4)
      .map((name) => {
        const length = randInt(rng, 2, 4);
        const number = randInt(rng, 10 ** (length - 1), 10 ** length - 1);
        return { name, number: suzhou([...String(number)].map(Number)) };
      });
    const ledger = shuffle(rng, [{ name: SERUM, number: suzhou(code) }, ...decoys]);
    return { code, ledger, rods: [0, 0, 0, 0], attempts: 0, solved: false };
  },

  viewFor(state, slot, slots) {
    const pieces = distribute(PIECES, slots)[slot] ?? [];
    const isOperator = pieces.includes('abacus');
    return {
      pieces,
      ...(pieces.includes('ledger') && { ledger: state.ledger }),
      ...(pieces.includes('table') && { table: { digits: SUZHOU, rule: RULE } }),
      ...(pieces.includes('telegram') && { telegram: TELEGRAM }),
      ...(isOperator && { rods: state.rods }),
      ...(isOperator && state.lastResult && { lastResult: state.lastResult }),
      isOperator,
      attempts: state.attempts,
    };
  },

  screenView({ rods, attempts, solved }) {
    return { rods, attempts, solved };
  },

  handleAction(state, slot, action, slots) {
    // L'opérateur est la place qui reçoit le boulier après distribution.
    if (!slots?.includes(slot) || !distribute(PIECES, slots)[slot].includes('abacus')) {
      throw new Error("Seul l'opérateur touche au boulier");
    }
    const { type, rod, value } = /** @type {{ type?: unknown, rod?: unknown, value?: unknown }} */ (
      action ?? {}
    );
    if (type === 'set') {
      if (typeof rod !== 'number' || !Number.isInteger(rod) || rod < 0 || rod >= 4) {
        throw new Error('Tige invalide');
      }
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 9) {
        throw new Error('Valeur invalide');
      }
      const rods = [...state.rods];
      rods[rod] = value;
      return { result: 'ok', state: { ...state, rods, lastResult: 'ok' } };
    }
    if (type === 'pull') {
      if (state.rods.every((digit, rod) => digit === state.code[rod])) {
        return { result: 'solved', state: { ...state, solved: true, lastResult: 'solved' } };
      }
      return {
        result: 'error',
        state: { ...state, attempts: state.attempts + 1, lastResult: 'error' },
      };
    }
    throw new Error('Action inconnue');
  },
};

export const { setup, viewFor, screenView, handleAction } = abacus;
export default abacus;

/** @type {{ solution: (state: AbacusState) => string, solve: (state: AbacusState, slots: Slot[]) => [Slot, unknown][] }} */
export const debug = {
  solution(state) {
    return 'Code ' + state.code.join('');
  },
  solve(state, slots) {
    if (slots.length === 0) return [];
    const pieces = distribute(PIECES, slots);
    const operator = slots.find((slot) => pieces[slot].includes('abacus'));
    if (!operator) return [];
    /** @type {[Slot, unknown][]} */
    const actions = state.code.map((value, rod) => [operator, { type: 'set', rod, value }]);
    actions.push([operator, { type: 'pull' }]);
    return actions;
  },
};
