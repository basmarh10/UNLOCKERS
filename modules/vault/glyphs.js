// @ts-check
/**
 * Module final · Le coffre-fort : dessins des 8 symboles gravés sur chaque anneau.
 *
 * Fichier partagé par le téléphone (SVG) et l'écran (Phaser) pour que les deux montrent
 * exactement le même dessin. Il ne contient aucune solution : il peut être servi au client.
 *
 * Chaque symbole est une liste de formes simples dans une boîte de 100 × 100 (centre en
 * 50, 50), tracées d'un trait de 6 unités. Les symboles vont par paires qui se ressemblent
 * (boussoles, flacons, roues) : il faut bien décrire le détail qui les distingue.
 */

/**
 * @typedef {{ k: 'circle', x: number, y: number, r: number, fill?: boolean }} GlyphCircle
 * @typedef {{ k: 'line', x1: number, y1: number, x2: number, y2: number }} GlyphLine
 * @typedef {{ k: 'poly', p: number[], fill?: boolean }} GlyphPoly  Polygone fermé (x, y à plat)
 * @typedef {{ k: 'rect', x: number, y: number, w: number, h: number, r?: number, fill?: boolean }} GlyphRect
 * @typedef {GlyphCircle | GlyphLine | GlyphPoly | GlyphRect} GlyphShape
 */

/** Épaisseur du trait dans la boîte de 100 × 100. */
export const GLYPH_STROKE = 6;

/** Graduations d'une boussole (nord, est, sud, ouest), communes aux deux boussoles. */
const COMPASS = /** @type {GlyphShape[]} */ ([
  { k: 'circle', x: 50, y: 50, r: 40 },
  { k: 'line', x1: 50, y1: 10, x2: 50, y2: 24 },
  { k: 'line', x1: 90, y1: 50, x2: 76, y2: 50 },
  { k: 'line', x1: 50, y1: 90, x2: 50, y2: 76 },
  { k: 'line', x1: 10, y1: 50, x2: 24, y2: 50 },
]);

/** Flacon de la pharmacie (bouchon, col, panse), commun aux deux flacons. */
const FLASK = /** @type {GlyphShape[]} */ ([
  { k: 'rect', x: 39, y: 6, w: 22, h: 10, r: 2, fill: true },
  { k: 'poly', p: [43, 17, 57, 17, 57, 36, 82, 86, 18, 86, 43, 36] },
]);

/**
 * Contour d'un engrenage : `teeth` dents entre les rayons `inner` et `outer`.
 * @param {number} teeth
 * @param {number} inner
 * @param {number} outer
 */
function gearOutline(teeth, inner, outer) {
  const step = (Math.PI * 2) / teeth;
  /** @type {number[]} */
  const p = [];
  const at = (/** @type {number} */ a, /** @type {number} */ r) =>
    p.push(
      Math.round((50 + Math.cos(a) * r) * 10) / 10,
      Math.round((50 + Math.sin(a) * r) * 10) / 10,
    );
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    at(a, inner);
    at(a + step * 0.18, outer);
    at(a + step * 0.48, outer);
    at(a + step * 0.66, inner);
  }
  return p;
}

/** Rayons de la roue de Léonard (8 rayons du moyeu à la jante). */
const SPOKES = /** @type {GlyphShape[]} */ (
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const round = (/** @type {number} */ v) => Math.round(v * 10) / 10;
    return {
      k: 'line',
      x1: round(50 + Math.cos(a) * 9),
      y1: round(50 + Math.sin(a) * 9),
      x2: round(50 + Math.cos(a) * 40),
      y2: round(50 + Math.sin(a) * 40),
    };
  })
);

/**
 * Les 8 symboles, dans l'ordre des anneaux. La clé est l'identifiant envoyé par le serveur.
 * @type {Readonly<Record<string, readonly GlyphShape[]>>}
 */
export const GLYPHS = Object.freeze({
  // Shanghai 1941 : la boussole du port, vide puis avec son aiguille
  'compass-empty': [...COMPASS, { k: 'circle', x: 50, y: 50, r: 5 }],
  'compass-needle': [
    ...COMPASS,
    { k: 'poly', p: [50, 20, 57, 50, 43, 50], fill: true },
    { k: 'poly', p: [43, 50, 57, 50, 50, 80] },
  ],
  // Shanghai 1941 : les flacons gravés de la pharmacie
  'flask-diamond': [...FLASK, { k: 'poly', p: [50, 53, 59, 65, 50, 77, 41, 65], fill: true }],
  'flask-cross': [
    ...FLASK,
    { k: 'line', x1: 50, y1: 53, x2: 50, y2: 77 },
    { k: 'line', x1: 39, y1: 65, x2: 61, y2: 65 },
  ],
  // Florence 1503 : la roue à rayons de la machine de Léonard et l'engrenage de l'atelier
  wheel: [
    { k: 'circle', x: 50, y: 50, r: 40 },
    { k: 'circle', x: 50, y: 50, r: 9, fill: true },
    ...SPOKES,
  ],
  gear: [
    { k: 'poly', p: gearOutline(10, 33, 45) },
    { k: 'circle', x: 50, y: 50, r: 13 },
  ],
  // Shanghai 1941 : la lanterne du gardien de la morgue, flamme allumée
  lantern: [
    { k: 'circle', x: 50, y: 11, r: 6 },
    { k: 'poly', p: [34, 18, 66, 18, 60, 27, 40, 27], fill: true },
    { k: 'rect', x: 37, y: 27, w: 26, h: 46, r: 4 },
    { k: 'poly', p: [50, 36, 57, 53, 50, 63, 43, 53], fill: true },
    { k: 'rect', x: 31, y: 73, w: 38, h: 10, r: 2, fill: true },
  ],
  // Néo-Paris 2087 : le drone de patrouille et ses quatre hélices
  drone: [
    { k: 'line', x1: 50, y1: 50, x2: 24, y2: 24 },
    { k: 'line', x1: 50, y1: 50, x2: 76, y2: 24 },
    { k: 'line', x1: 50, y1: 50, x2: 24, y2: 76 },
    { k: 'line', x1: 50, y1: 50, x2: 76, y2: 76 },
    { k: 'circle', x: 24, y: 24, r: 14 },
    { k: 'circle', x: 76, y: 24, r: 14 },
    { k: 'circle', x: 24, y: 76, r: 14 },
    { k: 'circle', x: 76, y: 76, r: 14 },
    { k: 'circle', x: 50, y: 50, r: 11, fill: true },
  ],
});
