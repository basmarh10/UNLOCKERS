// @ts-check
/**
 * Scène Lobby de l'écran commun (Basma, tâche Notion #14) : code de salle, QR code,
 * adresse à taper, joueurs connectés (P1 à P4) et bouton « Lancer ».
 *
 * Remplace `LobbyPlaceholder.js` de Sara, avec la même clé `LOBBY_SCENE_KEY`. Écrite sous forme
 * d'objet de configuration de scène Phaser 3, comme `EndScene.js` (testable sans Phaser).
 *
 * Le routeur (`sceneRouter.js`) la démarre au premier `lobby:update` avec
 * `{ players, canStart, socket, room }`. Ensuite, elle écoute elle-même les `lobby:update`
 * suivants sur le socket partagé. « Lancer » joue le briefing puis envoie `game:start`.
 */
import { EVENTS } from '@unlockers/shared';
import { consumeBriefing, playBriefing, resetNarration } from '../narrator.js';
import { lobbySlots, lobbyStatus, shortAddress } from './lobbySummary.js';

export const LOBBY_SCENE_KEY = 'LobbyScene';

/**
 * Données passées à `scene.start(LOBBY_SCENE_KEY, data)`.
 * @typedef {object} LobbySceneData
 * @property {import('@unlockers/shared/types.js').PublicPlayer[]} players
 * @property {boolean} canStart
 * @property {import('socket.io-client').Socket} socket connexion Socket.IO de l'écran
 * @property {import('../room.js').ScreenRoom} [room] salle suivie par l'écran
 */

const W = 960;
const H = 540;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_TYPE = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const FONT_NAMES = ['Limelight', 'Special Elite', 'IBM Plex Sans'];
const FONT_WAIT_TIMEOUT_MS = 2500;

/** Palette de la scène Jeu (ambiance 1941). */
const COLORS = Object.freeze({
  gold: '#c9a24a',
  goldHex: 0xc9a24a,
  paper: '#e8dcc0',
  paperHex: 0xe8dcc0,
  muted: '#8f9c94',
  ink: '#0f1716',
  card: 0x14201d,
  red: '#e0624f',
});

/** Couleurs des places (docs/modules/README.md, « Personnages et places »), comme la scène Fin. */
const SLOT_COLORS = Object.freeze({ P1: '#3EF0FF', P2: '#FFD23E', P3: '#FF3EA5', P4: '#3EFF8B' });

const QR_SIZE = 170;
/** Cartouche « adresse + code » sous le QR, et taille prévue de l'adresse (px). */
const JOIN_PLATE_WIDTH = 420;
const ADDRESS_FONT_SIZE = 26;

/** Attend les polices (2,5 s max) : un texte Phaser dessiné trop tôt garde la police de secours. */
function fontsReady() {
  const fonts = globalThis.document?.fonts;
  if (!fonts) return Promise.resolve();
  const loads = Promise.all(FONT_NAMES.map((name) => fonts.load(`20px "${name}"`))).catch(() => {});
  return Promise.race([loads, new Promise((r) => setTimeout(r, FONT_WAIT_TIMEOUT_MS))]);
}

export const LobbyScene = {
  key: LOBBY_SCENE_KEY,

  /** @param {LobbySceneData} data */
  init(data) {
    const scene = /** @type {any} */ (this);
    scene.lobbyData = data;
    scene.lobby = { players: data.players ?? [], canStart: Boolean(data.canStart) };
    scene.startRequested = false;
    scene.briefing = false;
  },

  create() {
    const scene = /** @type {any} */ (this);
    /** @type {LobbySceneData} */
    const data = scene.lobbyData;
    scene.cameras.main.setBackgroundColor(COLORS.ink);

    // Écoute directe du socket : une fonction nommée pour pouvoir la retirer à l'arrêt.
    const onLobby = (/** @type {any} */ payload) => {
      scene.lobby = payload;
      scene.refreshLobby?.();
    };
    const onError = () => {
      if (!scene.startRequested || scene.briefing) return;
      // Lancement refusé (ex. un joueur vient de partir) : on réactive le bouton.
      consumeBriefing();
      scene.startRequested = false;
      scene.refreshLobby?.();
    };
    data.socket.on(EVENTS.LOBBY_UPDATE, onLobby);
    data.socket.on(EVENTS.ERROR, onError);
    scene.events.once('shutdown', () => {
      if (scene.briefing) resetNarration();
      data.socket.off(EVENTS.LOBBY_UPDATE, onLobby);
      data.socket.off(EVENTS.ERROR, onError);
      scene.refreshLobby = null;
    });

    fontsReady().then(() => {
      if (!scene.sys.isActive()) return; // la scène a été quittée pendant l'attente
      drawLobby(scene, data);
    });
  },
};

