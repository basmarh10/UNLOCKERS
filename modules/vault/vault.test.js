// Module final · Le coffre-fort : setup, vues pour 2/3/4 joueurs (sans retour individuel),
// actions, vérification au maintien commun, erreur avec nombre d'anneaux faux, remise à
// zéro après une pause, redistribution, debug.solve.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import vault, {
  allHolding,
  CLUES,
  debug,
  derangement,
  HOLD_SECONDS,
  PAUSE_GAP_MS,
  SYMBOLS,
  wrongCount,
} from './server.js';
import { GLYPHS } from './glyphs.js';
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
const ALL_SLOTS = [SLOTS_2, SLOTS_3, SLOTS_4];

const setup = (slots = SLOTS_4, seed = 42) => vault.setup({ slots, rng: rngFrom(seed) });

// L'horloge est simulée : le module s'en sert pour repérer les pauses.
let now = 0;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  now = 1_000_000;
  vi.setSystemTime(now);
});
afterEach(() => {
  vi.useRealTimers();
});
/** Avance l'horloge de `ms` millisecondes. */
function wait(ms) {
  now += ms;
  vi.setSystemTime(now);
}
/** Une seconde de chrono : l'horloge avance d'1 s puis le serveur appelle `tick`. */
function second(state) {
  wait(1000);
  return vault.tick(state, state.slots);
}

/** Envoie une suite d'actions d'une place et renvoie le dernier résultat. */
function play(state, slot, actions) {
  let outcome = { result: 'ok', state };
  for (const action of actions) outcome = vault.handleAction(outcome.state, slot, action);
  return outcome;
}

/** Tourne l'anneau de `slot` de `steps` crans (sens +1). */
const turn = (state, slot, steps) =>
  play(
    state,
    slot,
    Array.from({ length: steps }, () => ({ type: 'turn', dir: 1 })),
  ).state;

/** Tourne l'anneau de `slot` jusqu'à sa cible. */
function align(state, slot) {
  const ring = state.rings[slot];
  return turn(state, slot, (ring.target - ring.position + SYMBOLS.length) % SYMBOLS.length);
}

/** Toutes les places maintiennent. */
function holdAll(state) {
  let s = state;
  for (const slot of s.slots) s = play(s, slot, [{ type: 'hold', down: true }]).state;
  return s;
}

/** Tous les anneaux alignés puis toutes les places maintiennent. */
function syncAll(state) {
  let s = state;
  for (const slot of s.slots) s = align(s, slot);
  return holdAll(s);
}

describe('vault : config et symboles', () => {
  it('module final pour 2 à 4 joueurs', () => {
    expect(config).toEqual({
      id: 'vault',
      name: expect.any(String),
      minPlayers: 2,
      maxPlayers: 4,
      isFinal: true,
    });
  });

  it('8 symboles, chacun avec un dessin et une description en mots', () => {
    expect(SYMBOLS).toHaveLength(8);
    expect(new Set(SYMBOLS).size).toBe(8);
    expect(Object.keys(GLYPHS).sort()).toEqual([...SYMBOLS].sort());
    expect(Object.keys(CLUES).sort()).toEqual([...SYMBOLS].sort());
    for (const id of SYMBOLS) {
      expect(GLYPHS[id].length).toBeGreaterThan(0);
      expect(CLUES[id]).toMatch(/^(la |le |l’)/);
    }
    // Des symboles qui se confondent : même silhouette, un détail change
    expect(CLUES['compass-empty']).toContain('boussole');
    expect(CLUES['compass-needle']).toContain('boussole');
    expect(CLUES['flask-diamond']).toContain('flacon');
    expect(CLUES['flask-cross']).toContain('flacon');
  });
});

describe('vault : dérangement', () => {
  it.each([2, 3, 4])('à %i joueurs, personne ne connaît son propre symbole', (n) => {
    const slots = SLOTS_4.slice(0, n);
    for (let seed = 1; seed <= 50; seed += 1) {
      const d = derangement(slots, rngFrom(seed));
      expect(Object.keys(d).sort()).toEqual(slots);
      expect([...Object.values(d)].sort()).toEqual(slots); // permutation
      for (const s of slots) expect(d[s]).not.toBe(s);
    }
  });

  it('à 2 joueurs, chacun connaît le symbole de l’autre', () => {
    expect(derangement(SLOTS_2, rngFrom(3))).toEqual({ P1: 'P2', P2: 'P1' });
  });
});

