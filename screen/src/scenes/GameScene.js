// @ts-check
import Phaser from 'phaser';
import { EVENTS, GAME_STATUS, MODULE_STATUS } from '@unlockers/shared';
import { themeFor } from '../epochTheme.js';
import { playEndSequence } from './endSequence.js';
import {
  playError,
  playSolved,
  playTick,
  playDisconnect,
  setAmbientEpoch,
  setAmbientPlaying,
  setAmbientTension,
  stopAmbient,
  isMuted,
  toggleMute,
  onMuteChange,
  offMuteChange,
} from '../audio.js';
import {
  onStoryNarration,
  playNarrationAlert,
  queueNarration,
  resetNarration,
  setCallContext,
  setNarrationPaused,
} from '../narrator.js';

/** Clé stable : cette scène restera la nôtre (les énigmes viendront la remplir, pas la remplacer). */
export const GAME_SCENE_KEY = 'GameScene';

const W = 960;
const H = 540;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_TYPE = "'Special Elite', 'Courier New', monospace";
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

/** Rouge échec de la maquette noir et or (docs/maquettes/*.pdf) : chrono en alerte, ronds
 * d'erreur, « SIGNAL PERDU ». */
const COLOR_ALERT = '#ff3e5e';
const COLOR_ALERT_HEX = 0xff3e5e;
/** Couleurs des places (docs/modules/README.md, « Personnages et places »). */
const SLOT_COLORS = { P1: '#3EF0FF', P2: '#FFD23E', P3: '#FF3EA5', P4: '#3EFF8B' };
/** Noms de code par place (docs/modules/README.md). */
const AGENT_NAMES = { P1: 'Byte', P2: 'Crochet', P3: 'Mèche', P4: 'Vigie' };

