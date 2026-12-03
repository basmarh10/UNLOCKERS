// @ts-check
/**
 * Les pigments, version 3 (écran commun, Phaser 3). Zone de 960 × 540.
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

/** @typedef {import('./server.js').ScreenView} ScreenView */

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__pigmentsLayer';
const INK = 0x0b0b0c;
const BOWL = { x: 480, y: 460 };

const IMAGES = Object.freeze({
  'pigments-bg': new URL('./assets/background.webp', import.meta.url).href,
  'pigments-fresco': new URL('./assets/fresco.webp', import.meta.url).href,
});
/** Zone d'enduit nu dans l'image de la fresque (fractions de sa taille). */
const PATCH = Object.freeze({ x: 0.69, y: 0.325, w: 0.45, h: 0.43 });
/** Fresque affichée : centre et largeur. */
const FRESCO = Object.freeze({ x: 480, y: 212, w: 440 });

/** @param {string} css */
const hex = (css) => Number.parseInt(css.slice(1), 16);

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {any} scene
 * @param {any} layer
 * @param {ScreenView} view
 */
function drawBowl(scene, layer, view) {
  const { x, y } = BOWL;
  const bowl = scene.add.graphics();
  layer.add(bowl);
  bowl.fillStyle(INK, 0.55).fillEllipse(x, y + 56, 320, 24);
  bowl.fillStyle(0x714029).fillEllipse(x, y + 15, 310, 81);
  bowl.lineStyle(4, INK).strokeEllipse(x, y + 15, 310, 81);
  bowl.fillStyle(0xbd804d).fillEllipse(x, y, 348, 62);
  bowl.lineStyle(4, INK).strokeEllipse(x, y, 348, 62);
  bowl.fillStyle(0x34251f).fillEllipse(x, y, 317, 43);
  if (view.mix) {
    bowl.fillStyle(hex(view.mix)).fillEllipse(x, y + 2, 304, 34);
    bowl.lineStyle(2, 0xf6e6c6, 0.4).lineBetween(x - 86, y - 5, x - 36, y - 5);
  }
  layer.add(
    scene.add
      .text(x, y + 43, view.mix ? 'Godet' : 'Godet vide', {
        fontFamily: FONT_DOC,
        fontSize: '15px',
        color: '#f4e3bf',
      })
      .setOrigin(0.5),
  );

  view.holding.forEach(({ color }, index) => {
    const offset = index - (view.holding.length - 1) / 2;
    const topX = x + offset * 46;
    const endX = x + offset * 34;
    const topY = y - 57;
    const paint = hex(color);
    bowl.lineStyle(9, INK, 0.8).lineBetween(topX, topY, endX, y);
    bowl.lineStyle(5, paint).lineBetween(topX, topY, endX, y);
    bowl.lineStyle(2, paint, 0.9).strokeEllipse(endX, y + 1, 23, 8);
    if (reducedMotion()) return;
    const drop = scene.add.circle(topX, topY, 2, 0xfff0ce, 0.8);
    layer.add(drop);
    const flow = scene.tweens.add({
      targets: drop,
      x: endX,
      y,
      duration: 360,
      delay: index * 75,
      repeat: -1,
    });
    drop.once('destroy', () => flow.remove());
  });
}

/**
 * @param {any} scene Phaser.Scene
 * @param {ScreenView} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'pigments-bg');
  const g = scene.add.graphics();
  layer.add(g);

  // La fresque ou un panneau de secours pendant le chargement.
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
    g.fillStyle(0xd9c3a0).fillRect(262, 92, 436, 250);
    g.lineStyle(5, INK).strokeRect(262, 92, 436, 250);
  }

  const paint = scene.add.graphics();
  layer.add(paint);
  paint.fillStyle(hex(view.target)).fillEllipse(patch.x, patch.y, patch.w, patch.h);
  paint.lineStyle(3, INK).strokeEllipse(patch.x, patch.y, patch.w, patch.h);
  if (!view.solved) {
    layer.add(
      scene.add
        .text(patch.x, patch.y, '?', {
          fontFamily: FONT_DISPLAY,
          fontSize: '38px',
          color: '#fff2d6',
          stroke: '#201810',
          strokeThickness: 4,
        })
        .setOrigin(0.5),
    );
  }

  comicCaption(
    scene,
    layer,
    480,
    378,
    view.solved
      ? 'La fresque est achevée.'
      : 'Mélangez la couleur de la fresque : le maître d’atelier voit la vraie teinte.',
  );
  drawBowl(scene, layer, view);
  return layer;
}

/**
 * @param {any} scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (layer && result === 'error' && !reducedMotion()) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