/**
 * Dessine le décor, la colonne « rejoindre » et la colonne « équipe ».
 * @param {any} scene
 * @param {LobbySceneData} data
 */
function drawLobby(scene, data) {
  const room = data.room;

  // Décor : dégradé sombre et filet doré, comme la scène Jeu
  const bg = scene.add.graphics();
  bg.fillGradientStyle(0x14201d, 0x14201d, 0x070b0a, 0x070b0a, 1);
  bg.fillRect(0, 0, W, H);
  bg.lineStyle(1, COLORS.goldHex, 0.35).strokeRect(16, 16, W - 32, H - 32);

  scene.add
    .text(W / 2, 46, 'UNLOCKERS', {
      fontFamily: FONT_DISPLAY,
      fontSize: '40px',
      color: COLORS.gold,
    })
    .setOrigin(0.5);
  scene.add
    .text(W / 2, 84, 'Rejoignez la mission avec votre téléphone', {
      fontFamily: FONT_BODY,
      fontSize: '15px',
      color: COLORS.muted,
    })
    .setOrigin(0.5);

  // ── Colonne gauche : QR, adresse, code ───────────────────────────────────
  // Retour de la partie test : projetée en salle, l'adresse en 15px ne se lisait pas du fond.
  // J'ai réduit un peu le QR (il se scanne de près de toute façon) pour donner la place à un
  // cartouche « adresse + code » lisible de loin.
  const leftX = 250;
  const qrY = 210;
  scene.add
    .rectangle(leftX, qrY, QR_SIZE + 24, QR_SIZE + 24, COLORS.paperHex)
    .setStrokeStyle(2, COLORS.goldHex);
  if (room) loadQr(scene, room.code, leftX, qrY);

  const plateTop = qrY + QR_SIZE / 2 + 22;
  scene.add
    .rectangle(leftX, plateTop + 90, JOIN_PLATE_WIDTH, 180, COLORS.card)
    .setStrokeStyle(1, COLORS.goldHex, 0.5);
  scene.add
    .text(leftX, plateTop + 16, 'OU TAPEZ L’ADRESSE', {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: COLORS.muted,
    })
    .setOrigin(0.5)
    .setLetterSpacing?.(2);
  const address = scene.add
    .text(leftX, plateTop + 44, room ? shortAddress(room.joinUrl) : '', {
      fontFamily: FONT_BODY,
      fontSize: `${ADDRESS_FONT_SIZE}px`,
      fontStyle: 'bold',
      color: COLORS.paper,
    })
    .setOrigin(0.5);
  // Attention : sur Render l'adresse est bien plus longue qu'en local
  // (« unlockers-xxxx.onrender.com/play ») : je réduis la police plutôt que de déborder.
  const maxAddressWidth = JOIN_PLATE_WIDTH - 24;
  if (address.width > maxAddressWidth) {
    address.setFontSize(Math.floor((ADDRESS_FONT_SIZE * maxAddressWidth) / address.width));
  }
  scene.add
    .text(leftX, plateTop + 78, 'PUIS LE CODE', {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: COLORS.muted,
    })
    .setOrigin(0.5)
    .setLetterSpacing?.(2);
  scene.add
    .text(leftX, plateTop + 128, room?.code ?? '····', {
      fontFamily: FONT_TYPE,
      fontSize: '64px',
      color: COLORS.gold,
    })
    .setOrigin(0.5)
    .setLetterSpacing?.(14);

  // ── Colonne droite : équipe, état, bouton ────────────────────────────────
  const rightX = 680;
  const countText = scene.add
    .text(rightX, 128, '', { fontFamily: FONT_DISPLAY, fontSize: '20px', color: COLORS.paper })
    .setOrigin(0.5);

  const cards = lobbySlots([]).map((_, i) => {
    const y = 180 + i * 62;
    const box = scene.add
      .rectangle(rightX, y, 360, 50, COLORS.card)
      .setStrokeStyle(1, COLORS.goldHex, 0.4);
    const slot = scene.add
      .text(rightX - 160, y, '', { fontFamily: FONT_TYPE, fontSize: '22px' })
      .setOrigin(0, 0.5);
    const name = scene.add
      .text(rightX - 100, y, '', { fontFamily: FONT_BODY, fontSize: '19px' })
      .setOrigin(0, 0.5);
    const state = scene.add
      .text(rightX + 160, y, '', { fontFamily: FONT_BODY, fontSize: '12px', color: COLORS.muted })
      .setOrigin(1, 0.5);
    return { box, slot, name, state };
  });

  const message = scene.add
    .text(rightX, 420, '', {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: COLORS.muted,
      align: 'center',
      wordWrap: { width: 380 },
    })
    .setOrigin(0.5);

  const button = scene.add
    .rectangle(rightX, 474, 300, 54, COLORS.goldHex)
    .setInteractive({ useHandCursor: true });
  const label = scene.add
    .text(rightX, 474, 'LANCER LA MISSION', {
      fontFamily: FONT_DISPLAY,
      fontSize: '20px',
      color: COLORS.ink,
    })
    .setOrigin(0.5);

  button.on('pointerdown', () => {
    if (!scene.lobby.canStart || scene.startRequested) return;
    scene.startRequested = true;
    scene.briefing = true;
    scene.refreshLobby();
    playBriefing(scene.lobby.players, () => {
      scene.briefing = false;
      scene.refreshLobby();
      data.socket.emit(EVENTS.GAME_START, {});
    });
  });

  scene.refreshLobby = () => {
    const status = lobbyStatus(scene.lobby);
    countText.setText(`Agents ${status.count}`);
    lobbySlots(scene.lobby.players).forEach((s, i) => {
      const card = cards[i];
      const color = SLOT_COLORS[s.slot] ?? COLORS.paper;
      card.slot.setText(s.slot).setColor(s.nickname ? color : COLORS.muted);
      if (!s.nickname) {
        card.name.setText('en attente…').setColor(COLORS.muted).setAlpha(0.6);
        card.state.setText('');
        card.box.setStrokeStyle(1, COLORS.goldHex, 0.25);
      } else {
        card.name
          .setText(s.nickname)
          .setColor(COLORS.paper)
          .setAlpha(s.connected ? 1 : 0.45);
        card.state.setText(s.connected ? 'connecté' : 'déconnecté');
        card.state.setColor(s.connected ? COLORS.muted : COLORS.red);
        card.box.setStrokeStyle(2, Number.parseInt(color.slice(1), 16), s.connected ? 0.8 : 0.3);
      }
    });
    message.setText(scene.briefing ? 'Entrée : commencer la mission' : status.message);

    const enabled = status.canStart && !scene.startRequested;
    button.setAlpha(enabled ? 1 : 0.35);
    const pendingLabel = scene.briefing ? 'BRIEFING…' : 'LANCEMENT…';
    label.setText(scene.startRequested ? pendingLabel : 'LANCER LA MISSION');
  };
  scene.refreshLobby();
}

/**
 * Charge le QR code SVG servi par l'API (`GET /api/games/:code/qr`) et l'affiche.
 * Une texture par code : un retour au lobby réutilise celle déjà chargée.
 * @param {any} scene
 * @param {string} code
 * @param {number} x
 * @param {number} y
 */
function loadQr(scene, code, x, y) {
  const key = `qr-${code}`;
  const show = () => {
    if (scene.sys.isActive() && scene.textures.exists(key))
      scene.add.image(x, y, key).setDisplaySize(QR_SIZE, QR_SIZE);
  };
  if (scene.textures.exists(key)) return show();
  scene.load.svg(key, `/api/games/${encodeURIComponent(code)}/qr`, {
    width: QR_SIZE * 2,
    height: QR_SIZE * 2,
  });
  scene.load.once('complete', show);
  scene.load.once('loaderror', () => {
    scene.add
      .text(x, y, 'QR indisponible :\ntapez l’adresse', {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: COLORS.ink,
        align: 'center',
      })
      .setOrigin(0.5);
  });
  scene.load.start();
}
