// Revue de code du 08/12 : les salles s'accumulaient en mémoire (chaque chargement de l'écran
// en crée une). Une salle sans aucune connexion pendant `roomIdleMs` est maintenant supprimée.
import { afterEach, describe, expect, it } from 'vitest';
import { EVENTS } from '@unlockers/shared';
import { once, startTestServer } from './helpers.js';
import { TEST_MODULES } from './fixtures/testModules.js';

/** Délais raccourcis pour les tests (30 min et 1 min en vrai). */
const IDLE_MS = 150;
const SWEEP_MS = 20;
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

describe('Nettoyage des salles abandonnées', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;
  afterEach(() => server?.close());

  async function start() {
    server = await startTestServer({
      modules: TEST_MODULES,
      roomIdleMs: IDLE_MS,
      roomSweepMs: SWEEP_MS,
    });
  }

  it('supprime une salle créée puis jamais ouverte', async () => {
    await start();
    const { code } = server.rooms.create();
    await sleep(IDLE_MS + 5 * SWEEP_MS);
    expect(server.rooms.get(code)).toBeUndefined();
  });

  it('garde une salle tant qu’un écran ou un téléphone y est connecté', async () => {
    await start();
    const { code } = server.rooms.create();
    const screen = await server.client();
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await once(screen, EVENTS.LOBBY_UPDATE);
    await sleep(IDLE_MS * 3);
    expect(server.rooms.get(code)).toBeDefined();
  });

  it('supprime la salle une fois que tout le monde est parti depuis assez longtemps', async () => {
    await start();
    const { code } = server.rooms.create();
    const screen = await server.client();
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await once(screen, EVENTS.LOBBY_UPDATE);
    await sleep(IDLE_MS);
    screen.disconnect();
    // Le compte à rebours repart du départ : la salle existe encore juste après
    await sleep(SWEEP_MS * 2);
    expect(server.rooms.get(code)).toBeDefined();
    await sleep(IDLE_MS + 5 * SWEEP_MS);
    expect(server.rooms.get(code)).toBeUndefined();
  });

  it('un téléphone qui revient sur une salle supprimée reçoit GAME_NOT_FOUND', async () => {
    await start();
    const { code } = server.rooms.create();
    await sleep(IDLE_MS + 5 * SWEEP_MS);
    const phone = await server.client();
    const error = once(phone, EVENTS.ERROR);
    phone.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Ana' });
    expect((await error).code).toBe('GAME_NOT_FOUND');
  });
});
