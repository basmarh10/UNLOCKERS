// @ts-check
import Phaser from 'phaser';
import { EVENTS } from '@unlockers/shared';
import { playEndSequence } from './endSequence.js';
import {
  playError,
  playSolved,
  playTick,
  playDisconnect,
  setAmbientEpoch,
  setAmbientPlaying,
  stopAmbient,
  isMuted,
  toggleMute,
  onMuteChange,
  offMuteChange,
} from '../audio.js';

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

/** Profondeurs Phaser : le contenu d'un module reste sous le vignettage, le HUD et la pause. */
const MODULE_DEPTH = 5;
const VIGNETTE_DEPTH = 10;
const HUD_DEPTH = 20;
const PAUSE_DEPTH = 30;
const FLICKER_DEPTH = 40;

/** Texture canvas du vignettage, recréée à chaque lancement de la scène (ex. « Rejouer »). */
const VIGNETTE_TEXTURE_KEY = 'game-vignette';

/** Titre de lore (déjà dans la casse voulue, affiché tel quel) : seule la pharmacie en a un. */
const MODULE_TITLES = { pharmacy: 'ACTE I · LE PATIENT DE LA CHAMBRE 12' };
/** Lieu affiché sous le titre, selon l'époque du module (voir phone/src/dev-stage.js). */
const PLACES = {
  'shanghai-1941': 'Hôpital Xinhe · Concession française · avril 1941',
  'florence-1503': 'Bottega di Leonardo · Florence · 1503',
  'neo-paris-2087': 'Laboratoire du Cartographe · Néo-Paris · 2087',
};
/** Où poser les modules qui dessinent depuis (0, 0) au lieu de prendre tout l'écran (voir dev-stage.js). */
const OFFSETS = { telegram: { x: 220, y: 150 } };

/** Nom et époque de chaque module, lus dans ses `config.json` (comme `phone/src/modules.js`). */
/** @type {Record<string, { default: { id: string, name: string, epoch?: string } }>} */
const configFiles = import.meta.glob('../../../modules/*/config.json', { eager: true });
const moduleIdOf = (/** @type {string} */ path) => path.split('/').at(-2) ?? path;
/** @type {Record<string, string>} */
const MODULE_NAMES = {};
/** @type {Record<string, string>} */
const MODULE_EPOCHS = {};
for (const [path, mod] of Object.entries(configFiles)) {
  MODULE_NAMES[moduleIdOf(path)] = mod.default?.name ?? moduleIdOf(path);
  if (mod.default?.epoch) MODULE_EPOCHS[moduleIdOf(path)] = mod.default.epoch;
}

/** Rendu écran de chaque module, découvert automatiquement (`modules/<id>/screen.js`). */
/** @type {Record<string, any>} */
const screenFiles = import.meta.glob('../../../modules/*/screen.js', { eager: true });
/** @type {Record<string, { render: Function, onResult?: Function }>} */
const SCREENS = {};
for (const [path, mod] of Object.entries(screenFiles)) {
  const render = mod.render ?? mod.default?.render;
  const onResult = mod.onResult ?? mod.default?.onResult;
  if (typeof render === 'function') SCREENS[moduleIdOf(path)] = { render, onResult };
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Boussole décorative (repère du lore), reprise telle quelle de `phone/src/dev-stage.js`.
 * @param {Phaser.GameObjects.Graphics} g
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} color
 * @param {number} alpha
 */
