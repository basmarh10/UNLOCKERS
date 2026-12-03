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
 * @typedef {{ it: string, fr: string }} Translation
 * @typedef {{ name: string, text: string }} RecipeEntry
 * @typedef {{ type: 'master', name: string, target: string, mix: string | null, proximity: string }
 * | { type: 'recipes', entries: RecipeEntry[] }
 * | { type: 'lexicon', entries: Translation[], rule?: string }
 * | { type: 'rule', text: string }} Piece
 * @typedef {{ jars: JarView[], pieces: Piece[], solved: boolean }} PhoneView
 * @typedef {{ target: string, mix: string | null, holding: JarColor[], solved: boolean }} ScreenView
 */

/**
 * @typedef {object} PigmentsState
 * @property {keyof typeof RECIPES} target
 * @property {Pigment[]} jars  ordre de distribution des pots
 * @property {Slot[]} slots
 * @property {Amounts} amounts  quantités versées en dixièmes de part
 * @property {Partial<Record<Pigment, Slot>>} holding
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
  'Le carnet dit seulement « giallo ». Le jaune de l’atelier est l’orpimento, plus vif. Mais l’orpimento est un poison pour la biacca : si la recette demande du bianco, prenez le giallolino, et jamais une goutte des deux ensemble.';
/** Les deux jaunes s'écrivent « giallo » dans le carnet : la règle dit lequel prendre. */
const YELLOWS = new Set(['giallolino', 'orpimento']);
const COLOR_THRESHOLD = 12;
const RATIO_TOLERANCE_PERCENT = 15;
const TENTHS_PER_PART = 10;
const POUR_PER_TICK = 3;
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

/**
 * Distance euclidienne entre deux couleurs dans l'espace RVB.
 * @param {RGB} a
 * @param {RGB} b
 */
export function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** @param {RGB} rgb */
const cssColor = (rgb) =>
  '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');

/** @param {Pigment} pigment */
const jarColor = (pigment) => ({ pigment, color: cssColor(PIGMENTS[pigment]) });

/** @param {Amounts} amounts */
const totalOf = (amounts) => Object.values(amounts).reduce((sum, amount) => sum + amount, 0);

/** @param {Amounts} recipe */
const describeRecipe = (recipe) =>
  Object.entries(recipe)
    .map(
      ([pigment, parts]) => `${PARTS[parts - 1]} di ${YELLOWS.has(pigment) ? 'giallo' : pigment}`,
    )
    .join(', ');

/** @param {PigmentsState} state */
const targetColor = (state) => /** @type {RGB} */ (mixColor(RECIPES[state.target]));

/**
 * Compare la part de chaque pigment dans le total, quelle que soit la quantité préparée.
 * Les pigments absents de la recette ont une proportion attendue de zéro.
 * @param {Amounts} amounts
 * @param {Amounts} recipe
 */
function matchesProportions(amounts, recipe) {
  const total = totalOf(amounts);
  const parts = totalOf(recipe);
  // Les produits croisés préservent la borne exacte de 15 % avec des quantités entières.
  return JARS.every((pigment) => {
    const expected = (recipe[pigment] ?? 0) * total;
    const actual = (amounts[pigment] ?? 0) * parts;
    return Math.abs(actual - expected) * 100 <= expected * RATIO_TOLERANCE_PERCENT;
  });
}

/**
 * @param {PigmentsState} state
 * @param {(typeof PIECES)[number]} type
 * @param {number} players
 * @returns {Piece}
 */
function pieceContent(state, type, players) {
  switch (type) {
    case 'master': {
      const target = targetColor(state);
      const mix = mixColor(state.amounts);
      const gap = mix ? distance(mix, target) : Infinity;
      return {
        type,
        name: state.target,
        target: cssColor(target),
        mix: mix ? cssColor(mix) : null,
        proximity: gap < COLOR_THRESHOLD ? 'Très proche' : gap < 35 ? 'Proche' : 'Loin',
      };
    }
    case 'recipes':
      return {
        type,
        entries: NAMES.map((name) => ({ name, text: describeRecipe(RECIPES[name]) })),
      };
    case 'lexicon':
      return players < 4 ? { type, entries: LEXICON, rule: RULE } : { type, entries: LEXICON };
    case 'rule':
      return { type, text: RULE };
  }
}

/**
 * @param {PigmentsState} state
 * @param {Slot[]} slots
 */
