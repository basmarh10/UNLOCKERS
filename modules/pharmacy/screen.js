// @ts-check
/**
 * Énigme « La pharmacie » (écran commun, Phaser 3, Alan). Zone de 960 × 540.
 * Les étiquettes sont en chinois. La loupe et ses gravures restent sur le téléphone.
 */
import { prepareLayer } from '../kit/assets.js';

/**
 * @typedef {import('./server.js').CapColor} CapColor
 * @typedef {import('./server.js').Reading} Reading
 * @typedef {{ bottles: { index: number, color: CapColor, zh: string }[], chart: Reading[] | null, administered: number | null }} ScreenView
 */

const IMAGES = Object.freeze({
  'pharmacy-bg': new URL('./assets/background.webp', import.meta.url).href,
  'pharmacy-bottle-red': new URL('./assets/bottle-red.webp', import.meta.url).href,
  'pharmacy-bottle-green': new URL('./assets/bottle-green.webp', import.meta.url).href,
  'pharmacy-bottle-blue': new URL('./assets/bottle-blue.webp', import.meta.url).href,
  'pharmacy-bottle-amber': new URL('./assets/bottle-amber.webp', import.meta.url).href,
  'pharmacy-bottle-white': new URL('./assets/bottle-white.webp', import.meta.url).href,
});

/** Position de l'étiquette dans les images de flacons. */
const BOTTLE_LAYOUT = Object.freeze({ labelY: 0.676, labelW: 0.8, height: 148 });
const CAP_HEX = {
  red: 0xc0392b,
  green: 0x3f9a5c,
  blue: 0x3f6ab8,
  amber: 0xe09a2c,
  white: 0xf2ede0,
};
const C = {
  ink: 0x0b0b0c,
  paper: 0xefe3c4,
  paperInk: '#201810',
  lacquer: 0x5a1c16,
  shelf: 0x6b2a1d,
  back: 0x10140f,
  glass: 0x7a3f12,
  brass: 0xd4a94a,
  gold: 0xffdf8d,
};
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const FONT_HAN = "'Noto Serif SC', SimSun, 'Songti SC', serif";
const LAYER = '__pharmacyLayer';

/**
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {boolean} ready
 * @param {ScreenView['bottles'][number]} bottle
 * @param {boolean} lit
 */
