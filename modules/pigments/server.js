// @ts-check
/**
 * Les pigments, version 3 « À plusieurs mains ». Fiche : docs/modules/pigments.md.
 * Les recettes, la cible et la validation sont calculées sur le serveur.
 */
import { distribute } from '../kit/pieces.js';
import { pick, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {readonly [number, number, number]} RGB
 * @typedef {keyof typeof PIGMENTS} Pigment
 * @typedef {Partial<Record<Pigment, number>>} Amounts
 * @typedef {{ pigment: Pigment, color: string }} JarColor
 * @typedef {JarColor & { amount: number }} JarView
 * @typedef {{ slot: Slot, pigments: Pigment[] }} Teammate
 * @typedef {{ it: string, fr: string }} Translation
 * @typedef {{ name: string, text: string }} RecipeEntry
 * @typedef {{ type: 'master', name: string, target: string, teammates: Teammate[] }
 * | { type: 'recipes', entries: RecipeEntry[] }
 * | { type: 'lexicon', entries: Translation[], rule?: string }
 * | { type: 'rule', text: string }} Piece
 * @typedef {{ jars: JarView[], pieces: Piece[], mix: string | null, contents: JarView[], feedback: string | null, solved: boolean }} PhoneView
 * @typedef {{ target: string, mix: string | null, contents: JarView[], feedback: string | null, solved: boolean }} ScreenView
 */

/**
 * @typedef {object} PigmentsState
 * @property {keyof typeof RECIPES} target
 * @property {Pigment[]} jars  ordre de distribution des pots
 * @property {Slot[]} slots
 * @property {Amounts} amounts  quantités versées en parts entières
 * @property {string | null} feedback
 * @property {boolean} solved
 */

export const PIGMENTS = Object.freeze({
  lapislazzuli: /** @type {RGB} */ ([36, 82, 150]),
  giallolino: /** @type {RGB} */ ([226, 208, 100]),
  orpimento: /** @type {RGB} */ ([236, 158, 40]),
  cinabro: /** @type {RGB} */ ([174, 53, 47]),
  biacca: /** @type {RGB} */ ([238, 232, 218]),
  'nero di vite': /** @type {RGB} */ ([34, 30, 32]),
});

const JARS = /** @type {Pigment[]} */ (Object.keys(PIGMENTS));

const RECIPES = Object.freeze({
  'verde salvia': { lapislazzuli: 2, giallolino: 2, biacca: 2 },
  'rosa antico': { cinabro: 1, biacca: 2 },
  violetto: { lapislazzuli: 2, cinabro: 1 },
  'ocra chiara': { giallolino: 3, biacca: 2, cinabro: 1 },
  'grigio perla': { biacca: 3, 'nero di vite': 1 },
  'azzurro cielo': { lapislazzuli: 2, biacca: 3 },
  arancio: { orpimento: 2, cinabro: 1 },
  'terra bruciata': { orpimento: 2, cinabro: 1, 'nero di vite': 1 },
});
const NAMES = /** @type {(keyof typeof RECIPES)[]} */ (Object.keys(RECIPES));
const PARTS = ['una parte', 'due parti', 'tre parti'];
const PIECES = /** @type {const} */ (['master', 'recipes', 'lexicon', 'rule']);
const RECIPE_NAMES = {
  lapislazzuli: 'azzurro',
  giallolino: 'giallo',
  orpimento: 'giallo',
  cinabro: 'rosso',
  biacca: 'bianco',
  'nero di vite': 'nero',
};
const LEXICON = [
  { it: 'una · due · tre', fr: 'une · deux · trois' },
  { it: 'parte · parti · di', fr: 'part · parts · de' },
  { it: 'azzurro (lapislazzuli)', fr: 'bleu' },
  { it: 'giallo (giallolino, orpimento)', fr: 'jaune' },
  { it: 'rosso (cinabro)', fr: 'rouge' },
  { it: 'bianco (biacca)', fr: 'blanc' },
  { it: 'nero (nero di vite)', fr: 'noir' },
];
const RULE =
  'Si le carnet dit « giallo », vérifie si la recette contient du « bianco » (biacca). Avec la biacca, choisis le giallolino. Sinon, choisis l’orpimento. Ne mélange jamais les deux jaunes.';
const CANDLELIGHT = /** @type {RGB} */ ([241, 147, 59]);

/**
 * Moyenne pondérée des composantes RVB. Un godet vide n'a pas de couleur.
 * @param {Amounts} amounts
 * @returns {RGB | null}
 */
export function mixColor(amounts) {
  let total = 0;
  let red = 0;
  let green = 0;
  let blue = 0;
  for (const pigment of JARS) {
    const amount = amounts[pigment] ?? 0;
    const [r, g, b] = PIGMENTS[pigment];
    total += amount;
    red += r * amount;
    green += g * amount;
    blue += b * amount;
  }
  return total > 0 ? [red / total, green / total, blue / total] : null;
}

/** @param {RGB} rgb */
const cssColor = (rgb) =>
  '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');

