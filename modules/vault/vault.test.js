// Module final · Le coffre-fort : setup, vues pour 2/3/4 joueurs, actions, maintien de 3 s,
// redistribution (tâche Notion #75).
import { describe, expect, it } from 'vitest';
import vault, { allSynced, derangement, HOLD_SECONDS, SYMBOLS } from './server.js';
import config from './config.json' with { type: 'json' };

/** Générateur déterministe (mulberry32), même algorithme que le serveur. */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SLOTS_4 = ['P1', 'P2', 'P3', 'P4'];
const SLOTS_3 = ['P1', 'P2', 'P3'];
const SLOTS_2 = ['P1', 'P2'];

const setup = (slots = SLOTS_4, seed = 42) => vault.setup({ slots, rng: rngFrom(seed) });

/** Envoie une suite d'actions d'une place et renvoie le dernier résultat. */
function play(state, slot, actions) {
  let outcome = { result: 'ok', state };
  for (const action of actions) outcome = vault.handleAction(outcome.state, slot, action);
  return outcome;
}

/** Tourne la molette de `slot` jusqu'à sa cible (dans le sens +1). */
function align(state, slot) {
  const ring = state.rings[slot];
  const steps = (ring.target - ring.position + SYMBOLS.length) % SYMBOLS.length;
  return play(
    state,
    slot,
    Array.from({ length: steps }, () => ({ type: 'turn', dir: 1 })),
  ).state;
}

/** Tous les anneaux alignés et toutes les places maintiennent. */
function syncAll(state) {
  let s = state;
  for (const slot of s.slots) s = align(s, slot);
  for (const slot of s.slots) s = play(s, slot, [{ type: 'hold', down: true }]).state;
  return s;
}

describe('vault : config', () => {
  it('module final pour 2 à 4 joueurs', () => {
    expect(config).toEqual({
      id: 'vault',
      name: expect.any(String),
      minPlayers: 2,
      maxPlayers: 4,
      isFinal: true,
    });
  });
});

describe('vault : dérangement', () => {
  it.each([2, 3, 4])('à %i joueurs, personne ne voit sa propre cible', (n) => {
    const slots = SLOTS_4.slice(0, n);
    for (let seed = 1; seed <= 50; seed += 1) {
      const d = derangement(slots, rngFrom(seed));
      expect(Object.keys(d).sort()).toEqual(slots);
      expect([...Object.values(d)].sort()).toEqual(slots); // permutation
      for (const s of slots) expect(d[s]).not.toBe(s);
    }
  });

  it('à 2 joueurs, chacun voit la cible de l’autre', () => {
    expect(derangement(SLOTS_2, rngFrom(3))).toEqual({ P1: 'P2', P2: 'P1' });
  });
});

describe('vault : setup', () => {
  it.each([
    [2, SLOTS_2],
    [3, SLOTS_3],
    [4, SLOTS_4],
  ])('à %i joueurs : un anneau par place, départ ≠ cible', (_n, slots) => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = setup(slots, seed);
      expect(Object.keys(state.rings).sort()).toEqual(slots);
      for (const ring of Object.values(state.rings)) {
        expect(ring.position).not.toBe(ring.target);
        expect(ring.target).toBeGreaterThanOrEqual(0);
        expect(ring.target).toBeLessThan(SYMBOLS.length);
      }
      expect(state).toMatchObject({ holding: {}, holdSeconds: 0, solved: false, slots });
    }
  });

  it('même graine → même coffre', () => {
    expect(setup(SLOTS_3, 9)).toEqual(setup(SLOTS_3, 9));
  });
});

