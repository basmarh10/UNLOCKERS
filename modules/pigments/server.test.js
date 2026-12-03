// @ts-check
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import pigments, { debug, distance, mixColor, PIGMENTS } from './server.js';

/** @typedef {import('@unlockers/shared/types.js').Slot} Slot */
/** @typedef {import('./server.js').PigmentsState} PigmentsState */

/** @type {Slot[]} */
const SLOTS = ['P1', 'P2', 'P3', 'P4'];

/** @param {Slot[]} slots */
const make = (slots = SLOTS, seed = 42) => pigments.setup({ slots, rng: createRng(seed) });

/**
 * @param {PigmentsState} state
 * @param {[Slot, unknown][]} steps
 * @param {Slot[]} slots
 */
function play(state, steps, slots) {
  /** @type {import('@unlockers/shared/types.js').ModuleActionOutcome<PigmentsState>} */
  let outcome = { result: 'ok', state };
  for (const [slot, action] of steps)
    outcome = pigments.handleAction(outcome.state, slot, action, slots);
  return outcome;
}

describe('Les pigments v3', () => {
  it('calcule la moyenne RVB pondérée et la distance euclidienne', () => {
    const amounts = Object.freeze({ lapislazzuli: 20, giallolino: 10 });
    expect(mixColor({})).toBeNull();
    expect(mixColor({ cinabro: 3 })).toEqual(PIGMENTS.cinabro);
    const [l, g] = [PIGMENTS.lapislazzuli, PIGMENTS.giallolino];
    expect(mixColor(amounts)).toEqual([0, 1, 2].map((i) => (2 * l[i] + g[i]) / 3));
    expect(mixColor({ lapislazzuli: 2, giallolino: 1 })).toEqual(mixColor(amounts));
    expect(distance([23, 50, 64], [20, 54, 64])).toBe(5);
    expect(distance(PIGMENTS.biacca, PIGMENTS.biacca)).toBe(0);
  });

  for (const n of [3, 4]) {
    const slots = SLOTS.slice(0, n);

    it(`distribue les pièces et les six pots à ${n} joueurs sans exposer la cible`, () => {
      const state = make(slots);
      const views = slots.map((slot) => pigments.viewFor(state, slot, slots));
      const [master, recipes, lexicon, rule] = views.map((view) => view.pieces[0]);
      const screen = pigments.screenView(state);
      expect(views.map(({ pieces }) => pieces.map(({ type }) => type))).toEqual(
        n === 3
          ? [['master'], ['recipes'], ['lexicon']]
          : [['master'], ['recipes'], ['lexicon'], ['rule']],
      );
      expect(master).toMatchObject({ name: state.target, mix: null });
      expect(recipes).toHaveProperty('entries.length', 8);
      expect(recipes).toHaveProperty(
        'entries',
        expect.arrayContaining([
          { name: 'azzurro cielo', text: 'due parti di lapislazzuli, tre parti di biacca' },
        ]),
      );
      if (n === 3) expect(lexicon).toHaveProperty('rule', expect.stringContaining('giallolino'));
      else {
        expect(lexicon).not.toHaveProperty('rule');
        expect(rule).toHaveProperty('text', expect.stringContaining('giallolino'));
      }
      expect(views.map(({ jars }) => jars.length)).toEqual(n === 3 ? [2, 2, 2] : [2, 2, 1, 1]);
      expect(views.flatMap(({ jars }) => jars.map(({ pigment }) => pigment)).sort()).toEqual(
        Object.keys(PIGMENTS).sort(),
      );
      if (master.type !== 'master') throw new Error('Rôle manquant');
      expect(screen.target).not.toBe(master.target);
      expect(JSON.stringify([...views.slice(1), screen])).not.toContain(master.target);
      expect(JSON.stringify([...views, screen])).not.toContain('"solution"');
    });

    it(`résout les huit recettes à ${n} joueurs avec des gouttes puis l’application`, () => {
      const names = new Set();
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(slots, seed);
        names.add(state.target);
        const steps = debug.solve(state, slots);
        expect(steps.at(-1)).toEqual([slots[0], { type: 'apply' }]);
        for (const [, action] of steps.slice(0, -1)) expect(action).toMatchObject({ type: 'drop' });
        const outcome = play(state, steps, slots);
        expect(outcome.result).toBe('solved');
        const master = pigments.viewFor(state, slots[0], slots).pieces[0];
        expect(master.type).toBe('master');
        if (master.type !== 'master') throw new Error('Rôle manquant');
        expect(pigments.screenView(outcome.state)).toMatchObject({
          target: master.target,
          mix: master.target,
          holding: [],
          solved: true,
        });
        expect(debug.solution(state)).toContain(state.target);
        expect(debug.solution(state)).toContain('distance RVB < 12');
      }
      expect(names.size).toBe(8);
    });
  }

  it('rejette une proportion hors tolérance même si la teinte est très proche', () => {
    const state = { ...make(), target: /** @type {const} */ ('arancio') };
    const close = { ...state, amounts: { orpimento: 22, cinabro: 8 } };
    expect(pigments.viewFor(close, 'P1', SLOTS).pieces[0]).toHaveProperty(
      'proximity',
      'Très proche',
    );
    expect(pigments.handleAction(close, 'P1', { type: 'apply' })).toEqual({
      result: 'error',
      state,
    });
    const acceptable = { ...state, amounts: { orpimento: 21, cinabro: 9 } };
    expect(pigments.handleAction(acceptable, 'P1', { type: 'apply' }).result).toBe('solved');
  });

  it('rejette aussi une distance excessive avec des proportions dans la tolérance', () => {
    const state = {
      ...make(),
      target: /** @type {const} */ ('grigio perla'),
      amounts: { biacca: 55, 'nero di vite': 15 },
    };
    expect(pigments.viewFor(state, 'P1', SLOTS).pieces[0]).toHaveProperty('proximity', 'Proche');
    expect(pigments.handleAction(state, 'P1', { type: 'apply' }).result).toBe('error');
  });

  it('rejette un dixième d’orpimento avec la biacca et vide le godet', () => {
    const state = { ...make(), target: /** @type {const} */ ('ocra chiara') };
    const spoiled = {
      ...state,
      amounts: { giallolino: 30, biacca: 20, cinabro: 10, orpimento: 1 },
    };
    const outcome = pigments.handleAction(spoiled, 'P1', { type: 'apply' });
    expect(outcome).toEqual({ result: 'error', state });
    expect(pigments.screenView(outcome.state).mix).toBeNull();
    expect(play(spoiled, debug.solve(spoiled, SLOTS), SLOTS).result).toBe('solved');
  });

  it('verse trois dixièmes par seconde pour chaque pot tenu et s’arrête au relâchement', () => {
    const state = make();
    expect(pigments.tick?.(state, SLOTS)).toBeNull();
    const [first, second] = state.jars;
    const holding = play(
      state,
      [
        ['P1', { type: 'pour', pigment: first, on: true }],
        ['P2', { type: 'pour', pigment: second, on: true }],
      ],
      SLOTS,
    ).state;
    expect(pigments.screenView(holding).holding.map(({ pigment }) => pigment)).toEqual([
      first,
      second,
    ]);
    const ticked = pigments.tick?.(holding, SLOTS);
    expect(ticked).toMatchObject({ result: 'ok', state: { amounts: { [first]: 3, [second]: 3 } } });
    if (!ticked) throw new Error('Versement absent');
    const released = play(
      ticked.state,
      [
        ['P2', { type: 'pour', pigment: second, on: false }],
        ['P1', { type: 'drop', pigment: first }],
      ],
      SLOTS,
    ).state;
    expect(pigments.tick?.(released, SLOTS)?.state.amounts).toEqual({ [first]: 7, [second]: 3 });
    const emptied = pigments.handleAction(released, 'P1', { type: 'empty' });
    expect(emptied).toEqual({ result: 'ok', state });
    expect(pigments.tick?.(emptied.state, SLOTS)).toBeNull();
  });

  it('refuse les actions inconnues, les pots d’autrui et les commandes du maître aux autres', () => {
    const state = make();
    const [owned, other] = state.jars;
    for (const action of [
      null,
      { type: 'mix' },
      { type: 'drop', pigment: 'inconnu' },
      { type: 'drop', pigment: other },
      { type: 'pour', pigment: other, on: false },
      { type: 'pour', pigment: owned, on: 'true' },
    ]) {
      expect(() => pigments.handleAction(state, 'P1', action)).toThrow();
    }
    for (const type of ['apply', 'empty']) {
      expect(() => pigments.handleAction(state, 'P2', { type })).toThrow('maître');
    }
    expect(pigments.handleAction(state, 'P1', { type: 'apply' }).result).toBe('error');
  });

  it('redistribue à deux après le départ du maître et conserve le mélange déjà versé', () => {
    const slots = SLOTS.slice(1, 3);
    const initial = make();
    const [pot] = initial.jars;
    const { state } = play(
      initial,
      [
        ['P1', { type: 'drop', pigment: pot }],
        ['P1', { type: 'pour', pigment: pot, on: true }],
      ],
      SLOTS,
    );
    const views = slots.map((slot) => pigments.viewFor(state, slot, slots));
    expect(views.map(({ pieces }) => pieces.map(({ type }) => type))).toEqual([
      ['master', 'lexicon'],
      ['recipes'],
    ]);
    expect(views[0].pieces[1]).toHaveProperty('rule');
    expect(views.map(({ jars }) => jars.length)).toEqual([3, 3]);
    expect(views[0].jars[0]).toMatchObject({ pigment: pot, amount: 1 });
    expect(pigments.viewFor(state, 'P1', slots)).toMatchObject({ jars: [], pieces: [] });
    expect(() => pigments.handleAction(state, 'P1', { type: 'empty' }, slots)).toThrow();
    expect(pigments.tick?.(state, slots)).toBeNull();

    const redistributed = pigments.redistribute?.(state, slots, createRng(7));
    if (!redistributed) throw new Error('Redistribution absente');
    expect(redistributed.amounts).toEqual(state.amounts);
    expect(pigments.screenView(redistributed).holding).toEqual([]);
    expect(debug.solve(redistributed, slots).at(-1)).toEqual(['P2', { type: 'apply' }]);
    expect(play(redistributed, debug.solve(redistributed, slots), slots).result).toBe('solved');
  });

  it('écrit « giallo » dans le carnet et sépare nettement les deux jaunes', () => {
    const state = pigments.setup({ slots: SLOTS.slice(0, 3), rng: createRng(1) });
    const recipes = pigments
      .viewFor(state, SLOTS[1], SLOTS.slice(0, 3))
      .pieces.find((piece) => piece.type === 'recipes');
    const text = JSON.stringify(recipes);
    expect(text).toContain('di giallo');
    expect(text).not.toMatch(/giallolino|orpimento/);
    // Se tromper de jaune doit dépasser largement le seuil de validation (12).
    const swap = (/** @type {Record<string, number>} */ r) =>
      Object.fromEntries(
        Object.entries(r).map(([k, v]) => [
          k === 'giallolino' ? 'orpimento' : k === 'orpimento' ? 'giallolino' : k,
          v,
        ]),
      );
    for (const recipe of [
      { orpimento: 2, cinabro: 1 },
      { orpimento: 2, cinabro: 1, 'nero di vite': 1 },
      { giallolino: 3, biacca: 2, cinabro: 1 },
    ]) {
      const right = /** @type {any} */ (mixColor(recipe));
      const wrong = /** @type {any} */ (mixColor(swap(recipe)));
      expect(distance(right, wrong)).toBeGreaterThan(24);
    }
  });

  it('génère un état déterministe et sérialisable', () => {
    const state = make();
    expect(state).toEqual(make());
    expect(state).toEqual(JSON.parse(JSON.stringify(state)));
  });
});
