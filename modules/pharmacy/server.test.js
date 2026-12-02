import { describe, expect, it } from 'vitest';
import pharmacy, { PIECES } from './server.js';

/** Générateur à graine (mulberry32), pour des tests reproductibles. */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SLOT_SETS = {
  2: ['P1', 'P2'],
  3: ['P1', 'P2', 'P3'],
  4: ['P1', 'P2', 'P3', 'P4'],
};

const make = (seed = 1, slots = SLOT_SETS[4]) => pharmacy.setup({ slots, rng: rngFrom(seed) });

describe('pharmacy.setup', () => {
  it('génère un état valide pour 500 graines', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      const state = make(seed);
      const target = state.registry[state.prescription.drug];
      const withTarget = state.bottles
        .map((b, i) => ({ ...b, index: i + 1 }))
        .filter((b) => b.symbol === target);

      expect(state.bottles).toHaveLength(6);
      expect(new Set(Object.values(state.registry)).size).toBe(6);
      expect(withTarget).toHaveLength(2);
      const good = withTarget.find((b) => b.index === state.solution.bottle);
      const decoy = withTarget.find((b) => b.index !== state.solution.bottle);
      expect(state.contaminated).not.toContain(good.color);
      expect(state.contaminated).toContain(decoy.color);
      expect(state.contaminated).toHaveLength(2);
      expect(Object.keys(state.dosage)).toHaveLength(4);
      expect(state.dosage[state.prescription.patient]).toBe(state.solution.doses);
      Object.values(state.dosage).forEach((d) => expect(d).toBeGreaterThanOrEqual(1));
      Object.values(state.dosage).forEach((d) => expect(d).toBeLessThanOrEqual(4));
    }
  });

  it('même graine = même état', () => {
    expect(make(42)).toEqual(make(42));
  });

  it('le préparateur est la première place', () => {
    expect(make(3, ['P2', 'P4']).controller).toBe('P2');
  });
});

describe('pharmacy.viewFor', () => {
  for (const n of [2, 3, 4]) {
    it(`répartit les 4 pièces à ${n} joueurs`, () => {
      const slots = SLOT_SETS[n];
      const state = make(7, slots);
      const views = slots.map((slot) => pharmacy.viewFor(state, slot, slots));
      const types = views.flatMap((v) => v.pieces.map((p) => p.type));

      expect(types.sort()).toEqual(PIECES.map((p) => p.type).sort());
      expect(views.filter((v) => v.canAct)).toHaveLength(1);
      expect(views[0].canAct).toBe(true);
      views.forEach((v) => {
        const mine = v.pieces.map((p) => p.type);
        expect(mine.includes('prescription') && mine.includes('registry')).toBe(false);
        expect(JSON.stringify(v)).not.toContain('solution');
      });
    });
  }

  it('suit la table de la fiche à 3 joueurs', () => {
    const slots = SLOT_SETS[3];
    const state = make(9, slots);
    const typesOf = (slot) => pharmacy.viewFor(state, slot, slots).pieces.map((p) => p.type);
    expect(typesOf('P1')).toEqual(['prescription', 'dosage']);
    expect(typesOf('P2')).toEqual(['registry']);
    expect(typesOf('P3')).toEqual(['safety']);
  });

  it('redistribue si le préparateur est parti', () => {
    const state = make(5, SLOT_SETS[3]);
    const remaining = ['P2', 'P3'];
    const view = pharmacy.viewFor(state, 'P2', remaining);
    expect(view.canAct).toBe(true);
    expect(view.controller).toBe('P2');
  });

  it("ne révèle pas la solution à l'écran", () => {
    const view = pharmacy.screenView(make(11));
    expect(view.bottles).toHaveLength(6);
    expect(JSON.stringify(view)).not.toContain('solution');
  });
});

describe('pharmacy.handleAction', () => {
  const state = make(13);
  const { bottle, doses } = state.solution;
  const act = (action, slot = 'P1') => pharmacy.handleAction(state, slot, action);

  it('bonne réponse → solved', () => {
    expect(act({ type: 'administer', bottle, doses }).result).toBe('solved');
  });

  it('mauvais flacon → error, état inchangé', () => {
    const out = act({ type: 'administer', bottle: (bottle % 6) + 1, doses });
    expect(out.result).toBe('error');
    expect(out.state).toEqual(state);
  });

  it('mauvaises doses → error', () => {
    expect(act({ type: 'administer', bottle, doses: (doses % 4) + 1 }).result).toBe('error');
  });

  it('refuse une place sans contrôles (exception, pas d’erreur comptée)', () => {
    expect(() => act({ type: 'administer', bottle, doses }, 'P2')).toThrow();
  });

  it('refuse une action mal formée', () => {
    expect(() => act({ type: 'administer', bottle: 7, doses })).toThrow();
    expect(() => act({ type: 'administer', bottle, doses: 0 })).toThrow();
    expect(() => act({ type: 'open', bottle, doses })).toThrow();
    expect(() => act(null)).toThrow();
  });

  it('accepte le nouveau préparateur si les places présentes sont fournies', () => {
    const out = pharmacy.handleAction(state, 'P2', { type: 'administer', bottle, doses }, [
      'P2',
      'P3',
    ]);
    expect(out.result).toBe('solved');
  });
});
