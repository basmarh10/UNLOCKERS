// @ts-check
/**
 * Module 1 : la pharmacie (rendu sur l'écran commun, Phaser 3). Fiche : docs/modules/pharmacie.md.
 *
 * Contrat (PLAN.md) : `render(scene, view)` et `onResult(scene, result)`.
 * `view` vient de `screenView` (server.js) : `{ bottles: [{ index, color, symbol }] }`.
 * Le module dessine dans un conteneur à lui, dans une zone de 960 × 540 : la coquille
 * (scène, chrono, sons, transitions) reste celle de l'écran commun.
 */

const CAP_HEX = Object.freeze({
  red: 0xb3362b,
  green: 0x4f8a5b,
  blue: 0x3f6aa8,
  amber: 0xd08a2c,
  white: 0xe8e2d4,
});

const C = Object.freeze({
  paper: 0xe8dcc0,
  paperInk: 0x2b2118,
  wood: 0x3a2616,
  woodDark: 0x24170d,
  back: 0x140d07,
  glass: 0x3a2a18,
  jade: 0x6fae97,
  brass: 0xc9a24a,
});

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";

/** Nom de la propriété où le module garde son conteneur sur la scène. */
const LAYER = '__pharmacyLayer';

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
 * Dessine l'armoire et ses 6 flacons. Peut être rappelé à chaque nouvelle vue :
 * l'ancien dessin est remplacé.
 * @param {any} scene Phaser.Scene
 * @param {{ bottles: { index: number, color: string, symbol: string }[] }} view
 * @returns {any} le conteneur Phaser du module
 */
export function render(scene, view) {
  scene[LAYER]?.destroy(true);
  const layer = scene.add.container(0, 0);
  scene[LAYER] = layer;

  const x0 = 260;
  const x1 = 700;
  const y0 = 110;
  const y1 = 522;
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(C.woodDark, 1).fillRect(x0 - 14, y0, x1 - x0 + 28, y1 - y0);
  g.fillStyle(C.wood, 1).fillRect(x0 - 14, y0, x1 - x0 + 28, 42);
  g.fillStyle(C.back, 1).fillRect(x0, y0 + 42, x1 - x0, y1 - y0 - 50);
  for (const y of [302, 494]) {
    g.fillStyle(C.wood, 1).fillRect(x0 - 14, y, x1 - x0 + 28, 20);
    g.fillStyle(0x000000, 0.35).fillRect(x0, y + 20, x1 - x0, 6);
  }
  layer.add(
    scene.add
      .text(480, y0 + 21, '藥房  ·  PHARMACIE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '22px',
        color: '#c9a24a',
      })
      .setOrigin(0.5),
  );

  // 6 flacons : 3 par étagère ; 4 flacons (2 joueurs) : 2 par étagère.
  const perShelf = view.bottles.length <= 4 ? 2 : 3;
  const columns = perShelf === 2 ? [400, 560] : [340, 480, 620];
  view.bottles.forEach((bottle, i) => {
    const x = columns[i % perShelf];
    const base = i < perShelf ? 302 : 494;
    const b = scene.add.graphics();
    layer.add(b);
    b.fillStyle(C.glass, 0.96).fillRoundedRect(x - 36, base - 114, 72, 114, 14);
    b.fillStyle(0xffffff, 0.07).fillRoundedRect(x - 29, base - 106, 12, 96, 6);
    b.fillStyle(C.glass, 0.96).fillRect(x - 13, base - 136, 26, 26);
    b.fillStyle(CAP_HEX[bottle.color] ?? 0x999999, 1).fillRoundedRect(
      x - 18,
      base - 152,
      36,
      18,
      4,
    );
    b.lineStyle(1, 0x000000, 0.45).strokeRoundedRect(x - 18, base - 152, 36, 18, 4);
    b.fillStyle(C.paper, 1).fillRect(x - 28, base - 88, 56, 54);
    b.lineStyle(1, 0x8a7a5a, 1).strokeRect(x - 25, base - 85, 50, 48);
    drawSymbol(b, bottle.symbol, x, base - 61, 15, C.paperInk, C.paper);
    layer.add(
      scene.add
        .text(x, base + 10, `N° ${bottle.index}`, {
          fontFamily: FONT_DOC,
          fontSize: '14px',
          color: '#e8dcc0',
        })
        .setOrigin(0.5),
    );
  });

  layer.add(
    scene.add.text(40, 130, 'CHAMBRE 12', {
      fontFamily: FONT_DISPLAY,
      fontSize: '18px',
      color: '#c9a24a',
    }),
  );
  layer.add(
    scene.add.text(
      40,
      160,
      "Le patient a reçu le Sérum de l'Aube et fait une réaction. Trouvez le bon flacon et la bonne dose, sans toucher aux flacons contaminés.",
      {
        fontFamily: FONT_BODY,
        fontSize: '15px',
        color: '#e4ddcc',
        wordWrap: { width: 190 },
        lineSpacing: 4,
      },
    ),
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
    const glow = scene.add.rectangle(480, 316, 470, 412, C.jade, 0);
    layer.add(glow);
    scene.tweens.add({ targets: glow, fillAlpha: 0.22, duration: 500, yoyo: true, repeat: 2 });
  }
}

export default { render, onResult };