describe('vault : vues', () => {
  it.each([SLOTS_2, SLOTS_3, SLOTS_4])(
    'chaque place voit sa molette et la cible d’un autre',
    (...slots) => {
      const state = setup(slots);
      for (const slot of slots) {
        const view = vault.viewFor(state, slot, slots);
        const ring = state.rings[slot];
        expect(view.dial).toEqual({
          position: ring.position,
          symbol: SYMBOLS[ring.position],
          aligned: false,
          holding: false,
        });
        const watched = state.watches[slot];
        expect(watched).not.toBe(slot);
        expect(view.target).toEqual({
          slot: watched,
          symbol: SYMBOLS[state.rings[watched].target],
        });
        expect(view.team).toEqual({ holding: 0, total: slots.length });
        expect(view).toMatchObject({ holdSeconds: 0, holdRequired: HOLD_SECONDS, opened: false });
        // Sa propre cible n'apparaît nulle part dans sa vue
        expect(JSON.stringify(view)).not.toContain('"target":' + ring.target);
      }
    },
  );

  it('l’écran voit tous les anneaux (alignés ou non) mais aucune cible', () => {
    const state = align(setup(SLOTS_3), 'P2');
    const view = vault.screenView(state);
    expect(view.rings.map((r) => r.slot)).toEqual(SLOTS_3);
    expect(view.rings.map((r) => r.aligned)).toEqual([false, true, false]);
    expect(view).toMatchObject({ holding: 0, total: 3, holdSeconds: 0, opened: false });
    expect(JSON.stringify(view)).not.toContain('target');
  });

  it('une place sans anneau (partie après redistribution) a une vue vide', () => {
    const state = setup(SLOTS_2);
    expect(vault.viewFor(state, 'P3', SLOTS_2)).toMatchObject({ dial: null, target: null });
  });
});

describe('vault : actions', () => {
  it('turn : ±1 avec retour au début, ok', () => {
    const state = setup(SLOTS_2);
    const start = state.rings.P1.position;
    const plus = vault.handleAction(state, 'P1', { type: 'turn', dir: 1 });
    expect(plus.result).toBe('ok');
    expect(plus.state.rings.P1.position).toBe((start + 1) % 8);
    const back = vault.handleAction(plus.state, 'P1', { type: 'turn', dir: -1 });
    expect(back.state.rings.P1.position).toBe(start);
    // L'état d'origine n'est pas modifié
    expect(state.rings.P1.position).toBe(start);
    // Tour complet
    const full = play(
      state,
      'P1',
      Array.from({ length: 8 }, () => ({ type: 'turn', dir: -1 })),
    );
    expect(full.state.rings.P1.position).toBe(start);
  });

  it('actions refusées (exception = INVALID_ACTION, aucune erreur)', () => {
    const state = setup(SLOTS_2);
    expect(() => vault.handleAction(state, 'P1', { type: 'turn', dir: 2 })).toThrow();
    expect(() => vault.handleAction(state, 'P1', { type: 'hold' })).toThrow();
    expect(() => vault.handleAction(state, 'P1', { type: 'nope' })).toThrow();
    expect(() => vault.handleAction(state, 'P1', null)).toThrow();
    expect(() => vault.handleAction(state, 'P3', { type: 'turn', dir: 1 })).toThrow();
    // Maintenir sans être aligné
    expect(() => vault.handleAction(state, 'P1', { type: 'hold', down: true })).toThrow();
  });

  it('on ne peut pas tourner en maintenant', () => {
    let state = align(setup(SLOTS_2), 'P1');
    state = play(state, 'P1', [{ type: 'hold', down: true }]).state;
    expect(() => vault.handleAction(state, 'P1', { type: 'turn', dir: 1 })).toThrow();
  });

  it('relâcher seul (pas tout le monde maintient) : ok, pas d’erreur', () => {
    let state = align(setup(SLOTS_3), 'P1');
    state = play(state, 'P1', [{ type: 'hold', down: true }]).state;
    expect(vault.viewFor(state, 'P2', SLOTS_3).team).toEqual({ holding: 1, total: 3 });
    const released = vault.handleAction(state, 'P1', { type: 'hold', down: false });
    expect(released.result).toBe('ok');
    expect(released.state.holding.P1).toBe(false);
    // Relâcher sans maintenir : ok, rien ne change
    expect(vault.handleAction(setup(SLOTS_3), 'P2', { type: 'hold', down: false }).result).toBe(
      'ok',
    );
  });
});

