// Retour de la partie test : « un joueur déconnecté environ 10 s se retrouve dans une autre
// partie ». Ici je rejoue la coupure de 10 s pour de vrai (grâce de 60 s par défaut) et je
// vérifie que le serveur rend bien la même salle et la même place.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, EVENTS } from '@unlockers/shared';
import { once, startTestServer, waitFor } from './helpers.js';
import { TEST_MODULES } from './fixtures/testModules.js';

const CUT_MS = 10_000;

describe('Socket.IO : téléphone coupé 10 s en pleine partie', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;
  afterEach(() => server?.close());

  it('retrouve la même salle et la même place, même avec une action tapée pendant la coupure', async () => {
    server = await startTestServer({ modules: TEST_MODULES, rules: DEFAULT_RULES });
    const room = server.rooms.create();
    const { code } = room;
    const screen = await server.client();
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await once(screen, EVENTS.LOBBY_UPDATE);

    /** @type {Record<string, import('socket.io-client').Socket>} */
    const phones = {};
    /** @type {Record<string, string>} */
    const ids = {};
    for (const nickname of ['Ana', 'Bob', 'Cy']) {
      const socket = await server.client();
      const joined = once(socket, EVENTS.PLAYER_JOINED);
      socket.emit(EVENTS.PLAYER_JOIN, { code, nickname });
      const { slot, playerId } = await joined;
      phones[slot] = socket;
      ids[slot] = playerId;
    }
    const playing = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_START, {});
    const { focusedModuleId } = await playing;

    // Même logique que phone/src/main.js : à chaque (re)connexion, on renvoie player:join
    // avec le playerId gardé.
    const p2 = phones.P2;
    p2.on('connect', () =>
      p2.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Bob', playerId: ids.P2 }),
    );
    /** Ordre des réponses reçues par P2 après la reconnexion. */
    const received = [];
    p2.on(EVENTS.ERROR, (e) => received.push(`error:${e.code}`));
    p2.on(EVENTS.PLAYER_JOINED, () => received.push('player:joined'));

    // Coupure : pause côté serveur, et le joueur tape sur un bouton pendant ce temps.
    // socket.io-client garde ce message en mémoire et l'enverra dès la reconnexion.
    const paused = waitFor(screen, EVENTS.GAME_PAUSED);
    p2.disconnect();
    expect((await paused).slot).toBe('P2');
    p2.emit(EVENTS.MODULE_ACTION, { moduleId: focusedModuleId, action: { type: 'noop' } });

    await new Promise((resolve) => setTimeout(resolve, CUT_MS));

    const resumed = waitFor(screen, EVENTS.GAME_RESUMED, undefined, 3000);
    const rejoined = waitFor(p2, EVENTS.PLAYER_JOINED, undefined, 3000);
    const view = waitFor(p2, EVENTS.PLAYER_VIEW, (v) => v.paused === false, 3000);
    p2.connect();

    // Côté serveur : même salle, même place, même joueur, partie reprise sans redistribution.
    expect(await rejoined).toEqual({ playerId: ids.P2, slot: 'P2' });
    expect(await resumed).toEqual({ redistributed: false });
    expect((await view).view.slot).toBe('P2');
    expect(server.rooms.get(code)).toBe(room);
    expect(room.game.slots).toEqual(['P1', 'P2', 'P3']);
    expect(room.getPlayer(ids.P2)).toMatchObject({ slot: 'P2', connected: true });

    // Le piège côté téléphone : l'action tapée pendant la coupure part AVANT player:join,
    // sur un socket que le serveur ne connaît pas encore, donc il répond INVALID_ACTION
    // juste avant player:joined. phone/src/main.js est encore en train de rejoindre à ce
    // moment-là (state.joining) et prend cette erreur pour un échec de reconnexion :
    // il efface le playerId et renvoie le joueur à l'écran « Rejoindre ».
    expect(received).toEqual(['error:INVALID_ACTION', 'player:joined']);
  }, 20_000);
});
