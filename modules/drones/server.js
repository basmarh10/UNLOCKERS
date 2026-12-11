// @ts-check
/**
 * Énigme « Les drones » (Néo-Paris 2087, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * L'agent doit traverser le laboratoire du Cartographe. Les murs laser sont invisibles à
 * l'écran : seul le plan (sur un autre téléphone, coupé en deux à partir de 3 joueurs) les
 * montre. À 4 joueurs, deux pilotes se partagent les flèches et un des plans est
 * accompagné du relevé des pièges invisibles. Des drones patrouillent (hook `tick`).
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
 * @typedef {Pick<DronesState, 'size' | 'open' | 'start' | 'exit' | 'drones' | 'traps'>} Layout
 */

export const DIRS = Object.freeze({
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
});

const MAX_LAYOUT_ATTEMPTS = 16;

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

const patrolPeriod = (/** @type {number} */ size) => (size - 1) * 2;

/**
 * Position d'un drone : aller-retour sur sa ligne, une case par seconde.
 * @param {Drone} drone
 * @param {number} size
 * @param {number} clock
 */
export function droneAt(drone, size, clock) {
  const period = patrolPeriod(size);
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
  /** @type {readonly Slot[] | undefined} */ slots,
) {
  const pilot = slots ? pilotOf(state, slots) : state.pilot;
  const vPilot = slots ? vPilotOf(state, slots) : state.vPilot;
  if (!vPilot) return slot === pilot ? ['up', 'down', 'left', 'right'] : [];
  if (slot === pilot) return ['left', 'right'];
  if (slot === vPilot) return ['up', 'down'];
  return [];
}

/**
 * Chemin le plus court du départ à la sortie par les passages ouverts.
 * @param {Pick<Layout, 'open' | 'start' | 'exit'>} state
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

/**
 * Vérifie les déplacements à phase constante et les attentes d'un tick.
 * Le départ est hors patrouille : on peut y attendre n'importe quelle phase.
 * @param {Layout} layout
 */
function hasSafePath(layout) {
  const { size, start, exit, drones, traps } = layout;
  const open = new Set(layout.open);
  const period = drones.length ? patrolPeriod(size) : 1;
  const cellKey = (/** @type {Cell} */ cell) => `${cell.x},${cell.y}`;
  const trapKeys = traps.map(cellKey);
  const blocked = Array.from(
    { length: period },
    (_, phase) => new Set([...trapKeys, ...drones.map((d) => cellKey(droneAt(d, size, phase)))]),
  );
  /** @type {{ cell: Cell, phase: number }[]} */
  const queue = [];
  const seen = new Set();
  const visit = (/** @type {Cell} */ cell, /** @type {number} */ phase) => {
    const key = cellKey(cell);
    const phaseKey = `${phase}:${key}`;
    if (blocked[phase].has(key) || seen.has(phaseKey)) return;
    seen.add(phaseKey);
    queue.push({ cell, phase });
  };

  visit(start, 0);
  for (let i = 0; i < queue.length; i += 1) {
    const { cell, phase } = queue[i];
    if (same(cell, exit)) return true;
    for (const { dx, dy } of Object.values(DIRS)) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      if (open.has(passage(cell, next))) visit(next, phase);
    }
    visit(cell, (phase + 1) % period);
  }
  return false;
}

/**
 * Place les pièges hors du chemin le plus court.
 * @param {() => number} rng
 * @param {Layout} layout
 */
function placeTraps(rng, layout) {
  const { start, size } = layout;
  const onPath = new Set([`${start.x},${start.y}`]);
  let c = start;
  for (const dir of shortestPath(layout)) {
    const { dx, dy } = DIRS[/** @type {keyof typeof DIRS} */ (dir)];
    c = { x: c.x + dx, y: c.y + dy };
    onPath.add(`${c.x},${c.y}`);
  }
  const free = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) if (!onPath.has(`${x},${y}`)) free.push({ x, y });
  }
  return shuffle(rng, free).slice(0, 2);
}

/**
 * @param {() => number} rng
 * @param {number} n
 * @returns {Layout}
 */
function generateLayout(rng, n) {
  const size = n <= 2 ? 5 : 6;
  const start = { x: 0, y: size - 1 };
  const exit = { x: size - 1, y: 0 };
  const rows = Array.from({ length: size - 2 }, (_, i) => i + 1);
  const droneCount = Math.max(0, n - 2);

  for (let attempt = 0; attempt < MAX_LAYOUT_ATTEMPTS; attempt += 1) {
    const open = carveMaze(rng, size);
    const drones = shuffle(rng, rows)
      .slice(0, droneCount)
      .map((row) => ({ row, offset: randInt(rng, 0, patrolPeriod(size) - 1) }));
    /** @type {Layout} */
    const layout = { size, open, start, exit, drones, traps: [] };
    if (n >= 4) layout.traps = placeTraps(rng, layout);
    if (hasSafePath(layout)) return layout;
  }

  // Repli : les lignes se rejoignent dans la colonne de droite. À la phase zéro,
  // les drones sont à gauche et le trajet par le bas puis à droite évite les pièges.
  const open = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 1; x < size; x += 1) {
      open.push(passage({ x: x - 1, y }, { x, y }));
    }
    if (y > 0) open.push(passage({ x: exit.x, y: y - 1 }, { x: exit.x, y }));
  }
  const drones = rows.slice(0, droneCount).map((row) => ({ row, offset: 0 }));
  const traps =
    n >= 4
      ? [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ]
      : [];
  return { size, open, start, exit, drones, traps };
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<DronesState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const layout = generateLayout(rng, n);
    return {
      ...layout,
      agent: layout.start,
      clock: 0,
      pilotIndex: 1,
      pilot: /** @type {Slot} */ (controllerAt(slots, 1)),
      vPilotIndex: n >= 4 ? 3 : null,
      vPilot: n >= 4 ? /** @type {Slot} */ (controllerAt(slots, 3)) : null,
      flash: null,
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const pilot = pilotOf(state, slots);
    const vPilot = vPilotOf(state, slots);
    const piece = piecesBySlot(state, slots)[slot];
    /** @type {any} */
    const view = {
      size: state.size,
      pilot,
      vPilot,
      splitPlan: slots.length >= 3,
      hasDrones: state.drones.length > 0,
      solved: state.solved,
    };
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
    const a = /** @type {{ type?: unknown, dir?: unknown }} */ (action ?? {});
    if (a.type !== 'move' || typeof a.dir !== 'string' || !(a.dir in DIRS)) {
      throw new Error('Action inconnue');
    }
    if (!dirsOf(state, slot, slots).includes(a.dir))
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
 * Le bac à sable exécute les actions de `solve` en boucle synchrone et les ticks
 * arrivent séparément. `solve` renvoie le chemin le plus court. Si les drones
 * bloquent le passage, jouer les déplacements à la main en attendant les phases sûres.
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
