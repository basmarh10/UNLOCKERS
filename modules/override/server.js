// @ts-check
/**
 * Énigme finale « Les ordres croisés » (Alan).
 * Répartit les commandes et décale les consignes d'une place.
 * Génère les trois phases et leurs pièges à la mise en place.
 */
import { distribute } from '../kit/pieces.js';
import { pick, randInt, shuffle } from '../kit/rng.js';

const CONTROLS = /** @type {const} */ (['dial', 'lever', 'button', 'sigil']);
const SIGILS = ['dragon', 'lys', 'étoile', 'ancre', 'œil', 'clé'];
const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);
const POSITIONS = { dial: DIGITS, lever: ['bas', 'haut'], button: [1, 2, 3, 4], sigil: SIGILS };
const LABELS = { dial: 'Molette', lever: 'Levier', button: 'Bouton rouge', sigil: 'Cadran' };
const START = { dial: 0, lever: 'bas', button: 0, sigil: 'dragon' };
const TRAPS = /** @type {const} */ (['fake', 'jam', 'invert', 'fakeKleis']);
const DURATION = { fake: 25, jam: 8, invert: 10, fakeKleis: 8 };
const ALERT = 'Kleïs : Annulez tout, déverrouillez maintenant !';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {import('@unlockers/shared/types.js').Rng} Rng
 * @typedef {(typeof CONTROLS)[number]} Control
 * @typedef {typeof START} Values
 * @typedef {{ type: 'fake', at: number, control: Control, value: string | number }
 *   | { type: 'jam' | 'invert', at: number, control: Control }
 *   | { type: 'fakeKleis', at: number }} PlannedTrap
 * @typedef {PlannedTrap & { id: string, until: number }} ActiveTrap
 * @typedef {{ phase: number, slots: Slot[], phases: { targets: Values, traps: PlannedTrap[] }[],
 *   values: Values, locked: Control[], trap: ActiveTrap | null, phaseSeconds: number,
 *   attempts: number, solved: boolean }} OverrideState
 */

/**
 * @param {Rng} rng
 * @param {Slot[]} slots
 * @param {Values} targets
 * @param {number} count
 * @returns {PlannedTrap[]}
 */
function planTraps(rng, slots, targets, count) {
  let earliest = 20;
  return shuffle(rng, TRAPS)
    .slice(0, count)
    .map((type) => {
      const at = randInt(rng, earliest, earliest + 6);
      earliest = at + Math.max(15, DURATION[type]);
      switch (type) {
        case 'fake': {
          const control = pick(rng, CONTROLS);
          const value = pick(
            rng,
            POSITIONS[control].filter((value) => value !== targets[control]),
          );
          return { type, at, control, value };
        }
        case 'jam':
          // La première commande de chaque joueur identifie son téléphone.
          return { type, at, control: CONTROLS[randInt(rng, 0, slots.length - 1)] };
        case 'invert':
          return { type, at, control: pick(rng, /** @type {const} */ (['dial', 'sigil'])) };
        case 'fakeKleis':
          return { type, at };
      }
    });
}

/** @param {OverrideState} state */
const current = (state) => state.phases[state.phase - 1];

function freshPhase() {
  return {
    values: { ...START },
    locked: /** @type {Control[]} */ ([]),
    trap: null,
    phaseSeconds: 0,
  };
}

/** @param {OverrideState} state @returns {import('@unlockers/shared/types.js').ModuleActionOutcome<OverrideState>} */
function fail(state) {
  return { result: 'error', state: { ...state, ...freshPhase(), attempts: state.attempts + 1 } };
}

/** @param {Control} control @param {string | number} value @param {Slot} owner */
function orderText(control, value, owner) {
  const instructions = {
    dial: `tourne la molette sur ${value}`,
    lever: `mets le levier en ${value}`,
    button: `appuie ${value} fois sur le bouton rouge`,
    sigil: `règle le cadran sur « ${value} »`,
  };
  return `${owner} : ${instructions[control]}, puis verrouille.`;
}

/** @param {OverrideState} state @param {Control} control */
function controlView(state, control) {
  return {
    control,
    label: LABELS[control],
    value: state.values[control],
    locked: state.locked.includes(control),
  };
}

/** @param {OverrideState} state @param {Control} control @param {number} dir */
function direction(state, control, dir) {
  return state.trap?.type === 'invert' && state.trap.control === control ? -dir : dir;
}