describe('vault : setup', () => {
  it.each(ALL_SLOTS)('un anneau par place, départ ≠ cible', (...slots) => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = setup(slots, seed);
      expect(Object.keys(state.rings).sort()).toEqual(slots);
      for (const ring of Object.values(state.rings)) {
        expect(ring.position).not.toBe(ring.target);
        expect(ring.target).toBeGreaterThanOrEqual(0);
        expect(ring.target).toBeLessThan(SYMBOLS.length);
      }
      expect(state).toMatchObject({
        holding: {},
        holdSeconds: 0,
        epoch: 0,
        lastBeat: null,
        check: null,
        solved: false,
        slots,
      });
    }
  });

  it('même graine → même coffre', () => {
    expect(setup(SLOTS_3, 9)).toEqual(setup(SLOTS_3, 9));
  });
});

describe('vault : vues, aucun retour individuel', () => {
  it.each(ALL_SLOTS)(
    'chaque place voit son anneau et une description pour un autre',
    (...slots) => {
      const state = setup(slots);
      for (const slot of slots) {
        const view = vault.viewFor(state, slot, slots);
        const ring = state.rings[slot];
        expect(view.dial).toEqual({
          slot,
          position: ring.position,
          symbol: SYMBOLS[ring.position],
          aligned: true, // champ figé, ne dit rien de la solution
          holding: false,
        });
        const watched = state.watches[slot];
        expect(watched).not.toBe(slot);
        const id = SYMBOLS[state.rings[watched].target];
        expect(view.target).toEqual({ slot: watched, symbol: id, clue: CLUES[id] });
        expect(view.team).toEqual({ holding: 0, total: slots.length });
        expect(view).toMatchObject({
          holdSeconds: 0,
          holdRequired: HOLD_SECONDS,
          epoch: 0,
          check: null,
          opened: false,
        });
      }
    },
  );

  it.each(ALL_SLOTS)('aligner son anneau ne change rien à sa vue ni à l’écran', (...slots) => {
    const state = setup(slots);
    const aligned = align(state, 'P1');
    const strip = (view) => ({ ...view, dial: { ...view.dial, position: 0, symbol: '' } });
    // Téléphone : seule la position bouge, aucun champ ne passe à « juste »
    expect(strip(vault.viewFor(aligned, 'P1', slots))).toEqual(
      strip(vault.viewFor(state, 'P1', slots)),
    );
    // Écran : pareil, et aucune trace de cible ni d'alignement
    const screen = vault.screenView(aligned);
    expect(screen.rings.map((r) => Object.keys(r).sort())).toEqual(
      slots.map(() => ['holding', 'position', 'slot', 'symbol']),
    );
    expect(JSON.stringify(screen)).not.toMatch(/target|aligned|clue/);
    expect(screen).toMatchObject({ holding: 0, total: slots.length, check: null, opened: false });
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
    expect(state.rings.P1.position).toBe(start); // état d'origine intact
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
  });

  it('maintenir est accepté même avec un anneau faux (pas d’indice)', () => {
    const state = setup(SLOTS_2);
    const out = vault.handleAction(state, 'P1', { type: 'hold', down: true });
    expect(out.result).toBe('ok');
    expect(out.state.holding.P1).toBe(true);
  });

  it('on ne peut pas tourner en maintenant', () => {
    const state = play(setup(SLOTS_2), 'P1', [{ type: 'hold', down: true }]).state;
    expect(() => vault.handleAction(state, 'P1', { type: 'turn', dir: 1 })).toThrow();
  });

  it('relâcher avant la vérification : ok, pas d’erreur, compte remis à zéro', () => {
    let state = holdAll(setup(SLOTS_3));
    state = second(state).state;
    expect(state.holdSeconds).toBe(1);
    expect(vault.viewFor(state, 'P2', SLOTS_3).team).toEqual({ holding: 3, total: 3 });
    const released = vault.handleAction(state, 'P1', { type: 'hold', down: false });
    expect(released.result).toBe('ok');
    expect(released.state).toMatchObject({ holdSeconds: 0, holding: { P1: false } });
    // Relâcher sans maintenir : ok, rien ne change
    const idle = setup(SLOTS_3);
    expect(vault.handleAction(idle, 'P2', { type: 'hold', down: false })).toEqual({
      result: 'ok',
      state: idle,
    });
  });
});

