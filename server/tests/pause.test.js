// Tests unitaires S4 : pause sur déconnexion, retour, redistribution, hooks tick / redistribute
// (tâches Notion #50 et #75).
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, ERROR_CODES } from '@unlockers/shared';
import { Room } from '../src/rooms/Room.js';
import { Game } from '../src/game/Game.js';
import { makeTestModule, makeTimedModule, TEST_MODULES } from './fixtures/testModules.js';

/** @param {number} count */
function roomWith(count) {
  const room = new Room('ABCD');
  for (let i = 0; i < count; i += 1) room.join({ nickname: `J${i + 1}` });
  return room;
}

describe('Game : pause, retour, redistribution', () => {
  let clock;
  /** @type {Room} */
  let room;
  /** @type {Game} */
  let game;

  /** @param {number} players @param {any[]} [registry] */
  function setup(players, registry = TEST_MODULES) {
    clock = 1_000;
    room = roomWith(players);
    game = new Game(room, { registry, rules: DEFAULT_RULES, seed: 7, now: () => clock });
    game.start();
  }

  beforeEach(() => setup(3));

  it('narration : chrono, module, actions et focus gelés sans pause', () => {
    setup(3, [makeTimedModule('timed'), makeTestModule('final', { isFinal: true })]);
    game.act('P1', 'timed', { type: 'arm' });
    expect(game.setNarrationHold(true)).toBe(true);
    expect(game.isPaused).toBe(false);
    expect(game.gameState().narrating).toBe(true);
    expect(game.playerView('P1')).toMatchObject({ narrating: true, paused: false });
    game.tick();
    expect(game.timeLeft).toBe(300);
    expect(game.tickResults).toEqual([]);
    const refused = { ok: false, code: ERROR_CODES.INVALID_ACTION };
    expect(game.act('P1', 'timed', { type: 'arm' })).toEqual(refused);
    expect(game.focus('P1', 'timed')).toEqual(refused);

    expect(game.setNarrationHold(false)).toBe(true);
    expect(game.setNarrationHold(false)).toBe(false);
    expect(game.focus('P1', 'timed').ok).toBe(true);
    expect(game.act('P1', 'timed', { type: 'arm' }).ok).toBe(true);
    game.tick();
    expect(game.timeLeft).toBe(299);
    expect(game.tickResults).toEqual([{ moduleId: 'timed', result: 'ok' }]);
  });

  it('narration : la révélation reste gelée après une pause et une reconnexion', () => {
    game.revealLeft = 2;
    game.setNarrationHold(true);
    game.pauseManually();
    game.pause('P2');
    game.resumeManually();
    game.playerBack('P2');
    game.tick();
    expect(game.revealLeft).toBe(2);
    expect(game.elapsed).toBe(0);
    game.setNarrationHold(false);
    game.tick();
    expect(game.revealLeft).toBe(1);
  });

  it('narration : reprise automatique après 150 s même en cas de doublon', () => {
    game.setNarrationHold(true);
    clock += 149_999;
    expect(game.setNarrationHold(true)).toBe(false);
    game.tick();
    expect(game.timeLeft).toBe(300);
    clock += 1;
    game.tick();
    expect(game.isNarrating).toBe(false);
    expect(game.timeLeft).toBe(299);
  });

  it('pause : échéance à +60 s, chrono gelé, actions et focus refusés', () => {
    expect(game.pause('P2')).toBe(1_000 + 60_000);
    expect(game.isPaused).toBe(true);
    expect(game.gameState().paused).toEqual([{ slot: 'P2', resumeDeadline: 61_000 }]);
    expect(game.playerView('P1').paused).toBe(true);

    expect(game.tick()).toBe(false);
    expect(game.timeLeft).toBe(300);

    const id = game.focusedModuleId;
    expect(game.act('P1', id, { type: 'noop' })).toEqual({
      ok: false,
      code: ERROR_CODES.INVALID_ACTION,
    });
    expect(game.focus('P1', game.modules[1].id)).toEqual({
      ok: false,
      code: ERROR_CODES.INVALID_ACTION,
    });
  });

  it('pause manuelle : chrono et module gelés, actions et focus refusés jusqu’à la reprise', () => {
    setup(3, [
      makeTimedModule('timed', { ticksToSolve: 1 }),
      makeTestModule('final', { isFinal: true }),
    ]);
    const id = game.focusedModuleId;
    expect(game.act('P1', id, { type: 'arm' }).ok).toBe(true);
    expect(game.resumeManually()).toBe(false);
    expect(game.pauseManually()).toBe(true);
    expect(game.pauseManually()).toBe(false);
    expect(game.gameState()).toMatchObject({ manualPause: true, paused: [] });
    expect(game.playerView('P1').paused).toBe(true);

    expect(game.tick()).toBe(false);
    expect(game.timeLeft).toBe(300);
    expect(game.tickResults).toEqual([]);
    expect(game.act('P1', id, { type: 'arm' })).toEqual({
      ok: false,
      code: ERROR_CODES.INVALID_ACTION,
    });
    expect(game.focus('P1', 'final')).toEqual({ ok: false, code: ERROR_CODES.INVALID_ACTION });

    expect(game.resumeManually()).toBe(true);
    expect(game.gameState().manualPause).toBe(false);
    expect(game.playerView('P1').paused).toBe(false);
    game.tick();
    expect(game.timeLeft).toBe(299);
    expect(game.tickResults).toEqual([{ moduleId: id, result: 'solved' }]);
  });

  it('la reprise attend la fin de la pause manuelle et le retour des joueurs', () => {
    game.pauseManually();
    game.pause('P2');
    expect(game.resumeManually()).toBe(false);
    expect(game.gameState().manualPause).toBe(false);
    expect(game.isPaused).toBe(true);
    expect(game.playerBack('P2')).toBe(true);

    game.pause('P2');
    expect(game.pauseManually()).toBe(true);
    expect(game.playerBack('P2')).toBe(false);
    expect(game.isPaused).toBe(true);
    expect(game.resumeManually()).toBe(true);
  });

  it('retour à temps : la partie reprend, le chrono repart', () => {
    game.pause('P2');
    expect(game.playerBack('P2')).toBe(true);
    expect(game.isPaused).toBe(false);
    expect(game.gameState().paused).toEqual([]);
    game.tick();
    expect(game.timeLeft).toBe(299);
  });

  it('deux déconnectés : la partie ne reprend qu’au retour du dernier', () => {
    game.pause('P2');
    game.pause('P3');
    expect(game.playerBack('P2')).toBe(false);
    expect(game.isPaused).toBe(true);
    expect(game.playerBack('P3')).toBe(true);
  });

  it('pause ignorée hors partie ou pour une place inconnue', () => {
    expect(game.pause('P4')).toBeNull();
    expect(game.playerBack('P4')).toBe(false);
    const lobby = new Game(roomWith(2), { registry: TEST_MODULES, rules: DEFAULT_RULES });
    expect(lobby.pause('P1')).toBeNull();
    expect(lobby.pauseManually()).toBe(false);
    expect(lobby.setNarrationHold(true)).toBe(false);
  });

  it('départ définitif : la place disparaît, la partie reprend, redistributed', () => {
    game.pause('P2');
    expect(game.dropSlot('P2')).toEqual({ resumed: true });
    expect(game.slots).toEqual(['P1', 'P3']);
    expect(game.redistributedInPause).toBe(true);
    expect(game.isPaused).toBe(false);
    // Les vues sont recalculées avec les places restantes
    expect(game.playerView('P3').view).toMatchObject({ slot: 'P3', secret: '?' });
    expect(game.playerView('P2').view).toBeNull();
    // Une place retirée ne peut plus agir
    const id = game.focusedModuleId;
    expect(game.act('P2', id, { type: 'noop' }).ok).toBe(false);
  });

  it('après un départ, handleAction reçoit les places restantes (le remplaçant peut agir)', () => {
    const module = game.moduleById(game.focusedModuleId);
    const calls = [];
    const original = module.definition.handleAction;
    module.definition = {
      ...module.definition,
      handleAction: (state, slot, action, slots) => {
        calls.push({ slot, slots });
        return original(state, slot, action);
      },
    };
    game.pause('P1');
    game.dropSlot('P1');
    game.act('P3', module.id, { type: 'noop' });
    expect(calls).toEqual([{ slot: 'P3', slots: ['P2', 'P3'] }]);
  });

  it('player:view porte timeLeft, errors et maxErrors (le téléphone qui revient est à jour)', () => {
    game.errors = 2;
    game.tick();
    expect(game.playerView('P1')).toMatchObject({
      timeLeft: 299,
      errors: 2,
      maxErrors: DEFAULT_RULES.maxErrors,
    });
  });

  it('moins de 2 joueurs restants : défaite not_enough_players', () => {
    setup(2);
    game.setNarrationHold(true);
    game.pause('P2');
    game.dropSlot('P2');
    expect(room.status).toBe('lost');
    expect(game.over).toMatchObject({ result: 'lost', reason: 'not_enough_players' });
    expect(game.isPaused).toBe(false);
    expect(game.isNarrating).toBe(false);
    expect(game.setNarrationHold(true)).toBe(false);
  });

  it('redistribute est appelé sur les modules non résolus avec les places restantes', () => {
    setup(3, [makeTimedModule('timed'), makeTestModule('final', { isFinal: true })]);
    game.pause('P1');
    game.dropSlot('P1');
    const timed = game.moduleById('timed');
    expect(timed.state).toMatchObject({ slots: ['P2', 'P3'], redistributions: 1 });
  });

  it('un module dont redistribute plante ne bloque pas la partie', () => {
    const broken = makeTimedModule('broken');
    broken.server.redistribute = () => {
      throw new Error('boum');
    };
    setup(3, [broken, makeTestModule('final', { isFinal: true })]);
    game.pause('P1');
    expect(game.dropSlot('P1')).toEqual({ resumed: true });
  });
});

