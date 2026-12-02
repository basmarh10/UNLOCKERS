// Module 3 · Le télégramme : setup, vues pour 2/3/4 joueurs, actions (tâches Notion #37 et #73).
import { describe, expect, it } from 'vitest';
import telegram, { decodeGroup, encodeCode, piecesFor } from './server.js';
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

const setup = (slots = SLOTS_4, seed = 42) => telegram.setup({ slots, rng: rngFrom(seed) });

/** Envoie une suite d'actions et renvoie le dernier résultat. */
function play(state, slot, actions) {
  let outcome = { result: 'ok', state };
  for (const action of actions) outcome = telegram.handleAction(outcome.state, slot, action);
  return outcome;
}

const typeMessage = (state) => state.message.map((char) => ({ type: 'press', char }));

describe('module telegram : config', () => {
  it('respecte le contrat (id, 2 à 4 joueurs, pas final)', () => {
    expect(config).toMatchObject({ id: 'telegram', minPlayers: 2, maxPlayers: 4, isFinal: false });
    expect(typeof config.name).toBe('string');
  });
});

describe('module telegram : chiffrement', () => {
  it('chiffre chiffre par chiffre, sans retenue', () => {
    expect(encodeCode('5241', '2110')).toBe('7351');
    expect(encodeCode('9999', '1111')).toBe('0000');
  });

  it('déchiffrer annule le chiffrement', () => {
    expect(decodeGroup('7351', '2110')).toBe('5241');
    expect(decodeGroup('0000', '1111')).toBe('9999');
  });
});

describe('module telegram : setup', () => {
  it('génère un message de 4 caractères, 12 entrées de codebook et une clé', () => {
    const state = setup();
    expect(state.message).toHaveLength(4);
    expect(state.codebook).toHaveLength(12);
    expect(state.key).toMatch(/^\d{4}$/);
    expect(state.key).not.toBe('0000');
    expect(state.composed).toEqual([]);
    expect(state.solved).toBe(false);
  });

  it('codes tous différents, caractères tous différents, message inclus dans le codebook', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const state = setup(SLOTS_4, seed);
      const codes = state.codebook.map((e) => e.code);
      const chars = state.codebook.map((e) => e.char);
      expect(new Set(codes).size).toBe(12);
      expect(new Set(chars).size).toBe(12);
      codes.forEach((code) => expect(code).toMatch(/^\d{4}$/));
      state.message.forEach((char) => expect(chars).toContain(char));
    }
  });

  it('chaque groupe du télégramme se déchiffre vers le caractère du message', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const state = setup(SLOTS_4, seed);
      const byCode = new Map(state.codebook.map((e) => [e.code, e.char]));
      const decoded = state.groups.map((g) => byCode.get(decodeGroup(g, state.key)));
      expect(decoded).toEqual(state.message);
    }
  });

  it('même graine → même partie, graine différente → partie différente', () => {
    expect(setup(SLOTS_4, 7)).toEqual(setup(SLOTS_4, 7));
    expect(setup(SLOTS_4, 7)).not.toEqual(setup(SLOTS_4, 8));
  });
});

describe('module telegram : répartition des pièces', () => {
  it.each([
    [SLOTS_4, [['codebook'], ['key'], ['method'], ['controls']]],
    [SLOTS_3, [['codebook'], ['key', 'controls'], ['method']]],
    [
      SLOTS_2,
      [
        ['codebook', 'method'],
        ['key', 'controls'],
      ],
    ],
  ])('%j', (slots, expected) => {
    expect(slots.map((slot) => piecesFor(slot, slots))).toEqual(expected);
  });

  it.each([[SLOTS_2], [SLOTS_3], [SLOTS_4]])(
    'chaque pièce est donnée exactement une fois, codebook et clé séparés (%j)',
    (slots) => {
      const all = slots.flatMap((slot) => piecesFor(slot, slots));
      expect([...all].sort()).toEqual(['codebook', 'controls', 'key', 'method']);
      for (const slot of slots) {
        const pieces = piecesFor(slot, slots);
        expect(pieces.includes('codebook') && pieces.includes('key')).toBe(false);
      }
    },
  );

  it('redistribution : avec P2 absent, les places restantes reçoivent la table à 3', () => {
    expect(piecesFor('P3', ['P1', 'P3', 'P4'])).toEqual(['key', 'controls']);
  });

  it('une place absente ne reçoit rien', () => {
    expect(piecesFor('P4', SLOTS_2)).toEqual([]);
  });
});

