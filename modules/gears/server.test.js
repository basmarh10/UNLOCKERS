import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import gears, { debug, wingDirection } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => gears.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('gears', () => {
  it('deux roues qui s’engrènent tournent en sens inverse, un axe commun ne change rien', () => {
    expect(wingDirection('cw', [], null)).toBe('ccw'); // manivelle → aile directement
    expect(wingDirection('cw', ['Lion'], null)).toBe('cw');
    expect(wingDirection('cw', ['Lion', 'Aigle'], null)).toBe('ccw');
    expect(wingDirection('cw', ['Lion', 'Aigle'], ['Lion', 'Aigle'])).toBe('cw');
  });

  for (const n of [2, 3, 4]) {
    it(`la solution fait monter l'aile par le chemin ouvert (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const { path, dir } = state.solution;
        expect(path).toBe(state.open);
        expect(state.paths[path]).not.toContain(state.cracked);
        expect(state.paths[path === 'A' ? 'B' : 'A']).toContain(state.cracked);
        expect(wingDirection(dir, state.paths[path], state.axle)).toBe(state.wing);
        expect(state.axle !== null).toBe(n >= 3 && state.paths[path].length >= 2);
      }
    });

    it(`chaque information est sur un téléphone (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(5, n);
      const views = slots.map((s) => gears.viewFor(state, s, slots));
      expect(views.filter((v) => v.cracked)).toHaveLength(1);
      expect(views.filter((v) => v.note)).toHaveLength(1);
      expect(views.filter((v) => v.controls)).toHaveLength(1);
      views.forEach((v) => expect(JSON.stringify(v)).not.toContain('solution'));
    });
  }

  it('bonne combinaison = résolu, sinon erreur', () => {
    const slots = SLOT_SETS[3];
    const state = make(9, 3);
    const [[operator, action]] = debug.solve(state, slots);
    expect(gears.handleAction(state, operator, action, slots).result).toBe('solved');
    const wrongDir = { ...action, dir: action.dir === 'cw' ? 'ccw' : 'cw' };
    expect(gears.handleAction(state, operator, wrongDir, slots).result).toBe('error');
    const wrongPath = { ...action, path: action.path === 'A' ? 'B' : 'A' };
    expect(gears.handleAction(state, operator, wrongPath, slots).result).toBe('error');
    expect(() => gears.handleAction(state, 'P1', action, slots)).toThrow();
    expect(() =>
      gears.handleAction(state, operator, { type: 'engage', path: 'C' }, slots),
    ).toThrow();
  });
});
