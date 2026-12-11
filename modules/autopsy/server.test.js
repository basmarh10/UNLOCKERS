import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import autopsy, { SWEEP, WEAPONS, debug, lanternAt, matching, traitText } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => autopsy.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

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
      const witnesses = views.filter((v) => v.role === 'witness');
      witnesses.forEach((v) => expect(v.traits.length).toBeGreaterThan(0));
      const traits = witnesses.flatMap((v) => v.traits);
      expect(traits.sort()).toEqual(
        state.traits.map((t) => traitText(state.bodies[state.target], t, state.riddles)).sort(),
      );
      expect(views.filter((v) => v.reference)).toHaveLength(1);
      views.forEach((v) => expect(JSON.stringify(v)).not.toContain('"target"'));
    });

    it(`les deux écrans annoncent le drap éclairé et le suivant (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      let state = make(6, n);
      for (let i = 0; i <= SWEEP.length * state.period; i += 1) {
        const index = Math.floor(i / state.period) % SWEEP.length;
        const current = SWEEP[index];
        const next = SWEEP[(index + 1) % SWEEP.length];
        expect(autopsy.screenView(state)).toMatchObject({ lantern: current, lanternNext: next });
        expect(autopsy.viewFor(state, 'P1', slots)).toMatchObject({
          lantern: current + 1,
          lanternNext: next + 1,
        });
        state = autopsy.tick(state, slots).state;
      }
    });
  }
});

describe('autopsy.handleAction', () => {
  const slots = SLOT_SETS[3];

  it('un drap hors de la lanterne reste ouvert sans minuteur jusqu’à sa fermeture', () => {
    const out = autopsy.handleAction(make(4), 'P1', { type: 'lift', body: 5 }, slots);
    expect(out.result).toBe('ok');
    let state = out.state;
    for (let i = 0; i < 5; i += 1) {
      const tick = autopsy.tick(state, slots);
      expect(tick.result).toBe('ok');
      state = tick.state;
    }
    expect(autopsy.viewFor(state, 'P1', slots).revealed.body).toBe(5);
    expect(autopsy.viewFor(state, 'P2', slots)).not.toHaveProperty('revealed');
    expect(autopsy.handleAction(state, 'P1', { type: 'close' }, slots)).toMatchObject({
      result: 'ok',
      state: { revealed: null },
    });
  });

  it('seul l’examinateur peut refermer le drap avant d’en ouvrir ou d’en valider un autre', () => {
    let state = make(4);
    expect(() => autopsy.handleAction(state, 'P1', { type: 'close' }, slots)).toThrow();
    state = autopsy.handleAction(state, 'P1', { type: 'lift', body: 2 }, slots).state;
    expect(() => autopsy.handleAction(state, 'P2', { type: 'close' }, slots)).toThrow();
    expect(() => autopsy.handleAction(state, 'P1', { type: 'lift', body: 5 }, slots)).toThrow();
    expect(() =>
      autopsy.handleAction(state, 'P1', { type: 'identify', body: state.target + 1 }, slots),
    ).toThrow();
    state = autopsy.handleAction(state, 'P1', { type: 'close' }, slots).state;
    state = autopsy.handleAction(state, 'P1', { type: 'lift', body: 5 }, slots).state;
    state = autopsy.tick(state, slots).state;
    const arrival = autopsy.tick(state, slots);
    expect(arrival.result).toBe('ok');
    expect(autopsy.screenView(arrival.state)).toMatchObject({
      lantern: 1,
      lifted: 4,
      caughtAt: null,
    });
  });

  it('soulever le drap éclairé par la lanterne = erreur', () => {
    const state = make(5);
    const lit = lanternAt(state);
    const out = autopsy.handleAction(state, 'P1', { type: 'lift', body: lit + 1 }, slots);
    expect(out).toMatchObject({ result: 'error', state: { revealed: null, caughtAt: lit } });
  });

  it.each([2, 3, 4])(
    'la lanterne fait retomber le drap et signale une erreur (%i joueurs)',
    (n) => {
      const playerSlots = SLOT_SETS[n];
      let state = autopsy.handleAction(
        make(5, n),
        'P1',
        { type: 'lift', body: 2 },
        playerSlots,
      ).state;
      for (let i = 1; i < state.period; i += 1) {
        const tick = autopsy.tick(state, playerSlots);
        expect(tick).toMatchObject({ result: 'ok', state: { revealed: { body: 1 } } });
        state = tick.state;
      }
      const arrival = autopsy.tick(state, playerSlots);
      expect(arrival).toMatchObject({ result: 'error', state: { revealed: null, caughtAt: 1 } });
      expect(autopsy.screenView(arrival.state)).toMatchObject({
        lantern: 1,
        lifted: null,
        caughtAt: 1,
      });
      expect(autopsy.viewFor(arrival.state, 'P1', playerSlots)).toMatchObject({
        lantern: 2,
        revealed: null,
        caughtAt: 2,
      });
      expect(autopsy.tick(arrival.state, playerSlots)).toMatchObject({
        result: 'ok',
        state: { caughtAt: null },
      });
    },
  );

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
      let state = make(11, n);
      const steps = debug.solve(state, SLOT_SETS[n]);
      let last = null;
      for (const [slot, action] of steps) {
        last = autopsy.handleAction(state, slot, action, SLOT_SETS[n]);
        state = last.state;
      }
      expect(last.result).toBe('solved');
    }
  });

  it('debug.solve fonctionne aussi avec un drap ouvert et après identification', () => {
    let state = autopsy.handleAction(make(11), 'P1', { type: 'lift', body: 2 }, slots).state;
    const [close, identify] = debug.solve(state, slots);
    for (const [slot, action] of [close, identify]) {
      state = autopsy.handleAction(state, slot, action, slots).state;
    }
    expect(state.step).toBe(2);
    const [[slot, action]] = debug.solve(state, slots);
    expect(autopsy.handleAction(state, slot, action, slots).result).toBe('solved');
  });
});
