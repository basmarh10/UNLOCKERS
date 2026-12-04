// Base SQLite + Drizzle : schéma et sauvegarde aux moments clés (tâches Notion #13 et #36).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { openDatabase } from '../src/db/client.js';
import { gameEvents, games, moduleStates, players } from '../src/db/schema.js';
import { createSqliteStore } from '../src/db/sqliteStore.js';
import { Room } from '../src/rooms/Room.js';
import { Game } from '../src/game/Game.js';
import { GAME_EVENT, nullStore, safeStore } from '../src/db/store.js';
import { DEFAULT_RULES } from '@unlockers/shared';
import { TEST_MODULES } from './fixtures/testModules.js';

describe('SQLite + Drizzle', () => {
  /** @type {ReturnType<typeof openDatabase>} */
  let database;

  beforeEach(() => {
    database = openDatabase(':memory:'); // applique les migrations
  });
  afterEach(() => database.close());

  it('crée les tables games et players via les migrations', () => {
    const tables = database.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((t) => t.name);
    expect(tables).toEqual(
      expect.arrayContaining(['games', 'players', 'module_states', 'game_events']),
    );
  });

  it('saveGame enregistre la partie, puis met à jour son statut', () => {
    const store = createSqliteStore(database.db);
    const room = new Room('ABCD');
    store.saveGame(room);

    let [row] = database.db.select().from(games).where(eq(games.id, room.id)).all();
    expect(row).toMatchObject({ code: 'ABCD', status: 'lobby', duration: 300, maxErrors: 3 });
    expect(row.createdAt).toBeInstanceOf(Date);

    room.status = 'playing';
    store.saveGame(room);
    [row] = database.db.select().from(games).where(eq(games.id, room.id)).all();
    expect(row.status).toBe('playing');
    expect(database.db.select().from(games).all()).toHaveLength(1);
  });

  it('savePlayer enregistre le joueur, puis sa déconnexion', () => {
    const store = createSqliteStore(database.db);
    const room = new Room('ABCD');
    store.saveGame(room);
    const { player } = /** @type {any} */ (room.join({ nickname: 'Ana' }));
    store.savePlayer(room, player);

    room.status = 'playing';
    room.disconnect(player.playerId);
    store.savePlayer(room, player);

    const rows = database.db.select().from(players).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: player.playerId,
      gameId: room.id,
      nickname: 'Ana',
      slot: 'P1',
      connected: false,
    });
  });

  it('savePlayer crée la partie si elle n’a pas encore été enregistrée', () => {
    const store = createSqliteStore(database.db);
    const room = new Room('WXYZ');
    const { player } = /** @type {any} */ (room.join({ nickname: 'Bob' }));
    store.savePlayer(room, player);
    expect(database.db.select().from(games).all()).toHaveLength(1);
  });

  describe('S3 : partie lancée, modules, historique', () => {
    /** Salle de 2 joueurs avec une partie lancée (horloge simulée). */
    function startedRoom(clock = { t: 1_000 }) {
      const room = new Room('ABCD');
      room.join({ nickname: 'Ana' });
      room.join({ nickname: 'Bob' });
      room.game = new Game(room, {
        registry: TEST_MODULES,
        rules: DEFAULT_RULES,
        seed: 99,
        now: () => clock.t,
      });
      room.game.start();
      return room;
    }
    const gameRow = (room) =>
      database.db.select().from(games).where(eq(games.id, room.id)).all()[0];

    it('saveGame enregistre graine, erreurs et date de lancement', () => {
      const store = createSqliteStore(database.db);
      const room = startedRoom();
      store.saveGame(room);
      expect(gameRow(room)).toMatchObject({
        status: 'playing',
        seed: '99',
        errors: 0,
        result: null,
        endReason: null,
        endedAt: null,
      });
      expect(gameRow(room).startedAt.getTime()).toBe(1_000);
    });

    it('saveGame enregistre la fin : résultat, raison, erreurs, date', () => {
      const store = createSqliteStore(database.db);
      const clock = { t: 1_000 };
      const room = startedRoom(clock);
      store.saveGame(room);
      const id = room.game.focusedModuleId;
      const wrong = (room.game.moduleById(id).state.secret + 1) % 10;
      for (let i = 0; i < 3; i += 1) room.game.act('P1', id, { type: 'guess', value: wrong });
      clock.t = 5_000;
      store.saveGame(room);
      expect(gameRow(room)).toMatchObject({
        status: 'lost',
        errors: 3,
        result: 'lost',
        endReason: 'too_many_errors',
      });
    });

    it('saveModules enregistre chaque module (statut, état JSON), puis sa résolution', () => {
      const store = createSqliteStore(database.db);
      const clock = { t: 1_000 };
      const room = startedRoom(clock);
      store.saveModules(room);

      let rows = database.db.select().from(moduleStates).all();
      expect(rows).toHaveLength(5);
      const first = room.game.modules[0];
      const row = rows.find((r) => r.moduleId === first.id);
      expect(row).toMatchObject({ gameId: room.id, status: 'active', solvedAt: null });
      expect(row.state).toEqual(first.state); // JSON relu tel quel
      expect(rows.find((r) => r.moduleId === 'final').status).toBe('locked');

      clock.t = 2_000;
      room.game.act('P1', first.id, { type: 'guess', value: first.state.secret });
      store.saveModules(room);
      rows = database.db.select().from(moduleStates).all();
      expect(rows).toHaveLength(5); // remplacés, pas dupliqués
      const solved = rows.find((r) => r.moduleId === first.id);
      expect(solved.status).toBe('solved');
      expect(solved.solvedAt.getTime()).toBe(2_000);
    });

    it('saveModules sans partie lancée ne fait rien', () => {
      const store = createSqliteStore(database.db);
      store.saveModules(new Room('ABCD'));
      expect(database.db.select().from(moduleStates).all()).toHaveLength(0);
    });

    it('logEvent ajoute à l’historique, dans l’ordre, avec son contenu JSON', () => {
      const store = createSqliteStore(database.db);
      const room = new Room('ABCD');
      store.logEvent(room, GAME_EVENT.CREATED, { code: 'ABCD' });
      store.logEvent(room, GAME_EVENT.PLAYER_JOINED, { slot: 'P1', nickname: 'Ana' });
      const rows = database.db.select().from(gameEvents).all();
      expect(rows.map((r) => r.type)).toEqual(['game_created', 'player_joined']);
      expect(rows[1]).toMatchObject({ gameId: room.id, payload: { slot: 'P1', nickname: 'Ana' } });
      expect(rows[0].at).toBeInstanceOf(Date);
    });
  });
});

describe('safeStore', () => {
  it('une erreur de base ne remonte jamais, et les méthodes manquantes sont ignorées', () => {
    const store = safeStore({
      saveGame() {
        throw new Error('disque plein');
      },
    });
    const room = new Room('ABCD');
    const spy = console.error;
    console.error = () => {};
    try {
      expect(() => store.saveGame(room)).not.toThrow();
      expect(() => store.logEvent(room, GAME_EVENT.CREATED)).not.toThrow();
      expect(() => store.saveModules(room)).not.toThrow();
    } finally {
      console.error = spy;
    }
  });

  it('nullStore expose toutes les méthodes', () => {
    expect(Object.keys(nullStore).sort()).toEqual([
      'logEvent',
      'saveGame',
      'saveModules',
      'savePlayer',
    ]);
  });
});