function drawBottle(scene, layer, ready, bottle, lit) {
  const i = bottle.index - 1;
  const x = 278 + (i % 4) * 96;
  const base = i < 4 ? 276 : 464;
  const top = base - BOTTLE_LAYOUT.height;
  const g = scene.add.graphics();
  layer.add(g);
  if (lit) {
    g.fillStyle(C.gold, 0.25).fillRoundedRect(x - 43, top - 4, 86, 154, 14);
    g.lineStyle(3, C.gold, 1).strokeRoundedRect(x - 43, top - 4, 86, 154, 14);
  }

  let fontSize = 14;
  if (ready) {
    const body = scene.add.image(x, base, `pharmacy-bottle-${bottle.color}`).setOrigin(0.5, 1);
    body.setScale(BOTTLE_LAYOUT.height / body.height);
    fontSize = Math.floor(
      Math.min(20, (body.displayWidth * BOTTLE_LAYOUT.labelW) / bottle.zh.length),
    );
    layer.add(body);
  } else {
    g.fillStyle(C.glass, 1).fillRoundedRect(x - 36, base - 102, 72, 102, 14);
    g.fillStyle(C.glass, 1).fillRect(x - 13, base - 130, 26, 34);
    g.fillStyle(CAP_HEX[bottle.color], 1).fillRoundedRect(x - 18, base - 143, 36, 18, 4);
    g.lineStyle(2, C.ink, 1).strokeRoundedRect(x - 36, base - 102, 72, 102, 14);
    g.fillStyle(C.paper, 1).fillRect(x - 30, base - 74, 60, 53);
  }

  g.fillStyle(lit ? C.gold : C.brass, 1).fillRect(x - 20, base + 1, 40, 16);
  g.lineStyle(2, C.ink, 1).strokeRect(x - 20, base + 1, 40, 16);
  layer.add([
    scene.add
      .text(x, top + BOTTLE_LAYOUT.height * BOTTLE_LAYOUT.labelY, bottle.zh, {
        fontFamily: FONT_HAN,
        fontSize: `${fontSize}px`,
        color: C.paperInk,
      })
      .setOrigin(0.5),
    scene.add
      .text(x, base + 9, `N° ${bottle.index}`, {
        fontFamily: FONT_DOC,
        fontSize: '13px',
        color: C.paperInk,
      })
      .setOrigin(0.5),
  ]);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {Reading[] | null} readings
 */
function drawChart(scene, layer, readings) {
  const g = scene.add.graphics();
  layer.add(g);
  if (!readings) {
    g.fillStyle(C.ink, 0.55).fillRoundedRect(640, 214, 297, 170, 6);
    g.fillStyle(0xd0a76c, 1).fillRoundedRect(634, 205, 297, 170, 6);
    g.fillStyle(C.paper, 1).fillRect(654, 258, 257, 46);
    g.lineStyle(3, C.ink, 1).strokeRoundedRect(634, 205, 297, 170, 6);
    g.strokeRect(654, 258, 257, 46);
    layer.add(
      scene.add
        .text(782, 281, 'Dossier de la chambre 12', {
          fontFamily: FONT_DOC,
          fontSize: '16px',
          color: C.paperInk,
        })
        .setOrigin(0.5),
    );
    return;
  }

  g.fillStyle(C.ink, 0.55).fillRect(636, 173, 301, 255);
  g.fillStyle(C.paper, 1).fillRect(631, 167, 301, 255);
  g.lineStyle(3, C.ink, 1).strokeRect(631, 167, 301, 255);
  layer.add(
    scene.add
      .text(782, 186, 'Chambre 12 · Température (°C)', {
        fontFamily: FONT_DOC,
        fontSize: '15px',
        color: C.paperInk,
      })
      .setOrigin(0.5),
  );

  const y = (/** @type {number} */ value) => 385 - (value - 37) * 42;
  for (const degree of [37, 38, 39, 40, 41]) {
    g.lineStyle(1, 0x9b8664, 1).lineBetween(667, y(degree), 917, y(degree));
    layer.add(
      scene.add
        .text(653, y(degree), String(degree), {
          fontFamily: FONT_DOC,
          fontSize: '13px',
          color: C.paperInk,
        })
        .setOrigin(0.5),
    );
  }
  g.lineStyle(2, C.ink, 1).lineBetween(667, 217, 667, 385).lineBetween(667, 385, 917, 385);

  const points = readings.map(({ temperature }, i) => ({ x: 682 + i * 44, y: y(temperature) }));
  g.lineStyle(2, 0x922f24, 1).strokePoints(points);
  g.fillStyle(0x922f24, 1);
  readings.forEach(({ hour, temperature }, i) => {
    const point = points[i];
    g.fillCircle(point.x, point.y, 3.5);
    layer.add([
      scene.add
        .text(point.x, 401, `${hour} h`, {
          fontFamily: FONT_DOC,
          fontSize: '13px',
          color: C.paperInk,
        })
        .setOrigin(0.5),
      scene.add
        .text(point.x, point.y - 13, temperature.toFixed(1).replace('.', ','), {
          fontFamily: FONT_DOC,
          fontSize: '11px',
          color: C.paperInk,
          backgroundColor: '#f8edd3',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5),
    ]);
  });
}

/**
 * @param {any} scene Phaser.Scene
 * @param {ScreenView} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'pharmacy-bg');
  const banner = scene.add.graphics();
  // Sous le bandeau du HUD de l'écran commun (titre, lieu, chrono : y < 90 environ).
  banner.fillStyle(C.ink, 0.6).fillRoundedRect(204, 74, 560, 30, 6);
  banner.fillStyle(C.paper, 1).fillRoundedRect(200, 70, 560, 30, 6);
  banner.lineStyle(2, C.ink, 1).strokeRoundedRect(200, 70, 560, 30, 6);
  const objective = scene.add
    .text(
      480,
      85,
      view.administered === null
        ? 'Administrez le bon remède, dans un flacon sain, à la bonne dose.'
        : 'Le patient de la chambre 12 respire mieux.',
      { fontFamily: 'Arial, sans-serif', fontSize: '19px', fontStyle: 'bold', color: C.paperInk },
    )
    .setOrigin(0.5);
  if (objective.width > 540) objective.setScale(540 / objective.width);
  layer.add([banner, objective]);

  const cabinet = scene.add.graphics();
  layer.add(cabinet);
  cabinet.fillStyle(C.ink, 0.55).fillRect(227, 119, 398, 377);
  cabinet.fillStyle(C.lacquer, 1).fillRect(221, 110, 398, 377);
  cabinet.fillStyle(C.back, 1).fillRect(229, 119, 382, 358);
  for (const base of [276, 464]) {
    cabinet.fillStyle(C.shelf, 1).fillRect(221, base, 398, 19);
    cabinet.lineStyle(2, C.ink, 1).strokeRect(221, base, 398, 19);
  }
  cabinet.lineStyle(3, C.ink, 1).strokeRect(221, 110, 398, 377);

  for (const bottle of view.bottles)
    drawBottle(scene, layer, ready, bottle, bottle.index === view.administered);
  drawChart(scene, layer, view.chart);
  return layer;
}

/**
 * @param {any} scene Phaser.Scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (
    layer &&
    result === 'error' &&
    !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
