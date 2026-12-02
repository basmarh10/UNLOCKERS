import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import codex, { PARTS, codexText, debug } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => codex.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('codex', () => {
  for (const n of [2, 3, 4]) {
    it(`génère une séquence adaptée à ${n} joueurs`, () => {
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(seed, n);
        expect(state.sequence).toHaveLength(n === 2 ? 3 : 4);
        expect(new Set(state.sequence).size).toBe(state.sequence.length);
        expect(state.decoy === null).toBe(n < 4);
        if (state.decoy) expect(state.sequence).not.toContain(state.decoy);
      }
    });

    it(`le codex et son lexique sont sur deux téléphones (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(4, n);
      const views = slots.map((s) => codex.viewFor(state, s, slots));
      expect(views.filter((v) => v.codex)).toHaveLength(1);
      expect(views.filter((v) => v.lexicon)).toHaveLength(1);
      expect(views.filter((v) => v.legend)).toHaveLength(1);
      expect(views.filter((v) => v.controls)).toHaveLength(1);
      views.forEach((v) => expect(Boolean(v.codex && v.lexicon)).toBe(false));
      views.forEach((v) => expect(JSON.stringify(v)).not.toContain('sequence'));
    });
  }

  it('le texte du codex nomme les pièces en italien', () => {
    const state = make(2, 4);
    const text = codexText(state).join(' ');
    for (const id of state.sequence) expect(text).toContain(PARTS[id].it.toUpperCase());
    expect(text).toContain('Non toccare');
  });

  it('bonne séquence = résolu, mauvaise pièce = erreur et retour au début', () => {
    const slots = SLOT_SETS[3];
    let state = make(5, 3);
    const operator = slots.find((s) => codex.viewFor(state, s, slots).controls);
    const number = (id) => state.parts.indexOf(id) + 1;
    let out = codex.handleAction(
      state,
      operator,
      { type: 'press', part: number(state.sequence[0]) },
      slots,
    );
    expect(out.result).toBe('ok');
    state = out.state;
    const wrong = state.parts.find((id) => id !== state.sequence[1]);
    out = codex.handleAction(state, operator, { type: 'press', part: number(wrong) }, slots);
    expect(out.result).toBe('error');
    expect(out.state.progress).toBe(0);
    state = out.state;
    let last;
    for (const [slot, action] of debug.solve(out.state, slots)) {
      last = codex.handleAction(state, slot, action, slots);
      state = last.state;
    }
    expect(last.result).toBe('solved');
  });

  it('refuse les autres joueurs et les actions mal formées', () => {
    const slots = SLOT_SETS[3];
    const state = make(6, 3);
    expect(() => codex.handleAction(state, 'P1', { type: 'press', part: 1 }, slots)).toThrow();
    expect(() => codex.handleAction(state, 'P3', { type: 'press', part: 9 }, slots)).toThrow();
  });
});
