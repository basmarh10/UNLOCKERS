// @ts-check
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import pigments, { debug, mixColor, PIGMENTS } from './server.js';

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
  it('calcule la moyenne RVB pondérée du godet', () => {
    const amounts = Object.freeze({ lapislazzuli: 2, giallolino: 1 });
    expect(mixColor({})).toBeNull();
    expect(mixColor({ cinabro: 3 })).toEqual(PIGMENTS.cinabro);
    const [l, g] = [PIGMENTS.lapislazzuli, PIGMENTS.giallolino];
    expect(mixColor(amounts)).toEqual([0, 1, 2].map((i) => (2 * l[i] + g[i]) / 3));
    expect(mixColor({ lapislazzuli: 4, giallolino: 2 })).toEqual(mixColor(amounts));
  });

  for (const n of [2, 3, 4]) {
    const slots = SLOTS.slice(0, n);

    it(`distribue les pièces et les six pots à ${n} joueurs sans exposer la cible`, () => {
      const state = make(slots);
      const views = slots.map((slot) => pigments.viewFor(state, slot, slots));
      const master = views[0].pieces[0];
      const recipes = views[1].pieces[0];
      const lexicon = views[n === 2 ? 0 : 2].pieces.find((piece) => piece.type === 'lexicon');
      const screen = pigments.screenView(state);
      expect(views.map(({ pieces }) => pieces.map(({ type }) => type))).toEqual(
        [
          [['master', 'lexicon'], ['recipes']],
          [['master'], ['recipes'], ['lexicon']],
          [['master'], ['recipes'], ['lexicon'], ['rule']],
        ][n - 2],
      );
      expect(master).toMatchObject({
        name: state.target,
        teammates: slots.slice(1).map((slot, i) => ({
          slot,
          pigments: views[i + 1].jars.map(({ pigment }) => pigment),
        })),
      });
      expect(recipes).toHaveProperty(
        'entries',
        expect.arrayContaining([
          { name: 'azzurro cielo', text: 'due parti di azzurro, tre parti di bianco' },
        ]),
      );
      expect(recipes).toHaveProperty('entries.length', 8);
      if (n < 4) expect(lexicon).toHaveProperty('rule', expect.stringContaining('giallolino'));
      else {
        expect(lexicon).not.toHaveProperty('rule');
        expect(views[3].pieces[0]).toHaveProperty('text', expect.stringContaining('giallolino'));
      }
      expect(views.map(({ jars }) => jars.length)).toEqual(
        [
          [3, 3],
          [2, 2, 2],
          [2, 2, 1, 1],
        ][n - 2],
      );
      expect(views.flatMap(({ jars }) => jars.map(({ pigment }) => pigment)).sort()).toEqual(
        Object.keys(PIGMENTS).sort(),
      );
      if (master.type !== 'master') throw new Error('Rôle manquant');
      expect(screen.target).not.toBe(master.target);
      expect(JSON.stringify([...views.slice(1), screen])).not.toContain(master.target);
      expect(JSON.stringify([...views, screen])).not.toContain('"solution"');
    });

    it(`résout les huit recettes à ${n} joueurs avec des parts entières puis l’application`, () => {
      const names = new Set();
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(slots, seed);
        names.add(state.target);
        const steps = debug.solve(state, slots);
        expect(steps.at(-1)).toEqual([slots[0], { type: 'apply' }]);
        const drops = steps.slice(0, -1);
        for (const [, action] of drops) expect(action).toMatchObject({ type: 'drop' });
        expect(drops.length).toBeLessThanOrEqual(6);
        if (n === 4) expect(drops.some(([slot]) => slot === 'P4')).toBe(true);
        const outcome = play(state, steps, slots);
        expect(outcome.result).toBe('solved');
        expect(debug.solve(outcome.state, slots)).toEqual([]);
        const master = pigments.viewFor(state, slots[0], slots).pieces[0];
        expect(master.type).toBe('master');
        if (master.type !== 'master') throw new Error('Rôle manquant');
        expect(pigments.screenView(outcome.state)).toMatchObject({
          target: master.target,
          mix: master.target,
          feedback: null,
          solved: true,
        });
        expect(debug.solution(state)).toContain(state.target);
        expect(debug.solution(state)).toContain('proportions exactes');
      }
      expect(names.size).toBe(8);
    });
  }

  it('donne à P4 un pot utile même si son ancien pot et sa règle ne servent pas à la recette', () => {
    /** @type {PigmentsState} */
    const state = {
      ...make(),
      target: 'rosa antico',
      jars: ['cinabro', 'biacca', 'giallolino', 'lapislazzuli', 'orpimento', 'nero di vite'],
    };
    const fourth = pigments.viewFor(state, 'P4', SLOTS);
    expect(fourth.pieces).toMatchObject([{ type: 'rule' }]);
    expect(fourth.jars).toMatchObject([{ pigment: 'cinabro', amount: 0 }]);
    expect(() =>
      pigments.handleAction(state, 'P1', { type: 'drop', pigment: 'cinabro' }),
    ).toThrow();
    const outcome = play(
      state,
      [
        ['P4', { type: 'drop', pigment: 'cinabro' }],
        ['P2', { type: 'drop', pigment: 'biacca' }],
        ['P2', { type: 'drop', pigment: 'biacca' }],
        ['P1', { type: 'apply' }],
      ],
      SLOTS,
    );
    expect(outcome).toMatchObject({
      result: 'solved',
      state: { amounts: { cinabro: 1, biacca: 2 } },
    });
  });

  it('valide un multiple exact et rejette une part d’écart malgré une couleur proche', () => {
    /** @type {PigmentsState} */
    const exact = {
      ...make(),
      target: 'ocra chiara',
      amounts: { giallolino: 6, biacca: 4, cinabro: 2 },
    };
    expect(pigments.handleAction(exact, 'P1', { type: 'apply' }).result).toBe('solved');
    for (const amounts of [
      { ...exact.amounts, giallolino: 7 },
      { ...exact.amounts, lapislazzuli: 1 },
    ]) {
      const outcome = pigments.handleAction({ ...exact, amounts }, 'P1', { type: 'apply' });
      const feedback = 'Les proportions ne sont pas celles du carnet.';
      expect(outcome).toMatchObject({ result: 'error', state: { feedback } });
      expect(outcome.state.amounts).toEqual({});
      expect(pigments.screenView(outcome.state)).toMatchObject({
        feedback,
        mix: null,
        contents: [],
      });
      expect(pigments.viewFor(outcome.state, 'P4', SLOTS)).toMatchObject({ feedback });
      const retry = pigments.viewFor(outcome.state, 'P4', SLOTS).jars[0].pigment;
      expect(
        pigments.handleAction(outcome.state, 'P4', { type: 'drop', pigment: retry }).state.feedback,
      ).toBeNull();
    }
  });

  it('donne un indice adapté aux deux jaunes mélangés ou à l’orpiment versé avec du blanc', () => {
    /** @type {PigmentsState} */
    const spoiled = {
      ...make(),
      target: 'ocra chiara',
      amounts: { giallolino: 3, biacca: 2, cinabro: 1, orpimento: 1 },
    };
    const outcome = pigments.handleAction(spoiled, 'P1', { type: 'apply' });
    expect(outcome).toMatchObject({
      result: 'error',
      state: { feedback: 'Deux jaunes ensemble : interdit.' },
    });
    expect(outcome.state.amounts).toEqual({});
    const wrongYellow = { ...spoiled, amounts: { orpimento: 3, biacca: 2, cinabro: 1 } };
    expect(pigments.handleAction(wrongYellow, 'P1', { type: 'apply' })).toMatchObject({
      result: 'error',
      state: { feedback: 'Ce jaune ne se mélange pas avec le blanc.' },
    });
    expect(debug.solve(spoiled, SLOTS)[0]).toEqual(['P1', { type: 'empty' }]);
    expect(play(spoiled, debug.solve(spoiled, SLOTS), SLOTS).result).toBe('solved');
  });

  it('verse une part par appui et reporte le total de chaque pigment au téléphone et au godet', () => {
    const state = make();
    const first = pigments.viewFor(state, 'P1', SLOTS).jars[0].pigment;
    const second = pigments.viewFor(state, 'P4', SLOTS).jars[0].pigment;
    const drop = { type: 'drop', pigment: first };
    const { state: onePart } = pigments.handleAction(state, 'P1', drop);
    expect(onePart.amounts).toEqual({ [first]: 1 });
    const { state: filled } = play(
      state,
      [
        ['P1', drop],
        ['P1', drop],
        ['P4', { type: 'drop', pigment: second }],
      ],
      SLOTS,
    );
    expect(filled.amounts).toEqual({ [first]: 2, [second]: 1 });
    const contents = expect.arrayContaining([
      expect.objectContaining({ pigment: first, amount: 2 }),
      expect.objectContaining({ pigment: second, amount: 1 }),
    ]);
    expect(pigments.viewFor(filled, 'P1', SLOTS)).toMatchObject({ contents });
    expect(pigments.viewFor(filled, 'P1', SLOTS).jars[0].amount).toBe(2);
    expect(pigments.screenView(filled)).toMatchObject({ contents });
    expect(pigments.tick).toBeUndefined();
    const emptied = pigments.handleAction(filled, 'P1', { type: 'empty' });
    expect(emptied).toEqual({ result: 'ok', state });
  });

  it('refuse les actions inconnues, les pots d’autrui et les commandes du maître aux autres', () => {
    const state = make();
    const owned = pigments.viewFor(state, 'P1', SLOTS).jars[0].pigment;
    const other = pigments.viewFor(state, 'P2', SLOTS).jars[0].pigment;
    for (const action of [
      null,
      { type: 'mix' },
      { type: 'drop', pigment: 'inconnu' },
      { type: 'drop', pigment: other },
      { type: 'pour', pigment: owned, on: true },
    ]) {
      expect(() => pigments.handleAction(state, 'P1', action)).toThrow();
    }
    for (const type of ['apply', 'empty']) {
      expect(() => pigments.handleAction(state, 'P2', { type })).toThrow('maître');
    }
    expect(pigments.handleAction(state, 'P1', { type: 'apply' })).toMatchObject({
      result: 'error',
      state: { feedback: 'Le godet est vide. Verse des parts avant d’appliquer.' },
    });
  });

  it('redistribue à deux après le départ du maître et conserve le mélange déjà versé', () => {
    const slots = SLOTS.slice(1, 3);
    const initial = make();
    const pot = pigments.viewFor(initial, 'P1', SLOTS).jars[0].pigment;
    const { state } = pigments.handleAction(initial, 'P1', { type: 'drop', pigment: pot });
    const views = slots.map((slot) => pigments.viewFor(state, slot, slots));
    expect(views.map(({ pieces }) => pieces.map(({ type }) => type))).toEqual([
      ['master', 'lexicon'],
      ['recipes'],
    ]);
    expect(views[0].pieces[1]).toHaveProperty('rule');
    expect(views.map(({ jars }) => jars.length)).toEqual([3, 3]);
    expect(views.flatMap(({ jars }) => jars)).toContainEqual(
      expect.objectContaining({ pigment: pot, amount: 1 }),
    );
    expect(pigments.viewFor(state, 'P1', slots)).toMatchObject({ jars: [], pieces: [] });
    expect(() => pigments.handleAction(state, 'P1', { type: 'empty' }, slots)).toThrow();

    const redistributed = pigments.redistribute?.(state, slots, createRng(7));
    if (!redistributed) throw new Error('Redistribution absente');
    expect(redistributed.amounts).toEqual(state.amounts);
    expect(pigments.screenView(redistributed).contents).toMatchObject([
      { pigment: pot, amount: 1 },
    ]);
    expect(debug.solve(redistributed, slots).at(-1)).toEqual(['P2', { type: 'apply' }]);
    expect(play(redistributed, debug.solve(redistributed, slots), slots).result).toBe('solved');
  });

  it('écrit « giallo » dans le carnet et réserve le nom du bon jaune à la solution', () => {
    const state = pigments.setup({ slots: SLOTS.slice(0, 3), rng: createRng(1) });
    const recipes = pigments
      .viewFor(state, SLOTS[1], SLOTS.slice(0, 3))
      .pieces.find((piece) => piece.type === 'recipes');
    const text = JSON.stringify(recipes);
    expect(text).toContain('di giallo');
    expect(text).not.toMatch(/giallolino|orpimento/);
    const arancio = {
      ...state,
      target: /** @type {const} */ ('arancio'),
      amounts: { giallolino: 2, cinabro: 1 },
    };
    const ocre = { ...state, target: /** @type {const} */ ('ocra chiara') };
    expect(debug.solution(arancio)).toContain('due parti di orpimento');
    expect(debug.solution(ocre)).toContain('tre parti di giallolino');
    expect(pigments.handleAction(arancio, 'P1', { type: 'apply' }).result).toBe('error');
  });

  it('génère un état déterministe et sérialisable', () => {
    const state = make();
    expect(state).toEqual(make());
    expect(state).toEqual(JSON.parse(JSON.stringify(state)));
  });
});
