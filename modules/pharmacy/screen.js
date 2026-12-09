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

/** Contexte du dossier : pourquoi ce patient compte (fiche du 09/12, retours testeurs). */
const CONTEXT = [
  'Shanghai est occupée par le Japon. L’Unité 1644, laboratoire militaire japonais de Nankin, cherche une arme biologique miracle.',
  'Si le patient meurt, Kuroda fera autopsier le corps et récupérera le sérum.',
];
const MISSION =
  'Mission : le sauver avec un remède de l’époque, sans toucher aux flacons contaminés.';
const STAMP_RED = 0xa3261d;
const KRAFT = 0xb98d55;
const KRAFT_DARK = 0x6e4a22;

/**
 * Découpe un texte en lignes d'au plus `max` caractères (police machine à écrire, chasse fixe).
 * Une ligne = un objet texte : la hauteur de chaque ligne reste connue et rien ne se chevauche.
 * @param {string} text
 * @param {number} max
 */
export function wrap(text, max) {
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Trombone en fil d'acier (deux boucles arrondies imbriquées).
 * @param {any} g
 * @param {number} x  coin haut gauche
 * @param {number} y
 */
function paperclip(g, x, y) {
  g.lineStyle(3, 0x2b2d2e, 0.5).strokeRoundedRect(x + 1, y + 2, 14, 46, 7);
  g.lineStyle(2.5, 0xb9c1c4, 1).strokeRoundedRect(x, y, 14, 46, 7);
  g.lineStyle(2, 0xb9c1c4, 1).strokeRoundedRect(x + 3.5, y + 7, 7, 32, 3.5);
  g.lineStyle(1, 0xf4f7f8, 0.8).lineBetween(x + 2, y + 10, x + 2, y + 36);
}

/**
 * Dossier médical de 1941 : chemise cartonnée à onglet, fiche tapée à la machine tenue par un
 * trombone, tampon de l'hôpital, champs remplis et contexte de la mission.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {{ x: number, y: number, w: number, h: number }} box  chemise (onglet au-dessus)
 * @param {boolean} saved  remède administré
 */
function drawDossier(scene, layer, { x, y, w, h }, saved) {
  const wide = w >= 280;
  const size = wide ? 12 : 10;
  const label = size - 2;
  const step = Math.round(size * 1.3);
  const left = x + 22;
  const max = Math.floor((w - 44) / (size * 0.62));
  const g = scene.add.graphics();
  layer.add(g);

  // Chemise cartonnée : ombre, onglet, plat, bord usé.
  const tabW = wide ? 104 : 84;
  g.fillStyle(C.ink, 0.55).fillRoundedRect(x + 6, y + 8, w, h, 6);
  g.fillStyle(KRAFT, 1).fillRoundedRect(x + w - tabW - 14, y - 16, tabW, 30, 6);
  g.lineStyle(2, KRAFT_DARK, 1).strokeRoundedRect(x + w - tabW - 14, y - 16, tabW, 30, 6);
  g.fillStyle(KRAFT, 1).fillRoundedRect(x, y, w, h, 6);
  g.lineStyle(2, KRAFT_DARK, 1).strokeRoundedRect(x, y, w, h, 6);
  g.lineStyle(1, 0xd8b47c, 0.7).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 4);

  // Fiche d'admission, légèrement décalée, lignée comme un formulaire.
  const sx = x + 10;
  const sy = y + 12;
  const sw = w - 20;
  const sh = h - 22;
  g.fillStyle(C.ink, 0.25).fillRect(sx + 3, sy + 3, sw, sh);
  g.fillStyle(0xf3e9cc, 1).fillRect(sx, sy, sw, sh);
  g.lineStyle(1, 0x8c7550, 1).strokeRect(sx, sy, sw, sh);
  g.lineStyle(1, 0xc0a878, 1).lineBetween(sx + 8, sy + 26, sx + sw - 8, sy + 26);
  paperclip(g, sx + 14, sy - 16);

  /** @type {any[]} */
  const texts = [];
  /**
   * @param {number} tx
   * @param {number} ty
   * @param {string} value
   * @param {number} px
   * @param {string} color
   * @param {Record<string, any>} [extra]
   */
  const type = (tx, ty, value, px, color, extra = {}) => {
    const t = scene.add
      .text(tx, ty, value, { fontFamily: FONT_DOC, fontSize: `${px}px`, color, ...extra })
      .setOrigin(0, 0.5);
    texts.push(t);
    return t;
  };

  // Onglet et titre de la fiche.
  texts.push(
    scene.add
      .text(x + w - 14 - tabW / 2, y - 3, 'CH. 12', {
        fontFamily: FONT_DOC,
        fontSize: `${size}px`,
        color: '#3a2410',
      })
      .setOrigin(0.5),
  );
  type(sx + 36, sy + 14, wide ? 'FICHE D’ADMISSION' : 'ADMISSION', size, C.paperInk);

  // Tampon rouge de l'hôpital, un peu de travers.
  const stampW = wide ? 178 : 150;
  const stampX = x + w / 2;
  const stampY = sy + (wide ? 50 : 46);
  const stamp = scene.add.graphics().setPosition(stampX, stampY).setAngle(-4);
  stamp.lineStyle(2.5, STAMP_RED, 0.85).strokeRoundedRect(-stampW / 2, -17, stampW, 34, 4);
  stamp.lineStyle(1, STAMP_RED, 0.85).strokeRoundedRect(-stampW / 2 + 4, -13, stampW - 8, 26, 2);
  layer.add(stamp);
  const stampText = (
    /** @type {number} */ dy,
    /** @type {string} */ value,
    /** @type {number} */ px,
  ) =>
    texts.push(
      scene.add
        .text(stampX, stampY + dy, value, {
          fontFamily: FONT_DOC,
          fontSize: `${px}px`,
          color: '#a3261d',
        })
        .setOrigin(0.5)
        .setAngle(-4)
        .setAlpha(0.9),
    );
  stampText(-5, 'HÔPITAL XINHE', wide ? 12 : 11);
  stampText(7, 'CONCESSION FRANÇAISE', wide ? 9 : 8);

  // Champs remplis à la machine : intitulé, valeur, ligne pointillée.
  let cy = stampY + (wide ? 31 : 30);
  const fields = [
    // En colonne étroite, l'onglet « CH. 12 » suffit : on gagne deux lignes.
    ...(wide
      ? [['PATIENT', saved ? 'Chambre 12, hors de danger' : 'Chambre 12, fièvre forte']]
      : []),
    ['TRAITEMENT REÇU', '« Sérum de l’Aube »'],
    ['PRESCRIPTEUR', 'Dr Kuroda, épidémiologiste japonais en visite'],
  ];
  for (const [name, value] of fields) {
    type(left, cy, name, label, '#7a5f3c');
    cy += label + 3;
    for (const line of wrap(value, max)) {
      type(left, cy, line, size, C.paperInk);
      for (let dx = 0; dx < sw - 32; dx += 6) {
        g.lineStyle(1, 0x9b8664, 0.8).lineBetween(left + dx, cy + 8, left + dx + 2, cy + 8);
      }
      cy += step;
    }
    cy += 3;
  }

  // Contexte, puis la mission soulignée en rouge.
  cy += 4;
  g.lineStyle(1, 0xc0a878, 1).lineBetween(sx + 8, cy - 8, sx + sw - 8, cy - 8);
  for (const paragraph of CONTEXT) {
    for (const line of wrap(paragraph, max)) {
      type(left, cy, line, size, '#3b2a18');
      cy += step;
    }
  }
  cy += 3;
  for (const line of wrap(MISSION, max)) {
    const t = type(left, cy, line, size, '#7d1d15');
    g.lineStyle(1, STAMP_RED, 0.6).lineBetween(left, cy + 8, left + t.width, cy + 8);
    cy += step;
  }
  layer.add(texts);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {Reading[]} readings
 */
function drawChart(scene, layer, readings) {
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(C.ink, 0.55).fillRect(636, 173, 301, 255);
  g.fillStyle(C.paper, 1).fillRect(631, 167, 301, 255);
  g.lineStyle(3, C.ink, 1).strokeRect(631, 167, 301, 255);
  paperclip(g, 914, 152);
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
  const saved = view.administered !== null;
  if (view.chart) {
    // Courbe à droite de l'armoire, dossier dans la colonne de gauche.
    drawDossier(scene, layer, { x: 10, y: 122, w: 202, h: 396 }, saved);
    drawChart(scene, layer, view.chart);
  } else {
    drawDossier(scene, layer, { x: 632, y: 122, w: 308, h: 390 }, saved);
  }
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