describe('vault : maintien simultané (tick)', () => {
  it.each([SLOTS_2, SLOTS_3, SLOTS_4])(
    'tous alignés + tous maintiennent pendant 3 s → solved',
    (...slots) => {
      let state = syncAll(setup(slots));
      expect(allSynced(state)).toBe(true);
      for (let i = 1; i < HOLD_SECONDS; i += 1) {
        const out = vault.tick(state, slots);
        expect(out.result).toBe('ok');
        state = out.state;
        expect(state.holdSeconds).toBe(i);
      }
      const last = vault.tick(state, slots);
      expect(last.result).toBe('solved');
      expect(vault.screenView(last.state)).toMatchObject({ opened: true, holdSeconds: 3 });
      // Ensuite plus rien
      expect(vault.tick(last.state, slots)).toBeNull();
      expect(() => vault.handleAction(last.state, 'P1', { type: 'turn', dir: 1 })).toThrow();
    },
  );

  it('rien ne se passe tant que l’équipe n’est pas synchronisée', () => {
    const state = setup(SLOTS_2);
    expect(vault.tick(state, SLOTS_2)).toBeNull();
    const partial = play(align(align(state, 'P1'), 'P2'), 'P1', [{ type: 'hold', down: true }]);
    expect(vault.tick(partial.state, SLOTS_2)).toBeNull();
  });

  it('relâcher pendant le compte à rebours : error et compteur remis à zéro', () => {
    let state = syncAll(setup(SLOTS_3));
    state = vault.tick(state, SLOTS_3).state;
    expect(state.holdSeconds).toBe(1);
    const released = vault.handleAction(state, 'P2', { type: 'hold', down: false });
    expect(released.result).toBe('error');
    expect(released.state.holdSeconds).toBe(0);
    expect(vault.tick(released.state, SLOTS_3)).toBeNull();
  });

  it('relâcher juste après la synchro (avant le 1er tick) compte aussi comme erreur', () => {
    const state = syncAll(setup(SLOTS_2));
    expect(vault.handleAction(state, 'P1', { type: 'hold', down: false }).result).toBe('error');
  });
});

describe('vault : redistribution', () => {
  it('l’anneau du joueur parti disparaît, nouveau dérangement, maintien remis à zéro', () => {
    let state = syncAll(setup(SLOTS_4));
    state = vault.tick(state, SLOTS_4).state;
    const after = vault.redistribute(state, ['P1', 'P2', 'P4'], rngFrom(5));
    expect(after.slots).toEqual(['P1', 'P2', 'P4']);
    expect(Object.keys(after.rings).sort()).toEqual(['P1', 'P2', 'P4']);
    expect(after.rings.P1).toEqual(state.rings.P1); // les anneaux restants ne bougent pas
    expect(after).toMatchObject({ holding: {}, holdSeconds: 0 });
    for (const s of after.slots) {
      expect(after.watches[s]).not.toBe(s);
      expect(after.slots).toContain(after.watches[s]);
    }
    expect(vault.screenView(after).rings).toHaveLength(3);
    expect(vault.viewFor(after, 'P3', after.slots).dial).toBeNull();

    // On peut toujours ouvrir le coffre à 3
    let s = syncAll(after);
    for (let i = 0; i < HOLD_SECONDS; i += 1) s = vault.tick(s, s.slots).state;
    expect(s.solved).toBe(true);
  });

  it('de 3 à 2 joueurs : chacun voit la cible de l’autre', () => {
    const after = vault.redistribute(setup(SLOTS_3), ['P2', 'P3'], rngFrom(1));
    expect(after.watches).toEqual({ P2: 'P3', P3: 'P2' });
  });
});
