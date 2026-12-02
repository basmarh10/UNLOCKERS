// @ts-check
/**
 * Énigme « La pharmacie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Direction artistique : bande dessinée noire (docs/direction-artistique-enigmes.md).
 *
 * Contrat (PLAN.md) : `render(scene, view)` et `onResult(scene, result)`.
 * `view` vient de `screenView` (server.js) : `{ bottles: [{ index, color, symbol }] }`.
 * Le module dessine dans un conteneur à lui, dans une zone de 960 × 540 : la coquille
 * (scène, chrono, sons, transitions) reste celle de l'écran commun.
 *
 * Images (modules/pharmacy/assets) : décor, flacon, bouchon blanc teinté par le jeu.
 * Tant qu'elles ne sont pas chargées, un dessin de secours s'affiche.
 */
import { hasTextures, loadTextures } from '../kit/assets.js';

const IMAGES = Object.freeze({
  'pharmacy-bg': new URL('./assets/background.webp', import.meta.url).href,
  // Un flacon par couleur de bouchon (même cadrage pour tous).
  'pharmacy-bottle-red': new URL('./assets/bottle-red.webp', import.meta.url).href,
  'pharmacy-bottle-green': new URL('./assets/bottle-green.webp', import.meta.url).href,
  'pharmacy-bottle-blue': new URL('./assets/bottle-blue.webp', import.meta.url).href,
  'pharmacy-bottle-amber': new URL('./assets/bottle-amber.webp', import.meta.url).href,
  'pharmacy-bottle-white': new URL('./assets/bottle-white.webp', import.meta.url).href,
});

/** Position de l'étiquette et du goulot dans l'image du flacon (fractions de sa taille). */
const BOTTLE_LAYOUT = Object.freeze({ labelY: 0.676, labelW: 0.8 });

const CAP_HEX = Object.freeze({
  red: 0xc0392b,
  green: 0x3f9a5c,
  blue: 0x3f6ab8,
  amber: 0xe09a2c,
  white: 0xf2ede0,
});

const C = Object.freeze({
  ink: 0x0b0b0c,
  paper: 0xefe3c4,
  paperInk: 0x201810,
  lacquer: 0x5a1c16,
  lacquerDark: 0x3a110d,
  shelf: 0x6b2a1d,
  back: 0x10140f,
  glass: 0x7a3f12,
  jade: 0x6fae97,
  brass: 0xd4a94a,
});

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";

/** Nom de la propriété où le module garde son conteneur et sa dernière vue. */
const LAYER = '__pharmacyLayer';
const LAST_VIEW = '__pharmacyView';

/**
 * Dessine un symbole d'étiquette.
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {string} type
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} color
 * @param {number} bg couleur du fond (pour découper le croissant)
 */
function drawSymbol(g, type, cx, cy, r, color, bg) {
  g.fillStyle(color, 1);
  if (type === 'cross') {
    g.fillRect(cx - r * 0.28, cy - r, r * 0.56, r * 2);
    g.fillRect(cx - r, cy - r * 0.28, r * 2, r * 0.56);
  } else if (type === 'circle') {
    g.fillCircle(cx, cy, r * 0.9);
  } else if (type === 'triangle') {
    g.fillTriangle(cx, cy - r, cx - r, cy + r * 0.8, cx + r, cy + r * 0.8);
  } else if (type === 'diamond') {
    g.fillPoints(
      [
        { x: cx, y: cy - r },
        { x: cx + r * 0.75, y: cy },
        { x: cx, y: cy + r },
        { x: cx - r * 0.75, y: cy },
      ],
      true,
    );
  } else if (type === 'star') {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 ? r * 0.42 : r;
      points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
    }
    g.fillPoints(points, true);
  } else if (type === 'crescent') {
    g.fillCircle(cx, cy, r * 0.95);
    g.fillStyle(bg, 1);
    g.fillCircle(cx + r * 0.42, cy - r * 0.18, r * 0.8);
  }
}