function drawCompass(g, cx, cy, r, color, alpha) {
  g.lineStyle(2, color, alpha);
  g.strokeCircle(cx, cy, r);
  g.strokeCircle(cx, cy, r * 0.7);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const r1 = i % 2 ? r * 0.82 : r * 0.7;
    g.lineBetween(
      cx + Math.cos(a) * r1,
      cy + Math.sin(a) * r1,
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
    );
  }
}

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
 * Habillage et affichage de la scène Jeu : titre et lieu du module en focus, chrono
 * (rouge à 30 s ou moins), voyants d'erreur, message de pause au centre quand un joueur
 * est déconnecté, et rendu du module en focus via son `screen.js` (`render`/`onResult`,
 * comme `phone/src/dev-stage.js`).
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
    /** @type {Set<string>} slots déjà en pause : pour ne jouer le son de déconnexion qu'une fois */
    this.pausedSlotIds = new Set();
    /** @type {number | null} dernière seconde où le tic-tac a joué, pour ne jamais le doubler */
    this.lastTickedSecond = null;
    this.hudReady = false;
    // Repart de zéro à chaque lancement de la scène (ex. « Rejouer ») : les objets d'un
    // module affichés lors d'une partie précédente sont déjà détruits par Phaser au
    // shutdown, mais les références qu'on en gardait ici doivent l'être aussi.
    /** @type {Map<string, Set<any>>} */
    this.owned = new Map();
    this.drawnKey = '';
    this.endSequencePlayed = false;
  }

  create() {
    this.cameras.main.setBackgroundColor('#0f1716');
    this.buildBackdrop();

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
      // Le tic-tac ne vient que d'ici (jamais de applyState) : un seul son par seconde, et
      // aucun pendant une pause (joueur déconnecté, chrono gelé côté serveur).
      const second = Math.floor(timeLeft);
      if (this.pausedSlots.length === 0 && second <= 30 && second !== this.lastTickedSecond) {
        this.lastTickedSecond = second;
        playTick();
      }
    };
    /** @param {{ moduleId: string, slot: string | null, result: string }} payload */
    this.onModuleResult = (payload) => {
      if (payload.result === 'error') {
        if (!reducedMotion()) this.cameras.main.shake(320, 0.014);
        this.cameras.main.flash(260, 179, 54, 43);
        playError();
      } else if (payload.result === 'solved') {
        this.cameras.main.flash(300, 111, 174, 151);
        // Le coffre-fort est la dernière énigme : "game:over" (victoire) suit tout de suite,
        // jouer "résolu" en plus ferait un doublon avec la victoire.
        if (payload.moduleId !== 'vault') playSolved();
      }
      SCREENS[payload.moduleId]?.onResult?.(this, payload);
    };
    /** @param {import('@unlockers/shared/types.js').GameOverPayload} over */
    this.onGameOver = (over) => {
      // `sceneRouter.js` tient la scène Jeu affichée le temps de cette séquence avant de
      // basculer vers la scène Fin : voir endSequence.js#HOLD_MS. Garde pour ne jamais la
      // rejouer deux fois (ex. si `game:over` arrivait à nouveau par erreur).
      if (this.endSequencePlayed) return;
      this.endSequencePlayed = true;
      playEndSequence(this, over);
    };
    this.socket.on(EVENTS.GAME_STATE, this.onGameState);
    this.socket.on(EVENTS.GAME_TICK, this.onGameTick);
    this.socket.on(EVENTS.MODULE_RESULT, this.onModuleResult);
    this.socket.on(EVENTS.GAME_OVER, this.onGameOver);

    this.events.once('shutdown', () => {
      this.socket.off(EVENTS.GAME_STATE, this.onGameState);
      this.socket.off(EVENTS.GAME_TICK, this.onGameTick);
      this.socket.off(EVENTS.MODULE_RESULT, this.onModuleResult);
      this.socket.off(EVENTS.GAME_OVER, this.onGameOver);
      stopAmbient();
      if (this.updateMuteIcon) offMuteChange(this.updateMuteIcon);
    });
  }

  /**
   * Fond en dégradé avec boussole, vignettage entre le module et le HUD, et léger
   * scintillement (désactivé si `prefers-reduced-motion`) — repris de `dev-stage.js`.
   */
  buildBackdrop() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x14201d, 0x14201d, 0x070b0a, 0x070b0a, 1);
    bg.fillRect(0, 0, W, H);
    // Coin bas-gauche : dégagé de la jauge du coffre-fort (SIDEBAR_X=730) et du papier du
    // télégramme (0..740 avec son décalage, voir OFFSETS.telegram), contrairement à l'ancienne
    // position (830, 300).
    drawCompass(this.add.graphics(), 110, 470, 42, 0xc9a24a, 0.18);

    if (this.textures.exists(VIGNETTE_TEXTURE_KEY)) this.textures.remove(VIGNETTE_TEXTURE_KEY);
    const tex = this.textures.createCanvas(VIGNETTE_TEXTURE_KEY, W, H);
    const ctx = tex.getContext();
    const grd = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    tex.refresh();
    this.add.image(W / 2, H / 2, VIGNETTE_TEXTURE_KEY).setDepth(VIGNETTE_DEPTH);

    const flicker = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0).setDepth(FLICKER_DEPTH);
    if (!reducedMotion()) {
      this.tweens.add({
        targets: flicker,
        fillAlpha: 0.07,
        duration: 90,
        yoyo: true,
        repeat: -1,
        repeatDelay: 2600,
      });
    }
  }

  buildHud() {
    this.title = this.add
      .text(28, 26, '', { fontFamily: FONT_DISPLAY, fontSize: '19px', color: '#c9a24a' })
      .setDepth(HUD_DEPTH);
    // Fond sombre derrière le lieu : sans lui, peu lisible sur les modules à fond clair
    // (hologrammes, mélodie, drones, pigments). Redimensionné après chaque `setText`.
    this.placeBackdrop = this.add
      .rectangle(28, 52, 0, 18, 0x0b0f0e, 0.55)
      .setOrigin(0, 0.5)
      .setDepth(HUD_DEPTH);
    this.place = this.add
      .text(28, 52, '', { fontFamily: FONT_BODY, fontSize: '12px', color: '#8f9c94' })
      .setDepth(HUD_DEPTH);
    this.timer = this.add
      .text(W - 28, 18, '', { fontFamily: FONT_DISPLAY, fontSize: '34px', color: '#e8dcc0' })
      .setOrigin(1, 0)
      .setDepth(HUD_DEPTH);
    this.lamps = this.add.graphics().setDepth(HUD_DEPTH);

    // Coupure du son : touche M (voir audio.js) ou ce petit bouton texte, coin bas-droit.
    this.muteIcon = this.add
      .text(W - 14, H - 12, isMuted() ? 'MUET' : 'SON', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#8f9c94',
      })
      .setOrigin(1, 1)
      .setDepth(HUD_DEPTH)
      .setInteractive({ useHandCursor: true });
    this.muteIcon.on('pointerdown', () => toggleMute());
    this.updateMuteIcon = () => this.muteIcon.setText(isMuted() ? 'MUET' : 'SON');
    onMuteChange(this.updateMuteIcon);

    this.pauseOverlay = this.add
      .rectangle(W / 2, H / 2, W, H, 0x050807, 0.78)
      .setDepth(PAUSE_DEPTH)
      .setVisible(false);
    this.pauseText = this.add
      .text(W / 2, H / 2, '', {
        fontFamily: FONT_BODY,
        fontSize: '20px',
        color: '#e8dcc0',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(PAUSE_DEPTH)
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
    if (state.maxErrors > 0) {
      // Fond sombre derrière les voyants : sans lui, le trait rouge fin se voit mal sur les
      // modules à fond clair. Dessiné dans le même Graphics, donc toujours sous les cercles.
      const firstX = W - 40 - (state.maxErrors - 1) * 22;
      this.lamps
        .fillStyle(0x0b0f0e, 0.55)
        .fillRoundedRect(firstX - 14, 70 - 14, W - 40 + 14 - (firstX - 14), 28, 8);
    }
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
      this.place.setText(PLACES[MODULE_EPOCHS[module.id]] ?? '');
      this.showModule(module.id, view);
      // Télégramme et coffre n'ont pas d'époque dans leur config.json : on garde l'ambiance
      // déjà lancée plutôt que de la couper.
      setAmbientEpoch(MODULE_EPOCHS[module.id]);
    } else {
      this.title.setText('');
      this.place.setText('');
    }
    if (this.place.text) {
      this.placeBackdrop
        .setSize(this.place.width + 12, this.place.height + 6)
        .setPosition(28 - 6, 52 + this.place.height / 2);
    } else {
      this.placeBackdrop.setSize(0, 0);
    }

    const newPausedSlots = state.paused ?? [];
    const newPausedIds = new Set(newPausedSlots.map((p) => p.slot));
    // Un seul son par déconnexion : seulement pour les places nouvellement en pause, jamais
    // rejoué à chaque game:state tant qu'un joueur reste déconnecté.
    for (const id of newPausedIds) {
      if (!this.pausedSlotIds.has(id)) playDisconnect();
    }
    this.pausedSlotIds = newPausedIds;
    this.pausedSlots = newPausedSlots;

    const paused = this.pausedSlots.length > 0;
    this.pauseOverlay.setVisible(paused);
    this.pauseText.setVisible(paused);
    if (paused) this.renderPausedText();
    // Pas d'ambiance pendant une pause (joueur déconnecté) ni pendant la mélodie (il faut
    // entendre les téléphones).
    setAmbientPlaying(!paused && module?.id !== 'melody');
  }

  /**
   * Dessine (si besoin) le module `id` puis montre ses objets, cache ceux des autres.
   * @param {string} id
   * @param {any} view
   */
  showModule(id, view) {
    if (SCREENS[id]) {
      const key = `${id}:${JSON.stringify(view)}`;
      if (key !== this.drawnKey) {
        this.drawnKey = key;
        this.renderWith(id, SCREENS[id].render, view);
      }
    } else if (!this.owned.has(id)) {
      // Pas de screen.js pour ce module (ex. le coffre-fort, pas encore livré) : repère visuel.
      this.renderWith(id, () => {
        this.add
          .text(W / 2, H / 2, `${MODULE_NAMES[id] ?? id}\n— écran à venir`, {
            fontFamily: FONT_BODY,
            fontSize: '20px',
            color: '#8f9c94',
            align: 'center',
          })
          .setOrigin(0.5);
      });
    }
    for (const [moduleId, objects] of this.owned) {
      for (const obj of objects) obj.setVisible?.(moduleId === id);
    }
  }

  /**
   * Appelle `renderFn(this, view)`, range les objets qu'elle vient d'ajouter sous `id`
   * (profondeur, décalage éventuel), comme `phone/src/dev-stage.js#renderModule`.
   * @param {string} id
   * @param {(scene: this, view: any) => void} renderFn
   * @param {any} [view]
   */
  renderWith(id, renderFn, view) {
    const before = new Set(this.children.list);
    renderFn(this, view);
    const objects = this.owned.get(id) ?? new Set();
    const offset = OFFSETS[id];
    for (const obj of this.children.list) {
      if (before.has(obj)) continue;
      objects.add(obj);
      obj.setDepth?.(MODULE_DEPTH);
      if (offset) obj.setPosition?.(obj.x + offset.x, obj.y + offset.y);
    }
    this.owned.set(id, objects);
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
