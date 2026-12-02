/* global Phaser */
// @ts-check
/**
 * Scène Phaser de l'ÉCRAN DE TEST (dev uniquement).
 *
 * Mini-coquille provisoire : chrono, voyants d'erreur, ambiance et fin de partie, puis
 * appel de `render(scene, view)` / `onResult(scene, result)` de chaque module, exactement
 * comme le fera la vraie coquille de Sara dans screen/. À supprimer quand elle sera livrée.
 * Phaser est chargé par dev.html depuis un CDN (aucune dépendance ajoutée au projet).
 */
import pharmacyScreen from '@unlockers/modules/pharmacy/screen.js';

/** Rendu écran de chaque module (`modules/<id>/screen.js`). */
const SCREENS = { pharmacy: pharmacyScreen };
/** Titre affiché pour chaque module (lore : docs/lore.md). */
const TITLES = { pharmacy: 'ACTE I  ·  LE PATIENT DE LA CHAMBRE 12' };
const ENDINGS = {
  won: {
    title: 'ANOMALIE NEUTRALISÉE',
    color: '#6fae97',
    text: 'Sur les flacons contaminés, une étiquette gravée avec une précision impossible en 1941, et une petite boussole sans aiguille : la signature du Cartographe.',
  },
  lost: {
    title: 'LIGNE TEMPORELLE CORROMPUE',
    color: '#e0624f',
    text: "Le sérum est arrivé à Nanjing. L'Unité 1644 en a fait une arme. Rapatriement d'urgence.",
  },
};

const W = 960;
const H = 540;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** @type {any} */
let scene = null;
/** @type {any} */
let game = null;
/** Dernier état reçu, appliqué dès que la scène est prête. */
let latest = { /** @type {any} */ state: null, /** @type {any} */ over: null };
let drawnKey = '';

/** @param {number} s */
const formatTime = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** @param {any} g */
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

class StageScene extends Phaser.Scene {
  constructor() {
    super('stage');
  }

  create() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x14201d, 0x14201d, 0x070b0a, 0x070b0a, 1);
    bg.fillRect(0, 0, W, H);
    drawCompass(this.add.graphics(), 830, 300, 60, 0xc9a24a, 0.18);

    // Le module dessine ici (conteneur à lui), entre le fond et le vignettage.
    this.moduleDepth = 5;
    const tex = this.textures.createCanvas('vignette', W, H);
    const ctx = tex.getContext();
    const grd = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    tex.refresh();
    this.add.image(W / 2, H / 2, 'vignette').setDepth(10);

    this.title = this.add
      .text(28, 26, '', { fontFamily: FONT_DISPLAY, fontSize: '19px', color: '#c9a24a' })
      .setDepth(20);
    this.timer = this.add
      .text(W - 28, 18, '', { fontFamily: FONT_DISPLAY, fontSize: '34px', color: '#e8dcc0' })
      .setOrigin(1, 0)
      .setDepth(20);
    this.lamps = this.add.graphics().setDepth(20);
    this.add
      .text(28, H - 26, 'Hôpital Xinhe  ·  Concession française  ·  avril 1941', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#8f9c94',
      })
      .setDepth(20);
    this.overlay = this.add.container(0, 0).setDepth(30);

    const flicker = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0).setDepth(40);
    if (!calm()) {
      this.tweens.add({
        targets: flicker,
        fillAlpha: 0.07,
        duration: 90,
        yoyo: true,
        repeat: -1,
        repeatDelay: 2600,
      });
    }
    scene = this;
    apply();
  }
}

