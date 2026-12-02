import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import melody, { PADS, debug, lengthFor, segments } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => melody.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('melody', () => {
  for (const n of [2, 3, 4]) {
    it(`mélodie de ${lengthFor(n)} notes, coupée entre les auditeurs (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(seed, n);
        expect(state.notes).toHaveLength(lengthFor(n));
        state.notes.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
        state.notes.forEach((p) => expect(p).toBeLessThan(PADS));
        const parts = Object.values(segments(state, slots));
        expect(parts).toHaveLength(n - 1);
        // Les morceaux couvrent toute la mélodie, sans trou, et se chevauchent d'une note
        // entre deux auditeurs voisins (pour raccorder les extraits).
        const covered = new Set(
          parts.flatMap(({ from, to }) =>
            Array.from({ length: to - from + 1 }, (_, i) => from + i),
          ),
        );
        expect([...covered].sort((a, b) => a - b)).toEqual(state.notes.map((_, i) => i));
        for (let i = 1; i < parts.length; i += 1) {
          expect(parts[i].from).toBe(parts[i - 1].to);
        }
      }
    });

    it(`le musicien n'a pas la mélodie (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(4, n);
      const views = slots.map((s) => melody.viewFor(state, s, slots));
      const musician = views.filter((v) => v.role === 'musician');
      expect(musician).toHaveLength(1);
      expect(musician[0]).not.toHaveProperty('notes');
      const heard = views.filter((v) => v.notes).map((v) => v.notes.length);
      expect(heard.reduce((a, b) => a + b, 0)).toBe(state.notes.length + heard.length - 1);
    });
  }

  it('bonne mélodie = résolu, mauvaise = erreur', () => {
    const slots = SLOT_SETS[3];
    const state = make(6, 3);
    const [[musician, action]] = debug.solve(state, slots);
    expect(melody.handleAction(state, musician, action, slots).result).toBe('solved');
    const wrong = { type: 'submit', notes: state.notes.map((p) => (p + 1) % PADS) };
    expect(melody.handleAction(state, musician, wrong, slots).result).toBe('error');
    const short = { type: 'submit', notes: state.notes.slice(1) };
    expect(melody.handleAction(state, musician, short, slots).result).toBe('error');
  });

  it('refuse les auditeurs et les notes invalides', () => {
    const slots = SLOT_SETS[2];
    const state = make(7, 2);
    expect(() => melody.handleAction(state, 'P1', { type: 'submit', notes: [0] }, slots)).toThrow();
    expect(() => melody.handleAction(state, 'P2', { type: 'submit', notes: [9] }, slots)).toThrow();
  });
});
