// @ts-check
/**
 * Énigme « Les drones » (Néo-Paris 2087, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * L'agent doit traverser le laboratoire du Cartographe. Les murs laser sont invisibles à
 * l'écran : seul le plan (sur un autre téléphone, coupé en deux à partir de 3 joueurs) les
 * montre. Le pilote a les flèches. Des drones patrouillent (hook `tick`) ; à 4 joueurs,
 * deux pièges invisibles ne figurent que sur un téléphone.
 * Mur = erreur (l'agent reste sur place) ; drone ou piège = erreur et retour au départ.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt } from '../kit/pieces.js';
import { randInt, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {{ x: number, y: number }} Cell
 * @typedef {{ row: number, offset: number }} Drone  patrouille aller-retour sur une ligne
 * @typedef {object} DronesState
 * @property {number} size
 * @property {string[]} open        passages ouverts entre cellules voisines ("x,y|x,y")
 * @property {Cell} start
 * @property {Cell} exit
 * @property {Cell} agent
 * @property {Drone[]} drones
 * @property {Cell[]} traps
 * @property {number} clock
 * @property {number} pilotIndex
 * @property {Slot} pilot           pilote (à 4 joueurs : gauche et droite seulement)
 * @property {number | null} vPilotIndex  second pilote, haut et bas (4 joueurs), sinon null
 * @property {Slot | null} vPilot
 * @property {string | null} flash  dernier incident ('wall' | 'drone' | 'trap'), pour l'écran
 * @property {boolean} solved
 */

export const DIRS = Object.freeze({
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
});

/** Clé d'un passage, indépendante du sens. */
export const passage = (/** @type {Cell} */ a, /** @type {Cell} */ b) =>
  [`${a.x},${a.y}`, `${b.x},${b.y}`].sort().join('|');

/**
 * Labyrinthe parfait (un seul chemin entre deux cases) par parcours en profondeur.
 * @param {() => number} rng
 * @param {number} size
 * @returns {string[]}
 */
export function carveMaze(rng, size) {
  const seen = new Set(['0,0']);
  const stack = [{ x: 0, y: 0 }];
  /** @type {string[]} */
  const open = [];
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const next = shuffle(rng, Object.values(DIRS))
      .map(({ dx, dy }) => ({ x: cell.x + dx, y: cell.y + dy }))
      .find((c) => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size && !seen.has(`${c.x},${c.y}`));
    if (!next) {
      stack.pop();
      continue;
    }
    seen.add(`${next.x},${next.y}`);
    open.push(passage(cell, next));
    stack.push(next);
  }
  return open;
}

/**
 * Position d'un drone : aller-retour sur sa ligne, une case par seconde.
 * @param {Drone} drone
 * @param {number} size
 * @param {number} clock
 */
export function droneAt(drone, size, clock) {
  const period = (size - 1) * 2;
  const t = (clock + drone.offset) % period;
  return { x: t < size ? t : period - t, y: drone.row };
}

/** @param {Cell} a @param {Cell} b */
const same = (a, b) => a.x === b.x && a.y === b.y;

/**
 * Murs d'une case (true = mur), dans l'ordre haut, droite, bas, gauche.
 * @param {DronesState} state
 * @param {Cell} c
 */
function wallsOf(state, c) {
  const has = (/** @type {Cell} */ o) =>
    o.x < 0 ||
    o.y < 0 ||
    o.x >= state.size ||
    o.y >= state.size ||
    !state.open.includes(passage(c, o));
  return {
    up: has({ x: c.x, y: c.y - 1 }),
    right: has({ x: c.x + 1, y: c.y }),
    down: has({ x: c.x, y: c.y + 1 }),
    left: has({ x: c.x - 1, y: c.y }),
  };
}

/**
 * Pièces : le plan (entier ou en deux moitiés de colonnes), les pièges (4 joueurs).
 * Le pilote (index 1) n'a pas de plan.
 * @param {DronesState} state
 * @param {readonly Slot[]} slots
 */
