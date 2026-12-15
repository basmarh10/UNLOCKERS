// @ts-check
/**
 * Énigme « Les hologrammes » (Néo-Paris 2087, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * Qui est le Cartographe ? Les 5 fondateurs de l'Agence sont projetés en hologramme sur
 * l'écran. Chaque joueur a des souvenirs récupérés dans les époques précédentes (un trait
 * du Cartographe chacun). Un seul fondateur correspond à tous, et chaque souvenir compte.
 * Le dernier joueur désigne le coupable.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { buildLineup } from '../kit/deduction.js';
import { controllerAt, distribute } from '../kit/pieces.js';
import { shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {{ implant: string, eyes: string, badge: string, scar: string, accessory: string }} Founder
 * @typedef {object} HologramsState
 * @property {Founder[]} founders
 * @property {string[]} names
 * @property {number} target
 * @property {(keyof Founder)[]} clues
 * @property {Partial<Record<Slot, number[]>>} [memoriesBySlot]
 * @property {number} accuserIndex
 * @property {Slot} accuser
 * @property {boolean} solved
 * @property {boolean} riddles  souvenirs à interpréter (3 joueurs et plus)
 */

export const ATTRIBUTES = Object.freeze({
  implant: ['à l’œil', 'à la tempe', 'aucun'],
  eyes: ['bleus', 'verts', 'gris'],
  badge: ['compas', 'étoile', 'aucun'],
  scar: ['au menton', 'au sourcil', 'aucune'],
  accessory: ['canne', 'gants', 'montre à gousset'],
});

export const LABELS = Object.freeze({
  implant: 'Implant',
  eyes: 'Yeux',
  badge: 'Insigne',
  scar: 'Cicatrice',
  accessory: 'Accessoire',
});

const NAMES = [
  'Ada Ferrand',
  'Ilyas Okoro',
  'Mei Tanaka',
  'Viktor Hale',
  'Lucia Moreau',
  'Rami Haddad',
  'Sofia Lind',
];
/** Le Cartographe est le Directeur : toujours un homme (une seule voix, directeur-h). */
const MEN = new Set(['Ilyas Okoro', 'Viktor Hale', 'Rami Haddad']);

/**
 * Place un nom d'homme sur l'hologramme du Cartographe (5 noms sur 7 : il y en a toujours un).
 * @param {string[]} names
 * @param {number} target
 */
function maleCartographer(names, target) {
  const man = names.findIndex((name) => MEN.has(name));
  if (man !== -1 && !MEN.has(names[target])) {
    [names[target], names[man]] = [names[man], names[target]];
  }
  return names;
}

const ORIGINS = [
  'Shanghai, 1941',
  'Florence, 1503',
  'les archives de l’Agence',
  'un témoin de 2087',
];

/**
 * Souvenirs « à interpréter » (3 joueurs et plus). Clé : attribut, puis valeur.
 */
export const RIDDLES = Object.freeze({
  implant: {
    'à l’œil': 'son regard clignotait d’une lueur qui n’avait rien d’humain.',
    'à la tempe': 'une petite lumière pulsait sur le côté de son crâne.',
    aucun: 'aucune lueur mécanique ne brillait sur son visage.',
  },
  eyes: {
    bleus: 'ses yeux avaient la couleur du ciel d’été au-dessus de Florence.',
    verts: 'ses yeux avaient la couleur du jade de Shanghai.',
    gris: 'ses yeux étaient gris comme la pluie de Paris.',
  },
  badge: {
    compas: 'il portait l’insigne de l’instrument qui trace des cercles.',
    étoile: 'sur sa poitrine brillait l’astre qui guide les marins.',
    aucun: 'il refusait de porter le moindre insigne.',
  },
  scar: {
    'au menton': 'une cicatrice là où l’on pose la main pour réfléchir.',
    'au sourcil': 'un trait pâle coupait l’un de ses sourcils.',
    aucune: 'son visage était parfaitement lisse.',
  },
  accessory: {
    canne: 'il s’appuyait toujours sur un bâton à pommeau.',
    gants: 'personne n’a jamais vu ses mains nues.',
    'montre à gousset': 'il sortait sans cesse une horloge de sa poche.',
  },
});

/**
 * Souvenir lisible : « Souvenir de Florence, 1503 : il avait les yeux verts. »
 * @param {Founder} founder
 * @param {keyof Founder} clue
 * @param {number} i
 * @param {boolean} [riddle]  souvenir à interpréter (3 joueurs et plus)
 */
