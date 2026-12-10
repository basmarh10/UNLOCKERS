import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAD_FREQUENCIES, playPads, whistleNote } from '../kit/audio.js';
import { createRng } from '../kit/rng.js';
import { PAD_SHAPES, render as renderPhone } from './phone.js';
import { render as renderScreen } from './screen.js';
import melody, { PADS, debug, lengthFor, segments } from './server.js';

vi.mock('../kit/audio.js', async (importOriginal) => ({
  ...(await importOriginal()),
  playPads: vi.fn(),
  whistleNote: vi.fn(),
}));

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => melody.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });

describe('melody', () => {
  for (const n of [2, 3, 4]) {
    it(`chaque auditeur reçoit des notes exclusives (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(seed, n);
        expect(state.notes).toHaveLength(lengthFor(n));
        state.notes.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
        state.notes.forEach((p) => expect(p).toBeLessThan(PADS));
        const parts = Object.values(segments(state, slots));
        expect(parts).toHaveLength(n - 1);
        parts.forEach(({ part, from, to }, index) => {
          expect(part).toBe(index + 1);
          expect(to).toBeGreaterThanOrEqual(from);
        });
        const covered = parts.flatMap(({ from, to }) =>
          Array.from({ length: to - from + 1 }, (_, i) => from + i),
        );
        expect(covered).toEqual(state.notes.map((_, i) => i));
      }
    });

    it(`le musicien n'a pas la mélodie (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(4, n);
      const views = slots.map((s) => melody.viewFor(state, s, slots));
      const musician = views.filter((v) => v.role === 'musician');
      expect(musician).toHaveLength(1);
      expect(musician[0]).not.toHaveProperty('notes');
      expect(musician[0]).toMatchObject({ pads: PADS, partCount: n - 1 });
      const listeners = views.filter((v) => v.role === 'listener');
      expect(listeners.map((v) => v.part)).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
      expect(listeners.flatMap((v) => v.notes)).toEqual(state.notes);
      const [[slot, action]] = debug.solve(state, slots);
      expect(melody.handleAction(state, slot, action, slots).result).toBe('solved');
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

  it('renumérote les morceaux et réattribue la composition après le départ du musicien', () => {
    const state = make(9, 4);
    const slots = ['P1', 'P3', 'P4'];
    const [first, musician, second] = slots.map((slot) => melody.viewFor(state, slot, slots));
    expect(first).toMatchObject({ role: 'listener', part: 1, partCount: 2, musician: 'P3' });
    expect(second).toMatchObject({ role: 'listener', part: 2, partCount: 2, musician: 'P3' });
    expect(musician).toMatchObject({ role: 'musician', partCount: 2 });
    expect([...first.notes, ...second.notes]).toEqual(state.notes);
    expect(debug.solve(state, slots)).toEqual([['P3', { type: 'submit', notes: state.notes }]]);
  });
});

class TestNode {
  attributes = {};
  children = [];
  events = {};

  constructor(tag, text = '') {
    this.tag = tag;
    this.text = text;
  }

  get textContent() {
    return this.text + this.children.map((child) => child.textContent).join('');
  }

  set textContent(text) {
    this.text = text;
    this.children = [];
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  addEventListener(event, callback) {
    this.events[event] = callback;
  }

  find(tag, text) {
    if (this.tag === tag && this.textContent === text) return this;
    for (const child of this.children) {
      const found = child.find(tag, text);
      if (found) return found;
    }
  }
}

function showPhone(view, send = vi.fn()) {
  vi.stubGlobal('Node', TestNode);
  vi.stubGlobal('document', {
    createElement: (tag) => new TestNode(tag),
    createTextNode: (text) => new TestNode('#text', text),
    getElementById: () => null,
    head: new TestNode('head'),
  });
  const phone = new TestNode('main');
  renderPhone(phone, view, send);
  return phone;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('téléphones de mélody', () => {
  const slots = SLOT_SETS[4];

  it('conserve la composition si le serveur refuse la validation pendant la pause', () => {
    const state = make(3, 4);
    const view = melody.viewFor(state, state.musician, slots);
    const send = vi.fn();
    const phone = showPhone(view, send);
    const notes = state.notes.map((pad) => (pad + 1) % PADS);
    for (const pad of notes) phone.find('button', PAD_SHAPES[pad]).events.click();

    phone.find('button', 'Jouer la mélodie à la porte').events.click();
    const action = { type: 'submit', notes };
    expect(send).toHaveBeenCalledWith(action);

    // Pendant la pause, le serveur refuse l’envoi et l’état de l’énigme reste identique.
    renderPhone(phone, melody.viewFor(state, state.musician, slots), send);
    expect(phone.find('p', notes.map((pad) => PAD_SHAPES[pad]).join(''))).toBeDefined();
    phone.find('button', 'Jouer la mélodie à la porte').events.click();
    expect(send.mock.calls).toEqual([[action], [action]]);

    const { state: next, result } = melody.handleAction(state, state.musician, action, slots);
    expect(result).toBe('error');
    renderPhone(phone, melody.viewFor(next, next.musician, slots), send);
    expect(phone.find('p', '·'.repeat(view.total))).toBeDefined();
  });

  it('vide la composition quand on rejoue avec le même musicien et la même mélodie', () => {
    const state = make(3, 4);
    const phone = showPhone(melody.viewFor(state, state.musician, slots));
    phone.find('button', PAD_SHAPES[0]).events.click();
    expect(phone.find('p', `${PAD_SHAPES[0]}${'·'.repeat(state.notes.length - 1)}`)).toBeDefined();

    const replay = make(3, 4);
    expect(replay.notes).toEqual(state.notes);
    expect(replay.musician).toBe(state.musician);
    renderPhone(phone, melody.viewFor(replay, replay.musician, slots), vi.fn());
    expect(phone.find('p', '·'.repeat(replay.notes.length))).toBeDefined();
  });

  it('commence par une carte adaptée au morceau et indique au musicien l’ordre de jeu', () => {
    const state = make(3, 4);
    const roles = [
      'Auditeur, 1er morceau',
      'Musicien',
      'Auditeur, 2e morceau',
      'Auditeur, 3e morceau',
    ];
    const instructions = [
      'Fais écouter tes notes en premier.',
      'Écoute le 1er morceau, puis les suivants dans l’ordre.',
      'Fais écouter tes notes après le 1er morceau.',
      'Fais écouter tes notes après le 2e morceau.',
    ];
    slots.forEach((slot, i) => {
      const view = melody.viewFor(state, slot, slots);
      const [card] = showPhone(view).children;
      expect(card.className).toBe('role-card');
      expect(card.find('span', roles[i])).toBeDefined();
      expect(card.find('li', instructions[i])).toBeDefined();
      // L'indice « à qui parler » n'arrive qu'après un temps de réflexion (kit/role.js).
      expect(card.textContent).toContain('à qui parler');
    });
  });

  it('propose à chaque rôle un test sonore qui joue une note courte', () => {
    const state = make(3, 4);
    for (const slot of slots) {
      const [, sound] = showPhone(melody.viewFor(state, slot, slots)).children;
      expect(sound.textContent).toContain('Monte le son et coupe le mode silencieux');
      sound.find('button', 'Tester le son').events.click();
    }
    expect(whistleNote.mock.calls).toEqual(slots.map(() => [PAD_FREQUENCIES[1], 0.3]));
  });

  it('laisse chaque auditeur rejouer son propre morceau à tout moment', () => {
    const state = { ...make(3, 4), solved: true };
    for (const slot of ['P1', 'P3', 'P4']) {
      const view = melody.viewFor(state, slot, slots);
      const replay = showPhone(view).find('button', 'Réécouter');
      expect(replay.attributes).not.toHaveProperty('disabled');
      replay.events.click();
      replay.events.click();
      expect(playPads).toHaveBeenLastCalledWith(view.notes);
    }
    expect(playPads).toHaveBeenCalledTimes(6);
  });
});

it('affiche l’objectif et le rappel sonore sur deux lignes distinctes dans l’écran commun', () => {
  const graphics = {
    fillStyle() {
      return this;
    },
    fillRoundedRect() {
      return this;
    },
    lineStyle() {
      return this;
    },
    strokeCircle() {
      return this;
    },
  };
  const setOrigin = vi.fn();
  const addText = vi.fn(() => ({ setOrigin }));
  renderScreen(
    {
      textures: { exists: () => true },
      tweens: { add: vi.fn() },
      add: {
        container: () => ({ add: vi.fn() }),
        image: () => ({ setDisplaySize: vi.fn() }),
        graphics: () => graphics,
        rectangle: vi.fn(),
        text: addText,
      },
    },
    melody.screenView(make()),
  );
  expect(addText.mock.calls.map(([, , text]) => text)).toEqual([
    'SERRURE VOCALE',
    '6 notes',
    'Recomposez la mélodie pour ouvrir la porte.',
    'Montez le son de vos téléphones',
  ]);
  let bottom = 0;
  for (const [x, y, , style] of addText.mock.calls) {
    const halfHeight = Number.parseInt(style.fontSize, 10) + style.padding.y;
    expect(x).toBe(480);
    expect(y - halfHeight).toBeGreaterThan(bottom);
    bottom = y + halfHeight;
  }
  expect(bottom).toBeLessThan(540);
});
