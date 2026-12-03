// @ts-check
/**
 * Énigme « Les pigments » (Florence 1503, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * Une fresque est inachevée : l'écran montre la couleur qui manque et des pots fermés,
 * étiquetés en italien. Le carnet de recettes dit quelle couleur donne chaque pigment
 * (en italien), le lexique traduit les couleurs, et à partir de 3 joueurs une règle
 * d'atelier interdit un mélange (l'orpiment, un poison, jamais avec le blanc de plomb).
 * Les mélanges suivent l'intuition : bleu + jaune = vert, rouge + blanc = rose…
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt, distribute } from '../kit/pieces.js';
import { pick, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {object} PigmentsState
 * @property {string} target          id de la couleur à obtenir
 * @property {string[]} jars          pigments disponibles (pots), dans l'ordre affiché
 * @property {string[]} solution      pigments à mélanger (ensemble exact)
 * @property {boolean} useRule        règle de l'orpiment active (3 joueurs et plus)
 * @property {number} operatorIndex
 * @property {Slot} operator
 * @property {boolean} solved
 */

/** Pigments de l'atelier : nom italien et couleur de base (id). */
export const PIGMENTS = Object.freeze({
  lapislazzuli: { color: 'azzurro' },
  orpimento: { color: 'giallo' },
  giallolino: { color: 'giallo' },
  cinabro: { color: 'rosso' },
  biacca: { color: 'bianco' },
  'nero di vite': { color: 'nero' },
});

/** Couleurs de base : italien → français (lexique). */
export const BASE_COLORS = Object.freeze({
  azzurro: { fr: 'bleu', css: '#2f5fa8' },
  giallo: { fr: 'jaune', css: '#e2b43c' },
  rosso: { fr: 'rouge', css: '#b3362b' },
  bianco: { fr: 'blanc', css: '#f1ece0' },
  nero: { fr: 'noir', css: '#1d1b19' },
});

/** Couleurs cibles et leurs composantes (couleurs de base). */
export const TARGETS = Object.freeze({
  verde: { fr: 'vert', css: '#3f8a4c', parts: ['azzurro', 'giallo'] },
  arancione: { fr: 'orange', css: '#df7a2a', parts: ['rosso', 'giallo'] },
  viola: { fr: 'violet', css: '#6b3f8f', parts: ['rosso', 'azzurro'] },
  rosa: { fr: 'rose', css: '#e59aa3', parts: ['rosso', 'bianco'] },
  grigio: { fr: 'gris', css: '#8a8a86', parts: ['nero', 'bianco'] },
  celeste: { fr: 'bleu ciel', css: '#8fb8e0', parts: ['azzurro', 'bianco'] },
  'verde chiaro': { fr: 'vert clair', css: '#9ccf8a', parts: ['azzurro', 'giallo', 'bianco'] },
  lilla: { fr: 'lilas', css: '#c3a3d9', parts: ['rosso', 'azzurro', 'bianco'] },
  crema: { fr: 'crème', css: '#f0dca0', parts: ['giallo', 'bianco'] },
});

const TWO_PART = ['verde', 'arancione', 'viola', 'rosa', 'grigio', 'celeste'];
const THREE_PART = ['verde chiaro', 'lilla'];

/**
 * Règle de l'orpiment : il ne doit jamais toucher la biacca.
 * @param {readonly string[]} jars
 */
export function breaksRule(jars) {
  return jars.includes('orpimento') && jars.includes('biacca');
}

/**
 * @param {PigmentsState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function operatorOf(state, slots) {
  return slots.includes(state.operator)
    ? state.operator
    : /** @type {Slot} */ (controllerAt(slots, state.operatorIndex));
}

/** @param {PigmentsState} state */
function pieceOrder(state, n) {
  // recettes et lexique sur deux téléphones différents ; à 4 joueurs et plus, le carnet
  // de recettes est déchiré en deux moitiés confiées à deux joueurs
  if (n >= 4) return ['recipesA', 'lexicon', 'recipesB', 'rule'];
  return state.useRule ? ['recipes', 'lexicon', 'rule'] : ['recipes', 'lexicon'];
}

/**
 * Le mélange donne-t-il la bonne couleur ? On compare les couleurs de base, pas les pots :
 * les deux jaunes se valent, sauf quand la règle de l'orpiment l'interdit.
 * @param {PigmentsState} state
 * @param {readonly string[]} jars
 */