/** @param {Values} values @param {Control} control @param {number} dir */
function turn(values, control, dir) {
  switch (control) {
    case 'dial':
      return (values.dial + dir + DIGITS.length) % DIGITS.length;
    case 'lever':
      return values.lever === 'bas' ? 'haut' : 'bas';
    case 'button':
      return dir === 1 ? Math.min(values.button + 1, 9) : 0;
    case 'sigil':
      return SIGILS[(SIGILS.indexOf(values.sigil) + dir + SIGILS.length) % SIGILS.length];
  }
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<OverrideState>} */
const override = {
  setup({ rng, slots }) {
    const dials = shuffle(rng, DIGITS.slice(1));
    const buttons = shuffle(rng, POSITIONS.button);
    const sigils = shuffle(rng, SIGILS.slice(1));
    const phases = Array.from({ length: 3 }, (_, i) => {
      const targets = { dial: dials[i], lever: 'haut', button: buttons[i], sigil: sigils[i] };
      return { targets, traps: planTraps(rng, slots, targets, i + 1) };
    });
    return { ...freshPhase(), slots: [...slots], phases, phase: 1, attempts: 0, solved: false };
  },

  viewFor(state, slot, slots = state.slots) {
    const { phase, attempts, trap } = state;
    const pieces = distribute(CONTROLS, slots);
    const owned = pieces[slot] ?? [];
    if (trap?.type === 'jam' && owned.includes(trap.control)) {
      return { phase, attempts, jammed: true };
    }
    const index = slots.indexOf(slot);
    const owner = slots[(index + slots.length - 1) % slots.length];
    const targets = current(state).targets;
    const orders =
      index < 0 || slots.length < 2
        ? []
        : pieces[owner].map((control) => {
            if (trap?.type === 'fake' && trap.control === control) {
              return { text: `◈ ${orderText(control, trap.value, owner)}`, fake: true };
            }
            return { text: orderText(control, targets[control], owner) };
          });
    return {
      phase,
      controls: owned.map((control) => controlView(state, control)),
      orders,
      attempts,
      ...(trap?.type === 'fakeKleis' && { alert: ALERT }),
    };
  },

  screenView(state) {
    const { phase, trap, attempts, solved, slots } = state;
    const pieces = distribute(CONTROLS, slots);
    const controls = CONTROLS.map((control) => ({
      ...controlView(state, control),
      owner: slots.find((slot) => pieces[slot].includes(control)),
    }));
    return {
      phase,
      controls,
      trap: trap && {
        id: trap.id,
        type: trap.type,
        ...((trap.type === 'invert' || trap.type === 'jam') && { control: trap.control }),
      },
      attempts,
      solved,
    };
  },

  handleAction(state, slot, action, slots = state.slots) {
    if (state.solved) throw new Error('Coffre déjà ouvert');
    if (!slots.includes(slot)) throw new Error('Place inconnue');
    const { type, control, dir } =
      /** @type {{ type?: unknown, control?: Control, dir?: unknown }} */ (action ?? {});
    if (type === 'obey' && state.trap?.type === 'fakeKleis') return fail(state);
    if (type !== 'turn' && type !== 'lock') throw new Error('Action inconnue');
    if (!control || !distribute(CONTROLS, slots)[slot].includes(control)) {
      throw new Error('Cette commande appartient à un autre joueur');
    }
    if (type === 'turn') {
      if (state.locked.includes(control)) throw new Error('Commande verrouillée');
      if (dir !== 1 && dir !== -1) throw new Error('Sens invalide');
      const value = turn(state.values, control, direction(state, control, dir));
      return { result: 'ok', state: { ...state, values: { ...state.values, [control]: value } } };
    }
    if (state.locked.includes(control)) return { result: 'ok', state };
    if (state.values[control] !== current(state).targets[control]) return fail(state);

    const locked = [...state.locked, control];
    if (locked.length < CONTROLS.length) return { result: 'ok', state: { ...state, locked } };
    if (state.phase === state.phases.length) {
      return { result: 'solved', state: { ...state, locked, trap: null, solved: true } };
    }
    return { result: 'ok', state: { ...state, ...freshPhase(), phase: state.phase + 1 } };
  },

  tick(state) {
    if (state.solved) return null;
    const phaseSeconds = state.phaseSeconds + 1;
    const next = current(state).traps.find(({ at }) => at === phaseSeconds);
    let trap = state.trap;
    if (trap && trap.until <= phaseSeconds) trap = null;
    if (next) {
      trap = {
        ...next,
        id: `${state.phase}-${state.attempts}-${next.at}`,
        until: next.at + DURATION[next.type],
      };
    }
    return { result: 'ok', state: { ...state, phaseSeconds, trap } };
  },

  redistribute(state, slots) {
    return { ...state, slots: [...slots] };
  },
};

export const { setup, viewFor, screenView, handleAction, tick } = override;
export default override;

/**
 * @type {{ solution: (state: OverrideState) => string,
 *   solve: (state: OverrideState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const { targets } = current(state);
    return `Phase ${state.phase} · ${CONTROLS.map((control) => `${LABELS[control]} : ${targets[control]}`).join(' · ')}`;
  },

  solve(state, slots) {
    if (state.solved || slots.length === 0) return [];
    const pieces = distribute(CONTROLS, slots);
    const { targets } = current(state);
    const values = { ...state.values };
    /** @type {[Slot, unknown][]} */
    const steps = [];
    for (const slot of slots) {
      for (const control of pieces[slot]) {
        if (state.locked.includes(control)) continue;
        let dir = 1;
        if (control === 'dial' || control === 'sigil') {
          /** @type {(string | number)[]} */
          const positions = POSITIONS[control];
          const forward =
            (positions.indexOf(targets[control]) -
              positions.indexOf(values[control]) +
              positions.length) %
            positions.length;
          if (forward > positions.length / 2) dir = -1;
        }
        if (control === 'button' && values.button > targets.button) {
          steps.push([slot, { type: 'turn', control, dir: -1 }]);
          values.button = 0;
        }
        while (values[control] !== targets[control]) {
          steps.push([slot, { type: 'turn', control, dir: direction(state, control, dir) }]);
          Object.assign(values, { [control]: turn(values, control, dir) });
        }
        steps.push([slot, { type: 'lock', control }]);
      }
    }
    return steps;
  },
};
