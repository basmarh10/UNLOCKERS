// @ts-check
import Phaser from 'phaser';
import { EVENTS } from '@unlockers/shared';

/**
 * Clé figée par la vraie scène Fin de Basma (`screen/src/scenes/EndScene.js` sur
 * `origin/backend`) : garder cette valeur quand ce placeholder sera remplacé.
 */
export const END_SCENE_KEY = 'EndScene';

/**
 * Écran provisoire, juste pour vérifier les bascules de scènes depuis le mock.
 * À remplacer par la vraie scène Fin de Basma (même clé, même forme de données :
 * `{ over, maxErrors, players, socket }`, voir son fichier) — nommé différemment de
 * son fichier (`EndScene.js`) pour ne pas entrer en conflit à la fusion.
 *
 * Touche R : simule le clic sur « Rejouer » (appelle `socket.emit(GAME_RESTART)`),
 * pour pouvoir tester la bascule de retour sans son vrai bouton.
 */
export class EndPlaceholder extends Phaser.Scene {
  constructor() {
    super(END_SCENE_KEY);
  }

  /**
   * @param {{ over: { result: string, reason: string }, maxErrors?: number,
   *   players?: unknown[], socket: { emit: (event: string, payload?: unknown) => void } }} data
   */
  init(data) {
    this.endData = data;
  }

  create() {
    this.add.text(32, 32, 'EndScene', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#c9a24a',
    });
    this.add.text(32, 80, `result: ${this.endData.over?.result} (${this.endData.over?.reason})`, {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#e8dcc0',
    });
    this.add.text(32, 110, 'Touche R : simuler « Rejouer »', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#8f9c94',
    });

    this.input.keyboard?.on('keydown-R', () => {
      this.endData.socket.emit(EVENTS.GAME_RESTART, {});
    });
  }
}
