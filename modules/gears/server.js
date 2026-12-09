// @ts-check
/**
 * Énigme « Les engrenages » (Florence 1503, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * Deux chemins de roues relient la manivelle à l'aile de la machine. Une roue est fêlée
 * (un chemin est bloqué). Deux roues qui s'engrènent tournent en sens inverse ; deux roues
 * sur le même axe (à partir de 3 joueurs) tournent ensemble. La note de Léonard dit dans
 * quel sens doit tourner l'aile. L'opérateur choisit le chemin et le sens de la manivelle.
 * On inverse le sens à chaque engrènement en suivant le chemin intact.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt, distribute } from '../kit/pieces.js';
import { pick, randInt, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {'cw' | 'ccw'} Dir
 * @typedef {'A' | 'B'} PathId
 * @typedef {object} GearsState
 * @property {{ A: string[], B: string[] }} paths  roues intermédiaires de chaque chemin
 * @property {string} cracked                      roue fêlée (bloque son chemin)
 * @property {PathId} open                         chemin utilisable
 * @property {[string, string] | null} axle        deux roues voisines sur le même axe
 * @property {Dir} wing                            sens qui fait monter l'aile
 * @property {{ path: PathId, dir: Dir }} solution
 * @property {number} operatorIndex
 * @property {Slot} operator
 * @property {boolean} solved
 * @property {boolean} riddles  indices à interpréter (3 joueurs et plus)
 */

export const ANIMALS = Object.freeze([
  'Lion',
  'Aigle',
  'Cheval',
  'Dragon',
  'Griffon',
  'Cerf',
  'Loup',
  'Paon',
]);
/** Animaux désignés par une énigme (3 joueurs et plus). */
export const ANIMAL_RIDDLES = Object.freeze({
  Lion: 'le roi des animaux',
  Aigle: 'l’oiseau qui fixe le soleil',
  Cheval: 'la monture du condottiere',
  Dragon: 'la bête qui crache le feu',
  Griffon: 'moitié aigle, moitié lion',
  Cerf: 'l’animal qui porte des bois',
  Loup: 'celui qui hurle à la lune',
  Paon: 'l’oiseau qui fait la roue',
});
/** Sens de rotation désigné par le cadran solaire (3 joueurs et plus). */
export const DIR_RIDDLES = Object.freeze({
  cw: 'dans le même sens que l’ombre d’un cadran solaire au fil du jour',
  ccw: 'dans le sens contraire de l’ombre d’un cadran solaire au fil du jour',
});
export const DIR_FR = Object.freeze({
  cw: 'dans le sens des aiguilles d’une montre',
  ccw: 'dans le sens inverse des aiguilles d’une montre',
});

/** @param {Dir} d */
const flip = (d) => (d === 'cw' ? 'ccw' : 'cw');

/**
 * Sens de l'aile si on tourne la manivelle dans `dir` en passant par `gears`.
 * Chaîne : manivelle → roues du chemin → roue de l'aile.
 * @param {Dir} dir
 * @param {readonly string[]} gears
 * @param {[string, string] | null} axle
 */
export function wingDirection(dir, gears, axle) {
  const chain = ['Manivelle', ...gears, 'Aile'];
  let current = dir;
  for (let i = 1; i < chain.length; i += 1) {
    const sameAxle = axle !== null && axle.includes(chain[i - 1]) && axle.includes(chain[i]);
    if (!sameAxle) current = flip(current);
  }
  return current;
}

/**
 * @param {GearsState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function operatorOf(state, slots) {
  return slots.includes(state.operator)
    ? state.operator
    : /** @type {Slot} */ (controllerAt(slots, state.operatorIndex));
}