describe('vault : vérification au maintien commun (tick)', () => {
  it.each(ALL_SLOTS)('tous justes + tous maintiennent pendant la fenêtre → solved', (...slots) => {
    let state = syncAll(setup(slots));
    expect(allHolding(state)).toBe(true);
    for (let i = 1; i < HOLD_SECONDS; i += 1) {
      const out = second(state);
      expect(out.result).toBe('ok');
      state = out.state;
      expect(state.holdSeconds).toBe(i);
    }
    const last = second(state);
    expect(last.result).toBe('solved');
    expect(vault.screenView(last.state)).toMatchObject({ opened: true });
    expect(second(last.state)).toBeNull();
    expect(() => vault.handleAction(last.state, 'P1', { type: 'turn', dir: 1 })).toThrow();
  });

  it('la fenêtre dure 2 ticks de chrono (~1,5 s)', () => {
    expect(HOLD_SECONDS).toBe(2);
  });

  it.each(ALL_SLOTS)('rien n’est vérifié tant qu’une place ne maintient pas', (...slots) => {
    let state = setup(slots);
    for (const slot of slots) state = align(state, slot);
    expect(vault.tick(state, slots)).toBeNull();
    // Tout le monde sauf la dernière place : jamais de vérification
    for (const slot of slots.slice(0, -1)) {
      state = play(state, slot, [{ type: 'hold', down: true }]).state;
    }
    for (let i = 0; i < 5; i += 1) {
      const out = second(state);
      expect(out.result).toBe('ok');
      expect(out.state.holdSeconds).toBe(0);
      state = out.state;
    }
    expect(state.solved).toBe(false);
  });

  it.each([
    [SLOTS_2, ['P2'], 1],
    [SLOTS_3, ['P1', 'P3'], 2],
    [SLOTS_4, ['P1', 'P2', 'P4'], 3],
    [SLOTS_4, ['P1', 'P2', 'P3', 'P4'], 4],
  ])('%j avec %j faux : error et seulement le nombre (%i)', (slots, wrongSlots, n) => {
    let state = setup(slots);
    for (const slot of slots) state = align(state, slot);
    for (const slot of wrongSlots) state = turn(state, slot, 3);
    expect(wrongCount(state)).toBe(n);
    state = holdAll(state);
    for (let i = 1; i < HOLD_SECONDS; i += 1) state = second(state).state;
    const out = second(state);
    expect(out.result).toBe('error');
    // Maintiens remis à zéro, epoch suivante (les téléphones relâchent)
    expect(out.state).toMatchObject({
      holding: {},
      holdSeconds: 0,
      epoch: state.epoch + 1,
      solved: false,
      check: { attempt: 1, wrong: n },
    });
    // Écran et téléphones : le nombre, jamais lesquels
    const screen = vault.screenView(out.state);
    expect(screen.check).toEqual({ attempt: 1, wrong: n });
    expect(JSON.stringify(screen)).not.toMatch(/target|aligned|wrongSlots/);
    for (const slot of slots) {
      expect(vault.viewFor(out.state, slot, slots).check).toEqual({ attempt: 1, wrong: n });
    }
    // Le compte n'avance plus tant que personne ne remaintient
    expect(second(out.state)).toBeNull();
  });

  it('un deuxième essai raté incrémente le numéro, puis on peut réussir', () => {
    let state = setup(SLOTS_2);
    state = align(state, 'P1');
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      state = holdAll(state);
      for (let i = 0; i < HOLD_SECONDS; i += 1) state = second(state).state;
      expect(state.check).toEqual({ attempt, wrong: 1 });
    }
    state = syncAll(state);
    let out;
    for (let i = 0; i < HOLD_SECONDS; i += 1) {
      out = second(state);
      state = out.state;
    }
    expect(out.result).toBe('solved');
  });
});

