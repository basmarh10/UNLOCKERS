import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../kit/rng.js';
import { render } from './phone.js';
import gears, { debug, wingDirection } from './server.js';

vi.mock('../kit/dom.js', () => ({
  doc: () => ({}),
  h: (tag, attrs, ...children) => ({
    tag,
    attrs,
    children: children.flat(Infinity),
    setAttribute: (name, value) => (attrs[name] = value),
    toggleAttribute: (name, enabled) => (attrs[name] = enabled),
  }),
  mount: (container, ...children) => (container.children = children.filter(Boolean)),
}));
vi.mock('../kit/role.js', () => ({ roleCard: (card) => ({ card }) }));

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => gears.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('gears', () => {
  it('deux roues qui s’engrènent tournent en sens inverse, un axe commun ne change rien', () => {
    expect(wingDirection('cw', [], null)).toBe('ccw'); // manivelle → aile directement
    expect(wingDirection('cw', ['Lion'], null)).toBe('cw');
    expect(wingDirection('cw', ['Lion', 'Aigle'], null)).toBe('ccw');
    expect(wingDirection('cw', ['Lion', 'Aigle'], ['Lion', 'Aigle'])).toBe('cw');
  });

  for (const n of [2, 3, 4]) {
    it(`la solution fait monter l'aile par le chemin ouvert (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const { path, dir } = state.solution;
        expect(path).toBe(state.open);
        expect(state.paths[path]).not.toContain(state.cracked);
        expect(state.paths[path === 'A' ? 'B' : 'A']).toContain(state.cracked);
        expect(wingDirection(dir, state.paths[path], state.axle)).toBe(state.wing);
        expect(state.axle !== null).toBe(n >= 3 && state.paths[path].length >= 2);
      }
    });

    it(`chaque téléphone contribue et commence par sa carte de rôle (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(5, n);
      const views = slots.map((s) => gears.viewFor(state, s, slots));
      expect(views.filter((v) => v.cracked)).toHaveLength(1);
      expect(views.filter((v) => v.note)).toHaveLength(1);
      expect(views.filter((v) => v.axle)).toHaveLength(n >= 3 ? 1 : 0);
      expect(views.filter((v) => v.controls)).toHaveLength(1);
      for (const view of views) {
        expect(view.cracked || view.note || view.axle || view.controls).toBeTruthy();
        expect(view).not.toHaveProperty('solution');
        const container = {};
        render(container, view, vi.fn());
        const { card } = container.children[0];
        expect(card.role.includes('Inspecteur')).toBe(Boolean(view.cracked));
        expect(card.role.includes('Lecteur de la note')).toBe(Boolean(view.note));
        expect(card.role.includes('Mécanicien')).toBe(Boolean(view.axle));
        expect(card.role.includes('Opérateur')).toBe(Boolean(view.controls));
        expect(card.steps.length).toBeGreaterThanOrEqual(2);
        expect(card.steps.length).toBeLessThanOrEqual(4);
      }
    });
  }

  it('le croquis peut identifier un axe sur chacun des chemins, intact ou fêlé', () => {
    const combinations = new Set();
    for (let seed = 0; seed < 100; seed += 1) {
      const state = make(seed, 4);
      const [first, second] = state.axle;
      const axlePath = state.paths.A.includes(first) ? 'A' : 'B';
      const wheels = state.paths[axlePath];
      expect(wheels[wheels.indexOf(first) + 1]).toBe(second);
      combinations.add(`${axlePath}/${state.open}`);
    }
    expect(combinations).toEqual(new Set(['A/A', 'A/B', 'B/A', 'B/B']));
  });

  it('chaque rendu de manivelle demande un chemin et un sens propres', () => {
    const state = make(5, 2);
    const slots = SLOT_SETS[2];
    const view = gears.viewFor(state, state.operator, slots);
    const container = {};
    const send = vi.fn();
    const buttons = () => {
      const controls = container.children.find((child) => child.tag === 'section');
      const [grid, submit] = controls.children;
      return [...grid.children, submit];
    };

    render(container, view, send);
    const [, pathB, clockwise, , submit] = buttons();
    pathB.attrs.onclick();
    expect(submit.attrs.disabled).toBe(true);
    clockwise.attrs.onclick();
    expect(submit.attrs.disabled).toBe(false);
    submit.attrs.onclick();
    expect(send).toHaveBeenCalledWith({ type: 'engage', path: 'B', dir: 'cw' });

    render(container, view, send);
    const [pathA, , , , nextSubmit] = buttons();
    pathA.attrs.onclick();
    expect(nextSubmit.attrs.disabled).toBe(true);
  });

  it('bonne combinaison = résolu, sinon erreur', () => {
    const slots = SLOT_SETS[3];
    const state = make(9, 3);
    const [[operator, action]] = debug.solve(state, slots);
    expect(gears.handleAction(state, operator, action, slots).result).toBe('solved');
    const wrongDir = { ...action, dir: action.dir === 'cw' ? 'ccw' : 'cw' };
    expect(gears.handleAction(state, operator, wrongDir, slots).result).toBe('error');
    const wrongPath = { ...action, path: action.path === 'A' ? 'B' : 'A' };
    expect(gears.handleAction(state, operator, wrongPath, slots).result).toBe('error');
    expect(() => gears.handleAction(state, 'P1', action, slots)).toThrow();
    expect(() =>
      gears.handleAction(state, operator, { type: 'engage', path: 'C' }, slots),
    ).toThrow();
  });
});
