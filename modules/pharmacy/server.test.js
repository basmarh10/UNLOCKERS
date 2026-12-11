// @ts-check
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../kit/rng.js';
import config from './config.json';
import { render as renderPhone } from './phone.js';
import { render as renderScreen } from './screen.js';
import pharmacy, { DRUGS_ZH, debug } from './server.js';

/** @typedef {import('@unlockers/shared/types.js').Slot} Slot */
/** @typedef {import('./server.js').Bottle} Bottle */

/** @type {Slot[]} */
const SLOTS = ['P1', 'P2', 'P3', 'P4'];
const PIECES = ['letter', 'lexicon', 'loupe', 'dosage'];

/** @param {Pick<Bottle, 'engravings'>} bottle */
const hasCompass = (bottle) => bottle.engravings.some(({ type }) => type === 'compass');

/** @param {string} text */
const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

describe('La pharmacie v3', () => {
  it('peut commencer à deux, avec une contribution nécessaire de chaque place', () => {
    expect(config.minPlayers).toBe(2);
    const slots = SLOTS.slice(0, 2);
    const state = pharmacy.setup({ slots, rng: createRng(7) });
    const views = slots.map((slot) => pharmacy.viewFor(state, slot, slots));

    expect(views[0]).toMatchObject({
      canAct: true,
      pieces: [{ type: 'letter' }, { type: 'loupe' }],
    });
    expect(views[1]).toMatchObject({
      canAct: false,
      pieces: [{ type: 'lexicon' }, { type: 'dosage', chart: null }],
    });
    expect(pharmacy.screenView(state)).toHaveProperty('chart', state.chart);
    const [[preparer, action]] = debug.solve(state, slots);
    expect(preparer).toBe('P1');
    expect(pharmacy.handleAction(state, preparer, action, slots).result).toBe('solved');
  });

  for (const n of [2, 3, 4]) {
    const slots = SLOTS.slice(0, n);
    const preparer = n === 2 ? 'P1' : 'P3';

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
        const loupe = views[slots.indexOf(preparer)].pieces.find((piece) => piece.type === 'loupe');
        const posology = views
          .flatMap(({ pieces }) => pieces)
          .find((piece) => piece.type === 'dosage');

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
        expect(views.map(({ canAct }) => canAct)).toEqual(slots.map((slot) => slot === preparer));
        expect(views.map(({ controller }) => controller)).toEqual(slots.map(() => preparer));
        for (const view of views) {
          expect(
            view.pieces.some(({ type }) => type === 'letter') &&
              view.pieces.some(({ type }) => type === 'loupe'),
          ).toBe(n === 2 && view.canAct);
        }
        expect(loupe.bottles).toEqual(
          bottles.map(({ color, engravings }, i) => ({ index: i + 1, color, engravings })),
        );
        expect(screen.bottles).toEqual(
          bottles.map(({ color, drug }, i) => ({ index: i + 1, color, zh: DRUGS_ZH[drug] })),
        );
        expect(state.chartOnPhone).toBe(n === 4);
        expect(posology.chart).toEqual(n === 4 ? chart : null);
        expect(screen.chart).toEqual(n === 4 ? null : chart);
        expect(screen.administered).toBeNull();
        expect(JSON.stringify([...views, screen])).not.toContain('"solution"');

        const actions = debug.solve(state, slots);
        expect(actions).toEqual([[preparer, { type: 'administer', ...solution }]]);
        const [[, action]] = actions;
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

    it(`affiche une paire leurre avec une seule boussole sur 300 graines à ${n} joueurs`, () => {
      for (let seed = 0; seed < 300; seed += 1) {
        const state = pharmacy.setup({ slots, rng: createRng(seed) });
        const screen = /** @type {import('./screen.js').ScreenView} */ (pharmacy.screenView(state));
        const view = /** @type {import('./phone.js').PhoneView} */ (
          pharmacy.viewFor(state, preparer, slots)
        );
        const loupe = view.pieces.find((piece) => piece.type === 'loupe');
        const target = screen.bottles[state.solution.bottle - 1].zh;
        const hasDecoyPair = screen.bottles.some(({ zh }) => {
          if (zh === target) return false;
          const pair = screen.bottles.filter((bottle) => bottle.zh === zh);
          return (
            pair.length === 2 &&
            pair.filter(({ index }) => hasCompass(loupe.bottles[index - 1])).length === 1
          );
        });

        expect(hasDecoyPair, `Paire leurre absente pour la graine ${seed}`).toBe(true);
      }
    });

    if (n === 2) continue;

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

/** DOM minimal pour exécuter le rendu téléphone dans Vitest, sans navigateur. */
class TestNode {
  constructor(tag = '', value = '') {
    this.tag = tag;
    this.value = value;
    this.className = '';
    this.attrs = new Map();
    /** @type {TestNode[]} */
    this.children = [];
  }

  /** @param {...TestNode} children */
  append(...children) {
    this.children.push(...children);
  }

  /** @param {...TestNode} children */
  replaceChildren(...children) {
    this.children = children;
  }

  setAttribute(name, value) {
    this.attrs.set(name, value);
  }

  addEventListener() {}

  /** @returns {string} */
  get textContent() {
    return this.value + this.children.map((child) => child.textContent).join('');
  }

  set textContent(value) {
    this.value = value;
    this.children = [];
  }

  /** @returns {TestNode[]} */
  get descendants() {
    return this.children.flatMap((child) => [child, ...child.descendants]);
  }
}

/** @param {import('./phone.js').PhoneView} view */
function renderTestPhone(view) {
  vi.stubGlobal('Node', TestNode);
  vi.stubGlobal('document', {
    createElement: (tag) => new TestNode(tag),
    createElementNS: (_namespace, tag) => new TestNode(tag),
    createTextNode: (value) => new TestNode('', value),
    getElementById: () => null,
    head: new TestNode('head'),
  });
  try {
    const container = new TestNode();
    renderPhone(/** @type {HTMLElement} */ (/** @type {unknown} */ (container)), view, vi.fn());
    return container;
  } finally {
    vi.unstubAllGlobals();
  }
}

/** @param {import('./screen.js').ScreenView} view */
function renderTestScreen(view) {
  const layer = { add: vi.fn() };
  const graphics = Object.fromEntries(
    [
      'fillStyle',
      'fillRoundedRect',
      'fillRect',
      'lineStyle',
      'strokeRect',
      'strokeRoundedRect',
      'lineBetween',
      'strokePoints',
      'fillCircle',
      'setPosition',
      'setAngle',
    ].map((method) => [method, vi.fn().mockReturnThis()]),
  );
  const addText = vi.fn((_x, _y, value, { fontSize }) => ({
    width: value.length * Number.parseInt(fontSize, 10) * 0.6,
    setOrigin: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setScale: vi.fn(),
  }));
  const scene = {
    textures: { exists: () => false },
    load: { image: vi.fn(), once: vi.fn(), isLoading: () => true },
    add: { container: () => layer, graphics: () => graphics, text: addText },
  };

  renderScreen(scene, view);
  return addText;
}

describe('Rendu de la pharmacie', () => {
  it('conserve le texte intégral de la lettre et accentue chaque lettre du médicament', () => {
    const state = pharmacy.setup({ slots: SLOTS, rng: createRng(7) });
    const view = /** @type {import('./phone.js').PhoneView} */ (
      pharmacy.viewFor(state, 'P1', SLOTS)
    );
    const container = renderTestPhone(view);
    const letter = container.descendants.find((node) => node.className === 'ph-letter');
    const highlighted = letter.descendants.filter((node) => node.className === 'ph-ink');

    expect(letter.textContent).toBe(state.letter.map(({ text }) => text).join(''));
    expect(normalize(highlighted.map((node) => node.textContent).join(''))).toBe(
      normalize(state.drug),
    );
    const rgb = (style) =>
      style
        .match(/(?:^|;)color:#([\da-f]{2})([\da-f]{2})([\da-f]{2})/i)
        .slice(1)
        .map((channel) => Number.parseInt(channel, 16));
    const paperInk = rgb(letter.attrs.get('style'));
    for (const node of highlighted) {
      expect(node.tag).toBe('strong');
      const style = node.attrs.get('style');
      expect(style).toMatch(/font-weight:(?:[89]00)/);
      expect(rgb(style).every((channel, i) => channel + 30 < paperInk[i])).toBe(true);
    }
  });

  it('protège les valeurs de température du tracé avec des cartouches opaques', () => {
    const state = pharmacy.setup({ slots: SLOTS.slice(0, 2), rng: createRng(15) });
    const view = /** @type {import('./screen.js').ScreenView} */ (pharmacy.screenView(state));
    expect(view.chart.slice(2, 4).map(({ temperature }) => temperature)).toEqual([40.8, 37.8]);

    const addText = renderTestScreen(view);
    const labels = addText.mock.calls.filter(([, , value]) => /^\d{2},\d$/.test(value));
    expect(labels.map(([, , value]) => value)).toEqual(
      view.chart.map(({ temperature }) => temperature.toFixed(1).replace('.', ',')),
    );
    for (const [, , , style] of labels) {
      expect(style).toHaveProperty('backgroundColor', expect.stringMatching(/^#[\da-f]{6}$/i));
    }
  });

  it.each([
    [2, ['Lettre, loupe et administration', 'Pharmacopée et posologie'], 'à droite de l’armoire'],
    [3, ['Lettre et posologie', 'Pharmacopée', 'Loupe et administration'], 'à droite de l’armoire'],
    [4, ['Lettre', 'Pharmacopée', 'Loupe et administration', 'Posologie'], 'sous ta table'],
  ])('affiche les consignes de chaque rôle avant les pièces à %i joueurs', (n, roles, location) => {
    const slots = SLOTS.slice(0, n);
    const state = pharmacy.setup({ slots, rng: createRng(7) });
    const cards = slots.map((slot) => {
      const view = /** @type {import('./phone.js').PhoneView} */ (
        pharmacy.viewFor(state, slot, slots)
      );
      const [card] = renderTestPhone(view).children;
      const steps = card.children.find((node) => node.tag === 'ol');
      expect(card.className).toBe('role-card');
      expect(card.children.some((node) => node.className === 'role-goal')).toBe(true);
      expect(card.children.some((node) => node.className === 'role-talk')).toBe(true);
      expect(steps.children.length).toBeGreaterThanOrEqual(2);
      expect(steps.children.length).toBeLessThanOrEqual(4);
      return card;
    });
    expect(
      cards.map(
        (card) => card.descendants.find((node) => node.className === 'role-name').textContent,
      ),
    ).toEqual(roles);
    expect(cards[0].textContent).toContain(
      'Certaines lettres sont plus appuyées : lis-les dans l’ordre.',
    );
    expect(
      cards[roles.findIndex((role) => role.toLowerCase().includes('posologie'))].textContent,
    ).toContain(location);
  });

  it.each([2, 3, 4])('le dossier de la chambre 12 donne le contexte à %i joueurs', (n) => {
    const slots = SLOTS.slice(0, n);
    const state = pharmacy.setup({ slots, rng: createRng(7) });
    const view = /** @type {import('./screen.js').ScreenView} */ (pharmacy.screenView(state));
    const text = renderTestScreen(view)
      .mock.calls.map(([, , value]) => value)
      .join(' ');
    for (const part of ['HÔPITAL XINHE', 'CONCESSION FRANÇAISE', 'Sérum de l’Aube', 'Kuroda']) {
      expect(text).toContain(part);
    }
    expect(text).toContain('Unité 1644');
    expect(text).toContain('flacons contaminés');
  });

  it.each([2, 3, 4])(
    'place l’objectif au-dessus des autres textes de l’écran à %i joueurs',
    (n) => {
      const slots = SLOTS.slice(0, n);
      const state = pharmacy.setup({ slots, rng: createRng(7) });
      const view = /** @type {import('./screen.js').ScreenView} */ (pharmacy.screenView(state));
      const addText = renderTestScreen(view);

      const [, objectiveY, objective, style] = addText.mock.calls[0];
      expect(objective).toBe('Administrez le bon remède, dans un flacon sain, à la bonne dose.');
      expect(Number.parseInt(style.fontSize, 10)).toBeGreaterThanOrEqual(18);
      // Sous le bandeau du HUD de l'écran commun (titre, lieu et chrono).
      expect(objectiveY).toBeGreaterThanOrEqual(80);
      expect(style).not.toHaveProperty('wordWrap');

      const boxes = addText.mock.calls.map(([x, y, , { fontSize }], i) => {
        const { width, setScale, setOrigin } = addText.mock.results[i].value;
        const scale = setScale.mock.calls[0]?.[0] ?? 1;
        // Origine du texte (0,5 par défaut ici ; les lignes du dossier sont alignées à gauche).
        const [originX = 0.5, originY = originX] = setOrigin.mock.calls.at(-1) ?? [];
        const w = width * scale;
        const h = Number.parseInt(fontSize, 10) * scale;
        return {
          left: x - w * originX,
          right: x + w * (1 - originX),
          top: y - h * originY,
          bottom: y + h * (1 - originY),
        };
      });
      for (const [i, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThan(0);
        expect(box.right).toBeLessThan(960);
        expect(box.top).toBeGreaterThan(0);
        expect(box.bottom).toBeLessThan(540);
        if (i > 0) expect(box.top).toBeGreaterThan(boxes[0].bottom);
        for (const other of boxes.slice(0, i)) {
          expect(
            box.right <= other.left ||
              other.right <= box.left ||
              box.bottom <= other.top ||
              other.bottom <= box.top,
          ).toBe(true);
        }
      }
    },
  );
});