function heldJars(state, slots) {
  return state.jars.filter(
    (pigment, index) =>
      state.holding[pigment] && state.holding[pigment] === slots[index % slots.length],
  );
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
      holding: {},
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const pieces = distribute(slots.length >= 4 ? PIECES : PIECES.slice(0, 3), slots);
    const jars = distribute(state.jars, slots);
    return {
      jars: (jars[slot] ?? []).map((pigment) => ({
        ...jarColor(pigment),
        amount: state.amounts[pigment] ?? 0,
      })),
      pieces: (pieces[slot] ?? []).map((type) => pieceContent(state, type, slots.length)),
      solved: state.solved,
    };
  },

  screenView(state) {
    const target = targetColor(state);
    const candlelit = /** @type {RGB} */ (
      target.map((value, i) => value * 0.7 + CANDLELIGHT[i] * 0.3)
    );
    const mix = mixColor(state.amounts);
    return {
      target: cssColor(state.solved ? target : candlelit),
      mix: mix ? cssColor(mix) : null,
      holding: heldJars(state, state.slots).map(jarColor),
      solved: state.solved,
    };
  },

  handleAction(state, slot, action, slots = state.slots) {
    if (state.solved) throw new Error('La fresque est déjà achevée');
    const a = /** @type {{ type?: unknown, pigment?: unknown, on?: unknown } | null} */ (action);
    switch (a?.type) {
      case 'drop':
      case 'pour': {
        const pigment = state.jars.find((jar) => jar === a.pigment);
        const owned = pigment && slots[state.jars.indexOf(pigment) % slots.length] === slot;
        if (!owned) throw new Error('Ce pot ne vous appartient pas');
        if (a.type === 'drop') {
          const amount = (state.amounts[pigment] ?? 0) + 1;
          return {
            result: 'ok',
            state: { ...state, amounts: { ...state.amounts, [pigment]: amount } },
          };
        }
        if (typeof a.on !== 'boolean') throw new Error('Le versement exige un booléen');
        const holding = { ...state.holding };
        if (a.on) holding[pigment] = slot;
        else delete holding[pigment];
        return { result: 'ok', state: { ...state, holding } };
      }
      case 'empty':
      case 'apply': {
        if (slot !== slots[0]) throw new Error('Seul le maître d’atelier peut agir sur le godet');
        const emptied = { ...state, amounts: {}, holding: {} };
        if (a.type === 'empty') return { result: 'ok', state: emptied };

        const mix = mixColor(state.amounts);
        const forbidden = (state.amounts.orpimento ?? 0) > 0 && (state.amounts.biacca ?? 0) > 0;
        const solved =
          mix &&
          !forbidden &&
          distance(mix, targetColor(state)) < COLOR_THRESHOLD &&
          matchesProportions(state.amounts, RECIPES[state.target]);
        return solved
          ? { result: 'solved', state: { ...state, holding: {}, solved: true } }
          : { result: 'error', state: emptied };
      }
      default:
        throw new Error('Action inconnue');
    }
  },

  tick(state, slots) {
    if (state.solved) return null;
    const pouring = heldJars(state, slots);
    if (!pouring.length) return null;
    const amounts = { ...state.amounts };
    for (const pigment of pouring) amounts[pigment] = (amounts[pigment] ?? 0) + POUR_PER_TICK;
    return { result: 'ok', state: { ...state, amounts } };
  },

  redistribute(state, slots) {
    return { ...state, slots: [...slots], holding: {} };
  },
};

/**
 * Aide au bac à sable.
 * @type {{ solution: (state: PigmentsState) => string, solve: (state: PigmentsState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    return `${state.target} · ${describeRecipe(RECIPES[state.target])} · distance RVB < ${COLOR_THRESHOLD} · proportions à ${RATIO_TOLERANCE_PERCENT} % près`;
  },

  solve(state, slots) {
    /** @type {[Slot, unknown][]} */
    const steps = [];
    if (totalOf(state.amounts) || Object.keys(state.holding).length) {
      steps.push([slots[0], { type: 'empty' }]);
    }
    const recipe = /** @type {Amounts} */ (RECIPES[state.target]);
    state.jars.forEach((pigment, index) => {
      const amount = (recipe[pigment] ?? 0) * TENTHS_PER_PART;
      for (let i = 0; i < amount; i += 1) {
        steps.push([slots[index % slots.length], { type: 'drop', pigment }]);
      }
    });
    steps.push([slots[0], { type: 'apply' }]);
    return steps;
  },
};
