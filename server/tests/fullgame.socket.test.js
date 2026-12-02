// Partie complète avec un écran et 4 faux téléphones, sur les VRAIS modules (télégramme +
// coffre-fort) : chaque client ne se sert que de ce qu'il reçoit, comme de vrais joueurs qui
// se parlent. Couvre aussi une erreur, une déconnexion / reconnexion et « Rejouer »
// (tâche Notion #51).
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, EVENTS } from '@unlockers/shared';
import { modules as realModules } from '@unlockers/modules';
import { decodeGroup } from '@unlockers/modules/telegram/server.js';
import { once, startTestServer, waitFor } from './helpers.js';

const NAMES = ['Byte', 'Crochet', 'Meche', 'Vigie'];

// Ce scénario joue le télégramme puis le coffre : les autres vrais modules (pharmacie…) ont
// leurs propres tests et ne font pas partie de ce parcours.
const SCENARIO_MODULES = realModules.filter(({ config }) =>
  ['telegram', 'vault'].includes(config.id),
);

/**
 * Faux téléphone : garde la dernière vue reçue.
 * @param {import('socket.io-client').Socket} socket
 */
function trackPhone(socket) {
  const phone = { socket, slot: '', playerId: '', /** @type {any} */ last: null };
  socket.on(EVENTS.PLAYER_VIEW, (v) => {
    phone.last = v;
  });
  return phone;
}

/**
 * Résout dès que la dernière vue du téléphone vérifie `predicate` (déjà reçue ou à venir).
 * @param {ReturnType<typeof trackPhone>} phone
 * @param {(view: any) => boolean} predicate
 */
function until(phone, predicate) {
  if (phone.last && predicate(phone.last)) return Promise.resolve(phone.last);
  return waitFor(phone.socket, EVENTS.PLAYER_VIEW, predicate);
}