/**
 * @param {PigmentsState} state
 * @param {Pigment} pigment
 */
const jarView = (state, pigment) => ({
  pigment,
  color: cssColor(PIGMENTS[pigment]),
  amount: state.amounts[pigment] ?? 0,
});

/** @param {PigmentsState} state */
function bowlView(state) {
  const mix = mixColor(state.amounts);
  return {
    mix: mix ? cssColor(mix) : null,
    contents: JARS.filter((pigment) => state.amounts[pigment]).map((pigment) =>
      jarView(state, pigment),
    ),
    feedback: state.feedback,
    solved: state.solved,
  };
}

/** @param {Amounts} amounts */
const totalOf = (amounts) => Object.values(amounts).reduce((sum, amount) => sum + amount, 0);

/**
 * @param {Amounts} recipe
 * @param {boolean} [useBaseNames]
 */
const describeRecipe = (recipe, useBaseNames = true) =>
  /** @type {[Pigment, number][]} */ (Object.entries(recipe))
    .map(
      ([pigment, parts]) =>
        `${PARTS[parts - 1]} di ${useBaseNames ? RECIPE_NAMES[pigment] : pigment}`,
    )
    .join(', ');

/** @param {PigmentsState} state */
const targetColor = (state) => /** @type {RGB} */ (mixColor(RECIPES[state.target]));

/**
 * Vérifie la règle du jaune et compare les parts par produits croisés.
 * @param {Amounts} amounts
 * @param {Amounts} recipe
 */
function mixFeedback(amounts, recipe) {
  if (amounts.giallolino && amounts.orpimento) return 'Deux jaunes ensemble : interdit.';
  if (amounts.orpimento && amounts.biacca) return 'Ce jaune ne se mélange pas avec le blanc.';
  const total = totalOf(amounts);
  if (total === 0) return 'Le godet est vide. Verse des parts avant d’appliquer.';
  const parts = totalOf(recipe);
  const matches = JARS.every(
    (pigment) => (amounts[pigment] ?? 0) * parts === (recipe[pigment] ?? 0) * total,
  );
  return matches ? null : 'Les proportions ne sont pas celles du carnet.';
}

/**
 * @param {PigmentsState} state
 * @param {(typeof PIECES)[number]} type
 * @param {Slot[]} slots
 * @param {Record<string, Pigment[]>} jars
 * @returns {Piece}
 */
function pieceContent(state, type, slots, jars) {
  switch (type) {
    case 'master':
      return {
        type,
        name: state.target,
        target: cssColor(targetColor(state)),
        teammates: slots.slice(1).map((slot) => ({ slot, pigments: jars[slot] })),
      };
    case 'recipes':
      return {
        type,
        entries: NAMES.map((name) => ({ name, text: describeRecipe(RECIPES[name]) })),
      };
    case 'lexicon':
      return slots.length < 4 ? { type, entries: LEXICON, rule: RULE } : { type, entries: LEXICON };
    case 'rule':
      return { type, text: RULE };
  }
}

