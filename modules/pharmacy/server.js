// @ts-check
/**
 * Énigme « La pharmacie » (Shanghai 1941, Alan), version 2. Fiche : docs/enigmes-epoques.md.
 *
 * L'écran montre l'armoire (couleur de bouchon + symbole de chaque flacon). Le registre
 * médicament → symbole est écrit EN CHINOIS seulement ; son lexique chinois → français est
 * sur un autre téléphone. L'ordonnance donne le médicament en français. Un préparateur
 * choisit le flacon (et la dose à partir de 3 joueurs).
 *
 * Difficulté selon le nombre de joueurs au lancement :
 * - 2 : 4 flacons, 1 couleur interdite, dose fixe (1) ;
 * - 3 et 4 : 6 flacons, 2 couleurs interdites, cahier des doses.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt, distribute } from '../kit/pieces.js';
import { pick, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {'red' | 'green' | 'blue' | 'amber' | 'white'} CapColor
 * @typedef {'cross' | 'crescent' | 'star' | 'circle' | 'triangle' | 'diamond'} SymbolId
 * @typedef {'registry' | 'lexicon' | 'prescription' | 'safety' | 'dosage'} PieceType
 */

/**
 * @typedef {object} PharmacyState
 * @property {Record<string, SymbolId>} registry  médicament (français) → symbole
 * @property {{ patient: string, drug: string }} prescription
 * @property {CapColor[]} contaminated
 * @property {{ color: CapColor, symbol: SymbolId }[]} bottles  dans l'ordre 1 à n
 * @property {boolean} useDosage  cahier des doses actif (3 joueurs et plus)
 * @property {Record<string, number>} dosage  patient → doses (vide si useDosage = false)
 * @property {number} controllerIndex  index du préparateur dans la liste des places
 * @property {Slot} controller  préparateur au lancement
 * @property {{ bottle: number, doses: number }} solution
 */

export const DRUGS = /** @type {const} */ ([
  'Quinine',
  'Iode',
  'Morphine',
  'Camphre',
  'Digitaline',
  'Sulfamide',
]);
/** Nom chinois de chaque médicament. */
export const DRUGS_ZH = Object.freeze({
  Quinine: '奎宁',
  Iode: '碘',
  Morphine: '吗啡',
  Camphre: '樟脑',
  Digitaline: '洋地黄',
  Sulfamide: '磺胺',
});
export const SYMBOLS = /** @type {const} */ ([
  'cross',
  'crescent',
  'star',
  'circle',
  'triangle',
  'diamond',
]);
export const CAP_COLORS = /** @type {const} */ (['red', 'green', 'blue', 'amber', 'white']);
export const PATIENTS = /** @type {const} */ ([
  'M. Lin',
  'Mme Zhao',
  'M. Wu',
  'Mme Chen',
  'M. Huang',
  'Mme Xu',
  'M. Zhou',
  'Mme Sun',
]);

/**
 * Ordre de distribution : la pièce `i` va à `slots[i % n]`. Le registre (chinois) et son
 * lexique sont toujours sur deux téléphones différents (index 0 et 1).
 * @param {PharmacyState} state
 * @returns {PieceType[]}
 */
export function piecesOf(state) {
  /** @type {PieceType[]} */
  const pieces = ['registry', 'lexicon', 'prescription', 'safety'];
  if (state.useDosage) pieces.push('dosage');
  return pieces;
}

/**
 * Préparateur parmi les places présentes : celui du lancement s'il est encore là,
 * sinon la place qui occupe le même rang (redistribution).
 * @param {PharmacyState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function controllerOf(state, slots) {
  return slots.includes(state.controller)
    ? state.controller
    : /** @type {Slot} */ (controllerAt(slots, state.controllerIndex));
}

/**
 * @param {PharmacyState} state
 * @param {PieceType} type
 */