export function mixMatches(state, jars) {
  const want = [...TARGETS[state.target].parts].sort();
  const got = jars.map((j) => PIGMENTS[j].color).sort();
  return (
    want.length === got.length &&
    want.every((c, i) => c === got[i]) &&
    !(state.useRule && breaksRule(jars))
  );
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<PigmentsState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const useRule = n >= 3;
    // À 3 joueurs et plus, on vise de préférence une couleur avec du blanc et du jaune :
    // la règle de l'orpiment oblige alors à prendre le giallolino.
    const pool = n >= 4 ? THREE_PART : n === 3 ? ['crema', 'verde chiaro', ...TWO_PART] : TWO_PART;
    const target = pick(rng, pool);
    const parts = TARGETS[target].parts;
    const solution = parts.map((color) => {
      const candidates = Object.keys(PIGMENTS).filter((p) => PIGMENTS[p].color === color);
      if (color !== 'giallo') return candidates[0];
      // Deux jaunes : l'orpiment est interdit avec la biacca quand la règle s'applique.
      if (useRule && parts.includes('bianco')) return 'giallolino';
      return useRule ? pick(rng, candidates) : 'orpimento';
    });
    const jars = shuffle(
      rng,
      useRule ? Object.keys(PIGMENTS) : Object.keys(PIGMENTS).filter((p) => p !== 'giallolino'),
    );
    const operatorIndex = n <= 2 ? 1 : n - 1;
    return {
      target,
      jars,
      solution,
      useRule,
      operatorIndex,
      operator: /** @type {Slot} */ (controllerAt(slots, operatorIndex)),
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const operator = operatorOf(state, slots);
    const mine = distribute(pieceOrder(state, slots.length), slots)[slot] ?? [];
    /** @type {any} */
    const view = { operator, count: TARGETS[state.target].parts.length };
    const half = Math.ceil(state.jars.length / 2);
    const recipeJars = state.jars.filter(
      (_, i) =>
        mine.includes('recipes') ||
        (mine.includes('recipesA') && i < half) ||
        (mine.includes('recipesB') && i >= half),
    );
    if (recipeJars.length > 0) {
      view.recipes = recipeJars.map((p) => ({ pigment: p, color: PIGMENTS[p].color }));
      if (!mine.includes('recipes') && recipeJars.length < state.jars.length) view.torn = true;
    }
    if (mine.includes('lexicon')) {
      view.lexicon = Object.entries(BASE_COLORS).map(([it, c]) => ({ it, fr: c.fr }));
    }
    if (mine.includes('rule')) view.rule = true;
    if (slot === operator) view.jars = [...state.jars];
    return view;
  },

  screenView(state) {
    return {
      target: TARGETS[state.target].css,
      jars: [...state.jars],
      count: TARGETS[state.target].parts.length,
      solved: state.solved,
    };
  },

  /**
   * `{ type: 'mix', jars: string[] }` par l'opérateur : le mélange doit être exactement
   * la bonne combinaison (et respecter la règle de l'orpiment).
   * @param {PigmentsState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const operator = slots ? operatorOf(state, slots) : state.operator;
    if (slot !== operator) throw new Error('Seul le peintre mélange');
    const a = /** @type {{ type?: unknown, jars?: unknown }} */ (action ?? {});
    if (a.type !== 'mix' || !Array.isArray(a.jars)) throw new Error('Action inconnue');
    const jars = [...new Set(a.jars.map(String))];
    if (jars.length < 2 || jars.some((j) => !state.jars.includes(j))) {
      throw new Error('Mélange invalide');
    }
    return mixMatches(state, jars)
      ? { result: 'solved', state: { ...state, solved: true } }
      : { result: 'error', state };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: PigmentsState) => string, solve: (state: PigmentsState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const t = TARGETS[state.target];
    const rule = state.useRule ? ' (règle : orpiment jamais avec biacca)' : '';
    return `Couleur cible : ${state.target} = ${t.fr}. Mélanger : ${state.solution.join(' + ')}${rule}.`;
  },
  solve(state, slots) {
    return [[operatorOf(state, slots), { type: 'mix', jars: [...state.solution] }]];
  },
};
