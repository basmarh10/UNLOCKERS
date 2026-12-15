// Tests d'intégration S4 : déconnexion en partie (pause 60 s), reconnexion, redistribution,
// défaite à moins de 2 joueurs, et « Rejouer » (tâches Notion #50 et #76).
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, EVENTS } from '@unlockers/shared';
import { expectSilence, once, startTestServer, waitFor } from './helpers.js';
import { TEST_MODULES } from './fixtures/testModules.js';

/** Grâce de reconnexion raccourcie pour les tests. */
const GRACE_MS = 200;

describe('Socket.IO : pause, reconnexion, redistribution, Rejouer', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;
  let code;
  let screen;
  /** @type {Record<string, import('socket.io-client').Socket>} */
  let phones;
  /** @type {Record<string, string>} place → playerId */
  let ids;

  /**
   * Salle avec un écran et `names.length` téléphones, partie lancée.
   * @param {string[]} names
   * @param {object} [rules]
   */
  async function startGame(names, rules = {}) {
    server = await startTestServer({
      modules: TEST_MODULES,
      rules: { ...DEFAULT_RULES, reconnectGraceMs: GRACE_MS, ...rules },
      tickMs: 1000,
    });
    code = server.rooms.create().code;
    screen = await server.client();
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await once(screen, EVENTS.LOBBY_UPDATE);
    phones = {};
    ids = {};
    for (const nickname of names) {
      const socket = await server.client();
      const joined = once(socket, EVENTS.PLAYER_JOINED);
      socket.emit(EVENTS.PLAYER_JOIN, { code, nickname });
      const { slot, playerId } = await joined;
      phones[slot] = socket;
      ids[slot] = playerId;
    }
    const state = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_START, {});
    return state;
  }

  /** Reconnecte la place `slot` sur un nouveau socket et attend sa vue. */
  async function reconnect(slot) {
    const socket = await server.client();
    const view = waitFor(socket, EVENTS.PLAYER_VIEW);
    socket.emit(EVENTS.PLAYER_JOIN, { code, nickname: slot, playerId: ids[slot] });
    phones[slot] = socket;
    return view;
  }

  afterEach(() => server?.close());

  it('seul l’écran peut signaler la narration, sans déclencher de pause', async () => {
    await startGame(['Ana', 'Bob']);
    const denied = once(phones.P1, EVENTS.ERROR);
    phones.P1.emit(EVENTS.GAME_NARRATION, { active: true });
    expect((await denied).code).toBe('INVALID_ACTION');
    const invalid = once(screen, EVENTS.ERROR);
    screen.emit(EVENTS.GAME_NARRATION, { active: 'false' });
    expect((await invalid).code).toBe('INVALID_PAYLOAD');

    const silence = expectSilence(phones.P1, EVENTS.GAME_PAUSED);
    const state = once(screen, EVENTS.GAME_STATE);
    const view = once(phones.P1, EVENTS.PLAYER_VIEW);
    screen.emit(EVENTS.GAME_NARRATION, { active: true });
    expect(await state).toMatchObject({ narrating: true, manualPause: false, paused: [] });
    expect(await view).toMatchObject({ narrating: true, paused: false });
    const resumed = once(phones.P1, EVENTS.PLAYER_VIEW);
    screen.emit(EVENTS.GAME_NARRATION, { active: false });
    expect((await resumed).narrating).toBe(false);
    await silence;
  });

  it('démo : seul l’écran valide l’énigme affichée', async () => {
    const started = await startGame(['Ana', 'Bob']);
    const moduleId = started.focusedModuleId;
    expect(moduleId).toBeTruthy();

    const error = once(phones.P1, EVENTS.ERROR);
    phones.P1.emit(EVENTS.GAME_SKIP, {});
    expect((await error).code).toBe('INVALID_ACTION');

    const result = once(phones.P1, EVENTS.MODULE_RESULT);
    screen.emit(EVENTS.GAME_SKIP, {});
    expect(await result).toEqual({ moduleId, slot: null, result: 'solved' });
    expect(server.rooms.get(code).game.moduleById(moduleId).status).toBe('solved');
  });

  it('seul l’écran de la salle peut mettre en pause et reprendre', async () => {
    await startGame(['Ana', 'Bob']);
    let error = once(phones.P1, EVENTS.ERROR);
    phones.P1.emit(EVENTS.GAME_PAUSE, {});
    expect((await error).code).toBe('INVALID_ACTION');
    expect(server.rooms.get(code).game.isPaused).toBe(false);

    const paused = once(phones.P1, EVENTS.GAME_PAUSED);
    const pausedState = waitFor(screen, EVENTS.GAME_STATE, (s) => s.manualPause);
    screen.emit(EVENTS.GAME_PAUSE, {});
    expect(await paused).toEqual({ reason: 'manual', slot: null });
    expect(await pausedState).toMatchObject({ manualPause: true, paused: [] });

    error = once(phones.P1, EVENTS.ERROR);
    phones.P1.emit(EVENTS.GAME_RESUME, {});
    expect((await error).code).toBe('INVALID_ACTION');
    expect(server.rooms.get(code).game.isPaused).toBe(true);

    const resumed = once(phones.P1, EVENTS.GAME_RESUMED);
    const resumedState = waitFor(screen, EVENTS.GAME_STATE, (s) => !s.manualPause);
    screen.emit(EVENTS.GAME_RESUME, {});
    expect(await resumed).toEqual({ redistributed: false });
    expect(await resumedState).toMatchObject({ manualPause: false, paused: [] });
  });

  it('déconnexion : game:paused à tous, écran informé, actions refusées', async () => {
    await startGame(['Ana', 'Bob', 'Cy']);
    const paused = waitFor(screen, EVENTS.GAME_PAUSED);
    const pausedOnPhone = waitFor(phones.P1, EVENTS.GAME_PAUSED);
    const state = waitFor(screen, EVENTS.GAME_STATE, (s) => s.paused.length > 0);
    const before = Date.now();
    phones.P2.disconnect();

    const payload = await paused;
    expect(payload).toMatchObject({ reason: 'player_disconnected', slot: 'P2' });
    expect(payload.resumeDeadline).toBeGreaterThanOrEqual(before + GRACE_MS);
    expect(await pausedOnPhone).toEqual(payload);
    const s = await state;
    expect(s.paused).toEqual([{ slot: 'P2', resumeDeadline: payload.resumeDeadline }]);
    expect(s.players.find((p) => p.slot === 'P2').connected).toBe(false);

    const error = once(phones.P1, EVENTS.ERROR);
    phones.P1.emit(EVENTS.MODULE_ACTION, { moduleId: s.focusedModuleId, action: { type: 'noop' } });
    expect((await error).code).toBe('INVALID_ACTION');
  });

  it('retour dans les temps : game:resumed (redistributed: false) et vue complète', async () => {
    await startGame(['Ana', 'Bob', 'Cy']);
    const paused = waitFor(screen, EVENTS.GAME_PAUSED);
    phones.P2.disconnect();
    await paused;

    const resumed = waitFor(screen, EVENTS.GAME_RESUMED);
    const state = waitFor(screen, EVENTS.GAME_STATE, (s) => s.paused.length === 0);
    const view = await reconnect('P2');
    expect(await resumed).toEqual({ redistributed: false });
    expect(view).toMatchObject({
      paused: false,
      view: { slot: 'P2' },
      timeLeft: 300,
      errors: 0,
      maxErrors: 3,
    });
    expect((await state).players.every((p) => p.connected)).toBe(true);
    // Le minuteur de 60 s est bien annulé : pas de redistribution plus tard
    await expectSilence(screen, EVENTS.GAME_RESUMED, GRACE_MS + 100);
    expect(server.rooms.get(code).game.slots).toEqual(['P1', 'P2', 'P3']);
  });

  it('pas de retour : la partie reprend sans lui, infos redistribuées', async () => {
    await startGame(['Ana', 'Bob', 'Cy']);
    const resumed = waitFor(screen, EVENTS.GAME_RESUMED, undefined, GRACE_MS + 1000);
    const lobby = waitFor(screen, EVENTS.LOBBY_UPDATE, (l) => l.players.length === 2, 2000);
    // P1 voyait le secret (1re place) : après son départ, c'est P2, la nouvelle 1re place
    const p2View = waitFor(
      phones.P2,
      EVENTS.PLAYER_VIEW,
      (v) => v.paused === false && v.view?.secret !== '?',
      2000,
    );
    phones.P1.disconnect();

    expect(await resumed).toEqual({ redistributed: true });
    expect((await lobby).players.map((p) => p.slot)).toEqual(['P2', 'P3']);
    const game = server.rooms.get(code).game;
    expect(game.slots).toEqual(['P2', 'P3']);
    expect((await p2View).view.secret).toBe(game.moduleById(game.focusedModuleId).state.secret);

    // L'ancien playerId ne permet plus de revenir
    const late = await server.client();
    const error = once(late, EVENTS.ERROR);
    late.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Ana', playerId: ids.P1 });
    expect((await error).code).toBe('GAME_STARTED');
  });

  it('à 2 joueurs, un départ définitif → game:over not_enough_players', async () => {
    await startGame(['Ana', 'Bob']);
    const over = waitFor(screen, EVENTS.GAME_OVER, undefined, GRACE_MS + 1000);
    phones.P2.disconnect();
    expect(await over).toMatchObject({ result: 'lost', reason: 'not_enough_players' });
    expect(server.rooms.get(code).status).toBe('lost');
  });

  it('reconnexion sur un nouveau socket AVANT que l’ancien ne tombe : pas de pause', async () => {
    await startGame(['Ana', 'Bob']);
    const old = phones.P1;
    await reconnect('P1');
    const silence = expectSilence(screen, EVENTS.GAME_PAUSED, 200);
    old.disconnect();
    await silence;
    expect(server.rooms.get(code).players.get(ids.P1).connected).toBe(true);
  });

  it('le chrono est gelé pendant la pause', async () => {
    await startGame(['Ana', 'Bob'], { reconnectGraceMs: 5000 });
    server.rooms.get(code); // partie lancée
    const paused = waitFor(screen, EVENTS.GAME_PAUSED);
    phones.P2.disconnect();
    await paused;
    const timeLeft = server.rooms.get(code).game.timeLeft;
    await expectSilence(screen, EVENTS.GAME_TICK, 1200);
    expect(server.rooms.get(code).game.timeLeft).toBe(timeLeft);
  });

  describe('Rejouer (game:restart)', () => {
    /** Termine la partie en cours par 3 erreurs. */
    async function loseGame() {
      const game = server.rooms.get(code).game;
      const over = waitFor(screen, EVENTS.GAME_OVER);
      for (let i = 0; i < 3; i += 1) {
        const secret = game.moduleById(game.focusedModuleId).state.secret;
        const result = waitFor(phones.P1, EVENTS.MODULE_RESULT);
        phones.P1.emit(EVENTS.MODULE_ACTION, {
          moduleId: game.focusedModuleId,
          action: { type: 'guess', value: (secret + 1) % 10 },
        });
        await result;
      }
      return over;
    }

    it('même salle, mêmes joueurs, nouvelle partie lancée tout de suite', async () => {
      const first = await startGame(['Ana', 'Bob', 'Cy']);
      const firstGame = server.rooms.get(code).game;
      await loseGame();

      const state = waitFor(
        screen,
        EVENTS.GAME_STATE,
        (s) => s.status === 'playing' && s.errors === 0,
      );
      const views = ['P1', 'P2', 'P3'].map((slot) =>
        waitFor(phones[slot], EVENTS.PLAYER_VIEW, (v) => v.status === 'playing'),
      );
      screen.emit(EVENTS.GAME_RESTART, {});
      const s = await state;
      expect(s).toMatchObject({
        timeLeft: 300,
        errors: 0,
        paused: [],
        manualPause: false,
        narrating: false,
      });
      expect(s.players.map((p) => p.slot)).toEqual(['P1', 'P2', 'P3']);
      expect(s.modules).toHaveLength(first.modules.length);
      for (const view of await Promise.all(views)) expect(view.view).not.toBeNull();

      const room = server.rooms.get(code);
      expect(room.code).toBe(code);
      expect(room.game).not.toBe(firstGame);
      expect(room.game.seed).not.toBe(firstGame.seed);
    });

    it('les joueurs partis libèrent leur place ; < 2 joueurs → retour au lobby', async () => {
      await startGame(['Ana', 'Bob']);
      await loseGame();
      phones.P2.disconnect();
      await waitFor(screen, EVENTS.LOBBY_UPDATE, (l) => l.players.some((p) => !p.connected));

      const lobby = waitFor(screen, EVENTS.LOBBY_UPDATE, (l) => l.players.length === 1);
      screen.emit(EVENTS.GAME_RESTART, {});
      expect(await lobby).toEqual({
        players: [{ slot: 'P1', nickname: 'Ana', connected: true }],
        canStart: false,
      });
      expect(server.rooms.get(code).status).toBe('lobby');

      // Un nouveau joueur peut rejoindre puis on relance
      const newcomer = await server.client();
      const joined = once(newcomer, EVENTS.PLAYER_JOINED);
      newcomer.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Dan' });
      expect((await joined).slot).toBe('P2');
    });

    it('refusé pendant une partie (GAME_STARTED), au lobby (INVALID_ACTION), par un téléphone', async () => {
      await startGame(['Ana', 'Bob']);
      let error = once(screen, EVENTS.ERROR);
      screen.emit(EVENTS.GAME_RESTART, {});
      expect((await error).code).toBe('GAME_STARTED');

      error = once(phones.P1, EVENTS.ERROR);
      phones.P1.emit(EVENTS.GAME_RESTART, {});
      expect((await error).code).toBe('GAME_NOT_FOUND');

      const fresh = server.rooms.create();
      const other = await server.client();
      other.emit(EVENTS.SCREEN_JOIN, { code: fresh.code });
      await once(other, EVENTS.LOBBY_UPDATE);
      error = once(other, EVENTS.ERROR);
      other.emit(EVENTS.GAME_RESTART, {});
      expect((await error).code).toBe('INVALID_ACTION');
    });
  });
});
