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
import { MODULE_EPOCHS, MODULE_NAMES } from './modules.js';
import { themeFor } from '../../screen/src/epochTheme.js';

/** Lieu affiché sous le titre, selon l'époque du module (config.json). */
const PLACES = {
  'shanghai-1941': 'Hôpital Xinhe  ·  Concession française  ·  avril 1941',
  'florence-1503': 'Bottega di Leonardo  ·  Florence  ·  1503',
  'neo-paris-2087': 'Laboratoire du Cartographe  ·  Néo-Paris  ·  2087',
};

import { hiDpi } from '../../modules/kit/hidpi.js';

/** Rendu écran de chaque module, découvert automatiquement (`modules/<id>/screen.js`). */
/** @type {Record<string, any>} */
const screenFiles = import.meta.glob('../../modules/*/screen.js', { eager: true });
/** @type {Record<string, { render: Function, onResult?: Function }>} */
const SCREENS = {};
for (const [path, mod] of Object.entries(screenFiles)) {
  const render = mod.render ?? mod.default?.render;
  const onResult = mod.onResult ?? mod.default?.onResult;
  if (typeof render === 'function') SCREENS[path.split('/').at(-2) ?? path] = { render, onResult };
}
/** Titre de l'acte pour les modules du lore (docs/lore.md), sinon le nom du module. */
const TITLES = { pharmacy: 'ACTE I  ·  LE PATIENT DE LA CHAMBRE 12' };
const ENDINGS = {
  won: {
    title: 'ANOMALIE NEUTRALISÉE',
    text: "Le noyau s'arrête et le compteur d'anomalies retombe à zéro. Shanghai, Florence, Néo-Paris : l'histoire reprend son cours. Le Directeur a disparu dans la ligne, mais on sait qui il est.",
  },
  lost: {
    title: 'LIGNE TEMPORELLE CORROMPUE',
    color: '#e0624f',
    text: "La ligne casse avant que le noyau soit arrêté. Le Cartographe a gagné cette manche. Rapatriement d'urgence.",
  },
};

const W = 960;
const H = 540;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** @param {string} name */
const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** @param {string} color */
const colorNumber = (color) => parseInt(color.slice(1), 16);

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
    this.backdrop = this.add.graphics();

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
      .text(28, 26, '', { fontFamily: FONT_DISPLAY, fontSize: '19px' })
      .setDepth(20);
    this.timer = this.add
      .text(W - 28, 18, '', { fontFamily: FONT_DISPLAY, fontSize: '34px', color: '#e8dcc0' })
      .setOrigin(1, 0)
      .setDepth(20);
    this.lamps = this.add.graphics().setDepth(20);
    // Lieu et date de l'époque du module en focus, sous le titre (le bas est aux modules).
    this.place = this.add
      .text(28, 52, '', { fontFamily: FONT_BODY, fontSize: '12px', color: '#8f9c94' })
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
    this.applyTheme(document.documentElement.dataset.epoch);
    apply();
  }

  /** @param {string} [epoch] */
  applyTheme(epoch) {
    const theme = themeFor(epoch);
    if (this.theme === theme) return;
    this.theme = theme;
    const [top, bottom] = theme.bg;
    this.alert = colorNumber(cssColor('--lacquer'));
    this.jade = cssColor('--jade');
    this.backdrop.clear().fillStyle(bottom).fillGradientStyle(top, top, bottom, bottom, 1);
    this.backdrop.fillRect(0, 0, W, H);
    drawCompass(this.backdrop, 830, 300, 60, theme.accent, 0.18);
    this.title.setColor(theme.accentCss);
  }
}

/**
 * Objets Phaser créés par chaque module. Les modules ne suivent pas tous la même
 * convention de conteneur : on repère simplement ce que leur render() ajoute à la scène.
 * @type {Map<string, Set<any>>}
 */
const owned = new Map();

/**
 * @param {string} id
 * @param {any} view
 */
