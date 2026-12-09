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
 *
 * Habillage noir et or d'après les maquettes `docs/maquettes/fin-reussie.pdf` et
 * `fin-echouee.pdf` : double cadre or, boussole, titre Limelight, sous-titre Special Elite,
 * deux blocs TEMPS/ERREURS, équipe (surnom + nom de code par place), bouton REJOUER or.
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

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_TYPE = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
/** Polices à charger avant de dessiner (voir GameScene.js, même pattern). */
const FONTS_TO_LOAD = [
  '24px "Limelight"',
  '20px "Special Elite"',
  '20px "IBM Plex Sans"',
  '700 20px "IBM Plex Sans"',
];
/** Si les polices ne chargent pas (hors-ligne...), on dessine quand même après ce délai. */
const FONT_WAIT_TIMEOUT_MS = 2500;

/** Palette noir et or (docs/maquettes/fin-*.pdf). */
const COLORS = Object.freeze({
  background: '#12100c',
  gold: '#c9a24a',
  goldHex: 0xc9a24a,
  won: '#6fae97',
  lost: '#ff3e5e',
  text: '#e8dcc0',
  muted: '#8f9c94',
  boxFill: 0x1a160f,
});

/** Couleurs des places (docs/modules/README.md, « Personnages et places »). */
const SLOT_COLORS = Object.freeze({ P1: '#3EF0FF', P2: '#FFD23E', P3: '#FF3EA5', P4: '#3EFF8B' });

/** @param {string} hex ex. `'#3EF0FF'` @returns {number} ex. `0x3ef0ff` */
const toHexNumber = (hex) => parseInt(hex.replace('#', ''), 16);
/** Noms de code par place (docs/modules/README.md, « Personnages et places » ; même table
 * que modules/vault/screen.js#SLOT_NAMES — dupliquée ici volontairement : EndScene.js ne
 * doit rien importer d'un module de jeu). */
const AGENT_NAMES = Object.freeze({ P1: 'Byte', P2: 'Crochet', P3: 'Mèche', P4: 'Vigie' });

/**
 * Boussole décorative, reprise du motif de GameScene.js#drawCompass / vault/screen.js#drawFrame
 * (dupliquée ici : EndScene.js n'importe pas de ces fichiers).
 * @param {any} scene Phaser.Scene
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 */
function drawCompass(scene, cx, cy, r) {
  const g = scene.add.graphics();
  g.lineStyle(2, COLORS.goldHex, 1);
  g.strokeCircle(cx, cy, r);
  g.strokeCircle(cx, cy, r * 0.7);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const r1 = i % 2 ? r * 0.82 : r * 0.7;
    g.lineBetween(
      cx + Math.cos(a) * r1,
      cy + Math.sin(a) * r1,
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
    );
  }
  return g;
}

/**
 * Double cadre or (proportions lues sur la maquette : ~8,8 % de marge horizontale, ~6,7 %
 * verticale, second trait resserré de quelques pourcents de la largeur).
 * @param {any} scene Phaser.Scene
 * @param {number} w
 * @param {number} h
 */
function drawDoubleFrame(scene, w, h) {
  const marginX = w * 0.088;
  const marginY = h * 0.067;
  const inset = w * 0.007;
  const g = scene.add.graphics();
  g.lineStyle(2, COLORS.goldHex, 1).strokeRect(marginX, marginY, w - marginX * 2, h - marginY * 2);
  g.lineStyle(1, COLORS.goldHex, 0.5).strokeRect(
    marginX + inset,
    marginY + inset,
    w - marginX * 2 - inset * 2,
    h - marginY * 2 - inset * 2,
  );
  return g;
}

/**
 * Un bloc encadré (TEMPS ou ERREURS) : légende capitale discrète au-dessus d'une grande valeur.
 * @param {any} scene Phaser.Scene
 * @param {number} cx
 * @param {number} cy
 * @param {number} w
 * @param {number} h
 * @param {string} label
 * @param {string} value
 */
function drawStatBox(scene, cx, cy, w, h, label, value) {
  const g = scene.add.graphics();
  g.fillStyle(COLORS.boxFill, 0.9).fillRect(cx - w / 2, cy - h / 2, w, h);
  g.lineStyle(1, COLORS.goldHex, 0.45).strokeRect(cx - w / 2, cy - h / 2, w, h);
  scene.add
    .text(cx, cy - h * 0.24, label, {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: COLORS.muted,
    })
    .setOrigin(0.5)
    .setLetterSpacing?.(2);
  scene.add
    .text(cx, cy + h * 0.14, value, {
      fontFamily: FONT_DISPLAY,
      fontSize: '30px',
      color: COLORS.text,
    })
    .setOrigin(0.5);
}

