// @ts-check
import Phaser from 'phaser';

/** Clé stable : à garder quand cette scène accueillera le vrai moteur de jeu (S2). */
export const GAME_SCENE_KEY = 'GameScene';

/**
 * Écran provisoire, juste pour vérifier les bascules de scènes depuis le mock.
 * À remplacer par la vraie scène Jeu (modules, chrono, focus...).
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super(GAME_SCENE_KEY);
  }

  create() {
    this.add.text(32, 32, 'GameScene', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#c9a24a',
    });
  }
}
