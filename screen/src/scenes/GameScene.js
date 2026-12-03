// @ts-check
import Phaser from 'phaser';
import { EVENTS } from '@unlockers/shared';

/** Clé stable : cette scène restera la nôtre (les énigmes viendront la remplir, pas la remplacer). */
export const GAME_SCENE_KEY = 'GameScene';

const W = 960;
const H = 540;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";

/** Polices à charger avant de dessiner (voir origin/mobile:phone/src/dev-stage.js, mountStage). */
const FONT_NAMES = ['Limelight', 'Special Elite', 'IBM Plex Sans'];
/** Si les polices ne chargent pas (hors-ligne...), on dessine quand même après ce délai. */
const FONT_WAIT_TIMEOUT_MS = 2500;

/**
 * Titres et lieux par module, repris de la branche mobile (`modules/*\/config.json`,
 * `phone/src/dev-stage.js`). Pas de source serveur pour ça (le contrat ne porte que
 * `view`) : si ces fichiers changent sur mobile/backend, mettre à jour ces tables ici.
 */
/** Titre de lore (déjà dans la casse voulue, affiché tel quel) : seule la pharmacie en a un. */
const MODULE_TITLES = { pharmacy: 'ACTE I · LE PATIENT DE LA CHAMBRE 12' };
/** Nom générique (`config.json`), mis en MAJUSCULES à l'affichage, comme sur la maquette. */
const MODULE_NAMES = {
  pharmacy: 'La pharmacie',
  telegram: 'Le télégramme',
  vault: 'Le coffre-fort',
};
const MODULE_PLACES = { pharmacy: 'Hôpital Xinhe · Concession française · avril 1941' };

/**
 * `game:state`, avec `paused` (origin/backend, pas encore dans `shared/types.js` sur cette branche).
 * @typedef {import('@unlockers/shared/types.js').GameStatePayload & {
 *   paused?: { slot: string, resumeDeadline: number }[]
 * }} GameStateWithPause
 */

/** @param {number} seconds */
const formatTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Habillage de la scène Jeu : titre et lieu du module en focus, chrono (rouge à 30 s ou
 * moins), voyants d'erreur, message de pause au centre quand un joueur est déconnecté.
 * La zone centrale reste vide : les énigmes viendront avec les vrais modules (S3).
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super(GAME_SCENE_KEY);
  }

  /** @param {{ state: GameStateWithPause, socket: import('socket.io-client').Socket }} data */
  init(data) {
    this.socket = data.socket;
    this.pendingState = data.state;
    this.pausedSlots = /** @type {{ slot: string, resumeDeadline: number }[]} */ ([]);
    this.hudReady = false;
  }

  create() {
    this.cameras.main.setBackgroundColor('#0f1716');

    const fonts = FONT_NAMES.map((name) => document.fonts.load(`20px "${name}"`));
    const ready = Promise.race([
      Promise.all(fonts),
      new Promise((resolve) => setTimeout(resolve, FONT_WAIT_TIMEOUT_MS)),
    ]);
    ready.then(() => {
      if (!this.scene.isActive()) return; // le routeur a déjà changé de scène pendant l'attente
      this.buildHud();
      this.hudReady = true;
      this.applyState(this.pendingState);
    });

    /** @param {GameStateWithPause} state */
    this.onGameState = (state) => {
      this.pendingState = state;
      if (this.hudReady) this.applyState(state);
    };
    /** @param {{ timeLeft: number }} tick */
    this.onGameTick = ({ timeLeft }) => {
      if (this.pendingState) this.pendingState = { ...this.pendingState, timeLeft };
      if (this.hudReady) this.applyTick(timeLeft);
    };
    this.socket.on(EVENTS.GAME_STATE, this.onGameState);
    this.socket.on(EVENTS.GAME_TICK, this.onGameTick);

    this.events.once('shutdown', () => {
      this.socket.off(EVENTS.GAME_STATE, this.onGameState);
      this.socket.off(EVENTS.GAME_TICK, this.onGameTick);
    });
  }

  buildHud() {
    this.title = this.add.text(28, 26, '', {
      fontFamily: FONT_DISPLAY,
      fontSize: '19px',
      color: '#c9a24a',
    });
    this.place = this.add.text(28, 52, '', {
      fontFamily: FONT_BODY,
      fontSize: '12px',
      color: '#8f9c94',
    });
    this.timer = this.add
      .text(W - 28, 18, '', { fontFamily: FONT_DISPLAY, fontSize: '34px', color: '#e8dcc0' })
      .setOrigin(1, 0);
    this.lamps = this.add.graphics();

    this.pauseOverlay = this.add.rectangle(W / 2, H / 2, W, H, 0x050807, 0.78).setVisible(false);
    this.pauseText = this.add
      .text(W / 2, H / 2, '', {
        fontFamily: FONT_BODY,
        fontSize: '20px',
        color: '#e8dcc0',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Pas de `game:tick` pendant une pause (le serveur gèle le chrono) : le compte à
    // rebours "reprise dans X s" doit donc se recalculer tout seul, pas attendre le serveur.
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.pausedSlots.length > 0) this.renderPausedText();
      },
    });
  }

  /** @param {GameStateWithPause} state */
  applyState(state) {
    if (!state) return;
    this.applyTick(state.timeLeft);

    this.lamps.clear();
    for (let i = 0; i < state.maxErrors; i += 1) {
      const x = W - 40 - (state.maxErrors - 1 - i) * 22;
      this.lamps.lineStyle(2, 0xb3362b, 1).strokeCircle(x, 70, 7);
      if (i < state.errors) this.lamps.fillStyle(0xb3362b, 1).fillCircle(x, 70, 7);
    }

    const module =
      state.modules.find((m) => m.id === state.focusedModuleId) ?? state.modules.at(-1);
    if (module) {
      const view = /** @type {any} */ (module.view);
      const genericName = MODULE_NAMES[module.id] ?? view?.name ?? module.id;
      this.title.setText(MODULE_TITLES[module.id] ?? genericName.toUpperCase());
      this.place.setText(MODULE_PLACES[module.id] ?? '');
    } else {
      this.title.setText('');
      this.place.setText('');
    }

    this.pausedSlots = state.paused ?? [];
    const paused = this.pausedSlots.length > 0;
    this.pauseOverlay.setVisible(paused);
    this.pauseText.setVisible(paused);
    if (paused) this.renderPausedText();
  }

  /** @param {number} timeLeft */
  applyTick(timeLeft) {
    this.timer.setText(formatTime(timeLeft));
    this.timer.setColor(timeLeft <= 30 ? '#e0624f' : '#e8dcc0');
  }

  /** Message centré ; recalculé chaque seconde par le timer local (pas de `game:tick` en pause). */
  renderPausedText() {
    const lines = this.pausedSlots.map((p) => {
      const left = Math.max(0, Math.ceil((p.resumeDeadline - Date.now()) / 1000));
      return `${p.slot} déconnecté — reprise sans lui dans ${left} s`;
    });
    this.pauseText.setText(lines.join('\n'));
  }
}
