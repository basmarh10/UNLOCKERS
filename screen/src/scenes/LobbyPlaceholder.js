// @ts-check
import Phaser from 'phaser';

/** Clé stable : à garder quand ce placeholder sera remplacé par la vraie scène Lobby. */
export const LOBBY_SCENE_KEY = 'LobbyScene';

/**
 * Écran provisoire, juste pour vérifier les bascules de scènes depuis le mock.
 * À remplacer par la vraie scène Lobby de Basma (même clé `LOBBY_SCENE_KEY`) —
 * nommé différemment de son fichier pour ne pas entrer en conflit à la fusion.
 */
export class LobbyPlaceholder extends Phaser.Scene {
  constructor() {
    super(LOBBY_SCENE_KEY);
  }

  create() {
    this.add.text(32, 32, 'LobbyScene', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#c9a24a',
    });
  }
}