function piecesBySlot(state, slots) {
  const pilots = [pilotOf(state, slots), vPilotOf(state, slots)];
  const others = slots.filter((s) => !pilots.includes(s));
  const half = Math.ceil(state.size / 2);
  /** @type {Record<string, { cols?: [number, number], traps?: boolean }>} */
  const bySlot = {};
  if (others.length === 0) return bySlot;
  if (others.length === 1) {
    bySlot[others[0]] = { cols: [0, state.size - 1], traps: state.traps.length > 0 };
  } else {
    bySlot[others[0]] = { cols: [0, half - 1] };
    bySlot[others[1]] = { cols: [half, state.size - 1] };
    if (state.traps.length) {
      const holder = others.length > 2 ? others[2] : others[others.length - 1];
      bySlot[holder] = { ...(bySlot[holder] ?? {}), traps: true };
    }
  }
  return bySlot;
}

/**
 * @param {DronesState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function pilotOf(state, slots) {
  return slots.includes(state.pilot)
    ? state.pilot
    : /** @type {Slot} */ (controllerAt(slots, state.pilotIndex));
}

/**
 * Second pilote (haut et bas) à 4 joueurs ; null sinon.
 * @param {DronesState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot | null}
 */
export function vPilotOf(state, slots) {
  if (state.vPilotIndex === null || slots.length < 4) return null;
  return state.vPilot && slots.includes(state.vPilot)
    ? state.vPilot
    : /** @type {Slot} */ (controllerAt(slots, state.vPilotIndex));
}

/** Directions qu'une place peut jouer. */
export function dirsOf(
  /** @type {DronesState} */ state,
  /** @type {Slot} */ slot,
  /** @type {readonly Slot[]} */ slots,
) {
  const pilot = pilotOf(state, slots);
  const vPilot = vPilotOf(state, slots);
  if (!vPilot) return slot === pilot ? ['up', 'down', 'left', 'right'] : [];
  if (slot === pilot) return ['left', 'right'];
  if (slot === vPilot) return ['up', 'down'];
  return [];
}

/**
 * Chemin le plus court du départ à la sortie (pour le debug et les tests).
 * @param {DronesState} state
 * @returns {string[]} directions
 */
