// @ts-check
/**
 * Énigme « La mélodie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ total, attempts, solved }`.
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const C = Object.freeze({ wall: 0x14181c, neon: 0x5fd4e6, ok: 0x9fd88a });
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__melodyLayer';
/** Grille du haut-parleur dans l'image de la porte (coordonnées écran 960 × 540). */
const GRILLE = Object.freeze({ x: 377, y: 236, w: 206, h: 50 });

/** Décor : la salle des coffres d'une ancienne banque, porte ronde en acier avec une grille de haut-parleur. */
const IMAGES = Object.freeze({
  'melody-bg': new URL('./assets/background.webp', import.meta.url).href,
});

/**
 * @param {any} scene Phaser.Scene
 * @param {{ total: number, attempts: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'melody-bg');
  const color = view.solved ? C.ok : C.neon;

  const g = scene.add.graphics();
  layer.add(g);
  if (!ready) {
    // Porte dessinée (secours, si l'image n'est pas chargée)
    g.fillStyle(C.wall, 1).fillRoundedRect(280, 120, 400, 370, 18);
    g.lineStyle(3, color, 0.8).strokeRoundedRect(280, 120, 400, 370, 18);
    g.fillStyle(0x0b0b0c, 1).fillRect(GRILLE.x, GRILLE.y, GRILLE.w, GRILLE.h);
  }
  layer.add(
    scene.add
      .text(480, GRILLE.y - 22, 'SERRURE VOCALE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#8fe6f2',
        backgroundColor: 'rgba(12,16,20,0.85)',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0.5),
  );

  // Onde qui ondule dans la grille du haut-parleur
  const bars = 24;
  const step = (GRILLE.w - 24) / (bars - 1);
  const mid = GRILLE.y + GRILLE.h / 2;
  for (let i = 0; i < bars; i += 1) {
    const x = GRILLE.x + 12 + i * step;
    const bar = scene.add.rectangle(x, mid, 6, 11, color, 0.9);
    layer.add(bar);
    if (!view.solved && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      scene.tweens.add({
        targets: bar,
        scaleY: 1.5 + ((i * 7) % 5) * 0.6,
        duration: 300 + ((i * 53) % 400),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  // Une pastille par note attendue, sous la grille
  const dotsY = GRILLE.y + GRILLE.h + 34;
  const dotsW = (view.total - 1) * 30;
  g.fillStyle(0x0c1014, 0.85).fillRoundedRect(480 - dotsW / 2 - 24, dotsY - 18, dotsW + 48, 36, 8);
  for (let i = 0; i < view.total; i += 1) {
    g.lineStyle(2, color, 1).strokeCircle(480 - dotsW / 2 + i * 30, dotsY, 9);
  }
  layer.add(
    scene.add
      .text(480, dotsY + 30, `${view.total} notes`, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#e6eef4',
        backgroundColor: 'rgba(12,16,20,0.85)',
        padding: { x: 6, y: 1 },
      })
      .setOrigin(0.5),
  );
  if (view.solved) {
    comicCaption(scene, layer, 480, 490, 'Mélodie reconnue : la porte s’ouvre.');
  } else {
    const style = {
      fontFamily: FONT_BODY,
      fontStyle: 'bold',
      backgroundColor: 'rgba(12,16,20,0.92)',
      padding: { x: 14, y: 4 },
    };
    layer.add(
      scene.add
        .text(480, 424, 'Recomposez la mélodie pour ouvrir la porte.', {
          ...style,
          fontSize: '30px',
          color: '#ffffff',
        })
        .setOrigin(0.5),
    );
    layer.add(
      scene.add
        .text(480, 494, 'Montez le son de vos téléphones', {
          ...style,
          fontSize: '24px',
          color: '#ffe2a4',
        })
        .setOrigin(0.5),
    );
  }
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
