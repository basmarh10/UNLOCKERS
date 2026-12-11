// Test d'intégration du module 3 (télégramme) dans le vrai moteur : écran + 2 faux téléphones
// Socket.IO. Les joueurs déchiffrent le télégramme avec les infos reçues sur leurs téléphones
// (tâches Notion #37 et #73).
import { afterEach, describe, expect, it } from 'vitest';
import { EVENTS } from '@unlockers/shared';
import { modules as registry } from '@unlockers/modules';
import { once, startTestServer } from './helpers.js';
import { decodeGroup } from '../../modules/telegram/server.js';
import { openDatabase } from '../src/db/client.js';
import { createSqliteStore } from '../src/db/sqliteStore.js';
import { gameEvents, games, moduleStates } from '../src/db/schema.js';

/** Attend un événement qui vérifie `predicate`. */
function waitFor(socket, event, predicate = () => true, timeout = 1500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} attendu non reçu`)), timeout);
    const handler = (payload) => {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

describe('Socket.IO : module télégramme dans une vraie partie', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;
  /** @type {ReturnType<typeof openDatabase> | undefined} */
  let database;
  afterEach(async () => {
    await server?.close();
    database?.close();
    database = undefined;
  });

  async function startGame(options = {}) {
    const telegram = registry.find((m) => m.config.id === 'telegram');
    server = await startTestServer({ modules: [telegram], ...options });
    const code = server.rooms.create().code;
    const screen = await server.client();
    const lobby = once(screen, EVENTS.LOBBY_UPDATE);
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await lobby;
    const phones = [];
    for (const nickname of ['Ana', 'Bob']) {
      const phone = await server.client();
      const joined = once(phone, EVENTS.PLAYER_JOINED);
      phone.emit(EVENTS.PLAYER_JOIN, { code, nickname });
      await joined;
      phones.push(phone);
    }
    const state = waitFor(screen, EVENTS.GAME_STATE);
    const views = phones.map((p) => waitFor(p, EVENTS.PLAYER_VIEW));
    screen.emit(EVENTS.GAME_START, {});
    return { screen, phones, state: await state, views: await Promise.all(views) };
  }

  it('à 2 joueurs : P1 a le codebook + la méthode, P2 la clé + le manipulateur', async () => {
    const { state, views } = await startGame();
    expect(state.focusedModuleId).toBe('telegram');
    expect(state.modules[0].view).toMatchObject({ received: [], solved: false, decoded: null });
    expect(state.modules[0].view.groups).toHaveLength(4);

    const [p1, p2] = views.map((v) => v.view);
    expect(p1.pieces).toEqual(['codebook', 'method']);
    expect(p2.pieces).toEqual(['key', 'controls']);
    expect(JSON.stringify(views)).not.toContain('"message"');
  });

  /** Les joueurs déchiffrent le télégramme et l'envoient (en se trompant `mistakes` fois). */
  async function solve({ screen, phones, state, views }, mistakes = 0) {
    const [p1, p2] = views.map((v) => v.view);
    const byCode = new Map(p1.codebook.map((e) => [e.code, e.char]));
    const message = state.modules[0].view.groups.map((g) => byCode.get(decodeGroup(g, p2.key)));
    const act = async (action) => {
      const result = waitFor(phones[1], EVENTS.MODULE_RESULT);
      phones[1].emit(EVENTS.MODULE_ACTION, { moduleId: 'telegram', action });
      return (await result).result;
    };
    for (let i = 0; i < mistakes; i += 1) {
      for (const char of [...message].reverse()) await act({ type: 'press', char });
      expect(await act({ type: 'send' })).toBe('error');
    }
    const over = waitFor(screen, EVENTS.GAME_OVER);
    for (const char of message) await act({ type: 'press', char });
    expect(await act({ type: 'send' })).toBe('solved');
    return over;
  }

  it('sauvegarde en base : partie, modules et historique complet', async () => {
    database = openDatabase(':memory:');
    const game = await startGame({ store: createSqliteStore(database.db) });
    await solve(game, 1);
    // laisse le serveur finir ses écritures après game:over
    await new Promise((r) => setTimeout(r, 20));

    const [row] = database.db.select().from(games).all();
    expect(row).toMatchObject({
      status: 'won',
      errors: 1,
      result: 'won',
      endReason: 'final_solved',
    });
    expect(row.seed).toMatch(/^\d+$/);
    expect(row.startedAt).toBeInstanceOf(Date);
    expect(row.endedAt).toBeInstanceOf(Date);

    const [module] = database.db.select().from(moduleStates).all();
    expect(module).toMatchObject({ moduleId: 'telegram', status: 'solved' });
    expect(module.state.solved).toBe(true);
    expect(module.solvedAt).toBeInstanceOf(Date);

    const types = database.db
      .select()
      .from(gameEvents)
      .all()
      .map((e) => e.type);
    expect(types).toEqual([
      'player_joined',
      'player_joined',
      'game_started',
      'module_error',
      'module_solved',
      'game_over',
    ]);
  });

  it('les joueurs déchiffrent et composent le message → victoire', async () => {
    const game = await startGame();
    const screenSolved = waitFor(game.screen, EVENTS.GAME_STATE, (s) => s.modules[0].view.solved);
    const over = await solve(game);
    expect(over).toMatchObject({ result: 'won', reason: 'final_solved', errors: 0 });
    expect((await screenSolved).modules[0].view.decoded).toEqual(expect.any(String));
  });

  it('P1 n’a pas le manipulateur : son action est refusée sans erreur comptée', async () => {
    const { phones } = await startGame();
    const error = once(phones[0], EVENTS.ERROR);
    phones[0].emit(EVENTS.MODULE_ACTION, { moduleId: 'telegram', action: { type: 'clear' } });
    expect(await error).toMatchObject({ code: 'INVALID_ACTION' });
  });
});
