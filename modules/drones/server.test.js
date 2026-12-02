import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import drones, { carveMaze, droneAt, shortestPath } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => drones.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('drones', () => {
  it('le labyrinthe relie toutes les cases (labyrinthe parfait)', () => {
    for (const size of [5, 6]) {
      const open = carveMaze(createRng(size), size);
      expect(open).toHaveLength(size * size - 1);
    }
  });

  for (const n of [2, 3, 4]) {
    it(`taille, drones et pièges selon le nombre de joueurs (${n})`, () => {
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(seed, n);
        expect(state.size).toBe(n === 2 ? 5 : 6);
        expect(state.drones).toHaveLength(n <= 2 ? 0 : n - 2);
        expect(state.traps).toHaveLength(n >= 4 ? 2 : 0);
        expect(shortestPath(state).length).toBeGreaterThan(0);
      }
    });

    it(`le plan couvre toute la grille, le pilote ne l'a pas (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => drones.viewFor(state, s, slots));
      const pilot = views.find((v) => v.controls);
      expect(pilot.blueprint).toBeUndefined();
      const cells = views.flatMap((v) => v.blueprint?.cells ?? []);
      expect(cells).toHaveLength(state.size * state.size);
      expect(views.filter((v) => v.traps)).toHaveLength(n >= 4 ? 1 : 0);
    });
  }

  it('suivre le chemin le plus court sort du labyrinthe (sans drone)', () => {
    const slots = SLOT_SETS[2];
    let state = make(7, 2);
    let last;
    for (const dir of shortestPath(state)) {
      last = drones.handleAction(state, 'P2', { type: 'move', dir }, slots);
      state = last.state;
    }
    expect(last.result).toBe('solved');
  });

  it('foncer dans un mur = erreur, l’agent ne bouge pas', () => {
    const slots = SLOT_SETS[2];
    const state = make(8, 2);
    // Depuis le départ (en bas à gauche), aller à gauche sort de la grille : mur.
    const out = drones.handleAction(state, 'P2', { type: 'move', dir: 'left' }, slots);
    expect(out.result).toBe('error');
    expect(out.state.agent).toEqual(state.start);
  });

  it('un drone qui rejoint l’agent le renvoie au départ', () => {
    const state = make(9, 3);
    const drone = state.drones[0];
    const next = droneAt(drone, state.size, state.clock + 1);
    const out = drones.tick({ ...state, agent: next }, SLOT_SETS[3]);
    expect(out.result).toBe('error');
    expect(out.state.agent).toEqual(state.start);
  });

  it('refuse les autres joueurs et les actions mal formées', () => {
    const slots = SLOT_SETS[3];
    const state = make(10, 3);
    expect(() => drones.handleAction(state, 'P1', { type: 'move', dir: 'up' }, slots)).toThrow();
    expect(() => drones.handleAction(state, 'P2', { type: 'move', dir: 'nord' }, slots)).toThrow();
  });
});
