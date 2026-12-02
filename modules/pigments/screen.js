// @ts-check
/**
 * Énigme « Les pigments » (rendu sur l'écran commun, Phaser 3, Alan).
 * Direction artistique : bande dessinée noire (docs/direction-artistique-enigmes.md).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ target: '#rrggbb', jars: string[], count, solved }`.
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__pigmentsLayer';
const INK = 0x0b0b0c;

const IMAGES = Object.freeze({
  'florence-bg': new URL('../kit/backgrounds/florence-1503.webp', import.meta.url).href,
  'pigments-jar': new URL('./assets/jar.webp', import.meta.url).href,
});
/** Étiquette dans l'image du pot (fractions de sa taille). */
const JAR_LABEL = Object.freeze({ y: 0.58, w: 0.74 });

/** @param {string} css ex. '#3f8a4c' */
const hex = (css) => Number.parseInt(css.replace('#', ''), 16);

/**
 * @param {any} scene Phaser.Scene
 * @param {{ target: string, jars: string[], count: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'florence-bg');

  // La fresque, peinte sur le mur libre de l'atelier
  const [x0, y0, w, h] = [262, 92, 436, 250];
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(INK, 0.55).fillRect(x0 + 6, y0 + 6, w, h);
  g.fillStyle(0xd9c3a0, 1).fillRect(x0, y0, w, h);
  g.fillStyle(0x6f9bc0, 1).fillRect(x0 + 14, y0 + 14, w - 28, 120);
  g.fillStyle(0x7f9a5a, 1)
    .fillEllipse(x0 + 140, y0 + 190, 230, 90)
    .fillEllipse(x0 + 300, y0 + 196, 240, 84);
  g.fillStyle(0xb0623e, 1)
    .fillRect(x0 + 70, y0 + 110, 46, 70)
    .fillTriangle(x0 + 62, y0 + 110, x0 + 124, y0 + 110, x0 + 93, y0 + 80);
  g.lineStyle(5, INK, 1).strokeRect(x0, y0, w, h);
  g.lineStyle(2, INK, 0.8).strokeRect(x0 + 14, y0 + 14, w - 28, h - 28);

  // La zone inachevée : la couleur à retrouver
  const patch = scene.add.graphics();
  layer.add(patch);
  patch.fillStyle(hex(view.target), 1).fillEllipse(x0 + 300, y0 + 110, 150, 96);
  patch.lineStyle(4, INK, 1).strokeEllipse(x0 + 300, y0 + 110, 150, 96);
  if (!view.solved) {
    layer.add(
      scene.add
        .text(x0 + 300, y0 + 110, '?', {
          fontFamily: FONT_DISPLAY,
          fontSize: '40px',
          color: '#201810',
        })
        .setOrigin(0.5)
        .setAlpha(0.6),
    );
  }

  // Pots fermés : on ne voit que l'étiquette italienne
  const gap = 760 / view.jars.length;
  view.jars.forEach((jar, i) => {
    const x = 100 + gap * (i + 0.5);
    const base = 470;
    let labelY = 464;
    let labelW = 60;
    if (ready) {
      const img = scene.add.image(x, base, 'pigments-jar').setOrigin(0.5, 1);
      img.setScale(Math.min(110 / img.width, 120 / img.height));
      layer.add(img);
      labelY = base - img.displayHeight + img.displayHeight * JAR_LABEL.y;
      labelW = img.displayWidth * JAR_LABEL.w;
    } else {
      const p = scene.add.graphics();
      layer.add(p);
      p.fillStyle(0x9c5b35, 1).fillRoundedRect(x - 34, 432, 68, 62, 14);
      p.fillStyle(0xf0e2c0, 1).fillRect(x - 30, 452, 60, 24);
      p.lineStyle(3, INK, 1).strokeRoundedRect(x - 34, 432, 68, 62, 14);
    }
    layer.add(
      scene.add
        .text(x, labelY, jar, {
          fontFamily: FONT_DOC,
          fontSize: jar.length > 9 ? '11px' : '13px',
          color: '#201810',
          align: 'center',
          wordWrap: { width: labelW - 6 },
        })
        .setOrigin(0.5),
    );
  });

  comicCaption(
    scene,
    layer,
    480,
    370,
    view.solved
      ? 'La fresque est achevée.'
      : `Retrouvez cette couleur en mélangeant ${view.count} pigments.`,
  );
  return layer;
}

/**
 * @param {any} scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer || result !== 'error') return;
  if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