describe('partie complète : écran + 4 téléphones, vrais modules', () => {
  /** @type {Awaited<ReturnType<typeof startTestServer>>} */
  let server;

  afterEach(() => server?.close());

  it('lobby → télégramme → coffre-fort → victoire → Rejouer', { timeout: 15_000 }, async () => {
    server = await startTestServer({
      modules: SCENARIO_MODULES,
      rules: { ...DEFAULT_RULES, reconnectGraceMs: 5_000 },
      tickMs: 40,
    });

    // ─── Accueil : l'écran crée la partie par l'API puis s'abonne ───────────
    const created = await fetch(`${server.url}/api/games`, { method: 'POST' }).then((r) =>
      r.json(),
    );
    const { code } = created;
    const screen = await server.client();
    /** @type {any} */
    let state = null;
    screen.on(EVENTS.GAME_STATE, (s) => {
      state = s;
    });
    screen.emit(EVENTS.SCREEN_JOIN, { code });
    await once(screen, EVENTS.LOBBY_UPDATE);

    // ─── Lobby : 4 joueurs rejoignent ──────────────────────────────────────
    const phones = [];
    for (const nickname of NAMES) {
      const phone = trackPhone(await server.client());
      const joined = once(phone.socket, EVENTS.PLAYER_JOINED);
      phone.socket.emit(EVENTS.PLAYER_JOIN, { code, nickname });
      Object.assign(phone, await joined);
      phones.push(phone);
    }
    expect(phones.map((p) => p.slot)).toEqual(['P1', 'P2', 'P3', 'P4']);
    const full = await fetch(`${server.url}/api/games/${code}`).then((r) => r.json());
    expect(full).toMatchObject({ status: 'lobby', playerCount: 4 });
    const fifth = await server.client();
    const fullError = once(fifth, EVENTS.ERROR);
    fifth.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Cinq' });
    expect((await fullError).code).toBe('GAME_FULL');

    // ─── Lancement ─────────────────────────────────────────────────────────
    const firstViews = phones.map((p) =>
      waitFor(p.socket, EVENTS.PLAYER_VIEW, (v) => v.status === 'playing'),
    );
    const playing = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_START, {});
    await playing;
    await Promise.all(firstViews);
    expect(state.modules.map((m) => [m.id, m.status])).toEqual([
      ['telegram', 'active'],
      ['vault', 'locked'],
    ]);
    expect(state.focusedModuleId).toBe('telegram');

    // Le module final est verrouillé : focus refusé
    const locked = once(phones[0].socket, EVENTS.ERROR);
    phones[0].socket.emit(EVENTS.MODULE_FOCUS, { moduleId: 'vault' });
    expect((await locked).code).toBe('MODULE_LOCKED');

    // ─── Télégramme : chaque place a UNE pièce différente ──────────────────
    const pieces = phones.map((p) => p.last.view.pieces);
    expect(pieces).toEqual([['codebook'], ['key'], ['method'], ['controls']]);
    const codebook = phones[0].last.view.codebook; // Byte lit le code télégraphique
    const key = phones[1].last.view.key; // Crochet lit la clé du jour
    const operator = phones[3]; // Vigie tient le manipulateur
    const groups = state.modules[0].view.groups; // l'écran affiche le télégramme

    /** Le manipulateur envoie une action et attend son résultat. */
    const send = async (phone, moduleId, action) => {
      const result = waitFor(phone.socket, EVENTS.MODULE_RESULT, (r) => r.moduleId === moduleId);
      phone.socket.emit(EVENTS.MODULE_ACTION, { moduleId, action });
      return result;
    };

    // Une première tentative ratée (mauvais caractères) : +1 erreur
    const wrongChar = operator.last.view.controls.choices[0].char;
    for (let i = 0; i < 4; i += 1)
      await send(operator, 'telegram', { type: 'press', char: wrongChar });
    const counted = waitFor(screen, EVENTS.GAME_STATE, (s) => s.errors === 1);
    expect((await send(operator, 'telegram', { type: 'send' })).result).toBe('error');
    await counted;

    // Les joueurs se parlent : groupe − clé → numéro → caractère
    const message = groups.map(
      (group) => codebook.find((e) => e.code === decodeGroup(group, key)).char,
    );
    for (const char of message) await send(operator, 'telegram', { type: 'press', char });
    const unlocked = waitFor(screen, EVENTS.GAME_STATE, (s) => s.focusedModuleId === 'vault');
    expect((await send(operator, 'telegram', { type: 'send' })).result).toBe('solved');
    await unlocked;
    expect(state.modules.map((m) => m.status)).toEqual(['solved', 'active']);

    // ─── Déconnexion en plein coffre-fort : pause, puis retour ─────────────
    await Promise.all(phones.map((p) => until(p, (v) => v.focusedModuleId === 'vault')));
    const paused = waitFor(screen, EVENTS.GAME_PAUSED);
    phones[2].socket.disconnect();
    expect(await paused).toMatchObject({ slot: 'P3' });
    const resumed = waitFor(screen, EVENTS.GAME_RESUMED);
    const back = trackPhone(await server.client());
    const backView = waitFor(back.socket, EVENTS.PLAYER_VIEW);
    back.socket.emit(EVENTS.PLAYER_JOIN, { code, nickname: 'Meche', playerId: phones[2].playerId });
    expect(await resumed).toEqual({ redistributed: false });
    expect((await backView).view.dial).not.toBeNull();
    Object.assign(back, { slot: 'P3', playerId: phones[2].playerId });
    phones[2] = back;
    await Promise.all(phones.map((p) => until(p, (v) => v.paused === false && v.view?.dial)));

    // ─── Coffre-fort : chacun lit la cible d'un autre, le concerné tourne ──
    const target = Object.fromEntries(
      phones.map((p) => [p.last.view.target.slot, p.last.view.target.symbol]),
    );
    expect(Object.keys(target).sort()).toEqual(['P1', 'P2', 'P3', 'P4']);
    for (const phone of phones) {
      expect(phone.last.view.target.slot).not.toBe(phone.slot); // jamais sa propre cible
      for (let i = 0; i < 8 && phone.last.view.dial.symbol !== target[phone.slot]; i += 1) {
        // On attend LA vue qui montre le cran suivant (pas une diffusion en retard)
        const next = (phone.last.view.dial.position + 1) % 8;
        await send(phone, 'vault', { type: 'turn', dir: 1 });
        await until(phone, (v) => v.view?.dial?.position === next);
      }
      expect(phone.last.view.dial).toMatchObject({ symbol: target[phone.slot], aligned: true });
    }

    // Tout le monde maintient : le chrono du serveur ouvre le coffre après 3 s
    const opened = waitFor(
      screen,
      EVENTS.MODULE_RESULT,
      (r) => r.moduleId === 'vault' && r.slot === null,
    );
    const over = waitFor(screen, EVENTS.GAME_OVER, undefined, 3000);
    for (const phone of phones) await send(phone, 'vault', { type: 'hold', down: true });
    expect(await opened).toEqual({ moduleId: 'vault', slot: null, result: 'solved' });
    const result = await over;
    expect(result).toMatchObject({ result: 'won', reason: 'final_solved', errors: 1 });
    expect(state.status).toBe('won');

    // ─── Rejouer : même salle, mêmes 4 joueurs, nouvelle partie ────────────
    const replay = waitFor(screen, EVENTS.GAME_STATE, (s) => s.status === 'playing');
    screen.emit(EVENTS.GAME_RESTART, {});
    const again = await replay;
    expect(again).toMatchObject({ errors: 0, timeLeft: 300, focusedModuleId: 'telegram' });
    expect(again.players.map((p) => p.nickname)).toEqual(NAMES);
    expect(again.modules[0].view.groups).toHaveLength(4);
  });
});