/**
 * Encadré de narration façon bande dessinée (crème, contour noir).
 * @param {any} scene
 * @param {any} layer
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {string} title
 * @param {string} body
 */
function captionBox(scene, layer, x, y, width, title, body) {
  const text = scene.add.text(x + 12, y + 34, body, {
    fontFamily: FONT_DOC,
    fontSize: '14px',
    color: '#201810',
    wordWrap: { width: width - 24 },
    lineSpacing: 3,
  });
  const height = text.height + 46;
  const g = scene.add.graphics();
  g.fillStyle(C.ink, 1).fillRect(x + 5, y + 5, width, height); // ombre portée BD
  g.fillStyle(C.paper, 1).fillRect(x, y, width, height);
  g.lineStyle(3, C.ink, 1).strokeRect(x, y, width, height);
  const head = scene.add.text(x + 12, y + 10, title, {
    fontFamily: FONT_DISPLAY,
    fontSize: '16px',
    color: '#5a1c16',
  });
  layer.add([g, head, text]);
}

/**
 * Dessine l'armoire et ses flacons. Peut être rappelé à chaque nouvelle vue :
 * l'ancien dessin est remplacé.
 * @param {any} scene Phaser.Scene
 * @param {{ bottles: { index: number, color: string, symbol: string }[] }} view
 * @returns {any} le conteneur Phaser du module
 */
