// @ts-check
/**
 * Les pigments, version 3 (écran commun, Phaser 3). Zone de 960 × 540.
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

/** @typedef {import('./server.js').ScreenView} ScreenView */

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_UI = 'Arial, sans-serif';
const LAYER = '__pigmentsLayer';
const INK = 0x0b0b0c;
const BOWL = { x: 480, y: 411 };

const IMAGES = Object.freeze({
  'pigments-bg': new URL('./assets/background.webp', import.meta.url).href,
  'pigments-fresco': new URL('./assets/fresco.webp', import.meta.url).href,
});
/** Zone d'enduit nu dans l'image de la fresque (fractions de sa taille). */
const PATCH = Object.freeze({ x: 0.69, y: 0.325, w: 0.45, h: 0.43 });
/** Cadre maximal de la fresque, entre l’objectif et les messages du godet. */
const FRESCO = Object.freeze({ x: 480, y: 195, w: 440, h: 260 });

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
  const amounts = view.contents.map(
    ({ pigment, amount }) => `${pigment} : ${amount} ${amount > 1 ? 'parts' : 'part'}`,
  );
  const labels = amounts.length ? amounts : ['Godet vide'];
  labels.forEach((label, index) => {
    const row = Math.floor(index / 3);
    const column = index % 3;
    const columns = Math.min(3, labels.length - row * 3);
    const left = x + (column - (columns - 1) / 2) * 295;
    const caption = scene.add
      .text(left, 486 + row * 30, label, {
        fontFamily: FONT_UI,
        fontSize: '19px',
        color: '#fff2d6',
        backgroundColor: '#201810',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0.5);
    caption.setScale(Math.min(1, 275 / caption.width), 1);
    layer.add(caption);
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
    fresco.setScale(Math.min(FRESCO.w / fresco.width, FRESCO.h / fresco.height));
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
    g.fillStyle(0xd9c3a0).fillRect(262, 70, 436, 250);
    g.lineStyle(5, INK).strokeRect(262, 70, 436, 250);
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

  layer.add(
    scene.add
      .text(
        480,
        31,
        view.solved ? 'La fresque est achevée.' : 'Recréez la couleur de la fresque.',
        {
          fontFamily: FONT_UI,
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#fff2d6',
          backgroundColor: '#201810',
          padding: { x: 14, y: 5 },
        },
      )
      .setOrigin(0.5),
  );
  if (view.feedback) comicCaption(scene, layer, 480, 352, view.feedback);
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
