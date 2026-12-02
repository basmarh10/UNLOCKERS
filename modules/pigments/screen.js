// @ts-check
/**
 * Énigme « Les pigments » (rendu sur l'écran commun, Phaser 3, Alan).
 * Direction artistique : bande dessinée noire (docs/direction-artistique-enigmes.md).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ target: '#rrggbb', jars: string[], count, solved }`.
 *
 * Images : la chapelle en chantier (décor), la fresque avec sa zone d'enduit nu (la couleur
 * à retrouver y est peinte par le jeu), le pot de pigment.
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__pigmentsLayer';
const INK = 0x0b0b0c;

const IMAGES = Object.freeze({
  'pigments-bg': new URL('./assets/background.webp', import.meta.url).href,
  'pigments-fresco': new URL('./assets/fresco.webp', import.meta.url).href,
  'pigments-jar': new URL('./assets/jar.webp', import.meta.url).href,
});
/** Zone d'enduit nu dans l'image de la fresque (fractions de sa taille). */
const PATCH = Object.freeze({ x: 0.726, y: 0.294, w: 0.41, h: 0.365 });
/** Étiquette dans l'image du pot (fractions de sa taille). */
const JAR_LABEL = Object.freeze({ y: 0.58, w: 0.74 });
/** Fresque affichée : centre et largeur. */
const FRESCO = Object.freeze({ x: 480, y: 212, w: 440 });

/** @param {string} css ex. '#3f8a4c' */
const hex = (css) => Number.parseInt(css.replace('#', ''), 16);

/**
 * @param {any} scene Phaser.Scene
 * @param {{ target: string, jars: string[], count: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'pigments-bg');
  const g = scene.add.graphics();
  layer.add(g);

  // La fresque (image) ou son dessin de secours
  let patch = { x: FRESCO.x + 80, y: FRESCO.y - 30, w: 150, h: 96 };
  if (ready) {
    const fresco = scene.add.image(FRESCO.x, FRESCO.y, 'pigments-fresco');
    fresco.setScale(FRESCO.w / fresco.width);
    const fw = fresco.displayWidth;
    const fh = fresco.displayHeight;
    g.fillStyle(INK, 0.6).fillRect(FRESCO.x - fw / 2 + 6, FRESCO.y - fh / 2 + 6, fw, fh);
    layer.add(fresco);
    patch = {
      x: FRESCO.x - fw / 2 + fw * PATCH.x,
      y: FRESCO.y - fh / 2 + fh * PATCH.y,
      w: fw * PATCH.w,
      h: fh * PATCH.h,
    };
  } else {
    g.fillStyle(0xd9c3a0, 1).fillRect(262, 92, 436, 250);
    g.lineStyle(5, INK, 1).strokeRect(262, 92, 436, 250);
  }

  // La couleur à retrouver, peinte dans la zone d'enduit nu
  const paint = scene.add.graphics();
  layer.add(paint);
  paint.fillStyle(hex(view.target), 1).fillEllipse(patch.x, patch.y, patch.w, patch.h);
  paint.lineStyle(3, INK, 1).strokeEllipse(patch.x, patch.y, patch.w, patch.h);
  if (!view.solved) {
    layer.add(
      scene.add
        .text(patch.x, patch.y, '?', {
          fontFamily: FONT_DISPLAY,
          fontSize: '36px',
          color: '#201810',
        })
        .setOrigin(0.5)
        .setAlpha(0.6),
    );
  }

  comicCaption(
    scene,
    layer,
    480,
    372,
    view.solved
      ? 'La fresque est achevée.'
      : `Retrouvez cette couleur en mélangeant ${view.count} pigments.`,
  );

  // Étagère sombre : les pots clairs ressortent bien
  g.fillStyle(INK, 0.55).fillRect(66, 404, 836, 132);
  g.fillStyle(0x2a1a10, 1).fillRect(60, 398, 836, 132);
  g.fillStyle(0x4a2e1a, 1).fillRect(60, 506, 836, 16);
  g.lineStyle(4, INK, 1).strokeRect(60, 398, 836, 132);

  // Pots fermés : on ne voit que l'étiquette italienne
  const gap = 800 / view.jars.length;
  view.jars.forEach((jar, i) => {
    const x = 78 + gap * (i + 0.5);
    const base = 512;
    let labelY = 470;
    let labelW = 60;
    if (ready) {
      const img = scene.add.image(x, base, 'pigments-jar').setOrigin(0.5, 1);
      img.setScale(Math.min(104 / img.width, 104 / img.height));
      layer.add(img);
      labelY = base - img.displayHeight + img.displayHeight * JAR_LABEL.y;
      labelW = img.displayWidth * JAR_LABEL.w;
    } else {
      const p = scene.add.graphics();
      layer.add(p);
      p.fillStyle(0x9c5b35, 1).fillRoundedRect(x - 34, 440, 68, 62, 14);
      p.fillStyle(0xf0e2c0, 1).fillRect(x - 30, 458, 60, 24);
      p.lineStyle(3, INK, 1).strokeRoundedRect(x - 34, 440, 68, 62, 14);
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