/** @param {GearsState} state */
const pieceOrder = (state) => (state.axle ? ['cracked', 'note', 'axle'] : ['cracked', 'note']);

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<GearsState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const [min, max] = n <= 2 ? [1, 3] : [2, 4];
    const animals = shuffle(rng, ANIMALS);
    const lenA = randInt(rng, min, max);
    const lenB = randInt(rng, min, max);
    const paths = { A: animals.slice(0, lenA), B: animals.slice(lenA, lenA + lenB) };
    /** @type {PathId} */
    const open = rng() < 0.5 ? 'A' : 'B';
    const blocked = open === 'A' ? 'B' : 'A';
    const cracked = pick(rng, paths[blocked]);
    // L’axe peut se trouver sur l’un ou l’autre chemin : il ne révèle pas le chemin intact.
    /** @type {[string, string] | null} */
    let axle = null;
    if (n >= 3) {
      const wheels = rng() < 0.5 ? paths.A : paths.B;
      const i = randInt(rng, 0, wheels.length - 2);
      axle = [wheels[i], wheels[i + 1]];
    }
    /** @type {Dir} */
    const wing = rng() < 0.5 ? 'cw' : 'ccw';
    // Sens de manivelle qui donne le bon sens à l'aile sur le chemin ouvert.
    /** @type {Dir} */
    const dir = wingDirection('cw', paths[open], axle) === wing ? 'cw' : 'ccw';
    const operatorIndex = n <= 2 ? 1 : n - 1;
    return {
      paths,
      cracked,
      open,
      axle,
      wing,
      solution: { path: open, dir },
      operatorIndex,
      operator: /** @type {Slot} */ (controllerAt(slots, operatorIndex)),
      solved: false,
      riddles: slots.length >= 3,
    };
  },

  viewFor(state, slot, slots) {
    const operator = operatorOf(state, slots);
    const mine = distribute(pieceOrder(state), slots)[slot] ?? [];
    /** @type {any} */
    const view = { operator, solved: state.solved, hasAxleClue: state.axle !== null };
    const name = (/** @type {string} */ a) =>
      state.riddles ? ANIMAL_RIDDLES[/** @type {keyof typeof ANIMAL_RIDDLES} */ (a)] : a;
    if (mine.includes('cracked')) view.cracked = name(state.cracked);
    if (mine.includes('note')) view.note = (state.riddles ? DIR_RIDDLES : DIR_FR)[state.wing];
    if (mine.includes('axle') && state.axle) view.axle = state.axle.map(name);
    if (slot === operator) view.controls = true;
    return view;
  },

  screenView(state) {
    return {
      paths: { A: [...state.paths.A], B: [...state.paths.B] },
      solved: state.solved,
      engaged: state.solved ? state.solution : null,
      axle: state.solved ? state.axle : null,
    };
  },

  /**
   * `{ type: 'engage', path: 'A' | 'B', dir: 'cw' | 'ccw' }` par l'opérateur.
   * @param {GearsState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const operator = slots ? operatorOf(state, slots) : state.operator;
    if (slot !== operator) throw new Error('Seul l’opérateur tourne la manivelle');
    const a = /** @type {{ type?: unknown, path?: unknown, dir?: unknown }} */ (action ?? {});
    if (a.type !== 'engage') throw new Error('Action inconnue');
    if (a.path !== 'A' && a.path !== 'B') throw new Error('Chemin invalide');
    if (a.dir !== 'cw' && a.dir !== 'ccw') throw new Error('Sens invalide');
    const ok = a.path === state.solution.path && a.dir === state.solution.dir;
    return ok
      ? { result: 'solved', state: { ...state, solved: true } }
      : { result: 'error', state };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: GearsState) => string, solve: (state: GearsState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const axle = state.axle ? ` · même axe : ${state.axle.join(' et ')}` : '';
    return `Chemin ${state.solution.path} (roue fêlée : ${state.cracked}), manivelle ${DIR_FR[state.solution.dir]}${axle}. L'aile doit tourner ${DIR_FR[state.wing]}.`;
  },
  solve(state, slots) {
    return [[operatorOf(state, slots), { type: 'engage', ...state.solution }]];
  },
};
