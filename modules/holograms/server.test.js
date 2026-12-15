import { describe, expect, it } from 'vitest';
import { matching } from '../kit/deduction.js';
import { createRng } from '../kit/rng.js';
import { render as renderScreen } from './screen.js';
import holograms, { clueText, debug } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => holograms.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('holograms', () => {
  it('le Cartographe est toujours un homme (une seule voix du Directeur)', () => {
    const men = ['Ilyas Okoro', 'Viktor Hale', 'Rami Haddad'];
    for (let seed = 0; seed < 300; seed += 1) {
      const state = make(seed, 2 + (seed % 3));
      expect(men).toContain(state.names[state.target]);
      expect(new Set(state.names).size).toBe(5);
    }
  });

  for (const n of [2, 3, 4]) {
    it(`un seul fondateur correspond, chaque souvenir compte (${n} joueurs)`, () => {
      for (let seed = 0; seed < 200; seed += 1) {
        const state = make(seed, n);
        const target = state.founders[state.target];
        expect(new Set(state.founders.map((f) => JSON.stringify(f))).size).toBe(5);
        expect(state.clues).toHaveLength(n <= 2 ? 3 : 4);
        expect(matching(state.founders, target, state.clues)).toHaveLength(1);
        for (const c of state.clues) {
          const without = state.clues.filter((x) => x !== c);
          expect(matching(state.founders, target, without).length).toBeGreaterThan(1);
        }
      }
    });

    it(`les souvenirs sont répartis entre tous les joueurs (${n})`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => holograms.viewFor(state, s, slots));
      expect(views.flatMap((v) => v.memories)).toHaveLength(state.clues.length);
      views.forEach((v) => expect(v.memories.length).toBeGreaterThan(0));
      expect(views.filter((v) => v.names)).toHaveLength(1);
      views.forEach((v) => expect(v.memories.length).toBeLessThan(state.clues.length));
    });
  }

  it('ne transmet que les souvenirs des joueurs partis de quatre à deux joueurs', () => {
    let slots = SLOT_SETS[4];
    let state = make(3, 4);
    const readMemories = () =>
      Object.fromEntries(
        slots.map((slot) => [slot, holograms.viewFor(state, slot, slots).memories]),
      );
    let memoriesBySlot = readMemories();
    const allMemories = Object.values(memoriesBySlot).flat().sort();

    for (const [departed, counts] of [
      ['P1', [1, 1, 2]],
      ['P3', [2, 2]],
    ]) {
      slots = slots.filter((slot) => slot !== departed);
      state = holograms.redistribute(state, slots);
      const currentMemories = readMemories();

      for (const slot of slots) {
        expect(currentMemories[slot]).toEqual(expect.arrayContaining(memoriesBySlot[slot]));
      }
      expect(Object.values(currentMemories).flat().sort()).toEqual(allMemories);
      expect(
        Object.values(currentMemories)
          .map((memories) => memories.length)
          .sort(),
      ).toEqual(counts);
      memoriesBySlot = currentMemories;
    }
  });

  it('bon hologramme = résolu, mauvais = erreur', () => {
    const slots = SLOT_SETS[3];
    const state = make(5, 3);
    const [[accuser, action]] = debug.solve(state, slots);
    expect(holograms.handleAction(state, accuser, action, slots).result).toBe('solved');
    const wrong = { type: 'accuse', founder: ((state.target + 1) % 5) + 1 };
    expect(holograms.handleAction(state, accuser, wrong, slots).result).toBe('error');
    expect(() => holograms.handleAction(state, 'P1', action, slots)).toThrow();
    expect(() =>
      holograms.handleAction(state, accuser, { type: 'accuse', founder: 8 }, slots),
    ).toThrow();
  });

  it.each([[true], ['1'], [[1]], [null], [1.5]])(
    'refuse un numéro de fondateur invalide (%j)',
    (founder) => {
      const slots = SLOT_SETS[3];
      const state = make(5, 3);
      expect(() =>
        holograms.handleAction(state, state.accuser, { type: 'accuse', founder }, slots),
      ).toThrow('Fondateur invalide');
    },
  );

  it('élide l’article devant « étoile » dans le souvenir de l’insigne', () => {
    const founder = { ...make().founders[0], badge: 'étoile' };
    expect(clueText(founder, 'badge', 0)).toContain('l’insigne de l’étoile');
  });

  it('décrit le trait implant du fondateur sans ajouter d’autre indice', () => {
    const founder = { ...make().founders[0], implant: 'aucun' };
    expect(clueText(founder, 'implant', 0, true)).toBe(
      'Souvenir (Shanghai, 1941) : aucune lueur mécanique ne brillait sur son visage.',
    );
  });

  it('garde les textes dans les 960 × 540 et les sépare avec une police aux métriques larges', () => {
    const texts = [];
    const scene = {
      textures: { exists: () => true },
      tweens: { add() {} },
      add: {
        container: () => ({ add() {} }),
        image: () => ({
          height: 205,
          setDisplaySize() {
            return this;
          },
          setOrigin() {
            return this;
          },
          setScale() {
            return this;
          },
          setBlendMode() {
            return this;
          },
        }),
        text(x, y, value) {
          const text = {
            x,
            y,
            width: x === 480 && y < 200 ? 680 : 195,
            height: value.includes('\n') ? 110 : 28,
            originX: 0,
            originY: 0,
            scale: 1,
            setOrigin(originX, originY = originX) {
              this.originX = originX;
              this.originY = originY;
              return this;
            },
            setScale(scale) {
              this.scale = scale;
              return this;
            },
          };
          texts.push(text);
          return text;
        },
      },
    };

    renderScreen(scene, holograms.screenView(make()));
    const bounds = texts.map(({ x, y, width, height, originX, originY, scale }) => {
      const left = x - originX * width * scale;
      const top = y - originY * height * scale;
      return { left, top, right: left + width * scale, bottom: top + height * scale };
    });
    expect(bounds).toHaveLength(11);
    bounds.forEach((box, i) => {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(960);
      expect(box.bottom).toBeLessThanOrEqual(540);
      for (const other of bounds.slice(i + 1)) {
        expect(
          box.right <= other.left ||
            box.left >= other.right ||
            box.bottom <= other.top ||
            box.top >= other.bottom,
        ).toBe(true);
      }
    });
  });
});
