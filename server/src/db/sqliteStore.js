// @ts-check
/**
 * Sauvegarde des parties, joueurs, modules et événements dans SQLite (implémente `GameStore`).
 * Écritures en « upsert » : on peut rappeler saveGame / savePlayer / saveModules à chaque changement.
 */
import { eq } from 'drizzle-orm';
import { DEFAULT_RULES } from '@unlockers/shared';
import { gameEvents, games, moduleStates, players } from './schema.js';

/** @param {number | null | undefined} ms */
const toDate = (ms) => (ms === null || ms === undefined ? null : new Date(ms));

/**
 * @param {import('./client.js').Db} db
 * @param {{ durationSeconds: number, maxErrors: number }} [rules]
 * @returns {import('./store.js').GameStore}
 */
export function createSqliteStore(db, rules = DEFAULT_RULES) {
  /** @param {import('../rooms/Room.js').Room} room */
  const saveGame = (room) => {
    const game = room.game;
    const base = {
      id: room.id,
      code: room.code,
      status: room.status,
      duration: game?.rules.durationSeconds ?? rules.durationSeconds,
      maxErrors: game?.rules.maxErrors ?? rules.maxErrors,
      createdAt: new Date(room.createdAt),
    };
    // Champs qui n'existent qu'une fois la partie lancée
    const progress = game
      ? {
          seed: String(game.seed),
          errors: game.errors,
          result: game.over?.result ?? null,
          endReason: game.over?.reason ?? null,
          startedAt: toDate(game.startedAt),
          endedAt: toDate(game.endedAt),
        }
      : {};
    const row = { ...base, ...progress };
    db.insert(games)
      .values(row)
      .onConflictDoUpdate({
        target: games.id,
        set: { status: row.status, duration: row.duration, maxErrors: row.maxErrors, ...progress },
      })
      .run();
  };

  return {
    saveGame,

    savePlayer(room, player) {
      saveGame(room); // la partie doit exister (clé étrangère)
      const row = {
        id: player.playerId,
        gameId: room.id,
        nickname: player.nickname,
        slot: player.slot,
        connected: player.connected,
        lastSeenAt: new Date(),
      };
      db.insert(players)
        .values(row)
        .onConflictDoUpdate({
          target: players.id,
          set: { connected: row.connected, lastSeenAt: row.lastSeenAt },
        })
        .run();
    },

    saveModules(room) {
      const game = room.game;
      if (!game) return;
      saveGame(room);
      const rows = game.modules.map((m) => ({
        id: `${room.id}:${m.id}`,
        gameId: room.id,
        moduleId: m.id,
        status: m.status,
        state: m.state,
        solvedAt: toDate(m.solvedAt),
      }));
      // Remplace tout : une nouvelle manche (Rejouer, S4) tire d'autres modules.
      db.transaction((tx) => {
        tx.delete(moduleStates).where(eq(moduleStates.gameId, room.id)).run();
        if (rows.length > 0) tx.insert(moduleStates).values(rows).run();
      });
    },

    logEvent(room, type, payload) {
      saveGame(room);
      db.insert(gameEvents)
        .values({ gameId: room.id, at: new Date(), type, payload: payload ?? null })
        .run();
    },
  };
}