export function clueText(founder, clue, i, riddle = false) {
  const value = founder[clue];
  const origin = ORIGINS[i % ORIGINS.length];
  if (riddle) return `Souvenir (${origin}) : ${/** @type {any} */ (RIDDLES)[clue][value]}`;
  /** @type {Record<string, string>} */
  const badgeFacts = {
    compas: 'l’insigne du compas',
    étoile: 'l’insigne de l’étoile',
    aucun: 'aucun insigne',
  };
  const fact = {
    implant: value === 'aucun' ? 'aucun implant' : `un implant ${value}`,
    eyes: `les yeux ${value}`,
    badge: badgeFacts[value],
    scar: value === 'aucune' ? 'aucune cicatrice' : `une cicatrice ${value}`,
    accessory: `une ${value}`.replace('une gants', 'des gants'),
  }[clue];
  return `Souvenir (${origin}) : le Cartographe avait ${fact}.`;
}

/**
 * @param {HologramsState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function accuserOf(state, slots) {
  return slots.includes(state.accuser)
    ? state.accuser
    : /** @type {Slot} */ (controllerAt(slots, state.accuserIndex));
}

/**
 * @param {readonly string[]} clues
 * @param {readonly Slot[]} slots
 */
function distributeMemories(clues, slots) {
  return distribute(
    clues.map((_, i) => i),
    slots,
  );
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<HologramsState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const { items, target, clues } = buildLineup(rng, ATTRIBUTES, n <= 2 ? 3 : 4);
    return {
      founders: /** @type {Founder[]} */ (items),
      names: maleCartographer(shuffle(rng, NAMES).slice(0, 5), target),
      target,
      clues: /** @type {(keyof Founder)[]} */ (clues),
      memoriesBySlot: distributeMemories(clues, slots),
      accuserIndex: n - 1,
      accuser: /** @type {Slot} */ (controllerAt(slots, n - 1)),
      solved: false,
      riddles: n >= 3,
    };
  },

  viewFor(state, slot, slots) {
    const accuser = accuserOf(state, slots);
    const memoriesBySlot = state.memoriesBySlot ?? distributeMemories(state.clues, slots);
    const mine = memoriesBySlot[slot] ?? [];
    const target = state.founders[state.target];
    return {
      accuser,
      solved: state.solved,
      memories: mine.map((i) => clueText(target, state.clues[i], i, state.riddles)),
      names: slot === accuser ? [...state.names] : null,
    };
  },

  redistribute(state, slots) {
    if (slots.length === 0) return state;

    const previousMemories = state.memoriesBySlot ?? distributeMemories(state.clues, slots);
    const memoriesBySlot = Object.fromEntries(
      slots.map((slot) => [slot, [...(previousMemories[slot] ?? [])]]),
    );

    for (const [owner, memories] of Object.entries(previousMemories)) {
      if (Object.hasOwn(memoriesBySlot, owner)) continue;
      for (const memory of memories) {
        const recipient = slots.reduce((least, slot) =>
          memoriesBySlot[slot].length < memoriesBySlot[least].length ? slot : least,
        );
        memoriesBySlot[recipient].push(memory);
      }
    }

    return { ...state, memoriesBySlot };
  },

  screenView(state) {
    return {
      founders: state.founders.map((f, i) => ({
        number: i + 1,
        name: state.names[i],
        lines: Object.entries(LABELS).map(
          ([k, label]) => `${label} : ${f[/** @type {keyof Founder} */ (k)]}`,
        ),
      })),
      solved: state.solved,
      unmasked: state.solved ? state.target + 1 : null,
    };
  },

  /**
   * `{ type: 'accuse', founder: 1-5 }` par l'accusateur.
   * @param {HologramsState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const accuser = slots ? accuserOf(state, slots) : state.accuser;
    if (slot !== accuser) throw new Error('Seul l’accusateur désigne le Cartographe');
    const a = /** @type {{ type?: unknown, founder?: unknown }} */ (action ?? {});
    if (a.type !== 'accuse') throw new Error('Action inconnue');
    const number = a.founder;
    if (
      typeof number !== 'number' ||
      !Number.isInteger(number) ||
      number < 1 ||
      number > state.founders.length
    ) {
      throw new Error('Fondateur invalide');
    }
    return number === state.target + 1
      ? { result: 'solved', state: { ...state, solved: true } }
      : { result: 'error', state };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: HologramsState) => string, solve: (state: HologramsState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const f = state.founders[state.target];
    const traits = state.clues.map((c) => `${LABELS[c]} ${f[c]}`).join(', ');
    return `Le Cartographe est l’hologramme ${state.target + 1} (${state.names[state.target]}) : ${traits}.`;
  },
  solve(state, slots) {
    return [[accuserOf(state, slots), { type: 'accuse', founder: state.target + 1 }]];
  },
};
