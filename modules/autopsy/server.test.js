import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import autopsy, { REVEAL_SECONDS, SWEEP, WEAPONS, debug, lanternAt, matching } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => autopsy.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

/** Avance l'horloge jusqu'à ce que la lanterne quitte (ou atteigne) un drap. */
function tickUntil(state, predicate) {
  let s = state;
  for (let i = 0; i < 40 && !predicate(s); i += 1) s = autopsy.tick(s, []).state;
  return s;
}

describe('autopsy.setup', () => {
  for (const n of [2, 3, 4]) {
    it(`le signalement désigne un seul corps, chaque trait compte (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const target = state.bodies[state.target];
        expect(new Set(state.bodies.map((b) => JSON.stringify(b))).size).toBe(5);
        expect(state.traits).toHaveLength(Math.min(4, n));
        expect(matching(state.bodies, target, state.traits)).toHaveLength(1);
        // Chaque trait est nécessaire : sans lui, au moins deux corps restent possibles.
        for (const t of state.traits) {
          const without = state.traits.filter((x) => x !== t);
          expect(matching(state.bodies, target, without).length).toBeGreaterThan(1);
        }
      }
    });
  }

  it('même graine = même état', () => {
    expect(make(8)).toEqual(make(8));
  });
});

describe('autopsy.viewFor', () => {
  for (const n of [2, 3, 4]) {
    it(`l'examinateur ne voit aucun trait, les témoins se partagent tout (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => autopsy.viewFor(state, s, slots));
      const examiner = views.filter((v) => v.role === 'examiner');
      expect(examiner).toHaveLength(1);
      expect(examiner[0]).not.toHaveProperty('traits');
      const traits = views.flatMap((v) => v.traits ?? []);
      expect(traits).toHaveLength(state.traits.length);
      expect(views.filter((v) => v.reference)).toHaveLength(1);
      views.forEach((v) => expect(JSON.stringify(v)).not.toContain('"target"'));
    });
  }
});

describe('autopsy.handleAction', () => {
  const slots = SLOT_SETS[3];

  it('soulever un drap hors de la lanterne le montre à l’examinateur seulement', () => {
    let state = make(4);
    const free = (lanternAt(state) + 2) % 5;
    const out = autopsy.handleAction(state, 'P1', { type: 'lift', body: free + 1 }, slots);
    expect(out.result).toBe('ok');
    state = out.state;
    expect(autopsy.viewFor(state, 'P1', slots).revealed.body).toBe(free + 1);
    expect(autopsy.viewFor(state, 'P2', slots)).not.toHaveProperty('revealed');
    // Le drap retombe après REVEAL_SECONDS secondes.
    for (let i = 0; i < REVEAL_SECONDS; i += 1) state = autopsy.tick(state, slots).state;
    expect(state.revealed).toBeNull();
  });

  it('soulever le drap éclairé par la lanterne = erreur', () => {
    const state = make(5);
    const lit = lanternAt(state);
    const out = autopsy.handleAction(state, 'P1', { type: 'lift', body: lit + 1 }, slots);
    expect(out.result).toBe('error');
  });

  it('la lanterne balaie les draps', () => {
    const state = make(6);
    const seen = new Set();
    let s = state;
    for (let i = 0; i < SWEEP.length * state.period; i += 1) {
      seen.add(lanternAt(s));
      s = autopsy.tick(s, slots).state;
    }
    expect(seen.size).toBe(5);
  });

  it('mauvais corps = erreur, bon corps = étape 2, bonne arme = résolu', () => {
    const state = make(7);
    const wrong = ((state.target + 1) % 5) + 1;
    expect(autopsy.handleAction(state, 'P1', { type: 'identify', body: wrong }, slots).result).toBe(
      'error',
    );
    const step2 = autopsy.handleAction(
      state,
      'P1',
      { type: 'identify', body: state.target + 1 },
      slots,
    ).state;
    expect(step2.step).toBe(2);
    const bullet = autopsy.viewFor(step2, 'P1', slots).bullet;
    const weapon = WEAPONS.find((w) => w.id === state.weapon);
    expect(bullet).toEqual({ caliber: weapon.caliber, tip: weapon.tip });
    const other = WEAPONS.find((w) => w.id !== state.weapon);
    expect(
      autopsy.handleAction(step2, 'P1', { type: 'weapon', weapon: other.id }, slots).result,
    ).toBe('error');
    expect(
      autopsy.handleAction(step2, 'P1', { type: 'weapon', weapon: state.weapon }, slots).result,
    ).toBe('solved');
  });

  it('chaque balle désigne une seule arme', () => {
    const keys = WEAPONS.map((w) => `${w.caliber}|${w.tip}`);
    expect(new Set(keys).size).toBe(WEAPONS.length);
  });

  it('refuse les témoins et les actions mal formées', () => {
    const state = make(9);
    expect(() => autopsy.handleAction(state, 'P2', { type: 'lift', body: 1 }, slots)).toThrow();
    expect(() => autopsy.handleAction(state, 'P1', { type: 'lift', body: 9 }, slots)).toThrow();
    expect(() =>
      autopsy.handleAction(state, 'P1', { type: 'weapon', weapon: 'colt' }, slots),
    ).toThrow();
  });

  it('debug.solve résout le module à 2, 3 et 4 joueurs', () => {
    for (const n of [2, 3, 4]) {
      let state = tickUntil(make(11, n), () => true);
      const steps = debug.solve(state, SLOT_SETS[n]);
      let last = null;
      for (const [slot, action] of steps) {
        last = autopsy.handleAction(state, slot, action, SLOT_SETS[n]);
        state = last.state;
      }
      expect(last.result).toBe('solved');
    }
  });
});
