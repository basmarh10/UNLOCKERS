// @ts-check
/**
 * Énigme « Le codex miroir » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ parts: [{ number, icon, active }], progress, total, solved }`.
 * Décor : l'atelier de Léonard (bande dessinée noire, modules/kit/backgrounds).
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const C = Object.freeze({
  parchment: 0xe9d9b4,
  parchmentDark: 0xcdb98c,
  ink: 0x4a3420,
  sepia: 0x8a5a2b,
  jade: 0x4f8a6b,
});
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__codexLayer';

/** Décor commun de Florence (modules/kit/backgrounds). */
const IMAGES = Object.freeze({
  'florence-bg': new URL('../kit/backgrounds/florence-1503.webp', import.meta.url).href,
});

/**
 * Petit pictogramme à l'encre pour chaque pièce.
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {string} icon
 * @param {number} x
 * @param {number} y
 * @param {number} color
 */
function drawIcon(g, icon, x, y, color) {
  g.lineStyle(3, color, 1);
  g.fillStyle(color, 1);
  if (icon === 'wheel') {
    g.strokeCircle(x, y, 20);
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      g.lineBetween(x, y, x + Math.cos(a) * 20, y + Math.sin(a) * 20);
    }
  } else if (icon === 'lever') {
    g.lineBetween(x - 18, y + 16, x + 14, y - 18);
    g.fillCircle(x + 14, y - 18, 6);
    g.fillRect(x - 24, y + 14, 20, 6);
  } else if (icon === 'rope') {
    for (let i = -18; i < 18; i += 6) g.strokeCircle(x + i * 0.3, y + i, 4);
  } else if (icon === 'sail') {
    g.fillTriangle(x - 16, y + 18, x + 16, y + 18, x - 4, y - 20);
    g.lineBetween(x - 4, y - 20, x - 4, y + 22);
  } else if (icon === 'screw') {
    g.strokeRect(x - 6, y - 20, 12, 40);
    for (let i = -16; i <= 16; i += 8) g.lineBetween(x - 10, i + y, x + 10, i + y + 4);
  } else if (icon === 'wing') {
    g.beginPath();
    g.moveTo(x - 22, y + 10);
    g.lineTo(x + 22, y - 16);
    g.lineTo(x + 10, y + 4);
    g.lineTo(x + 18, y + 14);
    g.closePath();
    g.strokePath();
    for (let i = -10; i <= 10; i += 10) g.lineBetween(x + i - 4, y + 2, x + i + 4, y + 14);
  }
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ parts: { number: number, icon: string, active: boolean }[], progress: number, total: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'florence-bg');

  // Grande page de codex épinglée sur le mur libre de l'atelier
  const g = scene.add.graphics();
  layer.add(g);
  const [x0, y0, w, h] = ready ? [250, 92, 460, 430] : [96, 104, 768, 412];
  g.fillStyle(0x0b0b0c, 0.6).fillRect(x0 + 6, y0 + 6, w, h);
  g.fillStyle(C.parchmentDark, 1).fillRect(x0, y0, w, h);
  g.fillStyle(C.parchment, 1).fillRect(x0 + 8, y0 + 8, w - 16, h - 16);
  g.lineStyle(4, 0x0b0b0c, 1).strokeRect(x0, y0, w, h);
  // Croquis de la machine volante : un corps et deux grandes ailes, à l'encre pâle
  g.lineStyle(2, C.sepia, 0.35);
  g.strokeEllipse(480, 330, 120, 50);
  g.beginPath();
  g.moveTo(430, 322);
  g.lineTo(285, 250);
  g.lineTo(320, 350);
  g.closePath();
  g.strokePath();
  g.beginPath();
  g.moveTo(530, 322);
  g.lineTo(675, 250);
  g.lineTo(640, 350);
  g.closePath();
  g.strokePath();

  layer.add(
    scene.add
      .text(480, y0 + 30, 'CODEX · LEONARDO', {
        fontFamily: FONT_DISPLAY,
        fontSize: '22px',
        color: '#8a5a2b',
      })
      .setOrigin(0.5),
  );
  // Une ligne en écriture miroir, pour l'ambiance
  layer.add(
    scene.add
      .text(480, y0 + 60, 'la macchina vola solo con ordine', {
        fontFamily: FONT_DOC,
        fontSize: '16px',
        color: '#8a5a2b',
      })
      .setOrigin(0.5)
      .setScale(-1, 1)
      .setAlpha(0.6),
  );

  const positions = ready
    ? [
        [320, 230],
        [480, 205],
        [640, 230],
        [320, 410],
        [480, 440],
        [640, 410],
      ]
    : [
        [230, 250],
        [360, 410],
        [480, 230],
        [600, 410],
        [730, 250],
        [480, 440],
      ];
  view.parts.forEach((part, i) => {
    const [x, y] = positions[i % positions.length];
    const color = part.active ? C.jade : C.ink;
    const p = scene.add.graphics();
    layer.add(p);
    p.fillStyle(0xf6ecd2, 1).fillCircle(x, y, 38);
    p.lineStyle(4, part.active ? color : 0x0b0b0c, 1).strokeCircle(x, y, 38);
    drawIcon(p, part.icon, x, y - 4, color);
    layer.add(
      scene.add
        .text(x + 30, y - 40, String(part.number), {
          fontFamily: FONT_DISPLAY,
          fontSize: '22px',
          color: part.active ? '#4f8a6b' : '#4a3420',
        })
        .setOrigin(0.5),
    );
  });

  comicCaption(
    scene,
    layer,
    480,
    506,
    view.solved
      ? 'La machine prend son envol.'
      : `Pièces actionnées dans l’ordre : ${view.progress} / ${view.total}`,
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
