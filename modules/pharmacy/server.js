// @ts-check
/**
 * Énigme « La pharmacie » (Shanghai 1941, Alan), version 3.
 * Fiche : docs/modules/pharmacie.md. L'état et le debug restent sur le serveur.
 */
import { controllerAt, distribute } from '../kit/pieces.js';
import { pick, randInt, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {keyof typeof DRUGS_ZH} Drug
 * @typedef {(typeof CAP_COLORS)[number]} CapColor
 * @typedef {(typeof DECOYS)[number] | 'compass'} EngravingType
 * @typedef {{ type: EngravingType, x: number, y: number }} Engraving
 * @typedef {{ drug: Drug, color: CapColor, engravings: Engraving[] }} Bottle
 * @typedef {{ text: string, mark: boolean }} Segment
 * @typedef {{ hour: number, temperature: number }} Reading
 * @typedef {[number, number, number]} DoseRow
 */

/**
 * @typedef {object} PharmacyState
 * @property {Drug} drug
 * @property {Segment[]} letter
 * @property {Drug[]} lexicon
 * @property {Bottle[]} bottles
 * @property {Reading[]} chart
 * @property {boolean} chartOnPhone
 * @property {Record<Drug, DoseRow>} dosage
 * @property {Slot} controller
 * @property {{ bottle: number, doses: number }} solution
 * @property {number | null} administered  flacon administré après réussite
 */

export const DRUGS_ZH = Object.freeze({
  Quinine: '奎宁',
  Iode: '碘',
  Morphine: '吗啡',
  Camphre: '樟脑',
  Digitaline: '洋地黄',
  Sulfamide: '磺胺',
  Aspirine: '阿司匹林',
  Codéine: '可待因',
  Atropine: '阿托品',
});

const DRUGS = /** @type {Drug[]} */ (Object.keys(DRUGS_ZH));
const CAP_COLORS = /** @type {const} */ (['red', 'green', 'blue', 'amber', 'white']);
const PIECES = /** @type {const} */ (['letter', 'lexicon', 'loupe', 'dosage']);
const DECOYS = /** @type {const} */ (['cross', 'needle', 'star']);
const HOURS = [20, 22, 0, 2, 4, 6];
const FEVER_BANDS = /** @type {const} */ ([
  [375, 389],
  [390, 399],
  [400, 408],
]);

const WARNING = 'Les flacons empoisonnés portent une boussole sans aiguille, gravée minuscule.';
const LETTERS = [
  `Quand la nuit est tombée sur la Concession, le malade de la chambre 12 brûlait encore de fièvre. J’ai entendu des pas dans le couloir et vu le Cartographe refermer l’armoire. ${WARNING} Relisez-moi de près, ma plume a bavé. Ils montent me chercher, veillez sur lui jusqu’à l’aube.`,
  `À qui trouvera ce billet, la fièvre du malade de la chambre 12 n’a fait que monter. Il y a peu, le Cartographe rôdait près de l’armoire. ${WARNING} Approchez cette lettre de la lampe, quelques caractères ont bu trop d’encre. Je vous confie mon patient avant qu’ils ne m’emmènent.`,
  `Les quais sont silencieux et la chambre 12 ne dort pas, tant la fièvre tourmente le malade. J’ai surpris le Cartographe près des étagères en revenant de la ronde. ${WARNING} Ma plume a laissé des traces plus appuyées, prenez le temps de relire ce billet. On me réclame à la grille et je crains de ne pouvoir revenir.`,
];

// Réserve de mots pour terminer une lettre quand le nom ne tient pas dans le modèle choisi.
const SUPPLIES = [
  'des couvertures',
  'une fiole',
  'une écharpe',
  'un plumier',
  'des mouchoirs',
  'le registre',
  'quelques linges',
  'un savon',
  'des draps',
];

/** @param {string} text */
const unaccented = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

/**
 * Marque les lettres une à une, à leur première occurrence après la précédente.
 * @param {string} text
 * @param {string} name  nom en majuscules sans accent
 * @returns {{ segments: Segment[], matched: number }}
 */
function markLetter(text, name) {
  const segments = [];
  let matched = 0;
  for (const char of text) {
    const mark = unaccented(char) === name[matched];
    const previous = segments.at(-1);
    if (!mark && previous && !previous.mark) previous.text += char;
    else segments.push({ text: char, mark });
    if (mark) matched += 1;
  }
  return { segments, matched };
}

/**
 * @param {() => number} rng
 * @param {Drug} drug
 */
function makeLetter(rng, drug) {
  const text = pick(rng, LETTERS);
  const name = unaccented(drug);
  const { segments, matched } = markLetter(text, name);
  if (matched === name.length) return segments;

  const supplies = [...name.slice(matched)].map((char) =>
    pick(
      rng,
      SUPPLIES.filter((supply) => unaccented(supply).includes(char)),
    ),
  );
  return markLetter(`${text}\nP.-S. Le veilleur vous remettra ${supplies.join(', ')}.`, name)
    .segments;
}

/**
 * Sépare les deux gravures pour qu'elles restent distinctes sous la loupe.
 * @param {() => number} rng
 * @param {Drug} drug
 * @param {boolean} contaminated
 * @returns {Bottle}
 */
function makeBottle(rng, drug, contaminated) {
  const decoys = shuffle(rng, DECOYS);
  /** @type {EngravingType[]} */
  const types = [contaminated ? 'compass' : decoys[0]];
  if (rng() < 0.5) types.push(decoys[1]);
  const engravings = shuffle(rng, types).map((type, i) => ({
    type,
    x: types.length === 1 ? 0.14 + rng() * 0.72 : 0.14 + i * 0.45 + rng() * 0.27,
    y: 0.17 + rng() * 0.66,
  }));
  return { drug, color: pick(rng, CAP_COLORS), engravings };
}

/** @param {number} peak */
const doseBand = (peak) => (peak < 39 ? 0 : peak < 40 ? 1 : 2);

/** @param {readonly Slot[]} slots */
const controllerOf = (slots) => controllerAt(slots, PIECES.indexOf('loupe'));

/**
 * @param {PharmacyState} state
 * @param {(typeof PIECES)[number]} type
 */
function pieceContent(state, type) {
  switch (type) {
    case 'letter':
      return { type, segments: state.letter };
    case 'lexicon':
      return { type, entries: state.lexicon.map((drug) => ({ zh: DRUGS_ZH[drug], fr: drug })) };
    case 'loupe':
      return {
        type,
        bottles: state.bottles.map(({ color, engravings }, i) => ({
          index: i + 1,
          color,
          engravings,
        })),
      };
    case 'dosage':
      return {
        type,
        entries: DRUGS.map((drug) => ({ drug, doses: state.dosage[drug] })),
        chart: state.chartOnPhone ? state.chart : null,
      };
  }
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<PharmacyState>} */
export default {
  setup({ slots, rng }) {
    const drug = pick(rng, DRUGS);
    const [decoy, ...others] = shuffle(
      rng,
      DRUGS.filter((other) => other !== drug),
    ).slice(0, 5);
    const contaminatedSingles = randInt(rng, 0, 2);
    // Chaque paire comprend un flacon sain et un flacon marqué.
    const bottles = shuffle(rng, [
      makeBottle(rng, drug, false),
      makeBottle(rng, drug, true),
      makeBottle(rng, decoy, true),
      ...others.map((other, i) => makeBottle(rng, other, i < contaminatedSingles)),
      makeBottle(rng, decoy, false),
    ]);
    const bottle =
      bottles.findIndex((b) => b.drug === drug && !b.engravings.some((e) => e.type === 'compass')) +
      1;

    // Tirer d'abord la tranche du pic pour que les trois colonnes servent régulièrement.
    const [min, max] = pick(rng, FEVER_BANDS);
    const peak = randInt(rng, min, max);
    const peakIndex = randInt(rng, 0, HOURS.length - 1);
    const chart = HOURS.map((hour, i) => ({
      hour,
      temperature: (i === peakIndex ? peak : randInt(rng, 375, peak)) / 10,
    }));
    const dosage = /** @type {Record<Drug, DoseRow>} */ (
      Object.fromEntries(DRUGS.map((name) => [name, shuffle(rng, [1, 2, 3, 4]).slice(0, 3)]))
    );

    return {
      drug,
      letter: makeLetter(rng, drug),
      lexicon: shuffle(rng, DRUGS),
      bottles,
      chart,
      chartOnPhone: slots.length >= 4,
      dosage,
      controller: controllerOf(slots),
      solution: { bottle, doses: dosage[drug][doseBand(peak / 10)] },
      administered: null,
    };
  },

  viewFor(state, slot, slots) {
    const mine = distribute(PIECES, slots)[slot] ?? [];
    return {
      canAct: mine.includes('loupe'),
      controller: controllerOf(slots),
      solved: state.administered !== null,
      pieces: mine.map((type) => pieceContent(state, type)),
    };
  },

  screenView(state) {
    return {
      bottles: state.bottles.map(({ drug, color }, i) => ({
        index: i + 1,
        color,
        zh: DRUGS_ZH[drug],
      })),
      chart: state.chartOnPhone ? null : state.chart,
      administered: state.administered,
    };
  },

  handleAction(state, slot, action, slots) {
    const controller = slots ? controllerOf(slots) : state.controller;
    if (slot !== controller) throw new Error('Seul le préparateur peut administrer');
    const a = /** @type {{ type?: unknown, bottle?: unknown, doses?: unknown }} */ (action ?? {});
    if (a.type !== 'administer') throw new Error('Action inconnue');
    const { bottle, doses } = a;
    if (typeof bottle !== 'number' || !Number.isInteger(bottle) || bottle < 1 || bottle > 8) {
      throw new Error('Flacon invalide');
    }
    if (typeof doses !== 'number' || !Number.isInteger(doses) || doses < 1 || doses > 4) {
      throw new Error('Doses invalides');
    }
    if (bottle !== state.solution.bottle || doses !== state.solution.doses) {
      return { result: 'error', state };
    }
    return { result: 'solved', state: { ...state, administered: bottle } };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: PharmacyState, slots: Slot[]) => string, solve: (state: PharmacyState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const { drug } = state;
    const { bottle, doses } = state.solution;
    const decoy =
      state.bottles.findIndex(
        (b) => b.drug === drug && b.engravings.some((e) => e.type === 'compass'),
      ) + 1;
    const peak = Math.max(...state.chart.map((reading) => reading.temperature))
      .toFixed(1)
      .replace('.', ',');
    return `Médicament : ${unaccented(drug)} (${DRUGS_ZH[drug]}) · flacon sain n°${bottle} (le n°${decoy} porte la boussole) · fièvre max ${peak} → ${doses} dose${doses > 1 ? 's' : ''}`;
  },
  solve(state, slots) {
    return [[controllerOf(slots), { type: 'administer', ...state.solution }]];
  },
};