export const EndScene = {
  key: END_SCENE_KEY,

  /** @param {EndSceneData} data */
  init(data) {
    /** @type {any} */ (this).endData = data;
  },

  create() {
    const scene = /** @type {any} */ (this);

    const ready = Promise.race([
      Promise.all(FONTS_TO_LOAD.map((f) => document.fonts.load(f))),
      new Promise((resolve) => setTimeout(resolve, FONT_WAIT_TIMEOUT_MS)),
    ]);
    ready.then(() => {
      if (!scene.scene.isActive()) return; // le routeur a déjà changé de scène pendant l'attente
      buildScene(scene);
    });
  },
};

/** @param {any} scene */
function buildScene(scene) {
  /** @type {EndSceneData} */
  const data = scene.endData;
  const summary = endSummary(data.over, data.maxErrors);
  const { width, height } = scene.scale;
  const cx = width / 2;

  scene.cameras.main.setBackgroundColor(COLORS.background);
  drawDoubleFrame(scene, width, height);
  drawCompass(scene, cx, height * 0.217, height * 0.065);

  const title = scene.add
    .text(cx, height * 0.345, summary.title, {
      fontFamily: FONT_DISPLAY,
      fontSize: '52px',
      color: summary.won ? COLORS.won : COLORS.lost,
    })
    .setOrigin(0.5);
  scene.tweens.add({ targets: title, scale: { from: 0.6, to: 1 }, duration: 400, ease: 'Back' });

  scene.add
    .text(cx, height * 0.453, summary.reason, {
      fontFamily: FONT_TYPE,
      fontSize: '20px',
      color: COLORS.text,
    })
    .setOrigin(0.5);

  // Deux blocs TEMPS / ERREURS : endSummary.js fournit `timeValue`/`errorsValue` (la valeur
  // seule, sans le libellé) pour ne pas avoir à reparser `time`/`errors` ici.
  const boxW = width * 0.151;
  const boxH = height * 0.127;
  const boxY = height * 0.571;
  const boxGap = width * 0.018;
  drawStatBox(scene, cx - boxW / 2 - boxGap / 2, boxY, boxW, boxH, 'TEMPS', summary.timeValue);
  drawStatBox(scene, cx + boxW / 2 + boxGap / 2, boxY, boxW, boxH, 'ERREURS', summary.errorsValue);

  // Équipe : pastille couleur de place, surnom, nom de code.
  const players = data.players ?? [];
  const playersY = height * 0.685;
  players.forEach((p, i) => {
    const slotColor = SLOT_COLORS[p.slot] ?? COLORS.muted;
    const x = cx + (i - (players.length - 1) / 2) * (width * 0.167);
    const row = scene.add.container(x, playersY).setAlpha(p.connected ? 1 : 0.4);
    row.add(scene.add.circle(-52, 0, 5, toHexNumber(slotColor)));
    const nickname = scene.add
      .text(-38, 0, p.nickname, { fontFamily: FONT_BODY, fontSize: '16px', color: COLORS.text })
      .setOrigin(0, 0.5);
    row.add(nickname);
    row.add(
      scene.add
        .text(-38 + nickname.width + 8, 0, AGENT_NAMES[p.slot] ?? '', {
          fontFamily: FONT_BODY,
          fontSize: '13px',
          color: slotColor,
        })
        .setOrigin(0, 0.5),
    );
  });

  // Bouton « Rejouer »
  const buttonY = height * 0.783;
  const buttonW = width * 0.172;
  const buttonH = height * 0.071;
  const button = scene.add
    .rectangle(cx, buttonY, buttonW, buttonH, COLORS.goldHex)
    .setInteractive({ useHandCursor: true });
  const label = scene.add
    .text(cx, buttonY, 'REJOUER', {
      fontFamily: FONT_BODY,
      fontSize: '22px',
      fontStyle: 'bold',
      color: COLORS.background,
    })
    .setOrigin(0.5)
    .setLetterSpacing?.(1);
  let sent = false;
  button.on('pointerdown', () => {
    if (sent || !data.socket) return;
    sent = true; // évite les doubles clics : le serveur relance une seule fois
    label.setText('…');
    button.setAlpha(0.6);
    data.socket.emit(EVENTS.GAME_RESTART, {});
  });
}
