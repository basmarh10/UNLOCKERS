/**
 * Tests de la finale « Les ordres croisés ».
 * Couvre les consignes, les trois phases et les pièges du Cartographe.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import override, { debug } from './server.js';

const SLOTS = ['P1', 'P2', 'P3', 'P4'];
const CONTROLS = ['dial', 'lever', 'button', 'sigil'];
const START = { dial: 0, lever: 'bas', button: 0, sigil: 'dragon' };
const DURATIONS = { fake: 25, jam: 8, invert: 10, fakeKleis: 8 };
const make = (slots = SLOTS, seed = 41) => override.setup({ slots, rng: createRng(seed) });
const act = (state, slot, action, slots = SLOTS) =>
  override.handleAction(state, slot, action, slots);
const rotate = (control, dir = 1) => ({ type: 'turn', control, dir });
const lock = (control) => ({ type: 'lock', control });

function advance(state, second) {
  while (state.phaseSeconds < second) state = override.tick(state, state.slots).state;
  return state;
}

function playPhase(state, slots = SLOTS) {
  let outcome;
  for (const [slot, action] of debug.solve(state, slots)) {
    outcome = act(state, slot, action, slots);
    expect(outcome.result).not.toBe('error');
    state = outcome.state;
  }
  return outcome;
}

describe('distribution et vues', () => {
  it.each([2, 3, 4])('fait passer chaque consigne à la place suivante à %i joueurs', (count) => {
    const slots = SLOTS.slice(0, count);
    const state = make(slots);
    const views = slots.map((slot) => override.viewFor(state, slot, slots));
    const screen = override.screenView(state);
    expect(views.flatMap(({ controls }) => controls.map(({ control }) => control)).sort()).toEqual(
      [...CONTROLS].sort(),
    );
    expect(screen).toEqual({
      phase: 1,
      attempts: 0,
      solved: false,
      trap: null,
      controls: CONTROLS.map((control, i) => ({
        ...views[i % count].controls.find((command) => command.control === control),
        owner: slots[i % count],
      })),
    });

    views.forEach((view, i) => {
      const previous = (i + count - 1) % count;
      expect(view).toEqual({
        phase: 1,
        attempts: 0,
        controls: expect.any(Array),
        orders: expect.any(Array),
      });
      expect(view.controls.length).toBeGreaterThan(0);
      expect(view.orders).toHaveLength(views[previous].controls.length);
      view.controls.forEach(({ control, label }) => {
        expect(view.controls).toContainEqual({
          control,
          label,
          value: START[control],
          locked: false,
        });
        const order = views[(i + 1) % count].orders.find(({ text }) =>
          text.toLowerCase().includes(label.toLowerCase()),
        );
        expect(order.text).toContain(`${slots[i]} :`);
        expect(order.text).toContain(String(state.phases[0].targets[control]));
      });
      view.orders.forEach((order) => {
        expect(order).toEqual({ text: expect.stringMatching(new RegExp(`^${slots[previous]} :`)) });
      });
    });
  });

  it('redistribue les commandes et les consignes après le départ d’un joueur', () => {
    const slots = ['P1', 'P3', 'P4'];
    const state = override.redistribute(make(), slots, () => {
      throw new Error('Tirage hors setup');
    });
    expect(override.screenView(state).controls.map(({ owner }) => owner)).toEqual([
      'P1',
      'P3',
      'P4',
      'P1',
    ]);
    expect(override.viewFor(state, 'P3', slots).orders).toHaveLength(2);
    expect(act(state, 'P1', rotate('sigil'), slots).state.values.sigil).toBe('lys');
  });

  it('ne montre aucune cible au dernier joueur après une déconnexion', () => {
    expect(override.viewFor(make(), 'P1', ['P1']).orders).toEqual([]);
  });
});

describe('commandes et phases', () => {
  it('boucle les cadrans, bascule le levier et borne le compteur', () => {
    let state = make();
    state = act(state, 'P1', rotate('dial', -1)).state;
    expect(state.values.dial).toBe(9);
    expect(act(state, 'P1', rotate('dial')).state.values.dial).toBe(0);
    expect(act(state, 'P4', rotate('sigil', -1)).state.values.sigil).toBe('clé');
    state = act(state, 'P2', rotate('lever', -1)).state;
    expect(state.values.lever).toBe('haut');
    expect(act(state, 'P2', rotate('lever')).state.values.lever).toBe('bas');
    for (let i = 0; i < 10; i += 1) state = act(state, 'P3', rotate('button')).state;
    expect(state.values.button).toBe(9);
    expect(act(state, 'P3', rotate('button', -1)).state.values.button).toBe(0);
    expect(playPhase(state).state.phase).toBe(2);
  });

  it('refuse une action inconnue, un mauvais sens ou le joueur d’une autre commande', () => {
    const state = make();
    expect(() => act(state, 'P1', { type: 'unknown' })).toThrow();
    expect(() => act(state, 'P1', rotate('dial', 0))).toThrow();
    expect(() => act(state, 'P1', rotate('sigil'))).toThrow();
    expect(() => act(state, 'P1', lock('lever'))).toThrow();
  });

  it('valide un verrou juste et relance la phase entière après un verrou faux', () => {
    const initial = make();
    const tuned = act(initial, 'P2', rotate('lever')).state;
    const good = act(tuned, 'P2', lock('lever'));
    expect(good).toMatchObject({ result: 'ok', state: { locked: ['lever'], attempts: 0 } });
    expect(() => act(good.state, 'P2', rotate('lever'))).toThrow();
    const progressed = advance(good.state, initial.phases[0].traps[0].at);
    const wrong = act(progressed, 'P3', lock('button'));
    expect(wrong).toMatchObject({
      result: 'error',
      state: { phase: 1, attempts: 1, locked: [], values: START, phaseSeconds: 0, trap: null },
    });
    expect(wrong.state.phases).toEqual(initial.phases);
    const replay = advance(wrong.state, progressed.phaseSeconds).trap;
    expect(replay).toEqual({ ...progressed.trap, id: expect.any(String) });
    expect(replay.id).not.toBe(progressed.trap.id);
  });

  it.each([2, 3, 4])('ouvre le coffre après trois phases à %i joueurs', (count) => {
    const slots = SLOTS.slice(0, count);
    const first = make(slots);
    expect(debug.solution(first)).toContain(`Molette : ${first.phases[0].targets.dial}`);
    const second = playPhase(first, slots);
    expect(second).toMatchObject({ result: 'ok', state: { phase: 2, values: START, locked: [] } });
    const third = playPhase(second.state, slots);
    expect(third).toMatchObject({ result: 'ok', state: { phase: 3, values: START, locked: [] } });
    const last = playPhase(third.state, slots);
    expect(last).toMatchObject({
      result: 'solved',
      state: { phase: 3, solved: true, attempts: 0 },
    });
    expect(override.screenView(last.state).controls.every(({ locked }) => locked)).toBe(true);
    expect(override.tick(last.state, slots)).toBeNull();
  });
});

describe('pièges du Cartographe', () => {
  it.each([2, 3, 4])(
    'génère trois phases reproductibles et des pièges sans chevauchement à %i joueurs',
    (count) => {
      const slots = SLOTS.slice(0, count);
      const state = make(slots);
      expect(make(slots)).toEqual(state);
      expect(state.phases.map(({ traps }) => traps.length)).toEqual([1, 2, 3]);
      for (const { targets, traps } of state.phases) {
        CONTROLS.forEach((control) => expect(targets[control]).not.toBe(START[control]));
        expect(targets.dial).toBeGreaterThanOrEqual(1);
        expect(targets.dial).toBeLessThanOrEqual(9);
        expect(targets.button).toBeGreaterThanOrEqual(1);
        expect(targets.button).toBeLessThanOrEqual(4);
        expect(targets.lever).toBe('haut');
        expect(['lys', 'étoile', 'ancre', 'œil', 'clé']).toContain(targets.sigil);
        traps.forEach((trap, i) => {
          expect(trap.at).toBeGreaterThanOrEqual(20);
          if (i > 0) {
            const previous = traps[i - 1];
            expect(trap.at - previous.at).toBeGreaterThanOrEqual(
              Math.max(15, DURATIONS[previous.type]),
            );
          }
        });
      }
    },
  );

  it.each([1, 2, 41, 42, 99])(
    'démarre et termine le piège à la seconde prévue (graine %i)',
    (seed) => {
      const initial = make(SLOTS, seed);
      const trap = initial.phases[0].traps[0];
      const before = advance(initial, trap.at - 1);
      expect(before.trap).toBeNull();
      const active = override.tick(before, SLOTS);
      expect(active).toMatchObject({
        result: 'ok',
        state: { phaseSeconds: trap.at, trap: { ...trap, until: trap.at + DURATIONS[trap.type] } },
      });
      const last = advance(active.state, active.state.trap.until - 1);
      expect(last.trap.id).toBe(active.state.trap.id);
      expect(override.tick(last, SLOTS).state.trap).toBeNull();
    },
  );

  it.each([
    [41, 'P1', 'dial', 9],
    [1, 'P4', 'sigil', 'clé'],
  ])('inverse le sens pendant le piège (graine %i)', (seed, slot, control, expected) => {
    const initial = make(SLOTS, seed);
    const active = advance(initial, initial.phases[0].traps[0].at);
    expect(override.screenView(active).trap).toEqual({
      id: active.trap.id,
      type: 'invert',
      control,
    });
    const outcome = act(active, slot, rotate(control));
    expect(outcome.state.values[control]).toBe(expected);
    expect(playPhase(outcome.state).state.phase).toBe(2);
  });

  it('remplace une seule consigne par une fausse cible marquée du losange', () => {
    const initial = make(SLOTS, 42);
    const active = advance(initial, initial.phases[0].traps[0].at);
    const views = SLOTS.map((slot) => override.viewFor(active, slot, SLOTS));
    const fake = views.flatMap(({ orders }) => orders).filter(({ fake }) => fake);
    expect(fake).toEqual([{ text: '◈ P2 : mets le levier en bas, puis verrouille.', fake: true }]);
    expect(views[2].orders).toEqual(fake);
    expect(override.screenView(active).trap).toEqual({ id: active.trap.id, type: 'fake' });
    expect(act(active, 'P2', lock('lever')).result).toBe('error');
    const after = advance(active, active.trap.until);
    expect(override.viewFor(after, 'P3', SLOTS)).toEqual(override.viewFor(initial, 'P3', SLOTS));
  });

  it('brouille un seul téléphone, masque ses commandes et consignes, et garde le compteur intact', () => {
    const initial = make(SLOTS, 2);
    const active = advance(initial, initial.phases[0].traps[0].at);
    const views = SLOTS.map((slot) => override.viewFor(active, slot, SLOTS));
    expect(views.filter(({ jammed }) => jammed)).toEqual([{ phase: 1, attempts: 0, jammed: true }]);
    const screen = override.screenView(active);
    expect(screen.trap).toEqual({ id: active.trap.id, type: 'jam', control: 'dial' });
    expect(
      views[
        SLOTS.indexOf(screen.controls.find(({ control }) => control === screen.trap.control).owner)
      ].jammed,
    ).toBe(true);
    expect(advance(active, active.trap.until).attempts).toBe(0);
  });

  it('affiche la fausse Kleïs partout et compte une erreur si un joueur obéit', () => {
    const initial = make(SLOTS, 99);
    const obey = { type: 'obey' };
    expect(() => act(initial, 'P1', obey)).toThrow();
    const active = advance(initial, initial.phases[0].traps[0].at);
    SLOTS.forEach((slot) => {
      expect(override.viewFor(active, slot, SLOTS).alert).toBe(
        'Kleïs : Annulez tout, déverrouillez maintenant !',
      );
    });
    const wrong = act(active, 'P1', obey);
    expect(wrong).toMatchObject({
      result: 'error',
      state: { attempts: 1, phaseSeconds: 0, trap: null },
    });
    expect(() => act(wrong.state, 'P2', obey)).toThrow();
  });
});