export function shortestPath(state) {
  /** @type {Map<string, { from: string | null, dir: string | null }>} */
  const prev = new Map([[`${state.start.x},${state.start.y}`, { from: null, dir: null }]]);
  const queue = [state.start];
  while (queue.length) {
    const c = /** @type {Cell} */ (queue.shift());
    if (same(c, state.exit)) break;
    for (const [dir, { dx, dy }] of Object.entries(DIRS)) {
      const n = { x: c.x + dx, y: c.y + dy };
      const key = `${n.x},${n.y}`;
      if (prev.has(key) || !state.open.includes(passage(c, n))) continue;
      prev.set(key, { from: `${c.x},${c.y}`, dir });
      queue.push(n);
    }
  }
  /** @type {string[]} */
  const dirs = [];
  let key = `${state.exit.x},${state.exit.y}`;
  while (prev.get(key)?.from) {
    const step = /** @type {{ from: string, dir: string }} */ (prev.get(key));
    dirs.unshift(step.dir);
    key = step.from;
  }
  return dirs;
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<DronesState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const size = n <= 2 ? 5 : 6;
    const open = carveMaze(rng, size);
    const start = { x: 0, y: size - 1 };
    const exit = { x: size - 1, y: 0 };
    const rows = shuffle(
      rng,
      Array.from({ length: size - 2 }, (_, i) => i + 1),
    );
    const droneCount = n <= 2 ? 0 : n - 2;
    const drones = rows
      .slice(0, droneCount)
      .map((row) => ({ row, offset: randInt(rng, 0, (size - 1) * 2 - 1) }));
    /** @type {DronesState} */
    const draft = {
      size,
      open,
      start,
      exit,
      agent: start,
      drones,
      traps: [],
      clock: 0,
      pilotIndex: 1,
      pilot: /** @type {Slot} */ (controllerAt(slots, 1)),
      vPilotIndex: n >= 4 ? 3 : null,
      vPilot: n >= 4 ? /** @type {Slot} */ (controllerAt(slots, 3)) : null,
      flash: null,
      solved: false,
    };
    if (n >= 4) {
      // Pièges : hors du chemin le plus court (sinon la partie serait bloquée).
      const onPath = new Set([`${start.x},${start.y}`]);
      let c = start;
      for (const dir of shortestPath(draft)) {
        const { dx, dy } = DIRS[/** @type {keyof typeof DIRS} */ (dir)];
        c = { x: c.x + dx, y: c.y + dy };
        onPath.add(`${c.x},${c.y}`);
      }
      const free = [];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) if (!onPath.has(`${x},${y}`)) free.push({ x, y });
      }
      draft.traps = shuffle(rng, free).slice(0, 2);
    }
    return draft;
  },

  viewFor(state, slot, slots) {
    const pilot = pilotOf(state, slots);
    const piece = piecesBySlot(state, slots)[slot];
    /** @type {any} */
    const view = { size: state.size, pilot, solved: state.solved };
    const dirs = dirsOf(state, slot, slots);
    if (dirs.length) view.controls = { dirs, shared: dirs.length < 4 };
    if (piece?.cols) {
      const [from, to] = piece.cols;
      view.blueprint = { from, to, cells: [] };
      for (let y = 0; y < state.size; y += 1) {
        for (let x = from; x <= to; x += 1) {
          view.blueprint.cells.push({ x, y, walls: wallsOf(state, { x, y }) });
        }
      }
      view.start = state.start;
      view.exit = state.exit;
    }
    if (piece?.traps) view.traps = state.traps;
    return view;
  },

  screenView(state) {
    return {
      size: state.size,
      start: state.start,
      exit: state.exit,
      agent: state.agent,
      drones: state.drones.map((d) => droneAt(d, state.size, state.clock)),
      flash: state.flash,
      solved: state.solved,
    };
  },

  /**
   * `{ type: 'move', dir: 'up' | 'down' | 'left' | 'right' }` par le pilote.
   * @param {DronesState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const present = slots ?? [state.pilot, ...(state.vPilot ? [state.vPilot] : [])];
    const a = /** @type {{ type?: unknown, dir?: unknown }} */ (action ?? {});
    if (a.type !== 'move' || typeof a.dir !== 'string' || !(a.dir in DIRS)) {
      throw new Error('Action inconnue');
    }
    if (!dirsOf(state, slot, present).includes(a.dir))
      throw new Error('Ce n’est pas votre direction');
    if (state.solved) throw new Error('Déjà sorti');
    const { dx, dy } = DIRS[/** @type {keyof typeof DIRS} */ (a.dir)];
    const next = { x: state.agent.x + dx, y: state.agent.y + dy };
    if (!state.open.includes(passage(state.agent, next))) {
      return { result: 'error', state: { ...state, flash: 'wall' } };
    }
    const hitDrone = state.drones.some((d) => same(droneAt(d, state.size, state.clock), next));
    const hitTrap = state.traps.some((t) => same(t, next));
    if (hitDrone || hitTrap) {
      return {
        result: 'error',
        state: { ...state, agent: state.start, flash: hitDrone ? 'drone' : 'trap' },
      };
    }
    const solved = same(next, state.exit);
    return {
      result: solved ? 'solved' : 'ok',
      state: { ...state, agent: next, flash: null, solved },
    };
  },

  /** Chaque seconde : les drones avancent ; s'ils tombent sur l'agent, retour au départ. */
  tick(state) {
    if (state.solved || state.drones.length === 0) return null;
    const clock = state.clock + 1;
    const caught = state.drones.some((d) => same(droneAt(d, state.size, clock), state.agent));
    if (caught && !same(state.agent, state.start)) {
      return { result: 'error', state: { ...state, clock, agent: state.start, flash: 'drone' } };
    }
    return { result: 'ok', state: { ...state, clock, flash: null } };
  },
};

/**
 * Aide au debug (bac à sable uniquement). `solve` suit le chemin le plus court (sans
 * attendre les drones : à rejouer si un drone passe).
 * @type {{ solution: (state: DronesState) => string, solve: (state: DronesState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const traps = state.traps.map((t) => `${String.fromCharCode(65 + t.x)}${t.y + 1}`).join(', ');
    return `Chemin : ${shortestPath(state).join(' → ')}${traps ? ` · pièges : ${traps}` : ''}`;
  },
  solve(state, slots) {
    return shortestPath(state).map((dir) => [
      /** @type {Slot} */ (slots.find((s) => dirsOf(state, s, slots).includes(dir))),
      { type: 'move', dir },
    ]);
  },
};
