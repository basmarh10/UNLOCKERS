// Scène Lobby : textes et places calculés à partir de lobby:update (tâche Notion #14).
import { describe, expect, it } from 'vitest';
import { lobbySlots, lobbyStatus, shortAddress } from './lobbySummary.js';
import { LOBBY_SCENE_KEY, LobbyScene } from './LobbyScene.js';

describe('lobbySlots', () => {
  it('renvoie toujours les 4 places, vides si personne', () => {
    expect(lobbySlots([])).toEqual([
      { slot: 'P1', nickname: null, connected: false },
      { slot: 'P2', nickname: null, connected: false },
      { slot: 'P3', nickname: null, connected: false },
      { slot: 'P4', nickname: null, connected: false },
    ]);
  });

  it('place chaque joueur sur sa place, même dans le désordre', () => {
    const slots = lobbySlots([
      { slot: 'P3', nickname: 'Sara', connected: false },
      { slot: 'P1', nickname: 'Basma', connected: true },
    ]);
    expect(slots[0]).toEqual({ slot: 'P1', nickname: 'Basma', connected: true });
    expect(slots[1].nickname).toBeNull();
    expect(slots[2]).toEqual({ slot: 'P3', nickname: 'Sara', connected: false });
  });
});

describe('lobbyStatus', () => {
  it('personne : attend au moins 2 joueurs', () => {
    expect(lobbyStatus({ players: [], canStart: false })).toEqual({
      count: '0 / 4',
      message: 'En attente des agents : il en faut au moins 2.',
      canStart: false,
    });
  });

  it('1 joueur connecté : il en manque 1', () => {
    const status = lobbyStatus({
      players: [{ slot: 'P1', nickname: 'Basma', connected: true }],
      canStart: false,
    });
    expect(status.count).toBe('1 / 4');
    expect(status.message).toBe('Encore 1 agent et la mission peut commencer.');
  });

  it('ne compte que les joueurs connectés', () => {
    const status = lobbyStatus({
      players: [
        { slot: 'P1', nickname: 'Basma', connected: true },
        { slot: 'P2', nickname: 'Alan', connected: false },
      ],
      canStart: false,
    });
    expect(status.count).toBe('1 / 4');
  });

  it('suit canStart du serveur (qui fait autorité)', () => {
    const players = [
      { slot: 'P1', nickname: 'Basma', connected: true },
      { slot: 'P2', nickname: 'Alan', connected: true },
    ];
    expect(lobbyStatus({ players, canStart: true })).toEqual({
      count: '2 / 4',
      message: 'Prêts ! Lancez la mission quand toute l’équipe est là.',
      canStart: true,
    });
  });

  it('salle pleine', () => {
    const players = ['P1', 'P2', 'P3', 'P4'].map((slot) => ({
      slot,
      nickname: slot,
      connected: true,
    }));
    expect(lobbyStatus({ players, canStart: true }).message).toBe(
      'Équipe complète : lancez la mission.',
    );
  });
});

describe('shortAddress', () => {
  it.each([
    ['https://unlockers.onrender.com/play?code=ABCD', 'unlockers.onrender.com/play'],
    ['http://localhost:5174/play?code=ABCD', 'localhost:5174/play'],
    ['http://192.168.1.12:3000/play', '192.168.1.12:3000/play'],
  ])('%s → %s', (url, expected) => {
    expect(shortAddress(url)).toBe(expected);
  });
});

describe('LobbyScene', () => {
  it('est une config de scène Phaser avec la clé attendue par le routeur', () => {
    expect(LobbyScene.key).toBe(LOBBY_SCENE_KEY);
    expect(LOBBY_SCENE_KEY).toBe('LobbyScene');
    expect(typeof LobbyScene.init).toBe('function');
    expect(typeof LobbyScene.create).toBe('function');
  });
});
