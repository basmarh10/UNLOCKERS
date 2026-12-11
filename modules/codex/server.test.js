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

    it(`chaque téléphone contribue à la solution (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(4, n);
      const views = slots.map((s) => codex.viewFor(state, s, slots));
      expect(views.filter((v) => v.codex)).toHaveLength(1);
      expect(views.filter((v) => v.lexicon)).toHaveLength(1);
      expect(views.filter((v) => v.legend)).toHaveLength(1);
      expect(views.filter((v) => v.controls)).toHaveLength(1);
      for (const view of views) {
        expect(view.codex || view.lexicon || view.legend || view.controls).toBeTruthy();
        expect(Boolean(view.codex && view.lexicon)).toBe(false);
        expect(JSON.stringify(view)).not.toContain('sequence');
        expect(views[slots.indexOf(view.reader)].codex).toBeDefined();
        expect(views[slots.indexOf(view.translator)].lexicon).toBeDefined();
        expect(views[slots.indexOf(view.guide)].legend).toBeDefined();
        expect(views[slots.indexOf(view.operator)].controls).toBeDefined();
      }
    });
  }

  it('le texte du codex nomme les pièces en italien', () => {
    const state = make(2, 4);
    const text = codexText(state).join(' ');
    for (const id of state.sequence) expect(text).toContain(PARTS[id].it.toUpperCase());
    expect(text).toContain('Non toccare');
  });

  it('élide l’article italien devant ALA dans la consigne et dans le piège', () => {
    const state = make(2, 4);
    expect(codexText({ ...state, sequence: ['ala', 'vite'], decoy: null })[0]).toContain(
      'Prima l’ALA',
    );
    expect(codexText({ ...state, sequence: ['leva', 'vite'], decoy: 'ala' })[1]).toBe(
      'Non toccare l’ALA !',
    );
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

  it.each([[true], [[1]], ['1']])('refuse le numéro de pièce non numérique %j', (part) => {
    const slots = SLOT_SETS[3];
    expect(() => codex.handleAction(make(), 'P3', { type: 'press', part }, slots)).toThrow(
      'Pièce invalide',
    );
  });

  it('le bac à sable termine une séquence entamée sans erreur', () => {
    const slots = SLOT_SETS[4];
    let state = make(4, 4);
    const [first, ...remaining] = debug.solve(state, slots);
    state = codex.handleAction(state, ...first, slots).state;

    expect(debug.solve(state, slots)).toEqual(remaining);
    for (const [slot, action] of debug.solve(state, slots)) {
      const outcome = codex.handleAction(state, slot, action, slots);
      expect(outcome.result).not.toBe('error');
      state = outcome.state;
    }
    expect(state.solved).toBe(true);
    expect(debug.solve(state, slots)).toEqual([]);
  });

  it('refuse d’actionner la machine après son envol', () => {
    const slots = SLOT_SETS[2];
    let state = make(5, 2);
    for (const [slot, action] of debug.solve(state, slots)) {
      state = codex.handleAction(state, slot, action, slots).state;
    }
    expect(() => codex.handleAction(state, 'P2', { type: 'press', part: 1 }, slots)).toThrow(
      'La machine a déjà pris son envol',
    );
  });
});
