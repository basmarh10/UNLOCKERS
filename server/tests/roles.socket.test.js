// Revue de code du 08/12 : un socket ne doit appartenir qu'à UNE salle et garder UN rôle.
// - un téléphone qui rejoint une 2e salle avec le même socket ne doit pas rester « fantôme »
//   dans la 1re ;
// - un téléphone ne doit pas pouvoir se faire passer pour l'écran (game:start, game:state),
//   ni un écran pour un joueur.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, EVENTS } from '@unlockers/shared';
import { expectSilence, once, startTestServer, waitFor, waitForLobby } from './helpers.js';
import { TEST_MODULES } from './fixtures/testModules.js';

describe('Socket.IO : une salle et un rôle par socket', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;
  afterEach(() => server?.close());

  /** Écran abonné à une nouvelle salle. */
  async function screenFor(code) {
    const screen = await server.client();
    const lobby = once(screen, EVENTS.LOBBY_UPDATE);
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await lobby;
    return screen;
  }

  /** Fait rejoindre `socket` comme joueur de `code`. */
  async function join(socket, code, nickname) {
    const joined = once(socket, EVENTS.PLAYER_JOINED);
    socket.emit(EVENTS.PLAYER_JOIN, { code, nickname });
    return joined;
  }

  describe('changement de salle d’un téléphone', () => {
    it('en lobby : il quitte la 1re salle (place libérée, plus de messages de A)', async () => {
      server = await startTestServer({ modules: TEST_MODULES });
      const a = server.rooms.create().code;
      const b = server.rooms.create().code;
      const screenA = await screenFor(a);

      const phone = await server.client();
      await join(phone, a, 'Ana');

      const emptied = waitForLobby(screenA, (l) => l.players.length === 0);
      const joinedB = await join(phone, b, 'Ana');
      expect(joinedB.slot).toBe('P1');
      await emptied;
      expect(server.rooms.get(a).playerCount).toBe(0);

      // Les messages de la salle A ne doivent plus arriver sur ce téléphone
      const silence = expectSilence(phone, EVENTS.LOBBY_UPDATE, 200);
      const other = await server.client();
      await join(other, a, 'Bob');
      await silence;
    });

    it('en partie : la 1re salle met sa place en pause comme une déconnexion', async () => {
      server = await startTestServer({
        modules: TEST_MODULES,
        rules: { ...DEFAULT_RULES, reconnectGraceMs: 5000 },
      });
      const a = server.rooms.create().code;
      const b = server.rooms.create().code;
      const screenA = await screenFor(a);
      const p1 = await server.client();
      const p2 = await server.client();
      await join(p1, a, 'Ana');
      await join(p2, a, 'Bob');
      const playing = waitFor(screenA, EVENTS.GAME_STATE, (s) => s.status === 'playing');
      screenA.emit(EVENTS.GAME_START, {});
      await playing;

      const paused = waitFor(screenA, EVENTS.GAME_PAUSED);
      await join(p2, b, 'Bob');
      expect(await paused).toMatchObject({ slot: 'P2' });
      expect(server.rooms.get(a).players.size).toBe(2);
      expect([...server.rooms.get(a).players.values()].find((p) => p.slot === 'P2').connected).toBe(
        false,
      );
    });

    it('si la 2e salle refuse (partie lancée), il garde sa place dans la 1re', async () => {
      server = await startTestServer({ modules: TEST_MODULES });
      const a = server.rooms.create().code;
      const b = server.rooms.create().code;
      server.rooms.get(b).status = 'playing';
      const phone = await server.client();
      await join(phone, a, 'Ana');

      const error = once(phone, EVENTS.ERROR);
      phone.emit(EVENTS.PLAYER_JOIN, { code: b, nickname: 'Ana' });
      expect((await error).code).toBe('GAME_STARTED');
      expect(server.rooms.get(a).connectedCount).toBe(1);
    });
  });

  describe('rôles écran / téléphone', () => {
    it('un téléphone ne peut pas devenir écran (ni lancer la partie)', async () => {
      server = await startTestServer({ modules: TEST_MODULES });
      const code = server.rooms.create().code;
      const screen = await screenFor(code);
      const ana = await server.client();
      const bob = await server.client();
      await join(ana, code, 'Ana');
      await join(bob, code, 'Bob');

      let error = once(ana, EVENTS.ERROR);
      ana.emit(EVENTS.SCREEN_JOIN, { code });
      expect((await error).code).toBe('INVALID_ACTION');

      error = once(ana, EVENTS.ERROR);
      const noState = expectSilence(screen, EVENTS.GAME_STATE, 200);
      ana.emit(EVENTS.GAME_START, {});
      expect((await error).code).toBe('GAME_NOT_FOUND');
      await noState;
      expect(server.rooms.get(code).status).toBe('lobby');
    });

    it('un écran ne peut pas prendre une place de joueur', async () => {
      server = await startTestServer({ modules: TEST_MODULES });
      const code = server.rooms.create().code;
      const screen = await screenFor(code);
      const error = once(screen, EVENTS.ERROR);
      screen.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Écran' });
      expect((await error).code).toBe('INVALID_ACTION');
      expect(server.rooms.get(code).playerCount).toBe(0);
    });

    it('un écran qui change de salle ne reçoit plus les messages de l’ancienne', async () => {
      server = await startTestServer({ modules: TEST_MODULES });
      const a = server.rooms.create().code;
      const b = server.rooms.create().code;
      const screen = await screenFor(a);
      const lobbyB = once(screen, EVENTS.LOBBY_UPDATE);
      screen.emit(EVENTS.SCREEN_JOIN, { code: b });
      await lobbyB;

      const silence = expectSilence(screen, EVENTS.LOBBY_UPDATE, 200);
      await join(await server.client(), a, 'Ana');
      await silence;
    });
  });
});