describe('Game : hook tick des modules', () => {
  it('le chrono d’un module peut le résoudre (résultat dans tickResults)', () => {
    const room = roomWith(2);
    const game = new Game(room, {
      registry: [makeTimedModule('timed'), makeTestModule('final', { isFinal: true })],
      rules: DEFAULT_RULES,
      seed: 1,
    });
    game.start();
    expect(game.tick()).toBe(false);
    expect(game.tickResults).toEqual([]); // pas armé : rien

    game.act('P1', 'timed', { type: 'arm' });
    game.tick();
    expect(game.tickResults).toEqual([{ moduleId: 'timed', result: 'ok' }]);
    game.tick();
    expect(game.tickResults).toEqual([{ moduleId: 'timed', result: 'solved' }]);
    expect(game.moduleById('timed').status).toBe('solved');
    expect(game.moduleById('final').status).toBe('active');
    expect(game.focusedModuleId).toBe('final');
  });

  it('un module final résolu par son chrono fait gagner la partie', () => {
    const room = roomWith(2);
    const game = new Game(room, {
      registry: [makeTimedModule('final', { isFinal: true, ticksToSolve: 1 })],
      rules: DEFAULT_RULES,
      seed: 1,
    });
    game.start();
    game.act('P2', 'final', { type: 'arm' });
    expect(game.tick()).toBe(true);
    expect(game.over).toMatchObject({ result: 'won', reason: 'final_solved', time: 1 });
  });

  it('pas de tick de module pendant une pause', () => {
    const room = roomWith(2);
    const game = new Game(room, {
      registry: [makeTimedModule('timed', { ticksToSolve: 1 })],
      rules: DEFAULT_RULES,
    });
    game.start();
    game.act('P1', 'timed', { type: 'arm' });
    game.pause('P2');
    game.tick();
    expect(game.tickResults).toEqual([]);
    expect(game.moduleById('timed').status).toBe('active');
  });
});

describe('Room : retrait et Rejouer', () => {
  it('remove libère la place ; l’ancien playerId ne peut plus revenir en partie', () => {
    const room = roomWith(3);
    const p2 = [...room.players.values()].find((p) => p.slot === 'P2');
    room.status = 'playing';
    room.disconnect(p2.playerId);
    room.remove(p2.playerId);
    expect(room.publicPlayers().map((p) => p.slot)).toEqual(['P1', 'P3']);
    expect(room.join({ nickname: 'J2', playerId: p2.playerId })).toEqual({
      ok: false,
      code: ERROR_CODES.GAME_STARTED,
    });
  });

  it('resetForRestart : lobby, partie effacée, déconnectés retirés, places conservées', () => {
    const room = roomWith(3);
    const p1 = [...room.players.values()].find((p) => p.slot === 'P1');
    room.status = 'won';
    room.disconnect(p1.playerId);
    const gone = room.resetForRestart();
    expect(gone.map((p) => p.slot)).toEqual(['P1']);
    expect(room.status).toBe('lobby');
    expect(room.game).toBeNull();
    expect(room.publicPlayers().map((p) => p.slot)).toEqual(['P2', 'P3']);
    expect(room.connectedCount).toBe(2);
  });
});
