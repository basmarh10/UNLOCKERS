// @ts-check
/**
 * Scène Fin de l'écran commun (Basma) : victoire ou défaite, temps, erreurs, bouton « Rejouer ».
 *
 * Écrite sous forme d'objet de configuration de scène Phaser 3 (pas besoin d'importer Phaser
 * ici) : la coquille de Sara l'ajoute à la liste des scènes, puis la lance sur `game:over` :
 *
 *   import { EndScene, END_SCENE_KEY } from './scenes/EndScene.js';
 *   new Phaser.Game({ ..., scene: [..., EndScene] });
 *   socket.on(EVENTS.GAME_OVER, (over) =>
 *     game.scene.start(END_SCENE_KEY, { over, maxErrors, players, socket }));
 *
 * « Rejouer » envoie `game:restart` (même salle, mêmes joueurs, nouveaux modules : S4).
 */
import { EVENTS } from '@unlockers/shared';
import { endSummary } from './endSummary.js';

export const END_SCENE_KEY = 'EndScene';

/**
 * Données passées à `scene.start(END_SCENE_KEY, data)`.
 * @typedef {object} EndSceneData
 * @property {import('@unlockers/shared/types.js').GameOverPayload} over
 * @property {number} [maxErrors]
 * @property {import('@unlockers/shared/types.js').PublicPlayer[]} [players]
 * @property {{ emit: (event: string, payload?: unknown) => void }} [socket] connexion Socket.IO de l'écran
 */

const COLORS = Object.freeze({
  background: '#0b0f1a',
  won: '#3eff8b',
  lost: '#ff3e5e',
  text: '#e8ecf5',
  muted: '#8a93a8',
  button: 0x3ef0ff,
  buttonText: '#0b0f1a',
});

/** Couleurs des places (docs/modules/README.md, « Personnages et places »). */
const SLOT_COLORS = Object.freeze({ P1: '#3EF0FF', P2: '#FFD23E', P3: '#FF3EA5', P4: '#3EFF8B' });

export const EndScene = {
  key: END_SCENE_KEY,

  /** @param {EndSceneData} data */
  init(data) {
    /** @type {any} */ (this).endData = data;
  },

  create() {
    const scene = /** @type {any} */ (this);
    /** @type {EndSceneData} */
    const data = scene.endData;
    const summary = endSummary(data.over, data.maxErrors);
    const { width, height } = scene.scale;
    const cx = width / 2;
    const font = 'Courier New, monospace';

    scene.cameras.main.setBackgroundColor(COLORS.background);
    const title = scene.add
      .text(cx, height * 0.22, summary.title, {
        fontFamily: font,
        fontSize: '64px',
        color: summary.won ? COLORS.won : COLORS.lost,
      })
      .setOrigin(0.5);
    scene.tweens.add({ targets: title, scale: { from: 0.6, to: 1 }, duration: 400, ease: 'Back' });

    scene.add
      .text(cx, height * 0.34, summary.reason, {
        fontFamily: font,
        fontSize: '26px',
        color: COLORS.text,
      })
      .setOrigin(0.5);
    scene.add
      .text(cx, height * 0.46, `${summary.time}     ${summary.errors}`, {
        fontFamily: font,
        fontSize: '32px',
        color: COLORS.text,
      })
      .setOrigin(0.5);

    // Équipe
    const players = data.players ?? [];
    players.forEach((p, i) => {
      const x = cx + (i - (players.length - 1) / 2) * 200;
      scene.add
        .text(x, height * 0.58, `${p.slot}\n${p.nickname}`, {
          fontFamily: font,
          fontSize: '22px',
          align: 'center',
          color: SLOT_COLORS[p.slot] ?? COLORS.muted,
        })
        .setOrigin(0.5)
        .setAlpha(p.connected ? 1 : 0.4);
    });

    // Bouton « Rejouer »
    const button = scene.add
      .rectangle(cx, height * 0.78, 280, 72, COLORS.button)
      .setInteractive({ useHandCursor: true });
    const label = scene.add
      .text(cx, height * 0.78, 'REJOUER', {
        fontFamily: font,
        fontSize: '32px',
        color: COLORS.buttonText,
      })
      .setOrigin(0.5);
    let sent = false;
    button.on('pointerdown', () => {
      if (sent || !data.socket) return;
      sent = true; // évite les doubles clics : le serveur relance une seule fois
      label.setText('…');
      button.setAlpha(0.6);
      data.socket.emit(EVENTS.GAME_RESTART, {});
    });
  },
};