function pieceContent(state, type) {
  switch (type) {
    case 'registry':
      return {
        lang: 'zh',
        entries: DRUGS.map((drug) => ({ zh: DRUGS_ZH[drug], symbol: state.registry[drug] })),
      };
    case 'lexicon':
      return {
        lang: 'zh',
        entries: [...DRUGS]
          .sort((a, b) => DRUGS_ZH[a].localeCompare(DRUGS_ZH[b]))
          .map((drug) => ({ zh: DRUGS_ZH[drug], fr: drug })),
      };
    case 'prescription':
      return { lang: 'fr', patient: state.prescription.patient, drug: state.prescription.drug };
    case 'safety':
      return { lang: 'fr', contaminated: [...state.contaminated] };
    case 'dosage':
      return {
        lang: null,
        entries: Object.entries(state.dosage).map(([patient, doses]) => ({ patient, doses })),
      };
  }
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<PharmacyState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const bottleCount = n <= 2 ? 4 : 6;
    const useDosage = n >= 3;

    const symbols = shuffle(rng, SYMBOLS);
    /** @type {Record<string, SymbolId>} */
    const registry = {};
    DRUGS.forEach((drug, i) => {
      registry[drug] = symbols[i];
    });
    const drug = pick(rng, DRUGS);
    const patients = shuffle(rng, PATIENTS).slice(0, 4);
    const patient = patients[0];
    const contaminated = shuffle(rng, CAP_COLORS).slice(0, n <= 2 ? 1 : 2);
    const healthy = CAP_COLORS.filter((c) => !contaminated.includes(c));

    // Exactement 2 flacons portent le symbole prescrit : le bon (couleur saine) et le leurre
    // (couleur contaminée). Les autres ont des symboles tous différents.
    const target = registry[drug];
    const others = shuffle(
      rng,
      SYMBOLS.filter((s) => s !== target),
    ).slice(0, bottleCount - 2);
    const positions = shuffle(
      rng,
      Array.from({ length: bottleCount }, (_, i) => i),
    );
    /** @type {{ color: CapColor, symbol: SymbolId }[]} */
    const bottles = new Array(bottleCount);
    bottles[positions[0]] = { color: pick(rng, healthy), symbol: target };
    bottles[positions[1]] = { color: pick(rng, contaminated), symbol: target };
    positions.slice(2).forEach((p, i) => {
      bottles[p] = { color: pick(rng, CAP_COLORS), symbol: others[i] };
    });

    /** @type {Record<string, number>} */
    const dosage = {};
    if (useDosage)
      for (const name of shuffle(rng, patients)) dosage[name] = 1 + Math.floor(rng() * 4);

    const controllerIndex = n - 1; // le préparateur n'a ni le registre ni le lexique
    return {
      registry,
      prescription: { patient, drug },
      contaminated,
      bottles,
      useDosage,
      dosage,
      controllerIndex,
      controller: /** @type {Slot} */ (controllerAt(slots, controllerIndex)),
      solution: { bottle: positions[0] + 1, doses: useDosage ? dosage[patient] : 1 },
    };
  },

  viewFor(state, slot, slots) {
    const controller = controllerOf(state, slots);
    const mine = distribute(piecesOf(state), slots)[slot] ?? [];
    return {
      canAct: slot === controller,
      controller,
      bottleCount: state.bottles.length,
      useDosage: state.useDosage,
      pieces: mine.map((type) => ({ type, ...pieceContent(state, type) })),
    };
  },

  screenView(state) {
    return {
      bottles: state.bottles.map((b, i) => ({ index: i + 1, color: b.color, symbol: b.symbol })),
    };
  },

  /**
   * `{ type: 'administer', bottle, doses? }`, envoyée par le préparateur. Une action mal
   * formée ou d'une autre place lève une exception (refus sans erreur comptée).
   * @param {PharmacyState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const controller = slots ? controllerOf(state, slots) : state.controller;
    if (slot !== controller) throw new Error('Seul le préparateur peut administrer');
    const a = /** @type {{ type?: unknown, bottle?: unknown, doses?: unknown }} */ (action ?? {});
    if (a.type !== 'administer') throw new Error('Action inconnue');
    const bottle = Number(a.bottle);
    if (!Number.isInteger(bottle) || bottle < 1 || bottle > state.bottles.length) {
      throw new Error('Flacon invalide');
    }
    const doses = state.useDosage ? Number(a.doses) : 1;
    if (!Number.isInteger(doses) || doses < 1 || doses > 4) throw new Error('Doses invalides');
    const ok = bottle === state.solution.bottle && doses === state.solution.doses;
    return { result: ok ? 'solved' : 'error', state };
  },
};

/**
 * Aide au debug (bac à sable phone/sandbox.html uniquement, jamais envoyé aux joueurs).
 * @type {{ solution: (state: PharmacyState) => string, solve: (state: PharmacyState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const { drug, patient } = state.prescription;
    const dose = state.useDosage ? `, ${state.solution.doses} dose(s) (${patient})` : '';
    return `Flacon ${state.solution.bottle}${dose}. ${drug} = ${DRUGS_ZH[drug]} = ${state.registry[drug]} ; bouchons interdits : ${state.contaminated.join(', ')}.`;
  },
  solve(state, slots) {
    return [
      [
        controllerOf(state, slots),
        { type: 'administer', bottle: state.solution.bottle, doses: state.solution.doses },
      ],
    ];
  },
};
