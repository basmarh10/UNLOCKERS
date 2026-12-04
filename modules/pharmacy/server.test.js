// @ts-check
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import pharmacy, { DRUGS_ZH, debug } from './server.js';

/** @typedef {import('@unlockers/shared/types.js').Slot} Slot */
/** @typedef {import('./server.js').Bottle} Bottle */

/** @type {Slot[]} */
const SLOTS = ['P1', 'P2', 'P3', 'P4'];
const PIECES = ['letter', 'lexicon', 'loupe', 'dosage'];

/** @param {Bottle} bottle */
const hasCompass = (bottle) => bottle.engravings.some(({ type }) => type === 'compass');

/** @param {string} text */
const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

describe('La pharmacie v3', () => {
  for (const n of [3, 4]) {
    const slots = SLOTS.slice(0, n);

    it(`génère et résout 300 parties à ${n} joueurs`, () => {
      for (let seed = 0; seed < 300; seed += 1) {
        const state = pharmacy.setup({ slots, rng: createRng(seed) });
        const { drug, bottles, chart, dosage, solution } = state;
        const views = slots.map(
          (slot) =>
            /** @type {import('./phone.js').PhoneView} */ (pharmacy.viewFor(state, slot, slots)),
        );
        const screen = /** @type {import('./screen.js').ScreenView} */ (pharmacy.screenView(state));
        const letter = views[0].pieces.find((piece) => piece.type === 'letter');
        const lexicon = views[1].pieces.find((piece) => piece.type === 'lexicon');
        const loupe = views[2].pieces.find((piece) => piece.type === 'loupe');
        const posology = views[n === 3 ? 0 : 3].pieces.find((piece) => piece.type === 'dosage');

        const name = normalize(drug);
        const marked = letter.segments
          .filter(({ mark }) => mark)
          .map(({ text }) => text)
          .join('');
        const chars = letter.segments.flatMap(({ text, mark }) =>
          [...text].map((char) => ({ char, mark })),
        );
        let next = 0;
        const earliest = chars.map(({ char }) => {
          const mark = normalize(char) === name[next];
          if (mark) next += 1;
          return mark;
        });
        expect(normalize(marked)).toBe(name);
        expect(chars.map(({ mark }) => mark)).toEqual(earliest);
        expect(chars.map(({ char }) => char).join('')).toContain(
          'une boussole sans aiguille, gravée minuscule',
        );

        expect(lexicon.entries).toHaveLength(9);
        expect(Object.fromEntries(lexicon.entries.map(({ fr, zh }) => [fr, zh]))).toEqual(DRUGS_ZH);
        const target = bottles.filter((bottle) => bottle.drug === drug);
        const others = bottles.filter((bottle) => bottle.drug !== drug);
        expect(bottles).toHaveLength(8);
        expect(target).toHaveLength(2);
        expect(target.filter(hasCompass)).toHaveLength(1);
        expect(new Set(others.map((bottle) => bottle.drug)).size).toBeGreaterThanOrEqual(4);
        expect(others.some(hasCompass)).toBe(true);
        expect(others.some((bottle) => !hasCompass(bottle))).toBe(true);
        const goodBottle = bottles[solution.bottle - 1];
        expect(goodBottle.drug).toBe(drug);
        expect(hasCompass(goodBottle)).toBe(false);
        for (const bottle of bottles) {
          expect([1, 2]).toContain(bottle.engravings.length);
          expect(bottle.engravings.every(({ x, y }) => x > 0 && x < 1 && y > 0 && y < 1)).toBe(
            true,
          );
        }

        expect(chart.map(({ hour }) => hour)).toEqual([20, 22, 0, 2, 4, 6]);
        const temperatures = chart.map(({ temperature }) => temperature);
        expect(
          temperatures.every(
            (value) => value >= 37.5 && value <= 40.8 && Number.isInteger(value * 10),
          ),
        ).toBe(true);
        const peak = Math.max(...temperatures);
        const band = peak >= 40 ? 2 : peak >= 39 ? 1 : 0;
        expect(solution.doses).toBe(dosage[drug][band]);
        expect(Object.values(dosage)).toHaveLength(9);
        expect(
          Object.values(dosage).every(
            (doses) => doses.length === 3 && doses.every((dose) => [1, 2, 3, 4].includes(dose)),
          ),
        ).toBe(true);

        expect(views.flatMap(({ pieces }) => pieces.map(({ type }) => type)).sort()).toEqual(
          [...PIECES].sort(),
        );
        expect(views.map(({ canAct }) => canAct)).toEqual(slots.map((slot) => slot === 'P3'));
        expect(views.map(({ controller }) => controller)).toEqual(slots.map(() => 'P3'));
        for (const view of views) {
          expect(
            view.pieces.some(({ type }) => type === 'letter') &&
              view.pieces.some(({ type }) => type === 'loupe'),
          ).toBe(false);
        }
        expect(loupe.bottles).toEqual(
          bottles.map(({ color, engravings }, i) => ({ index: i + 1, color, engravings })),
        );
        expect(screen.bottles).toEqual(
          bottles.map(({ color, drug }, i) => ({ index: i + 1, color, zh: DRUGS_ZH[drug] })),
        );
        expect(state.chartOnPhone).toBe(n === 4);
        expect(posology.chart).toEqual(n === 4 ? chart : null);
        expect(screen.chart).toEqual(n === 3 ? chart : null);
        expect(screen.administered).toBeNull();
        expect(JSON.stringify([...views, screen])).not.toContain('"solution"');

        const [[preparer, action]] = debug.solve(state, slots);
        expect(debug.solve(state, slots)).toEqual([['P3', { type: 'administer', ...solution }]]);
        const out = pharmacy.handleAction(state, preparer, action, slots);
        expect(out.result).toBe('solved');
        expect(pharmacy.screenView(out.state)).toHaveProperty('administered', solution.bottle);
        expect(pharmacy.viewFor(out.state, preparer, slots)).toHaveProperty('solved', true);

        const markedBottle =
          bottles.findIndex((bottle) => bottle.drug === drug && hasCompass(bottle)) + 1;
        const wrongDrug =
          bottles.findIndex((bottle) => bottle.drug !== drug && !hasCompass(bottle)) + 1;
        const wrongDose = (solution.doses % 4) + 1;
        for (const prescription of [
          { bottle: markedBottle, doses: solution.doses },
          {
            bottle: wrongDrug,
            doses: solution.doses,
          },
          { bottle: solution.bottle, doses: wrongDose },
        ]) {
          expect(
            pharmacy.handleAction(state, preparer, { type: 'administer', ...prescription }, slots),
          ).toEqual({ result: 'error', state });
        }
        for (const slot of slots.filter((slot) => slot !== preparer)) {
          expect(() => pharmacy.handleAction(state, slot, action, slots)).toThrow(
            'Seul le préparateur',
          );
        }
      }
    });

    it(`redistribue depuis ${n} joueurs en gardant la courbe à son emplacement`, () => {
      const state = pharmacy.setup({ slots, rng: createRng(7) });
      const remaining = slots.slice(1, 3);
      const views = remaining.map(
        (slot) =>
          /** @type {import('./phone.js').PhoneView} */ (pharmacy.viewFor(state, slot, remaining)),
      );
      expect(views.map(({ pieces }) => pieces.map(({ type }) => type))).toEqual([
        ['letter', 'loupe'],
        ['lexicon', 'dosage'],
      ]);
      expect(views.map(({ canAct }) => canAct)).toEqual([true, false]);
      expect(views[1].pieces[1]).toHaveProperty('chart', n === 4 ? state.chart : null);
      expect(pharmacy.screenView(state)).toHaveProperty('chart', n === 3 ? state.chart : null);

      const [[preparer, action]] = debug.solve(state, remaining);
      expect(preparer).toBe('P2');
      expect(() => pharmacy.handleAction(state, 'P3', action, remaining)).toThrow();
      expect(pharmacy.handleAction(state, preparer, action, remaining).result).toBe('solved');
    });
  }

  it('refuse les actions mal formées et les valeurs hors bornes', () => {
    const state = pharmacy.setup({ slots: SLOTS, rng: createRng(18) });
    const act = (/** @type {unknown} */ action) =>
      pharmacy.handleAction(state, 'P3', action, SLOTS);
    for (const action of [
      null,
      { type: 'open', bottle: 1, doses: 1 },
      ...[0, 9, 1.5, '1'].map((bottle) => ({ type: 'administer', bottle, doses: 1 })),
      ...[0, 5, 2.5, '1', undefined].map((doses) => ({ type: 'administer', bottle: 1, doses })),
    ])
      expect(() => act(action)).toThrow();
  });

  it('génère un état déterministe et sérialisable', () => {
    const make = () => pharmacy.setup({ slots: SLOTS, rng: createRng(42) });
    const state = make();
    expect(state).toEqual(make());
    expect(state).toEqual(JSON.parse(JSON.stringify(state)));
    expect(debug.solution(state, SLOTS)).toContain(
      `Médicament : ${normalize(state.drug)} (${DRUGS_ZH[state.drug]})`,
    );
  });
});
