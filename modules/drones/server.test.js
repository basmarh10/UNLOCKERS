import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../server/src/game/rng.js';
import { render as renderPhone } from './phone.js';
import { render as renderScreen } from './screen.js';
import drones, { carveMaze, debug, DIRS, droneAt, passage, shortestPath } from './server.js';

const SLOT_SETS = { 2: ['P1', 'P2'], 3: ['P1', 'P2', 'P3'], 4: ['P1', 'P2', 'P3', 'P4'] };
const make = (seed = 1, n = 3) => drones.setup({ slots: SLOT_SETS[n], rng: createRng(seed) });
const phases = (state) => Array.from({ length: 2 * (state.size - 1) }, (_, clock) => clock);

// Vérifie la jouabilité avec les actions et les ticks du module.
function canFinish(initial, slots, allowWaiting = true) {
  const pending = [initial];
  const seen = new Set();
  const period = 2 * (initial.size - 1);
  while (pending.length) {
    const state = pending.pop();
    if (state.solved) return true;
    const key = `${state.agent.x},${state.agent.y}:${state.clock % period}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (allowWaiting) {
      const wait = drones.tick(state);
      if (wait?.result === 'ok') pending.push(wait.state);
    }
    for (const dir of Object.keys(DIRS)) {
      const slot = dir === 'up' || dir === 'down' ? (state.vPilot ?? state.pilot) : state.pilot;
      const move = drones.handleAction(state, slot, { type: 'move', dir }, slots);
      if (move.result !== 'error') pending.push(move.state);
    }
  }
  return false;
}

class TestNode {
  children = [];
  attributes = {};
  listeners = {};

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

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }

  findAll(tag) {
    return [...(this.tag === tag ? [this] : []), ...this.children.flatMap((c) => c.findAll(tag))];
  }
}

function renderTestPhone(view, send = vi.fn()) {
  vi.stubGlobal('Node', TestNode);
  vi.stubGlobal('document', {
    createElement: (tag) => new TestNode(tag),
    createTextNode: (text) => new TestNode('#text', text),
    getElementById: () => null,
    head: new TestNode('head'),
  });
  const container = new TestNode('main');
  renderPhone(container, view, send);
  return container;
}

afterEach(() => vi.unstubAllGlobals());

describe('drones', () => {
  it.each([
    [3, 1267],
    [4, 24],
  ])('rend jouable la grille à %i joueurs pour la graine %i', (n, seed) => {
    const state = make(seed, n);
    for (const clock of phases(state)) {
      expect(canFinish({ ...state, clock }, SLOT_SETS[n]), `phase ${clock}`).toBe(true);
    }
  });

  it('conserve une grille jouable qui exige d’attendre en cours de trajet', () => {
    const slots = SLOT_SETS[4];
    const seed = 13;
    const state = make(seed, 4);
    expect(state.open).toEqual(carveMaze(createRng(seed), state.size));
    for (const clock of phases(state)) {
      expect(canFinish({ ...state, clock }, slots, false), `phase ${clock}`).toBe(false);
    }
    expect(canFinish(state, slots)).toBe(true);
  });

  it('utilise le même repli jouable quand le générateur ne propose que des grilles bloquées', () => {
    const slots = SLOT_SETS[4];
    const setup = (value) => {
      let calls = 0;
      return drones.setup({
        slots,
        rng: () => {
          calls += 1;
          if (calls > 10000) throw new Error('Trop de tentatives de génération');
          return value;
        },
      });
    };
    const state = setup(0.25);
    expect(state).toEqual(setup(0.4));
    expect(state.open).toHaveLength(state.size ** 2 - 1);
    expect(state.drones).toHaveLength(2);
    expect(state.traps).toHaveLength(2);
    for (const clock of phases(state)) {
      expect(canFinish({ ...state, clock }, slots), `phase ${clock}`).toBe(true);
    }
  });

  it('le labyrinthe relie toutes les cases (labyrinthe parfait)', () => {
    for (const size of [5, 6]) {
      const open = carveMaze(createRng(size), size);
      expect(open).toHaveLength(size * size - 1);
    }
  });

  for (const n of [2, 3, 4]) {
    it(`génère un trajet sûr pour 500 graines à ${n} joueurs`, () => {
      for (let seed = 0; seed < 500; seed += 1) {
        expect(canFinish(make(seed, n), SLOT_SETS[n]), `graine ${seed}`).toBe(true);
      }
    });

    it(`taille, drones et pièges selon le nombre de joueurs (${n})`, () => {
      for (let seed = 0; seed < 100; seed += 1) {
        const state = make(seed, n);
        expect(state.size).toBe(n === 2 ? 5 : 6);
        expect(state.drones).toHaveLength(n <= 2 ? 0 : n - 2);
        expect(state.traps).toHaveLength(n >= 4 ? 2 : 0);
        expect(shortestPath(state).length).toBeGreaterThan(0);
      }
    });

    it(`le plan couvre toute la grille, le pilote ne l'a pas (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const views = slots.map((s) => drones.viewFor(state, s, slots));
      const pilot = views.find((v) => v.controls);
      expect(pilot.blueprint).toBeUndefined();
      const cells = views.flatMap((v) => v.blueprint?.cells ?? []);
      expect(cells).toHaveLength(state.size * state.size);
      expect(views.filter((v) => v.traps)).toHaveLength(n >= 4 ? 1 : 0);
    });

    it(`chaque téléphone commence par son rôle et affiche ses seules flèches (${n} joueurs)`, () => {
      const slots = SLOT_SETS[n];
      const state = make(3, n);
      const arrows = { up: '↑', down: '↓', left: '←', right: '→' };
      const expected =
        n < 4
          ? { P2: Object.keys(arrows) }
          : {
              P2: ['left', 'right'],
              P4: ['up', 'down'],
            };
      for (const slot of slots) {
        const view = drones.viewFor(state, slot, slots);
        const send = vi.fn();
        const phone = renderTestPhone(view, send);
        const card = phone.children[0];
        expect(card.className).toBe('role-card');
        expect(card.findAll('li').length).toBeGreaterThanOrEqual(2);
        expect(card.findAll('li').length).toBeLessThanOrEqual(4);
        expect(card.findAll('p').map((p) => p.className)).toContain('role-talk');
        if (view.blueprint) {
          expect(card.textContent).toContain('Guide du plan');
          expect(phone.textContent).toContain('Un trait épais signale un mur laser');
        }
        if (view.traps) {
          expect(card.textContent).toContain('Guide du plan et des pièges');
          expect(card.textContent).toContain('il retourne au départ');
          expect(phone.textContent).toContain('Cases piégées (invisibles à l’écran)');
        }
        const dirs = expected[slot] ?? [];
        const buttons = phone.findAll('button');
        expect(buttons.map((b) => b.textContent)).toEqual(dirs.map((dir) => arrows[dir]));
        for (const button of buttons) {
          expect(button.attributes).not.toHaveProperty('disabled');
          button.listeners.click();
        }
        expect(send.mock.calls).toEqual(dirs.map((dir) => [{ type: 'move', dir }]));
      }
    });
  }

  it('redistribue toutes les pièces et les quatre flèches après chaque départ possible', () => {
    for (const n of [3, 4]) {
      const state = make(3, n);
      const original = SLOT_SETS[n];
      for (const departing of original) {
        const remaining = original.filter((slot) => slot !== departing);
        const teams = [remaining];
        if (remaining.length === 3) {
          teams.push(...remaining.map((second) => remaining.filter((slot) => slot !== second)));
        }
        for (const slots of teams) {
          const views = slots.map((slot) => drones.viewFor(state, slot, slots));
          expect(views.every((v) => v.controls || v.blueprint)).toBe(true);
          const cells = views.flatMap((v) => v.blueprint?.cells ?? []);
          expect(new Set(cells.map(({ x, y }) => `${x},${y}`)).size).toBe(state.size ** 2);
          expect(views.flatMap((v) => v.traps ?? [])).toEqual(state.traps);
          expect(views.filter((v) => v.controls)).toHaveLength(1);
          const pilot = views.find((v) => v.controls);
          expect(
            renderTestPhone(pilot)
              .findAll('button')
              .map((b) => b.textContent),
          ).toEqual(['↑', '↓', '←', '→']);
          expect(debug.solve(state, slots).map(([slot]) => slot)).toEqual(
            shortestPath(state).map(() => pilot.pilot),
          );
          for (const [slot, action] of debug.solve(state, slots)) {
            expect(() => drones.handleAction(state, slot, action, slots)).not.toThrow();
          }
        }
      }
    }
  });

  it('réserve chaque axe à son pilote, même quand l’action reçoit seulement l’état', () => {
    const state = make(3, 4);
    const slots = SLOT_SETS[4];
    for (const active of [slots, undefined]) {
      for (const [slot, ownDir, otherDir] of [
        ['P2', 'left', 'up'],
        ['P4', 'up', 'left'],
      ]) {
        expect(() =>
          drones.handleAction(state, slot, { type: 'move', dir: ownDir }, active),
        ).not.toThrow();
        expect(() =>
          drones.handleAction(state, slot, { type: 'move', dir: otherDir }, active),
        ).toThrow('Ce n’est pas votre direction');
      }
    }
    expect(debug.solve(state, slots)).toEqual(
      shortestPath(state).map((dir) => [
        dir === 'up' || dir === 'down' ? 'P4' : 'P2',
        { type: 'move', dir },
      ]),
    );
  });

  it('suivre le chemin le plus court sort du labyrinthe (sans drone)', () => {
    const slots = SLOT_SETS[2];
    let state = make(7, 2);
    let last;
    for (const dir of shortestPath(state)) {
      last = drones.handleAction(state, 'P2', { type: 'move', dir }, slots);
      state = last.state;
    }
    expect(last.result).toBe('solved');
  });

  it('foncer dans un mur = erreur, l’agent ne bouge pas', () => {
    const slots = SLOT_SETS[2];
    const state = make(8, 2);
    // Depuis le départ (en bas à gauche), aller à gauche sort de la grille : mur.
    const out = drones.handleAction(state, 'P2', { type: 'move', dir: 'left' }, slots);
    expect(out.result).toBe('error');
    expect(out.state.agent).toEqual(state.start);
  });

  it('un drone qui rejoint l’agent le renvoie au départ', () => {
    const state = make(9, 3);
    const drone = state.drones[0];
    const next = droneAt(drone, state.size, state.clock + 1);
    const out = drones.tick({ ...state, agent: next }, SLOT_SETS[3]);
    expect(out.result).toBe('error');
    expect(out.state.agent).toEqual(state.start);
  });

  it('entrer dans une case piégée renvoie l’agent au départ et signale le piège', () => {
    const state = { ...make(3, 4), drones: [] };
    const [trap] = state.traps;
    const { dir, agent } = Object.entries(DIRS)
      .map(([dir, { dx, dy }]) => ({ dir, agent: { x: trap.x - dx, y: trap.y - dy } }))
      .find(({ agent }) => state.open.includes(passage(agent, trap)));
    const slot = dir === 'up' || dir === 'down' ? 'P4' : 'P2';
    const out = drones.handleAction({ ...state, agent }, slot, { type: 'move', dir }, SLOT_SETS[4]);
    expect(out).toMatchObject({ result: 'error', state: { agent: state.start, flash: 'trap' } });
  });

  it('l’écran garde l’objectif et le rappel du plan visibles avec les messages d’incident', () => {
    const state = make(3, 4);
    const graphics = Object.fromEntries(
      [
        'fillStyle',
        'fillRoundedRect',
        'lineStyle',
        'lineBetween',
        'fillRect',
        'strokeRect',
        'fillCircle',
      ].map((method) => [method, vi.fn().mockReturnThis()]),
    );
    for (const flash of [null, 'wall', 'drone', 'trap']) {
      const texts = [];
      const scene = {
        textures: { exists: () => true },
        add: {
          container: () => ({ add: vi.fn() }),
          image: () => ({ width: 32, setDisplaySize: vi.fn().mockReturnThis(), setScale: vi.fn() }),
          graphics: () => graphics,
          circle: () => ({}),
          text(x, y, value, style) {
            const fontSize = Number.parseInt(style.fontSize, 10);
            const width = Math.ceil(value.length * fontSize * 0.65) + 2 * (style.padding?.x ?? 0);
            const height = Math.ceil(fontSize * 1.4) + 2 * (style.padding?.y ?? 0);
            const text = {
              x,
              y,
              value,
              width,
              height,
              fontSize,
              setOrigin: vi.fn().mockReturnThis(),
            };
            texts.push(text);
            return text;
          },
        },
        tweens: { add: vi.fn() },
      };
      renderScreen(scene, drones.screenView({ ...state, flash }));
      expect(texts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            value: 'Amenez l’agent jusqu’à la sortie verte.',
            fontSize: 22,
          }),
          expect.objectContaining({
            value: 'Les murs sont invisibles : guidez le pilote avec le plan',
          }),
        ]),
      );
      if (flash === 'trap')
        expect(texts.some(({ value }) => value === 'Piège déclenché : retour au départ')).toBe(
          true,
        );
      for (const [index, a] of texts.entries()) {
        expect(a.x - a.width / 2).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width / 2).toBeLessThanOrEqual(960);
        expect(a.y - a.height / 2).toBeGreaterThanOrEqual(0);
        expect(a.y + a.height / 2).toBeLessThanOrEqual(540);
        for (const b of texts.slice(index + 1)) {
          const separate =
            Math.abs(a.x - b.x) >= (a.width + b.width) / 2 ||
            Math.abs(a.y - b.y) >= (a.height + b.height) / 2;
          expect(separate).toBe(true);
        }
      }
    }
  });

  it('refuse les autres joueurs et les actions mal formées', () => {
    const slots = SLOT_SETS[3];
    const state = make(10, 3);
    expect(() => drones.handleAction(state, 'P1', { type: 'move', dir: 'up' }, slots)).toThrow();
    expect(() => drones.handleAction(state, 'P2', { type: 'move', dir: 'nord' }, slots)).toThrow();
  });
});