describe('vault : pause (déconnexion)', () => {
  it('les maintiens d’avant la pause sont remis à zéro au premier tick qui suit', () => {
    // Tout le monde maintient (anneaux justes), un tick passe, puis la partie se met en pause
    let state = syncAll(setup(SLOTS_4));
    state = second(state).state;
    expect(state.holdSeconds).toBe(1);
    wait(PAUSE_GAP_MS + 5000); // pause : ni tick ni action pendant ce temps
    const out = vault.tick(state, SLOTS_4);
    expect(out.result).toBe('ok');
    expect(out.state).toMatchObject({ holding: {}, holdSeconds: 0, epoch: state.epoch + 1 });
    expect(out.state.solved).toBe(false);
  });

  it('un joueur qui revient ne peut pas ouvrir le coffre seul', () => {
    // P1, P2, P4 maintiennent ; P3 se déconnecte (pause), les autres lâchent pendant la pause
    // (relâchements refusés par le moteur) ; P3 revient et appuie.
    let state = setup(SLOTS_4);
    for (const slot of SLOTS_4) state = align(state, slot);
    for (const slot of ['P1', 'P2', 'P4']) {
      state = play(state, slot, [{ type: 'hold', down: true }]).state;
    }
    state = second(state).state;
    wait(30_000);
    const back = vault.handleAction(state, 'P3', { type: 'hold', down: true });
    expect(back.result).toBe('ok');
    // Seul le maintien de P3 compte : les autres doivent réappuyer
    expect(back.state.holding).toEqual({ P3: true });
    expect(back.state.epoch).toBe(state.epoch + 1);
    let s = back.state;
    for (let i = 0; i < HOLD_SECONDS + 2; i += 1) {
      const out = second(s);
      expect(out.result).toBe('ok');
      s = out.state;
    }
    expect(s.solved).toBe(false);
  });

  it('pause avant le premier tick (juste après l’appui) : aussi remis à zéro', () => {
    let state = setup(SLOTS_2);
    state = play(state, 'P1', [{ type: 'hold', down: true }]).state;
    wait(PAUSE_GAP_MS + 1);
    expect(vault.tick(state, SLOTS_2).state.holding).toEqual({});
  });

  it('un chrono normal (1 s) ne remet rien à zéro', () => {
    let state = holdAll(setup(SLOTS_3));
    expect(state.holding).toEqual({ P1: true, P2: true, P3: true });
    state = play(state, 'P1', [{ type: 'hold', down: false }]).state;
    for (let i = 0; i < 10; i += 1) {
      state = second(state).state;
      expect(state.holding).toEqual({ P1: false, P2: true, P3: true });
    }
    expect(state.epoch).toBe(0);
  });
});

describe('vault : redistribution', () => {
  it('l’anneau du joueur parti disparaît, nouveau dérangement, maintiens remis à zéro', () => {
    let state = syncAll(setup(SLOTS_4));
    state = second(state).state;
    const after = vault.redistribute(state, ['P1', 'P2', 'P4'], rngFrom(5));
    expect(after.slots).toEqual(['P1', 'P2', 'P4']);
    expect(Object.keys(after.rings).sort()).toEqual(['P1', 'P2', 'P4']);
    expect(after.rings.P1).toEqual(state.rings.P1); // les anneaux restants ne bougent pas
    expect(after).toMatchObject({ holding: {}, holdSeconds: 0, epoch: state.epoch + 1 });
    for (const s of after.slots) {
      expect(after.watches[s]).not.toBe(s);
      expect(after.slots).toContain(after.watches[s]);
    }
    expect(vault.screenView(after).rings).toHaveLength(3);
    expect(vault.viewFor(after, 'P3', after.slots).dial).toBeNull();

    // On peut toujours ouvrir le coffre à 3
    let s = syncAll(after);
    for (let i = 0; i < HOLD_SECONDS; i += 1) s = second(s).state;
    expect(s.solved).toBe(true);
  });

  it('de 3 à 2 joueurs : chacun connaît le symbole de l’autre', () => {
    const after = vault.redistribute(setup(SLOTS_3), ['P2', 'P3'], rngFrom(1));
    expect(after.watches).toEqual({ P2: 'P3', P3: 'P2' });
  });
});

describe('vault : debug (bac à sable)', () => {
  it.each(ALL_SLOTS)('debug.solve ouvre le coffre, même si quelqu’un maintenait', (...slots) => {
    for (let seed = 1; seed <= 10; seed += 1) {
      let state = play(setup(slots, seed), slots[0], [{ type: 'hold', down: true }]).state;
      for (const [slot, action] of debug.solve(state, slots)) {
        state = vault.handleAction(state, slot, action).state;
      }
      let out;
      for (let i = 0; i < HOLD_SECONDS; i += 1) {
        out = second(state);
        state = out.state;
      }
      expect(out.result).toBe('solved');
      expect(debug.solve(state, slots)).toEqual([]);
    }
  });

  it('debug.solution décrit la cible de chaque place', () => {
    const state = setup(SLOTS_2);
    const text = debug.solution(state);
    for (const slot of SLOTS_2) {
      expect(text).toContain(`${slot} → ${CLUES[SYMBOLS[state.rings[slot].target]]}`);
    }
  });
});
