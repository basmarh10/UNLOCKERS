// @ts-check
/**
 * Énigme « Les pigments » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ target: '#rrggbb', jars: string[], count, solved }`.
 */

const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__pigmentsLayer';

/** @param {string} css ex. '#3f8a4c' */
const hex = (css) => Number.parseInt(css.replace('#', ''), 16);

/**
 * @param {any} scene Phaser.Scene
 * @param {{ target: string, jars: string[], count: number, solved: boolean }} view
 */
export function render(scene, view) {
  scene[LAYER]?.destroy(true);
  const layer = scene.add.container(0, 0);
  scene[LAYER] = layer;

  const g = scene.add.graphics();
  layer.add(g);
  // Mur d'enduit et fresque (arches, ciel, collines)
  g.fillStyle(0xd9c3a0, 1).fillRoundedRect(110, 104, 740, 300, 8);
  g.fillStyle(0x9fbbd0, 1).fillRect(140, 130, 680, 150);
  g.fillStyle(0x7f9a5a, 1).fillEllipse(300, 300, 380, 120).fillEllipse(640, 310, 420, 110);
  g.fillStyle(0xb0623e, 1).fillRect(220, 200, 60, 90).fillTriangle(210, 200, 290, 200, 250, 165);
  g.lineStyle(10, 0xc2a476, 1).strokeRoundedRect(140, 130, 680, 250, 6);

  // La zone inachevée : la couleur à retrouver
  const patch = scene.add.graphics();
  layer.add(patch);
  patch.fillStyle(hex(view.target), 1).fillEllipse(600, 215, 190, 120);
  patch.lineStyle(3, 0x4a3420, 0.8).strokeEllipse(600, 215, 190, 120);
  if (!view.solved) {
    layer.add(
      scene.add
        .text(600, 215, '?', { fontFamily: FONT_DISPLAY, fontSize: '42px', color: '#2b2118' })
        .setOrigin(0.5)
        .setAlpha(0.55),
    );
  }

  layer.add(
    scene.add
      .text(480, 118, 'BOTTEGA DI LEONARDO  ·  LA FRESQUE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#4a3420',
      })
      .setOrigin(0.5),
  );

  // Pots fermés : on ne voit que l'étiquette italienne
  const gap = 760 / view.jars.length;
  view.jars.forEach((jar, i) => {
    const x = 100 + gap * (i + 0.5);
    const p = scene.add.graphics();
    layer.add(p);
    p.fillStyle(0x9c5b35, 1).fillRoundedRect(x - 34, 432, 68, 62, 14);
    p.fillStyle(0x7a4428, 1).fillRoundedRect(x - 38, 424, 76, 14, 6);
    p.fillStyle(0xf0e2c0, 1).fillRect(x - 30, 452, 60, 24);
    layer.add(
      scene.add
        .text(x, 464, jar, {
          fontFamily: FONT_DOC,
          fontSize: jar.length > 9 ? '10px' : '12px',
          color: '#2b2118',
        })
        .setOrigin(0.5),
    );
  });

  layer.add(
    scene.add
      .text(
        480,
        512,
        view.solved
          ? 'La fresque est achevée.'
          : `Retrouvez cette couleur en mélangeant ${view.count} pigments.`,
        { fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '15px', color: '#e4ddcc' },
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
