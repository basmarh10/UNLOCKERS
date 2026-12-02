// @ts-check
/**
 * Module 1 : la pharmacie (partie serveur). Fiche : docs/modules/pharmacie.md.
 *
 * Six flacons à l'écran (couleur de bouchon + symbole). Les téléphones se partagent
 * l'ordonnance, le registre médicament → symbole, la fiche des couleurs contaminées et
 * le cahier des doses. Le préparateur choisit le flacon et le nombre de doses.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {import('@unlockers/shared/types.js').Rng} Rng
 * @typedef {'red' | 'green' | 'blue' | 'amber' | 'white'} CapColor
 * @typedef {'cross' | 'crescent' | 'star' | 'circle' | 'triangle' | 'diamond'} SymbolId
 * @typedef {'prescription' | 'registry' | 'safety' | 'dosage'} PieceType
 */

/**
 * État interne du module.
 * @typedef {object} PharmacyState
 * @property {Record<string, SymbolId>} registry  médicament → symbole
 * @property {{ patient: string, drug: string }} prescription
 * @property {CapColor[]} contaminated             2 couleurs interdites
 * @property {{ color: CapColor, symbol: SymbolId }[]} bottles  6 flacons, dans l'ordre 1 à 6
 * @property {Record<string, number>} dosage       patient → nombre de doses (1 à 4)
 * @property {Slot} controller                     place du préparateur au lancement
 * @property {{ bottle: number, doses: number }} solution  flacon (1 à 6) et doses
 */

export const DRUGS = /** @type {const} */ ([
  'Quinine',
  'Iode',
  'Morphine',
  'Camphre',
  'Digitaline',
  'Sulfamide',
]);
/** Nom chinois de chaque médicament, pour la version brute du registre (lexique). */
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
 * Ordre de distribution des pièces : la pièce `i` va à `slots[i % n]`.
 * Langue de chaque pièce (lore) : utilisée plus tard pour la version brute selon les agents.
 * @type {readonly { type: PieceType, lang?: 'fr' | 'zh' }[]}
 */
export const PIECES = Object.freeze([
  { type: 'prescription', lang: 'fr' },
  { type: 'registry', lang: 'zh' },
  { type: 'safety', lang: 'fr' },
  { type: 'dosage' },
]);

/**
 * @template T
 * @param {Rng} rng
 * @param {readonly T[]} items
 * @returns {T}
 */
function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/**
 * Copie mélangée (Fisher-Yates).
 * @template T
 * @param {Rng} rng
 * @param {readonly T[]} items
 * @returns {T[]}
 */
function shuffle(rng, items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Place qui a les contrôles parmi les places présentes : le préparateur du lancement
 * s'il est encore là, sinon la première place (redistribution).
 * @param {PharmacyState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function controllerOf(state, slots) {
  return slots.includes(state.controller) ? state.controller : slots[0];
}

/**
 * Contenu d'une pièce d'information.
 * @param {PharmacyState} state
 * @param {PieceType} type
 */
function pieceContent(state, type) {
  switch (type) {
    case 'prescription':
      return { patient: state.prescription.patient, drug: state.prescription.drug };
    case 'registry':
      return {
        entries: DRUGS.map((drug) => ({
          drug,
          drugZh: DRUGS_ZH[drug],
          symbol: state.registry[drug],
        })),
      };
    case 'safety':
      return { contaminated: [...state.contaminated] };
    case 'dosage':
      return {
        entries: Object.entries(state.dosage).map(([patient, doses]) => ({ patient, doses })),
      };
  }
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<PharmacyState>} */
export default {
  setup({ slots, rng }) {
    const symbols = shuffle(rng, SYMBOLS);
    /** @type {Record<string, SymbolId>} */
    const registry = {};
    DRUGS.forEach((drug, i) => {
      registry[drug] = symbols[i];
    });

    const drug = pick(rng, DRUGS);
    const patients = shuffle(rng, PATIENTS).slice(0, 4);
    const patient = patients[0];
    const contaminated = shuffle(rng, CAP_COLORS).slice(0, 2);
    const healthy = CAP_COLORS.filter((c) => !contaminated.includes(c));

    // Exactement 2 flacons portent le symbole prescrit : le bon (couleur saine)
    // et le leurre (couleur contaminée). Les 4 autres ont des symboles différents.
    const target = registry[drug];
    const others = shuffle(
      rng,
      SYMBOLS.filter((s) => s !== target),
    ).slice(0, 4);
    const positions = shuffle(rng, [0, 1, 2, 3, 4, 5]);
    /** @type {{ color: CapColor, symbol: SymbolId }[]} */
    const bottles = new Array(6);
    bottles[positions[0]] = { color: pick(rng, healthy), symbol: target };
    bottles[positions[1]] = { color: pick(rng, contaminated), symbol: target };
    positions.slice(2).forEach((p, i) => {
      bottles[p] = { color: pick(rng, CAP_COLORS), symbol: others[i] };
    });

    /** @type {Record<string, number>} */
    const dosage = {};
    for (const name of shuffle(rng, patients)) dosage[name] = 1 + Math.floor(rng() * 4);

    return {
      registry,
      prescription: { patient, drug },
      contaminated,
      bottles,
      dosage,
      controller: slots[0],
      solution: { bottle: positions[0] + 1, doses: dosage[patient] },
    };
  },

  viewFor(state, slot, slots) {
    const controller = controllerOf(state, slots);
    const pieces = PIECES.filter((_, i) => slots[i % slots.length] === slot).map(
      ({ type, lang }) => ({ type, lang: lang ?? null, ...pieceContent(state, type) }),
    );
    return { canAct: slot === controller, controller, pieces };
  },

  screenView(state) {
    return {
      bottles: state.bottles.map((b, i) => ({ index: i + 1, color: b.color, symbol: b.symbol })),
    };
  },

  /**
   * `{ type: 'administer', bottle: 1-6, doses: 1-4 }`, envoyée par le préparateur.
   * Une action mal formée ou venant d'une autre place lève une exception :
   * le moteur la refuse (`INVALID_ACTION`) sans compter d'erreur.
   * `slots` (places présentes) est optionnel : le contrat v1 ne le passe pas encore.
   * @param {PharmacyState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {readonly Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const controller = slots ? controllerOf(state, slots) : state.controller;
    if (slot !== controller) throw new Error('Seul le préparateur peut administrer');
    const a = /** @type {{ type?: unknown, bottle?: unknown, doses?: unknown }} */ (action ?? {});
    if (a.type !== 'administer') throw new Error('Action inconnue');
    const { bottle, doses } = a;
    if (!Number.isInteger(bottle) || Number(bottle) < 1 || Number(bottle) > 6) {
      throw new Error('Flacon invalide');
    }
    if (!Number.isInteger(doses) || Number(doses) < 1 || Number(doses) > 4) {
      throw new Error('Nombre de doses invalide');
    }
    const ok = bottle === state.solution.bottle && doses === state.solution.doses;
    // Après une erreur l'état ne change pas : l'équipe corrige et réessaie.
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
    return `Flacon ${state.solution.bottle}, ${state.solution.doses} dose(s). ${drug} = ${state.registry[drug]} ; bouchons interdits : ${state.contaminated.join(', ')} ; ${patient} prend ${state.solution.doses} dose(s).`;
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
