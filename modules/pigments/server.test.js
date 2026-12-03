import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import pigments, { PIGMENTS, TARGETS, breaksRule, debug } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => pigments.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('pigments', () => {
  for (const n of [2, 3, 4]) {
    it(`la solution donne bien la couleur cible (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const colors = state.solution.map((p) => PIGMENTS[p].color).sort();
        expect(colors).toEqual([...TARGETS[state.target].parts].sort());
        state.solution.forEach((p) => expect(state.jars).toContain(p));
        if (state.useRule) expect(breaksRule(state.solution)).toBe(false);
        if (n >= 4) expect(state.solution).toHaveLength(3);
      }
    });

    it(`recettes et lexique sur deux téléphones (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => pigments.viewFor(state, s, slots));
      expect(views.filter((v) => v.recipes)).toHaveLength(n >= 4 ? 2 : 1);
      const pages = views.flatMap((v) => v.recipes ?? []).map((r) => r.pigment);
      expect(pages.sort()).toEqual([...state.jars].sort());
      expect(views.filter((v) => v.lexicon)).toHaveLength(1);
      expect(views.filter((v) => v.jars)).toHaveLength(1);
      expect(views.filter((v) => v.rule)).toHaveLength(n >= 3 ? 1 : 0);
      views.forEach((v) => expect(Boolean(v.recipes && v.lexicon)).toBe(false));
      views.forEach((v) => expect(JSON.stringify(v)).not.toContain('solution'));
    });
  }

  it('bon mélange = résolu, mauvais ou interdit = erreur', () => {
    const slots = SLOT_SETS[3];
    // Cherche une partie où la règle de l'orpiment compte (couleur avec jaune et blanc).
    let state;
    for (let seed = 0; seed < 500; seed += 1) {
      state = make(seed, 3);
      if (state.solution.includes('giallolino') && state.solution.includes('biacca')) break;
    }
    const [[operator, action]] = debug.solve(state, slots);
    expect(pigments.handleAction(state, operator, action, slots).result).toBe('solved');
    const forbidden = state.solution.map((p) => (p === 'giallolino' ? 'orpimento' : p));
    expect(
      pigments.handleAction(state, operator, { type: 'mix', jars: forbidden }, slots).result,
    ).toBe('error');
    const wrong = state.jars.filter((j) => !state.solution.includes(j)).slice(0, 2);
    expect(pigments.handleAction(state, operator, { type: 'mix', jars: wrong }, slots).result).toBe(
      'error',
    );
  });

  it('sans blanc, les deux jaunes se valent ; avec blanc, seul le giallolino passe', () => {
    const slots = SLOT_SETS[3];
    for (let seed = 0; seed < 300; seed += 1) {
      const state = make(seed, 3);
      const [[operator]] = debug.solve(state, slots);
      const parts = TARGETS[state.target].parts;
      if (!parts.includes('giallo')) continue;
      const swap = (y) => state.solution.map((p) => (PIGMENTS[p].color === 'giallo' ? y : p));
      const expected = parts.includes('bianco') ? 'error' : 'solved';
      expect(
        pigments.handleAction(state, operator, { type: 'mix', jars: swap('orpimento') }, slots)
          .result,
      ).toBe(expected);
      expect(
        pigments.handleAction(state, operator, { type: 'mix', jars: swap('giallolino') }, slots)
          .result,
      ).toBe('solved');
    }
  });

  it('refuse les autres joueurs et les mélanges mal formés', () => {
    const slots = SLOT_SETS[2];
    const state = make(4, 2);
    const other = slots.find((s) => !pigments.viewFor(state, s, slots).jars);
    expect(() =>
      pigments.handleAction(state, other, { type: 'mix', jars: state.solution }, slots),
    ).toThrow();
    const operator = slots.find((s) => pigments.viewFor(state, s, slots).jars);
    expect(() =>
      pigments.handleAction(state, operator, { type: 'mix', jars: ['inconnu', 'biacca'] }, slots),
    ).toThrow();
  });
});
