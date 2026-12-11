/**
 * Tests du boulier de Kuroda.
 * Vérifie la distribution, les vues et la validation du lot.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import abacus, { debug, suzhou } from './server.js';

const SLOTS = ['P1', 'P2', 'P3', 'P4'];
const make = (slots = SLOTS, seed = 41) => abacus.setup({ slots, rng: createRng(seed) });

describe('abacus.setup et distribution', () => {
  it.each([2, 3, 4])('distribue les quatre pièces à %i joueurs', (count) => {
    const slots = SLOTS.slice(0, count);
    const state = make(slots);
    const views = slots.map((slot) => abacus.viewFor(state, slot, slots));
    views.forEach((view) => {
      expect(view.pieces.length).toBeGreaterThan(0);
      expect(view.isOperator).toBe(view.pieces.includes('abacus'));
      for (const [piece, field] of [
        ['ledger', 'ledger'],
        ['table', 'table'],
        ['telegram', 'telegram'],
        ['abacus', 'rods'],
      ]) {
        expect(Object.hasOwn(view, field)).toBe(view.pieces.includes(piece));
      }
    });
    expect(views.flatMap((view) => view.pieces).sort()).toEqual([
      'abacus',
      'ledger',
      'table',
      'telegram',
    ]);
    expect(views.filter((view) => view.isOperator)).toHaveLength(1);
    expect(views[3 % count].rods).toEqual([0, 0, 0, 0]);
  });

  it('génère un registre de cinq produits et retrouve le même état avec la même graine', () => {
    const state = make();
    expect(make()).toEqual(state);
    expect(state.code.join('')).toMatch(/^[1-9][0-9]{3}$/);
    expect(new Set(state.ledger.map(({ name }) => name)).size).toBe(5);
    expect(state.ledger).toContainEqual({ name: "Sérum de l'Aube", number: suzhou(state.code) });
    state.ledger.forEach(({ number }) => expect(number).toMatch(/^[〇〡-〩一二三]{2,4}$/u));
    expect(debug.solution(state)).toBe(`Code ${state.code.join('')}`);
  });
});

describe('suzhou', () => {
  it.each([
    [[3, 7, 5, 8], '〣〧〥〨'],
    [[1, 1, 2, 3], '〡一〢三'],
    [[2, 0, 3, 2], '〢〇〣二'],
  ])('écrit %j en chiffres de Suzhou', (digits, expected) => {
    expect(suzhou(digits)).toBe(expected);
  });
});

describe('abacus.viewFor et screenView', () => {
  it.each([2, 3, 4])('garde le numéro du lot hors des vues en clair à %i joueurs', (count) => {
    const slots = SLOTS.slice(0, count);
    const state = make(slots);
    const screen = abacus.screenView(state);
    const views = slots.map((slot) => abacus.viewFor(state, slot, slots));
    for (const view of [screen, ...views]) {
      expect(JSON.stringify(view)).not.toContain(state.code.join(''));
      expect(view).not.toHaveProperty('code');
    }
    expect(screen).toEqual({ rods: [0, 0, 0, 0], attempts: 0, solved: false });
    expect(views[0].ledger).toContainEqual({ name: "Sérum de l'Aube", number: suzhou(state.code) });
  });
});

describe('abacus.handleAction', () => {
  it('garde les tiges lors d’un échec et compte seulement les mauvaises ouvertures', () => {
    const initial = make();
    const first = abacus.handleAction(initial, 'P4', { type: 'set', rod: 2, value: 9 }, SLOTS);
    expect(first).toMatchObject({ result: 'ok', state: { rods: [0, 0, 9, 0], attempts: 0 } });
    expect(initial.rods).toEqual([0, 0, 0, 0]);
    const wrong = abacus.handleAction(first.state, 'P4', { type: 'pull' }, SLOTS);
    expect(wrong).toMatchObject({ result: 'error', state: { rods: [0, 0, 9, 0], attempts: 1 } });
    expect(abacus.viewFor(wrong.state, 'P4', SLOTS).lastResult).toBe('error');
    let state = wrong.state;
    state.code.forEach((value, rod) => {
      const step = abacus.handleAction(state, 'P4', { type: 'set', rod, value }, SLOTS);
      expect(step).toMatchObject({ result: 'ok', state: { attempts: 1 } });
      state = step.state;
    });
    const win = abacus.handleAction(state, 'P4', { type: 'pull' }, SLOTS);
    expect(win).toMatchObject({ result: 'solved', state: { solved: true, attempts: 1 } });
    expect(abacus.screenView(win.state)).toEqual({ rods: state.code, attempts: 1, solved: true });
  });

  it('refuse les actions d’une autre place', () => {
    expect(() => abacus.handleAction(make(), 'P1', { type: 'pull' }, SLOTS)).toThrow(
      "Seul l'opérateur touche au boulier",
    );
  });

  it.each([
    { type: 'set', rod: -1, value: 0 },
    { type: 'set', rod: 4, value: 0 },
    { type: 'set', rod: 1.5, value: 0 },
    { type: 'set', rod: 0, value: -1 },
    { type: 'set', rod: 0, value: 10 },
    { type: 'set', rod: 0, value: 4.5 },
    { type: 'set', rod: 0, value: '4' },
    { type: 'unknown' },
  ])('refuse $type (tige $rod, valeur $value)', (action) => {
    expect(() => abacus.handleAction(make(), 'P4', action, SLOTS)).toThrow();
  });

  it('suit la nouvelle distribution après le départ de l’opérateur', () => {
    const slots = SLOTS.slice(0, 3);
    const state = make();
    const outcome = abacus.handleAction(state, 'P1', { type: 'set', rod: 0, value: 1 }, slots);
    expect(outcome).toMatchObject({ result: 'ok', state: { rods: [1, 0, 0, 0] } });
  });
});