/** Nom et époque de chaque module, lus dans ses `config.json` (comme `phone/src/modules.js`). */
/** @type {Record<string, { default: { id: string, name: string, epoch?: string } }>} */
const configFiles = import.meta.glob('../../../modules/*/config.json', { eager: true });
const moduleIdOf = (/** @type {string} */ path) => path.split('/').at(-2) ?? path;
/** @type {Record<string, string>} */
const MODULE_NAMES = {};
/** @type {Record<string, string>} */
const MODULE_EPOCHS = {};
/** Énigmes finales (`isFinal`), jouées sur la musique de tension. */
const FINAL_MODULES = new Set();
for (const [path, mod] of Object.entries(configFiles)) {
  MODULE_NAMES[moduleIdOf(path)] = mod.default?.name ?? moduleIdOf(path);
  if (mod.default?.epoch) MODULE_EPOCHS[moduleIdOf(path)] = mod.default.epoch;
  if (/** @type {any} */ (mod.default)?.isFinal) FINAL_MODULES.add(moduleIdOf(path));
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

/** @param {string} hex ex. `'#3EF0FF'` @returns {number} ex. `0x3ef0ff` */
const toHexNumber = (hex) => parseInt(hex.replace('#', ''), 16);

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
 * Double cadre or du panneau de pause (mêmes proportions que EndScene.js#drawDoubleFrame,
 * pour un habillage cohérent).
 * @param {Phaser.GameObjects.Graphics} g
 * @param {number} cx
 * @param {number} cy
 * @param {number} w
 * @param {number} h
 */
function drawDoubleFrame(g, cx, cy, w, h) {
  const inset = w * 0.012;
  g.lineStyle(2, 0xc9a24a, 1).strokeRect(cx - w / 2, cy - h / 2, w, h);
  g.lineStyle(1, 0xc9a24a, 0.5).strokeRect(
    cx - w / 2 + inset,
    cy - h / 2 + inset,
    w - inset * 2,
    h - inset * 2,
  );
}

/** @typedef {import('@unlockers/shared/types.js').GameStatePayload} GameState */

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

  /** @param {{ state: GameState, socket: import('socket.io-client').Socket }} data */
  init(data) {
    this.socket = data.socket;
    this.pendingState = data.state;
    this.pausedSlots = /** @type {{ slot: string, resumeDeadline: number }[]} */ ([]);
    this.pausedRowsContainer = undefined;
    /** @type {import('@unlockers/shared/types.js').PublicPlayer[]} pour retrouver un surnom en pause */
    this.players = [];
    /** @type {Set<string>} slots déjà en pause : pour ne jouer le son de déconnexion qu'une fois */
    this.pausedSlotIds = new Set();
    /** @type {number | null} dernière seconde où le tic-tac a joué, pour ne jamais le doubler */
    this.lastTickedSecond = null;
    this.hudReady = false;
    this.theme = undefined;
    // Repart de zéro à chaque lancement de la scène (ex. « Rejouer ») : les objets d'un
    // module affichés lors d'une partie précédente sont déjà détruits par Phaser au
    // shutdown, mais les références qu'on en gardait ici doivent l'être aussi.
    /** @type {Map<string, Set<any>>} */
    this.owned = new Map();
    this.drawnKey = '';
    this.endSequencePlayed = false;
    resetNarration();
    setCallContext([], null);
    /** @type {string | null} Dernière énigme active, conservée pendant la révélation. */
    this.narrationFocus = null;
    /** @type {string | undefined} */
    this.narrationEpoch = undefined;
    /** @type {Map<string, number>} */
    this.narrationErrors = new Map();
    /** @type {Set<string>} */
    this.narrationWarnings = new Set();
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

    /** @param {GameState} state */
    this.onGameState = (state) => {
      this.pendingState = state;
      this.updateNarration(state);
      if (this.hudReady) this.applyState(state);
    };
    /** @param {{ timeLeft: number }} tick */
    this.onGameTick = ({ timeLeft }) => {
      if (this.pendingState) this.pendingState = { ...this.pendingState, timeLeft };
      if (this.hudReady) this.applyTick(timeLeft);
      this.checkNarrationTime(timeLeft);
      this.updateTension(timeLeft);
      // Le tic-tac ne vient que d'ici (jamais de applyState) : un seul son par seconde, et
      // aucun pendant une pause (chrono gelé côté serveur).
      const second = Math.floor(timeLeft);
      if (
        !this.pendingState?.manualPause &&
        this.pausedSlots.length === 0 &&
        second <= 30 &&
        second !== this.lastTickedSecond
      ) {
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
        // Le résultat identifie l'énigme de l'erreur, même si le total d'équipe lui survit.
        if (!this.endSequencePlayed && payload.moduleId === this.pendingState?.focusedModuleId) {
          const errors = (this.narrationErrors.get(payload.moduleId) ?? 0) + 1;
          this.narrationErrors.set(payload.moduleId, errors);
          if (errors === 1) playNarrationAlert('erreur');
          if (errors === 2) playNarrationAlert('derniere-chance');
        }
      } else if (payload.result === 'solved') {
        this.cameras.main.flash(300, 111, 174, 151);
        // Le module final déclenche directement le son de victoire.
        if (payload.moduleId !== 'override') playSolved();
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
      resetNarration();
      playEndSequence(this, over);
      queueNarration(over.result === 'won' ? 'victoire' : 'defaite');
    };
    this.socket.on(EVENTS.GAME_STATE, this.onGameState);
    this.socket.on(EVENTS.GAME_TICK, this.onGameTick);
    this.socket.on(EVENTS.MODULE_RESULT, this.onModuleResult);
    this.socket.on(EVENTS.GAME_OVER, this.onGameOver);
    const onPauseKey = (/** @type {KeyboardEvent} */ event) => {
      if (!event.repeat) this.togglePause();
    };
    this.input.keyboard?.on('keydown-P', onPauseKey);
    // Démo : Ctrl + Maj + V valide l'énigme affichée (aucun bouton visible).
    const onSkipKey = (/** @type {KeyboardEvent} */ event) => {
      if (event.ctrlKey && event.shiftKey && !event.repeat) this.socket.emit(EVENTS.GAME_SKIP, {});
    };
    this.input.keyboard?.on('keydown-V', onSkipKey);
    let narrating = false;
    const reportNarration = (/** @type {boolean} */ active) => {
      narrating = active;
      if (!this.endSequencePlayed && this.pendingState?.status === GAME_STATUS.PLAYING)
        this.socket.emit(EVENTS.GAME_NARRATION, { active });
    };
    const unsubscribe = onStoryNarration(reportNarration);
    this.updateNarration(this.pendingState);
    // Après rechargement, le navigateur peut bloquer la reprise audio.
    if (this.pendingState?.narrating && !narrating) reportNarration(false);

    this.events.once('shutdown', () => {
      this.socket.off(EVENTS.GAME_STATE, this.onGameState);
      this.socket.off(EVENTS.GAME_TICK, this.onGameTick);
      this.socket.off(EVENTS.MODULE_RESULT, this.onModuleResult);
      this.socket.off(EVENTS.GAME_OVER, this.onGameOver);
      this.input.keyboard?.off('keydown-P', onPauseKey);
      this.input.keyboard?.off('keydown-V', onSkipKey);
      stopAmbient();
      // La réplique de fin continue sur la scène suivante jusqu'à sa fin ou jusqu'à Rejouer.
      if (!this.endSequencePlayed) resetNarration();
      unsubscribe();
      if (this.updateMuteIcon) offMuteChange(this.updateMuteIcon);
    });
  }

  togglePause() {
    const state = this.pendingState;
    if (this.endSequencePlayed || state?.status !== GAME_STATUS.PLAYING) return;
    this.socket.emit(state.manualPause ? EVENTS.GAME_RESUME : EVENTS.GAME_PAUSE, {});
  }

  /** @param {GameState} state */
  updateNarration(state) {
    if (this.endSequencePlayed || state?.status !== GAME_STATUS.PLAYING) return;
    setNarrationPaused(Boolean(state.manualPause || state.paused?.length));
    setCallContext(state.players ?? [], MODULE_EPOCHS[state.focusedModuleId ?? '']);

    const active = state.modules.find(
      (m) => m.id === state.focusedModuleId && m.status === MODULE_STATUS.ACTIVE,
    );
    const previous = this.narrationFocus;
    if (active && active.id !== previous) {
      this.narrationFocus = active.id;
      const solved = state.modules.filter((m) => m.status === MODULE_STATUS.SOLVED);
      // Un changement d'onglet entre deux modules actifs ne fait pas avancer l'histoire.
      if (!previous || solved.some((m) => m.id === previous)) {
        const keys = [];
        if (!previous && solved.length === 0 && state.errors === 0) keys.push('agence');
        if (previous) keys.push(`apres-${previous}`);
        // Le Cartographe démasqué est toujours un homme (modules/holograms/server.js).
        if (previous === 'holograms') keys.push('directeur-h');
        const epoch = MODULE_EPOCHS[active.id];
        if (epoch && epoch !== this.narrationEpoch) {
          this.narrationEpoch = epoch;
          keys.push(`epoque-${epoch}`);
        }
        queueNarration(...keys, active.id);
      }
    }
    this.checkNarrationTime(state.timeLeft);
  }

  /** @param {number} timeLeft */
  checkNarrationTime(timeLeft) {
    const state = this.pendingState;
    const id = state?.focusedModuleId;
    if (
      this.endSequencePlayed ||
      !id ||
      state.manualPause ||
      state.paused?.length ||
      timeLeft <= 0 ||
      timeLeft >= 30 ||
      this.narrationWarnings.has(id) ||
      !state.modules.some((m) => m.id === id && m.status === MODULE_STATUS.ACTIVE)
    )
      return;
    this.narrationWarnings.add(id);
    playNarrationAlert('trente-secondes');
  }

  /**
   * Fond en dégradé avec boussole, vignettage entre le module et le HUD, et léger
   * scintillement (désactivé si `prefers-reduced-motion`).
   */
  buildBackdrop() {
    this.backdrop = this.add.graphics();
    this.applyTheme();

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

  /** @param {string} [epoch] */
  applyTheme(epoch) {
    const theme = themeFor(epoch);
    if (theme === this.theme) return;
    this.theme = theme;
    const [top, bottom] = theme.bg;
    this.backdrop.clear().fillStyle(bottom).fillGradientStyle(top, top, bottom, bottom, 1);
    this.backdrop.fillRect(0, 0, W, H);
    drawCompass(this.backdrop, 110, 470, 42, theme.accent, 0.18);
    if (this.hudReady) this.title.setColor(theme.accentCss);
  }

  buildHud() {
    this.title = this.add
      .text(28, 26, '', { fontFamily: FONT_DISPLAY, fontSize: '19px', color: this.theme.accentCss })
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
    this.narrationLabel = this.add
      .text(W - 28, 88, 'KLEÏS PARLE · CHRONO GELÉ', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#e8dcc0',
        backgroundColor: '#0b0f0e',
      })
      .setOrigin(1, 0)
      .setDepth(HUD_DEPTH);

    // Coupure du son : touche M (voir audio.js) ou ce petit bouton texte, coin bas-droit.
    this.muteIcon = this.add
      .text(W - 14, H - 12, isMuted() ? 'MUET' : 'SON', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#8f9c94',
      })
      .setOrigin(1, 1)
      .setDepth(PAUSE_DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    this.muteIcon.on('pointerdown', () => toggleMute());
    this.updateMuteIcon = () => this.muteIcon.setText(isMuted() ? 'MUET' : 'SON');
    onMuteChange(this.updateMuteIcon);

    this.pauseButton = this.add
      .text(W - 62, H - 12, 'PAUSE', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#e8dcc0',
      })
      .setOrigin(1, 1)
      .setDepth(PAUSE_DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    this.pauseButton.on('pointerdown', () => this.togglePause());

    this.pauseOverlay = this.add
      .rectangle(W / 2, H / 2, W, H, 0x050807, 0.78)
      .setDepth(PAUSE_DEPTH)
      .setVisible(false);

    // Panneau de pause (docs/maquettes/jeu-pause.pdf) : cadre + boussole statiques (même motif
    // que EndScene.js) ; les lignes par joueur sont reconstruites dans rebuildPausedPanel()
    // (le nombre de joueurs en pause varie), le compte à rebours rafraîchi chaque seconde par
    // le timer ci-dessous (pas de `game:tick` pendant une pause, le serveur gèle le chrono).
    this.pausePanel = this.add.container(0, 0).setDepth(PAUSE_DEPTH).setVisible(false);
    const frameG = this.add.graphics();
    drawDoubleFrame(frameG, W / 2, H / 2, W * 0.602, H * 0.692);
    drawCompass(frameG, W / 2, H * 0.256, H * 0.065, 0xc9a24a, 1);
    this.pausePanel.add(frameG);
    this.pauseTitle = this.add
      .text(W / 2, H * 0.366, 'OPÉRATION EN PAUSE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '28px',
        color: '#c9a24a',
      })
      .setOrigin(0.5);
    this.pauseSignal = this.add
      .text(W / 2, H * 0.421, 'SIGNAL PERDU', {
        fontFamily: FONT_TYPE,
        fontSize: '16px',
        color: COLOR_ALERT,
      })
      .setOrigin(0.5);
    this.pausePanel.add([this.pauseTitle, this.pauseSignal]);
    /** @type {{ resumeDeadline: number, text: Phaser.GameObjects.Text }[]} */
    this.pausedCountdowns = [];

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.pausedSlots.length > 0) this.updatePausedCountdowns();
      },
    });
  }

  /**
   * Reconstruit les lignes variables du panneau de pause (une par joueur déconnecté : pastille,
   * surnom, nom de code, phrase, bloc REPRISE DANS) et la phrase finale qui les suit. Appelé
   * seulement quand la composition des joueurs en pause change (voir applyState), pas à
   * chaque `game:state` : sinon le compte à rebours clignoterait pour rien.
   */
  rebuildPausedPanel() {
    this.pausedRowsContainer?.destroy();
    this.pausedCountdowns = [];
    const container = this.add.container(0, 0);
    const groupHeight = H * 0.218;
    const startY = H * 0.492;
    const boxW = W * 0.141;
    const boxH = H * 0.09;

    this.pausedSlots.forEach((p, i) => {
      const y = startY + i * groupHeight;
      const slotColor = SLOT_COLORS[p.slot] ?? '#8f9c94';
      const nickname = this.players.find((pl) => pl.slot === p.slot)?.nickname ?? p.slot;

      container.add(this.add.circle(W / 2 - 70, y, 6, toHexNumber(slotColor)));
      const nameText = this.add
        .text(W / 2 - 56, y, nickname, {
          fontFamily: FONT_BODY,
          fontSize: '18px',
          color: '#e8dcc0',
        })
        .setOrigin(0, 0.5);
      container.add(nameText);
      container.add(
        this.add
          .text(
            W / 2 - 56 + nameText.width + 10,
            y,
            `${p.slot} · ${(AGENT_NAMES[p.slot] ?? '').toUpperCase()}`,
            {
              fontFamily: FONT_BODY,
              fontSize: '14px',
              color: slotColor,
            },
          )
          .setOrigin(0, 0.5),
      );

      container.add(
        this.add
          .text(
            W / 2,
            y + H * 0.064,
            "Son téléphone se reconnecte tout seul s'il revient à temps.",
            {
              fontFamily: FONT_BODY,
              fontSize: '14px',
              color: '#8f9c94',
            },
          )
          .setOrigin(0.5),
      );

      const boxY = y + H * 0.174;
      const boxG = this.add.graphics();
      boxG.fillStyle(0x1a160f, 0.9).fillRect(W / 2 - boxW / 2, boxY - boxH / 2, boxW, boxH);
      boxG.lineStyle(1, 0xc9a24a, 0.45).strokeRect(W / 2 - boxW / 2, boxY - boxH / 2, boxW, boxH);
      container.add(boxG);
      container.add(
        this.add
          .text(W / 2, boxY - boxH * 0.24, 'REPRISE DANS', {
            fontFamily: FONT_BODY,
            fontSize: '11px',
            color: '#8f9c94',
          })
          .setOrigin(0.5),
      );
      const countdownText = this.add
        .text(W / 2, boxY + boxH * 0.14, '', {
          fontFamily: FONT_DISPLAY,
          fontSize: '22px',
          color: '#e8dcc0',
        })
        .setOrigin(0.5);
      container.add(countdownText);
      this.pausedCountdowns.push({ resumeDeadline: p.resumeDeadline, text: countdownText });
    });

    const lastBoxBottom =
      startY + (this.pausedSlots.length - 1) * groupHeight + H * 0.174 + boxH / 2;
    container.add(
      this.add
        .text(
          W / 2,
          lastBoxBottom + H * 0.045,
          'Sans retour, la partie reprend et ses informations sont redistribuées.',
          {
            fontFamily: FONT_BODY,
            fontSize: '13px',
            color: '#8f9c94',
            align: 'center',
            wordWrap: { width: W * 0.52 },
          },
        )
        .setOrigin(0.5),
    );

    this.pausePanel.add(container);
    this.pausedRowsContainer = container;
    this.updatePausedCountdowns();
  }

  /** Recalculé chaque seconde (pas de `game:tick` pendant une pause, le serveur gèle le chrono). */
  updatePausedCountdowns() {
    for (const { resumeDeadline, text } of this.pausedCountdowns) {
      text.setText(formatTime(Math.max(0, (resumeDeadline - Date.now()) / 1000)));
    }
  }

  /** @param {GameState} state */
  applyState(state) {
    if (!state) return;
    this.applyTick(state.timeLeft);
    this.narrationLabel.setVisible(Boolean(state.narrating));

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
      this.lamps.lineStyle(2, COLOR_ALERT_HEX, 1).strokeCircle(x, 70, 7);
      if (i < state.errors) this.lamps.fillStyle(COLOR_ALERT_HEX, 1).fillCircle(x, 70, 7);
    }

    const module =
      state.modules.find((m) => m.id === state.focusedModuleId) ?? state.modules.at(-1);
    this.applyTheme(module && MODULE_EPOCHS[module.id]);
    if (module) {
      const view = /** @type {any} */ (module.view);
      const genericName = MODULE_NAMES[module.id] ?? view?.name ?? module.id;
      this.title.setText(MODULE_TITLES[module.id] ?? genericName.toUpperCase());
      this.place.setText(PLACES[MODULE_EPOCHS[module.id]] ?? '');
      this.showModule(module.id, view);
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

    this.players = state.players ?? [];

    const newPausedSlots = state.paused ?? [];
    const newPausedIds = new Set(newPausedSlots.map((p) => p.slot));
    // Un seul son par déconnexion : seulement pour les places nouvellement en pause, jamais
    // rejoué à chaque game:state tant qu'un joueur reste déconnecté.
    for (const id of newPausedIds) {
      if (!this.pausedSlotIds.has(id)) playDisconnect();
    }
    // Le panneau n'est reconstruit que si la composition change (pas à chaque game:state, qui
    // arrive aussi pour des raisons sans rapport avec la pause) : sinon le compte à rebours
    // clignoterait à chaque mise à jour.
    const pausedChanged = JSON.stringify(this.pausedSlots) !== JSON.stringify(newPausedSlots);
    this.pausedSlotIds = newPausedIds;
    this.pausedSlots = newPausedSlots;

    const manualPause = Boolean(state.manualPause);
    const waitingForPlayers = this.pausedSlots.length > 0;
    const paused = manualPause || waitingForPlayers;
    this.pauseButton.setText(manualPause ? 'REPRENDRE' : 'PAUSE');
    this.pauseOverlay.setVisible(paused);
    this.pausePanel.setVisible(paused);
    this.pauseTitle
      .setText(manualPause ? 'Partie en pause' : 'OPÉRATION EN PAUSE')
      .setY(H * (manualPause ? 0.5 : 0.366));
    this.pauseSignal.setVisible(!manualPause);
    if (waitingForPlayers && pausedChanged) this.rebuildPausedPanel();
    this.pausedRowsContainer?.setVisible(!manualPause && waitingForPlayers);
    if (!this.endSequencePlayed) {
      // Le module final garde l'ambiance précédente.
      // On coupe l'ambiance pendant une pause ou pendant la mélodie.
      if (module) setAmbientEpoch(MODULE_EPOCHS[module.id]);
      setAmbientPlaying(!paused && module?.id !== 'melody');
      this.finalActive = Boolean(module && FINAL_MODULES.has(module.id));
      this.updateTension(state.timeLeft);
    }
  }

  /**
   * Musique de tension pendant la dernière minute du chrono et pendant l'énigme finale.
   * @param {number} timeLeft
   */
  updateTension(timeLeft) {
    if (this.endSequencePlayed) return;
    setAmbientTension(Boolean(this.finalActive) || (timeLeft > 0 && timeLeft <= 60));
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
      // Affiche un repère quand le module n'a pas de rendu écran.
      this.renderWith(id, () => {
        this.add
          .text(W / 2, H / 2, `${MODULE_NAMES[id] ?? id}\nÉcran à venir`, {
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
   * Range les objets ajoutés par `renderFn(this, view)` sous l'id du module.
   * @param {string} id
   * @param {(scene: this, view: any) => void} renderFn
   * @param {any} [view]
   */
  renderWith(id, renderFn, view) {
    const before = new Set(this.children.list);
    renderFn(this, view);
    const objects = this.owned.get(id) ?? new Set();
    for (const obj of this.children.list) {
      if (before.has(obj)) continue;
      objects.add(obj);
      obj.setDepth?.(MODULE_DEPTH);
    }
    this.owned.set(id, objects);
  }

  /** @param {number} timeLeft */
  applyTick(timeLeft) {
    this.timer.setText(formatTime(timeLeft));
    this.timer.setColor(timeLeft <= 30 ? COLOR_ALERT : '#e8dcc0');
  }
}