function renderModule(id, view) {
  const before = new Set(scene.children.list);
  SCREENS[id].render(scene, view);
  const objects = owned.get(id) ?? new Set();
  for (const obj of scene.children.list) {
    if (before.has(obj)) continue;
    objects.add(obj);
    obj.setDepth?.(scene.moduleDepth);
  }
  for (const obj of objects) if (!obj.scene) objects.delete(obj); // détruits par le module
  owned.set(id, objects);
}

/** Applique le dernier état reçu (HUD, module en focus, fin). */
function apply() {
  if (!scene || !latest.state) return;
  const s = latest.state;
  scene.applyTheme(document.documentElement.dataset.epoch);
  scene.timer.setText(formatTime(s.timeLeft));
  scene.timer.setColor(s.timeLeft <= 30 ? '#e0624f' : '#e8dcc0');
  scene.lamps.clear();
  for (let i = 0; i < s.maxErrors; i += 1) {
    const x = W - 40 - (s.maxErrors - 1 - i) * 22;
    scene.lamps.lineStyle(2, scene.alert, 1).strokeCircle(x, 70, 7);
    if (i < s.errors) scene.lamps.fillStyle(scene.alert, 1).fillCircle(x, 70, 7);
  }

  const module =
    s.modules.find((/** @type {any} */ m) => m.id === s.focusedModuleId) ?? s.modules.at(-1);
  scene.title.setText(
    module ? (TITLES[module.id] ?? (MODULE_NAMES[module.id] ?? module.id).toUpperCase()) : '',
  );
  scene.place.setText(module ? (PLACES[MODULE_EPOCHS[module.id]] ?? '') : '');
  const key = module ? `${module.id}:${JSON.stringify(module.view)}` : '';
  if (module && key !== drawnKey && SCREENS[module.id]) {
    drawnKey = key;
    renderModule(module.id, module.view);
  }
  // Un seul module visible à la fois : celui en focus.
  for (const [id, objects] of owned) {
    for (const obj of objects) obj.setVisible?.(id === module?.id);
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
  frame.lineStyle(1, scene.theme.accent, 0.6).strokeRect(110, 110, W - 220, H - 210);
  drawCompass(frame, W / 2, 150, 20, scene.theme.accent, 0.6);
  o.add(frame);
  o.add(
    scene.add
      .text(W / 2, 200, ending.title, {
        fontFamily: FONT_DISPLAY,
        fontSize: '30px',
        color: over.result === 'won' ? scene.jade : ending.color,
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
    // Rendu en pleine résolution de l'écran (sinon 960 × 540 étiré, donc flou).
    game = new Phaser.Game(
      hiDpi(Phaser, {
        type: Phaser.AUTO,
        parent,
        width: W,
        height: H,
        backgroundColor: cssColor('--ink'),
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene: [StageScene],
      }),
    );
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
  const moduleId = state.focusedModuleId ?? state.modules.at(-1)?.id;
  const epoch = MODULE_EPOCHS[moduleId];
  if (epoch) document.documentElement.dataset.epoch = epoch;
  else delete document.documentElement.dataset.epoch;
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
 * Transmet le résultat au module concerné.
 * @param {{ moduleId: string, slot: string, result: 'ok' | 'error' | 'solved' }} payload
 */
export function showResult(payload) {
  if (!scene) return;
  if (payload.result === 'error') {
    if (!calm()) scene.cameras.main.shake(320, 0.014);
  }
  if (payload.result === 'error' || payload.result === 'solved') {
    const color = payload.result === 'error' ? scene.alert : colorNumber(scene.jade);
    const { r, g, b } = Phaser.Display.Color.IntegerToRGB(color);
    scene.cameras.main.flash(payload.result === 'error' ? 260 : 300, r, g, b);
  }
  SCREENS[payload.moduleId]?.onResult?.(scene, payload);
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
  delete document.documentElement.dataset.epoch;
  if (scene) {
    scene.applyTheme();
    scene.overlay.removeAll(true);
    // Les modules gardent leurs objets sur la scène : on les détruit tous pour repartir à neuf.
    for (const objects of owned.values()) for (const obj of objects) obj.destroy?.(true);
    owned.clear();
    scene.__pharmacyLayer = null;
    scene.title.setText('');
    scene.place.setText('');
    scene.timer.setText('');
    scene.lamps.clear();
  }
}