/** Applique le dernier état reçu (HUD, module en focus, fin). */
function apply() {
  if (!scene || !latest.state) return;
  const s = latest.state;
  scene.timer.setText(formatTime(s.timeLeft));
  scene.timer.setColor(s.timeLeft <= 30 ? '#e0624f' : '#e8dcc0');
  scene.lamps.clear();
  for (let i = 0; i < s.maxErrors; i += 1) {
    const x = W - 40 - (s.maxErrors - 1 - i) * 22;
    scene.lamps.lineStyle(2, 0xb3362b, 1).strokeCircle(x, 70, 7);
    if (i < s.errors) scene.lamps.fillStyle(0xb3362b, 1).fillCircle(x, 70, 7);
  }

  const module =
    s.modules.find((/** @type {any} */ m) => m.id === s.focusedModuleId) ?? s.modules.at(-1);
  scene.title.setText(module ? (TITLES[module.id] ?? module.id.toUpperCase()) : '');
  const key = module ? `${module.id}:${JSON.stringify(module.view)}` : '';
  if (module && key !== drawnKey && SCREENS[module.id]) {
    drawnKey = key;
    const layer = SCREENS[module.id].render(scene, module.view);
    layer?.setDepth?.(scene.moduleDepth);
  }

  scene.overlay.removeAll(true);
  if (latest.over) showEnding(latest.over);
}

/** @param {any} over */
function showEnding(over) {
  const ending = over.result === 'won' ? ENDINGS.won : ENDINGS.lost;
  const o = scene.overlay;
  o.add(scene.add.rectangle(W / 2, H / 2, W, H, 0x050807, 0.84));
  const frame = scene.add.graphics();
  frame.lineStyle(1, 0xc9a24a, 0.6).strokeRect(110, 110, W - 220, H - 210);
  drawCompass(frame, W / 2, 150, 20, 0xc9a24a, 0.6);
  o.add(frame);
  o.add(
    scene.add
      .text(W / 2, 200, ending.title, {
        fontFamily: FONT_DISPLAY,
        fontSize: '30px',
        color: ending.color,
      })
      .setOrigin(0.5),
  );
  o.add(
    scene.add
      .text(W / 2, 250, ending.text, {
        fontFamily: FONT_DOC,
        fontSize: '19px',
        color: '#e8dcc0',
        align: 'center',
        wordWrap: { width: 660 },
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0),
  );
  o.add(
    scene.add
      .text(W / 2, 395, `Temps : ${formatTime(over.time)}  ·  Erreurs : ${over.errors}`, {
        fontFamily: FONT_BODY,
        fontSize: '15px',
        color: '#8f9c94',
      })
      .setOrigin(0.5),
  );
}

/**
 * Monte la scène dans l'élément donné (une seule fois).
 * @param {HTMLElement} parent
 */
export function mountStage(parent) {
  if (game) return;
  const boot = () => {
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: W,
      height: H,
      backgroundColor: '#0f1716',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [StageScene],
    });
  };
  // Les polices doivent être chargées avant que Phaser dessine du texte.
  const fonts = ['Limelight', 'Special Elite', 'IBM Plex Sans'].map((f) =>
    document.fonts.load(`20px '${f}'`),
  );
  Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 2500))]).then(boot, boot);
}

/** @param {any} state game:state */
export function showState(state) {
  latest.state = state;
  apply();
}

/** @param {number} timeLeft */
export function showTime(timeLeft) {
  if (!latest.state) return;
  latest.state.timeLeft = timeLeft;
  if (scene) {
    scene.timer.setText(formatTime(timeLeft));
    scene.timer.setColor(timeLeft <= 30 ? '#e0624f' : '#e8dcc0');
  }
}

/**
 * @param {string} moduleId
 * @param {'ok' | 'error' | 'solved'} result
 */
export function showResult(moduleId, result) {
  if (!scene) return;
  if (result === 'error') {
    if (!calm()) scene.cameras.main.shake(320, 0.014);
    scene.cameras.main.flash(260, 179, 54, 43);
  } else {
    scene.cameras.main.flash(300, 111, 174, 151);
  }
  SCREENS[moduleId]?.onResult(scene, result);
}

/** @param {any} over game:over */
export function showOver(over) {
  latest.over = over;
  apply();
}

/** Nouvelle salle : on efface tout. */
export function resetStage() {
  latest = { state: null, over: null };
  drawnKey = '';
  if (scene) {
    scene.overlay.removeAll(true);
    scene.__pharmacyLayer?.destroy(true);
    scene.__pharmacyLayer = null;
    scene.title.setText('');
    scene.timer.setText('');
    scene.lamps.clear();
  }
}