describe('module telegram : vues', () => {
  it('le téléphone ne reçoit que ses pièces', () => {
    const state = setup();
    const views = Object.fromEntries(SLOTS_4.map((s) => [s, telegram.viewFor(state, s, SLOTS_4)]));

    expect(views.P1.pieces).toEqual(['codebook']);
    expect(views.P1.codebook).toHaveLength(12);
    expect(views.P1.codebook[0]).toEqual(
      expect.objectContaining({ code: expect.any(String), char: expect.any(String) }),
    );
    expect(views.P1.key).toBeUndefined();

    expect(views.P2).toEqual({ pieces: ['key'], key: state.key });
    expect(views.P3.method).toEqual(expect.any(String));

    expect(views.P4.controls.choices).toHaveLength(12);
    expect(views.P4.controls.composed).toEqual([]);
    expect(views.P4.codebook).toBeUndefined();
  });

  it('aucune vue téléphone ne contient la solution (message)', () => {
    const state = setup();
    for (const slots of [SLOTS_2, SLOTS_3, SLOTS_4]) {
      for (const slot of slots) {
        expect(telegram.viewFor(state, slot, slots)).not.toHaveProperty('message');
      }
    }
  });

  it("l'écran voit le télégramme chiffré, la saisie, et le message seulement une fois résolu", () => {
    const state = setup();
    expect(telegram.screenView(state)).toEqual({
      groups: state.groups,
      received: [],
      solved: false,
      decoded: null,
    });
    const { state: solved } = play(state, 'P4', [...typeMessage(state), { type: 'send' }]);
    expect(telegram.screenView(solved)).toMatchObject({ solved: true, decoded: state.meaning });
  });
});

describe('module telegram : actions', () => {
  it('composer, effacer, vider : ok, sans modifier l’état précédent', () => {
    const state = setup();
    const [a, b] = state.message;
    let out = telegram.handleAction(state, 'P4', { type: 'press', char: a });
    expect(out.result).toBe('ok');
    expect(out.state.composed).toEqual([a]);
    expect(state.composed).toEqual([]); // état précédent intact

    out = telegram.handleAction(out.state, 'P4', { type: 'press', char: b });
    out = telegram.handleAction(out.state, 'P4', { type: 'erase' });
    expect(out.state.composed).toEqual([a]);

    out = telegram.handleAction(out.state, 'P4', { type: 'clear' });
    expect(out).toMatchObject({ result: 'ok', state: { composed: [] } });
  });

  it('bon message envoyé → solved', () => {
    const state = setup();
    const out = play(state, 'P4', [...typeMessage(state), { type: 'send' }]);
    expect(out.result).toBe('solved');
    expect(out.state.solved).toBe(true);
  });

  it('mauvais message → error, et la saisie est vidée', () => {
    const state = setup();
    const wrong = [...state.message].reverse().map((char) => ({ type: 'press', char }));
    const out = play(state, 'P4', [...wrong, { type: 'send' }]);
    expect(out.result).toBe('error');
    expect(out.state.composed).toEqual([]);
    expect(out.state.solved).toBe(false);
  });

  it('un leurre dans le message → error', () => {
    const state = setup();
    const decoy = state.codebook.find((e) => !state.message.includes(e.char)).char;
    const presses = [decoy, ...state.message.slice(1)].map((char) => ({ type: 'press', char }));
    expect(play(state, 'P4', [...presses, { type: 'send' }]).result).toBe('error');
  });

  it('à 2 joueurs, les contrôles sont sur la 2e place', () => {
    const state = setup(SLOTS_2);
    const out = play(state, 'P2', [...typeMessage(state), { type: 'send' }]);
    expect(out.result).toBe('solved');
  });

  describe('actions refusées (exception = INVALID_ACTION, pas d’erreur comptée)', () => {
    const state = setup();
    it.each([
      ['autre place que les contrôles', 'P1', { type: 'press', char: state.message[0] }],
      ['caractère hors codebook', 'P4', { type: 'press', char: 'Z' }],
      ['type inconnu', 'P4', { type: 'boom' }],
      ['action vide', 'P4', null],
      ['envoi incomplet', 'P4', { type: 'send' }],
    ])('%s', (_label, slot, action) => {
      expect(() => telegram.handleAction(state, slot, action)).toThrow();
    });

    it('5e caractère', () => {
      const full = play(state, 'P4', typeMessage(state)).state;
      expect(() =>
        telegram.handleAction(full, 'P4', { type: 'press', char: state.message[0] }),
      ).toThrow();
    });

    it('action après résolution', () => {
      const solved = play(state, 'P4', [...typeMessage(state), { type: 'send' }]).state;
      expect(() => telegram.handleAction(solved, 'P4', { type: 'clear' })).toThrow();
    });

    it('redistribution : les contrôles suivent les places présentes passées en 4e argument', () => {
      const s = setup();
      // P4 est parti : à 3 places (P1, P2, P3), les contrôles passent à P2
      const out = telegram.handleAction(s, 'P2', { type: 'press', char: s.message[0] }, SLOTS_3);
      expect(out.result).toBe('ok');
      expect(() =>
        telegram.handleAction(s, 'P4', { type: 'press', char: s.message[0] }, SLOTS_3),
      ).toThrow();
    });
  });
});
