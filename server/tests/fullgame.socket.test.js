// Partie complète avec un écran, quatre téléphones et les vrais modules.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, EVENTS } from '@unlockers/shared';
import { modules as realModules } from '@unlockers/modules';
import { debug as pharmacyDebug } from '@unlockers/modules/pharmacy/server.js';
import { debug as overrideDebug } from '@unlockers/modules/override/server.js';
import { once, startTestServer, waitFor } from './helpers.js';

const NAMES = ['Byte', 'Crochet', 'Meche', 'Vigie'];
const SCENARIO_MODULES = realModules.filter(({ config }) =>
  ['pharmacy', 'override'].includes(config.id),
);

describe('partie complète avec un écran et quatre téléphones', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;

  afterEach(() => server?.close());

  it('joue la pharmacie puis les ordres croisés, gagne et rejoue', async () => {
    server = await startTestServer({
      modules: SCENARIO_MODULES,
      rules: { ...DEFAULT_RULES, reconnectGraceMs: 5_000 },
    });

    const { code } = await fetch(`${server.url}/api/games`, { method: 'POST' }).then((r) =>
      r.json(),
    );
    const screen = await server.client();
    const lobby = once(screen, EVENTS.LOBBY_UPDATE);
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await lobby;

    const phones = [];
    for (const nickname of NAMES) {
      const socket = await server.client();
      const joined = once(socket, EVENTS.PLAYER_JOINED);
      socket.emit(EVENTS.PLAYER_JOIN, { code, nickname });
      phones.push({ socket, ...(await joined) });
    }
    expect(phones.map((p) => p.slot)).toEqual(['P1', 'P2', 'P3', 'P4']);
    const full = await fetch(`${server.url}/api/games/${code}`).then((r) => r.json());
    expect(full).toMatchObject({ status: 'lobby', playerCount: 4 });
    const fifth = await server.client();
    const fullError = once(fifth, EVENTS.ERROR);
    fifth.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Cinq' });
    expect((await fullError).code).toBe('GAME_FULL');

    const firstViews = phones.map(({ socket }) =>
      waitFor(socket, EVENTS.PLAYER_VIEW, (v) => v.status === 'playing'),
    );
    const playing = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_START, {});
    const initial = await playing;
    expect(initial.focusedModuleId).toBe('pharmacy');
    expect(initial.modules.map((m) => [m.id, m.status])).toEqual([
      ['pharmacy', 'active'],
      ['override', 'locked'],
    ]);
    const views = await Promise.all(firstViews);
    expect(views.map((v) => v.view.pieces.map((piece) => piece.type))).toEqual([
      ['letter'],
      ['lexicon'],
      ['loupe'],
      ['dosage'],
    ]);

    const locked = once(phones[0].socket, EVENTS.ERROR);
    phones[0].socket.emit(EVENTS.MODULE_FOCUS, { moduleId: 'override' });
    expect((await locked).code).toBe('MODULE_LOCKED');

    const send = async (moduleId, slot, action) => {
      const { socket } = phones.find((phone) => phone.slot === slot);
      const result = waitFor(
        socket,
        EVENTS.MODULE_RESULT,
        (r) => r.moduleId === moduleId && r.slot === slot,
      );
      socket.emit(EVENTS.MODULE_ACTION, { moduleId, action });
      return result;
    };

    // Le solveur lit l'état serveur. Les téléphones envoient les actions.
    const game = server.rooms.get(code).game;
    const pharmacy = game.moduleById('pharmacy');
    const [[preparer, action]] = pharmacyDebug.solve(pharmacy.state, game.slots);
    const counted = waitFor(screen, EVENTS.GAME_STATE, (s) => s.errors === 1);
    const wrongDose = { ...action, doses: (action.doses % 4) + 1 };
    expect((await send('pharmacy', preparer, wrongDose)).result).toBe('error');
    await counted;

    const unlocked = waitFor(screen, EVENTS.GAME_STATE, (s) => s.focusedModuleId === 'override');
    expect((await send('pharmacy', preparer, action)).result).toBe('solved');
    expect((await unlocked).modules.map((m) => m.status)).toEqual(['solved', 'active']);

    const paused = once(screen, EVENTS.GAME_PAUSED);
    const { slot, playerId } = phones[2];
    phones[2].socket.disconnect();
    expect(await paused).toMatchObject({ slot });
    const socket = await server.client();
    const resumed = once(screen, EVENTS.GAME_RESUMED);
    const backView = waitFor(socket, EVENTS.PLAYER_VIEW, (v) => !v.paused);
    socket.emit(EVENTS.PLAYER_JOIN, { code, nickname: NAMES[2], playerId });
    expect(await resumed).toEqual({ redistributed: false });
    expect(await backView).toMatchObject({
      focusedModuleId: 'override',
      view: { phase: 1, controls: [expect.any(Object)], orders: [expect.any(Object)] },
    });
    phones[2] = { socket, slot, playerId };

    const solved = waitFor(
      screen,
      EVENTS.MODULE_RESULT,
      (r) => r.moduleId === 'override' && r.result === 'solved',
    );
    const over = once(screen, EVENTS.GAME_OVER);
    const won = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'won');
    const final = game.moduleById('override');
    // Recalculer le coup suivant après chaque action, y compris aux changements de phase.
    for (let i = 0; i < 60 && final.status === 'active'; i += 1) {
      const [[owner, nextAction]] = overrideDebug.solve(final.state, game.slots);
      const { result } = await send('override', owner, nextAction);
      expect(result).toBe(final.status === 'solved' ? 'solved' : 'ok');
    }
    expect(final.status).toBe('solved');
    expect(await solved).toMatchObject({ moduleId: 'override', result: 'solved' });
    expect(await over).toMatchObject({ result: 'won', reason: 'final_solved', errors: 1 });
    expect((await won).modules.map((m) => m.status)).toEqual(['solved', 'solved']);

    const replay = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_RESTART, {});
    const again = await replay;
    expect(again).toMatchObject({ errors: 0, timeLeft: 300, focusedModuleId: 'pharmacy' });
    expect(again.players.map((p) => p.nickname)).toEqual(NAMES);
    expect(again.modules.map((m) => m.status)).toEqual(['active', 'locked']);
    expect(again.modules[0].view).toMatchObject({ administered: null });
    expect(again.modules[0].view.bottles).toHaveLength(8);
  });
});