export function render(scene, view) {
  // Toujours le même conteneur : la coquille garde la main sur sa position et sa visibilité.
  let layer = scene[LAYER];
  if (layer?.scene) layer.removeAll(true);
  else {
    layer = scene.add.container(0, 0);
    scene[LAYER] = layer;
  }
  scene[LAST_VIEW] = view;
  const withImages = hasTextures(scene, IMAGES);
  if (!withImages) {
    // Quand les images arrivent, on redessine avec elles dans le même conteneur.
    loadTextures(scene, IMAGES, () => {
      if (scene[LAYER] === layer && layer.scene) render(scene, scene[LAST_VIEW]);
    });
  }

  if (withImages) {
    layer.add(scene.add.image(480, 270, 'pharmacy-bg').setDisplaySize(960, 540));
  }

  // Armoire en bois laqué, contours à l'encre
  const x0 = 276;
  const x1 = 684;
  const y0 = 104;
  const y1 = 524;
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(C.ink, 0.55).fillRect(x0 - 6, y0 + 12, x1 - x0 + 36, y1 - y0); // ombre
  g.fillStyle(C.lacquerDark, 1).fillRect(x0 - 16, y0, x1 - x0 + 32, y1 - y0);
  g.fillStyle(C.lacquer, 1).fillRect(x0 - 16, y0, x1 - x0 + 32, 44);
  g.fillStyle(C.back, 1).fillRect(x0, y0 + 50, x1 - x0, y1 - y0 - 58);
  g.fillStyle(C.jade, 0.08).fillRect(x0, y0 + 50, (x1 - x0) / 2, y1 - y0 - 58); // reflet
  for (const y of [304, 498]) {
    g.fillStyle(C.shelf, 1).fillRect(x0 - 16, y, x1 - x0 + 32, 18);
    g.lineStyle(3, C.ink, 1).strokeRect(x0 - 16, y, x1 - x0 + 32, 18);
  }
  g.lineStyle(4, C.ink, 1).strokeRect(x0 - 16, y0, x1 - x0 + 32, y1 - y0);
  g.lineStyle(3, C.ink, 1).strokeRect(x0, y0 + 50, x1 - x0, y1 - y0 - 58);
  // Plaque de laiton
  g.fillStyle(C.brass, 1).fillRect(392, y0 + 9, 176, 28);
  g.lineStyle(3, C.ink, 1).strokeRect(392, y0 + 9, 176, 28);
  layer.add(
    scene.add
      .text(480, y0 + 23, '藥房 · PHARMACIE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#201810',
      })
      .setOrigin(0.5),
  );

  // 6 flacons : 3 par étagère ; 4 flacons (2 joueurs) : 2 par étagère.
  const perShelf = view.bottles.length <= 4 ? 2 : 3;
  const columns = perShelf === 2 ? [400, 560] : [352, 480, 608];
  view.bottles.forEach((bottle, i) => {
    const x = columns[i % perShelf];
    const base = i < perShelf ? 304 : 498;
    const cap = CAP_HEX[/** @type {keyof typeof CAP_HEX} */ (bottle.color)] ?? 0x999999;
    let labelX = x;
    let labelY = base - 61;
    let symbolSize = 15;
    if (withImages) {
      const body = scene.add.image(x, base, `pharmacy-bottle-${bottle.color}`).setOrigin(0.5, 1);
      body.setScale(148 / body.height);
      const w = body.displayWidth;
      const h = body.displayHeight;
      const top = base - h;
      layer.add(body);
      labelX = x;
      labelY = top + h * BOTTLE_LAYOUT.labelY;
      symbolSize = Math.min(18, (w * BOTTLE_LAYOUT.labelW) / 3);
      const ink = scene.add.graphics();
      layer.add(ink);
      drawSymbol(ink, bottle.symbol, labelX, labelY, symbolSize, C.paperInk, C.paper);
    } else {
      const b = scene.add.graphics();
      layer.add(b);
      b.fillStyle(C.glass, 1).fillRoundedRect(x - 36, base - 114, 72, 114, 14);
      b.fillStyle(C.glass, 1).fillRect(x - 13, base - 136, 26, 26);
      b.fillStyle(cap, 1).fillRoundedRect(x - 18, base - 152, 36, 18, 4);
      b.lineStyle(3, C.ink, 1).strokeRoundedRect(x - 36, base - 114, 72, 114, 14);
      b.strokeRoundedRect(x - 18, base - 152, 36, 18, 4);
      b.fillStyle(C.paper, 1).fillRect(x - 28, base - 88, 56, 54);
      b.lineStyle(2, C.ink, 1).strokeRect(x - 28, base - 88, 56, 54);
      drawSymbol(b, bottle.symbol, labelX, labelY, symbolSize, C.paperInk, C.paper);
    }
    // Numéro du flacon sur une petite étiquette de laiton
    const tag = scene.add.graphics();
    tag.fillStyle(C.brass, 1).fillRect(x - 20, base + 1, 40, 16);
    tag.lineStyle(2, C.ink, 1).strokeRect(x - 20, base + 1, 40, 16);
    layer.add(tag);
    layer.add(
      scene.add
        .text(x, base + 9, `N° ${bottle.index}`, {
          fontFamily: FONT_DOC,
          fontSize: '12px',
          color: '#201810',
        })
        .setOrigin(0.5),
    );
  });

  captionBox(
    scene,
    layer,
    24,
    96,
    210,
    'Chambre 12',
    'Le patient a reçu le Sérum de l’Aube. Trouvez le bon flacon, sans toucher aux bouchons contaminés.',
  );
  return layer;
}

/**
 * Animation du module après une action : l'armoire tremble sur une erreur,
 * s'illumine quand le module est résolu.
 * Accepte le résultat seul (`'error'`) ou le payload `module:result` (`{ result: 'error' }`) :
 * le PLAN ne précise pas encore la forme, à trancher en équipe.
 * @param {any} scene Phaser.Scene
 * @param {'ok' | 'error' | 'solved' | { result: 'ok' | 'error' | 'solved' }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer) return;
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (result === 'error' && !calm) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
  if (result === 'solved') {
    const glow = scene.add.rectangle(480, 314, 440, 420, C.jade, 0);
    layer.add(glow);
    scene.tweens.add({ targets: glow, fillAlpha: 0.22, duration: 500, yoyo: true, repeat: 2 });
  }
}

export default { render, onResult };