/**
 * @param {PigmentsState} state
 * @param {Slot[]} slots
 */
function jarsBySlot(state, slots) {
  const jars = [...state.jars];
  const recipe = /** @type {Amounts} */ (RECIPES[state.target]);
  // À quatre, la règle peut rester inutilisée : le quatrième joueur doit aussi pouvoir verser.
  if (slots.length === 4 && !recipe[jars[3]]) {
    const needed = jars.findIndex((pigment) => recipe[pigment]);
    [jars[3], jars[needed]] = [jars[needed], jars[3]];
  }
  return distribute(jars, slots);
}

/**
 * @type {import('@unlockers/shared/types.js').ModuleDefinition<PigmentsState> & {
 *   viewFor: (state: PigmentsState, slot: Slot, slots: Slot[]) => PhoneView,
 *   screenView: (state: PigmentsState) => ScreenView
 * }}
 */
export default {
  setup({ slots, rng }) {
    return {
      target: pick(rng, NAMES),
      jars: shuffle(rng, JARS),
      slots: [...slots],
      amounts: {},
      feedback: null,
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const pieces = distribute(slots.length >= 4 ? PIECES : PIECES.slice(0, 3), slots);
    const jars = jarsBySlot(state, slots);
    return {
      ...bowlView(state),
      jars: (jars[slot] ?? []).map((pigment) => jarView(state, pigment)),
      pieces: (pieces[slot] ?? []).map((type) => pieceContent(state, type, slots, jars)),
    };
  },

  screenView(state) {
    const target = targetColor(state);
    const candlelit = /** @type {RGB} */ (
      target.map((value, i) => value * 0.7 + CANDLELIGHT[i] * 0.3)
    );
    return {
      ...bowlView(state),
      target: cssColor(state.solved ? target : candlelit),
    };
  },

  handleAction(state, slot, action, slots = state.slots) {
    if (state.solved) throw new Error('La fresque est déjà achevée');
    const a = /** @type {{ type?: unknown, pigment?: unknown } | null} */ (action);
    switch (a?.type) {
      case 'drop': {
        const pigment = jarsBySlot(state, slots)[slot]?.find((jar) => jar === a.pigment);
        if (!pigment) throw new Error('Ce pot ne t’appartient pas');
        const amount = (state.amounts[pigment] ?? 0) + 1;
        return {
          result: 'ok',
          state: { ...state, amounts: { ...state.amounts, [pigment]: amount }, feedback: null },
        };
      }
      case 'empty':
      case 'apply': {
        if (slot !== slots[0]) throw new Error('Seul le maître d’atelier peut agir sur le godet');
        const emptied = { ...state, amounts: {}, feedback: null };
        if (a.type === 'empty') return { result: 'ok', state: emptied };

        const feedback = mixFeedback(state.amounts, RECIPES[state.target]);
        return feedback
          ? { result: 'error', state: { ...emptied, feedback } }
          : { result: 'solved', state: { ...state, solved: true } };
      }
      default:
        throw new Error('Action inconnue');
    }
  },

  redistribute(state, slots) {
    return { ...state, slots: [...slots] };
  },
};

/**
 * Aide au bac à sable.
 * @type {{ solution: (state: PigmentsState) => string, solve: (state: PigmentsState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    return `${state.target} · ${describeRecipe(RECIPES[state.target], false)} · proportions exactes`;
  },

  solve(state, slots) {
    if (state.solved) return [];
    /** @type {[Slot, unknown][]} */
    const steps = [];
    if (totalOf(state.amounts)) {
      steps.push([slots[0], { type: 'empty' }]);
    }
    const recipe = /** @type {Amounts} */ (RECIPES[state.target]);
    const jars = jarsBySlot(state, slots);
    for (const slot of slots) {
      for (const pigment of jars[slot]) {
        const amount = recipe[pigment] ?? 0;
        for (let i = 0; i < amount; i += 1) steps.push([slot, { type: 'drop', pigment }]);
      }
    }
    steps.push([slots[0], { type: 'apply' }]);
    return steps;
  },
};
