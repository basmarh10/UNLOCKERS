import { describe, expect, it } from 'vitest';
import { matching } from '../kit/deduction.js';
import { createRng } from '../kit/rng.js';
import holograms, { debug } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => holograms.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('holograms', () => {
  for (const n of [2, 3, 4]) {
    it(`un seul fondateur correspond, chaque souvenir compte (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const target = state.founders[state.target];
        expect(new Set(state.founders.map((f) => JSON.stringify(f))).size).toBe(5);
        expect(state.clues).toHaveLength(n <= 2 ? 3 : 4);
        expect(matching(state.founders, target, state.clues)).toHaveLength(1);
        for (const c of state.clues) {
          const without = state.clues.filter((x) => x !== c);
          expect(matching(state.founders, target, without).length).toBeGreaterThan(1);
        }
      }
    });

    it(`les souvenirs sont répartis entre tous les joueurs (${n})`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => holograms.viewFor(state, s, slots));
      expect(views.flatMap((v) => v.memories)).toHaveLength(state.clues.length);
      views.forEach((v) => expect(v.memories.length).toBeGreaterThan(0));
      expect(views.filter((v) => v.names)).toHaveLength(1);
      views.forEach((v) => expect(v.memories.length).toBeLessThan(state.clues.length));
    });
  }

  it('bon hologramme = résolu, mauvais = erreur', () => {
    const slots = SLOT_SETS[3];
    const state = make(5, 3);
    const [[accuser, action]] = debug.solve(state, slots);
    expect(holograms.handleAction(state, accuser, action, slots).result).toBe('solved');
    const wrong = { type: 'accuse', founder: ((state.target + 1) % 5) + 1 };
    expect(holograms.handleAction(state, accuser, wrong, slots).result).toBe('error');
    expect(() => holograms.handleAction(state, 'P1', action, slots)).toThrow();
    expect(() =>
      holograms.handleAction(state, accuser, { type: 'accuse', founder: 8 }, slots),
    ).toThrow();
  });
});
