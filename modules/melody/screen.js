// @ts-check
/**
 * Énigme « La mélodie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ total, attempts, solved }`.
 */
import { prepareLayer } from '../kit/assets.js';

const C = Object.freeze({ wall: 0x0b1424, neon: 0x4fd1ff, ok: 0x6fe3a1 });
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__melodyLayer';

/** Décor commun de Néo-Paris (bande dessinée noire, modules/kit/backgrounds). */
const IMAGES = Object.freeze({
  'neo-bg': new URL('../kit/backgrounds/neo-paris-2087.webp', import.meta.url).href,
});

/**
 * @param {any} scene Phaser.Scene
 * @param {{ total: number, attempts: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, IMAGES, render, 'neo-bg');
  const color = view.solved ? C.ok : C.neon;

  const g = scene.add.graphics();
  layer.add(g);
  // Porte blindée
  g.fillStyle(C.wall, 1).fillRoundedRect(280, 120, 400, 370, 18);
  g.lineStyle(3, color, 0.8).strokeRoundedRect(280, 120, 400, 370, 18);
  g.lineStyle(2, color, 0.35).lineBetween(480, 130, 480, 480);
  layer.add(
    scene.add
      .text(480, 150, 'SERRURE VOCALE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '20px',
        color: '#4fd1ff',
      })
      .setOrigin(0.5),
  );

  // Onde qui ondule : une barre par note attendue, plus des barres de décor
  const bars = 24;
  for (let i = 0; i < bars; i += 1) {
    const x = 316 + i * 14;
    const bar = scene.add.rectangle(x, 300, 8, 20, color, 0.85);
    layer.add(bar);
    if (!view.solved && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      scene.tweens.add({
        targets: bar,
        scaleY: 2 + ((i * 7) % 5),
        duration: 300 + ((i * 53) % 400),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  for (let i = 0; i < view.total; i += 1) {
    g.lineStyle(2, color, 1).strokeCircle(480 - ((view.total - 1) * 36) / 2 + i * 36, 410, 11);
  }
  layer.add(
    scene.add
      .text(480, 446, `${view.total} notes`, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#7fa6c9',
      })
      .setOrigin(0.5),
  );
  layer.add(
    scene.add
      .text(
        480,
        514,
        view.solved
          ? 'Mélodie reconnue : la porte s’ouvre.'
          : 'Les auditeurs ont la mélodie, le musicien a les pads. Écoutez-vous !',
        { fontFamily: FONT_BODY, fontSize: '15px', color: '#e4ddcc' },
      )
      .setOrigin(0.5),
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
