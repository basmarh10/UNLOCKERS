import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import pharmacy, { DRUGS_ZH, debug, piecesOf } from './server.js';

const SLOT_SETS = {
  2: ['P1', 'P2'],
  3: ['P1', 'P2', 'P3'],
  4: ['P1', 'P2', 'P3', 'P4'],
};
const make = (seed = 1, n = 4) => pharmacy.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('pharmacy.setup', () => {
  for (const n of [2, 3, 4]) {
    it(`génère un état valide à ${n} joueurs (300 graines)`, () => {
      for (let seed = 0; seed < 300; seed += 1) {
        const state = make(seed, n);
        const target = state.registry[state.prescription.drug];
        const withTarget = state.bottles
          .map((b, i) => ({ ...b, index: i + 1 }))
          .filter((b) => b.symbol === target);

        expect(state.bottles).toHaveLength(n === 2 ? 4 : 6);
        expect(state.contaminated).toHaveLength(n === 2 ? 1 : 2);
        expect(state.useDosage).toBe(n >= 3);
        expect(withTarget).toHaveLength(2);
        const good = withTarget.find((b) => b.index === state.solution.bottle);
        const decoy = withTarget.find((b) => b.index !== state.solution.bottle);
        expect(state.contaminated).not.toContain(good.color);
        expect(state.contaminated).toContain(decoy.color);
        if (state.useDosage) {
          expect(state.dosage[state.prescription.patient]).toBe(state.solution.doses);
        } else {
          expect(state.solution.doses).toBe(1);
        }
      }
    });
  }

  it('même graine = même état', () => {
    expect(make(42)).toEqual(make(42));
  });
});

describe('pharmacy.viewFor', () => {
  for (const n of [2, 3, 4]) {
    it(`répartit les pièces à ${n} joueurs sans qu'un joueur puisse résoudre seul`, () => {
      const slots = SLOT_SETS[n];
      const state = make(7, n);
      const views = slots.map((slot) => pharmacy.viewFor(state, slot, slots));
      const types = views.flatMap((v) => v.pieces.map((p) => p.type));

      expect(types.sort()).toEqual([...piecesOf(state)].sort());
      expect(views.filter((v) => v.canAct)).toHaveLength(1);
      views.forEach((v) => {
        const mine = v.pieces.map((p) => p.type);
        // Le registre chinois et son lexique ne sont jamais sur le même téléphone.
        expect(mine.includes('registry') && mine.includes('lexicon')).toBe(false);
        expect(JSON.stringify(v)).not.toContain('solution');
      });
      // Le préparateur n'a jamais le registre ; à partir de 3 joueurs, ni le lexique.
      const controller = views.find((v) => v.canAct);
      const controllerTypes = controller.pieces.map((p) => p.type);
      expect(controllerTypes).not.toContain('registry');
      if (n >= 3) expect(controllerTypes).not.toContain('lexicon');
    });
  }

  it('le registre est en chinois seulement, le lexique fait le lien', () => {
    const slots = SLOT_SETS[2];
    const state = make(3, 2);
    const registry = pharmacy.viewFor(state, 'P1', slots).pieces.find((p) => p.type === 'registry');
    const lexicon = pharmacy.viewFor(state, 'P2', slots).pieces.find((p) => p.type === 'lexicon');
    expect(registry.entries[0]).not.toHaveProperty('fr');
    expect(Object.values(DRUGS_ZH)).toContain(registry.entries[0].zh);
    expect(lexicon.entries).toHaveLength(6);
  });

  it('redistribue si le préparateur est parti', () => {
    const state = make(5, 3); // préparateur = P3
    const remaining = ['P1', 'P2'];
    const actors = remaining.filter((s) => pharmacy.viewFor(state, s, remaining).canAct);
    expect(actors).toHaveLength(1);
    const pieces = remaining.flatMap((s) =>
      pharmacy.viewFor(state, s, remaining).pieces.map((p) => p.type),
    );
    expect(pieces.sort()).toEqual([...piecesOf(state)].sort());
  });

  it("ne révèle pas la solution à l'écran", () => {
    const view = pharmacy.screenView(make(11));
    expect(JSON.stringify(view)).not.toContain('solution');
  });
});

describe('pharmacy.handleAction', () => {
  for (const n of [2, 4]) {
    const slots = SLOT_SETS[n];
    const state = make(13, n);
    const { bottle, doses } = state.solution;
    const controller = slots.find((s) => pharmacy.viewFor(state, s, slots).canAct);
    const act = (action, slot = controller) => pharmacy.handleAction(state, slot, action, slots);

    it(`bonne réponse → solved (${n} joueurs)`, () => {
      expect(act({ type: 'administer', bottle, doses }).result).toBe('solved');
    });

    it(`mauvais flacon → error, état inchangé (${n} joueurs)`, () => {
      const out = act({ type: 'administer', bottle: (bottle % state.bottles.length) + 1, doses });
      expect(out.result).toBe('error');
      expect(out.state).toEqual(state);
    });

    it(`refuse une place sans contrôles (${n} joueurs)`, () => {
      const other = slots.find((s) => s !== controller);
      expect(() => act({ type: 'administer', bottle, doses }, other)).toThrow();
    });
  }

  it('compte les doses à partir de 3 joueurs', () => {
    const slots = SLOT_SETS[3];
    const state = make(21, 3);
    const { bottle, doses } = state.solution;
    const out = pharmacy.handleAction(
      state,
      'P3',
      { type: 'administer', bottle, doses: (doses % 4) + 1 },
      slots,
    );
    expect(out.result).toBe('error');
  });

  it('refuse une action mal formée', () => {
    const state = make(2, 4);
    const act = (action) => pharmacy.handleAction(state, 'P4', action, SLOT_SETS[4]);
    expect(() => act({ type: 'administer', bottle: 9, doses: 1 })).toThrow();
    expect(() => act({ type: 'open' })).toThrow();
    expect(() => act(null)).toThrow();
  });

  it('debug.solve résout le module', () => {
    for (const n of [2, 3, 4]) {
      const slots = SLOT_SETS[n];
      const state = make(99, n);
      const [[slot, action]] = debug.solve(state, slots);
      expect(pharmacy.handleAction(state, slot, action, slots).result).toBe('solved');
    }
  });
});
