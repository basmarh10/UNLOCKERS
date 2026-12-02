// @ts-check
/**
 * Énigme « L'autopsie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ bodies, lantern, lifted, caughtAt, step, identified, solved }`.
 */

const C = Object.freeze({
  floor: 0x111a18,
  tile: 0x16211e,
  table: 0x4a4f4c,
  drape: 0xe8e2d4,
  drapeShade: 0xc9c1ae,
  lamp: 0xf2c46b,
  red: 0xb3362b,
  jade: 0x6fae97,
});
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__autopsyLayer';
const LAMP_X = '__autopsyLampX';

const tableX = (/** @type {number} */ i) => 150 + i * 165;
const TABLE_Y = 360;

/**
 * @param {any} scene Phaser.Scene
 * @param {{ bodies: number, lantern: number, lifted: number | null, caughtAt: number | null, step: number, identified: number | null, solved: boolean }} view
 */
export function render(scene, view) {
  scene[LAYER]?.destroy(true);
  const layer = scene.add.container(0, 0);
  scene[LAYER] = layer;

  const g = scene.add.graphics();
  layer.add(g);
  // Carrelage de la morgue
  g.fillStyle(C.floor, 1).fillRect(40, 110, 880, 410);
  g.lineStyle(1, C.tile, 1);
  for (let x = 40; x <= 920; x += 44) g.lineBetween(x, 110, x, 520);
  for (let y = 110; y <= 520; y += 44) g.lineBetween(40, y, 920, y);
  layer.add(
    scene.add
      .text(480, 132, '停尸房  ·  MORGUE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '22px',
        color: '#c9a24a',
      })
      .setOrigin(0.5),
  );

  // Faisceau de la lanterne (glisse depuis sa position précédente)
  const lampTarget = tableX(view.lantern);
  const lamp = scene.add.container(scene[LAMP_X] ?? lampTarget, 0);
  const beam = scene.add.graphics();
  beam.fillStyle(C.lamp, 0.16).fillTriangle(0, 170, -85, 440, 85, 440);
  beam.fillStyle(C.lamp, 1).fillCircle(0, 168, 9);
  beam.lineStyle(2, 0x6b5a44, 1).lineBetween(0, 110, 0, 160);
  lamp.add(beam);
  layer.add(lamp);
  scene.tweens.add({ targets: lamp, x: lampTarget, duration: 450, ease: 'Sine.easeInOut' });
  scene[LAMP_X] = lampTarget;

  for (let i = 0; i < view.bodies; i += 1) {
    const x = tableX(i);
    const t = scene.add.graphics();
    layer.add(t);
    t.fillStyle(C.table, 1).fillRoundedRect(x - 62, TABLE_Y + 34, 124, 14, 4);
    t.fillRect(x - 54, TABLE_Y + 48, 8, 60).fillRect(x + 46, TABLE_Y + 48, 8, 60);
    const lifted = view.lifted === i;
    const identified = view.identified === i;
    const drapeColor = view.caughtAt === i ? C.red : C.drape;
    if (lifted) {
      // Drap replié : le corps n'est visible que sur le téléphone de l'examinateur
      t.fillStyle(C.drapeShade, 1).fillRoundedRect(x - 60, TABLE_Y + 16, 120, 22, 10);
      t.fillStyle(0x2b2118, 0.6).fillRoundedRect(x - 50, TABLE_Y - 6, 100, 24, 12);
    } else {
      t.fillStyle(drapeColor, 1).fillRoundedRect(x - 60, TABLE_Y - 8, 120, 46, 18);
      t.fillStyle(drapeColor, 1).fillCircle(x - 42, TABLE_Y - 10, 16); // la tête sous le drap
      t.fillStyle(C.drapeShade, 1).fillRoundedRect(x - 60, TABLE_Y + 26, 120, 12, 6);
    }
    if (identified) t.lineStyle(4, C.jade, 1).strokeRoundedRect(x - 70, TABLE_Y - 34, 140, 90, 12);
    layer.add(
      scene.add
        .text(x, TABLE_Y + 124, `N° ${i + 1}`, {
          fontFamily: FONT_DOC,
          fontSize: '16px',
          color: '#e8dcc0',
        })
        .setOrigin(0.5),
    );
  }

  const caption =
    view.step === 1
      ? 'Trouvez Gu Sanye sans vous faire voir du gardien.'
      : view.solved
        ? 'L’arme a parlé.'
        : 'Une balle dans le corps : quelle arme a tiré ?';
  layer.add(
    scene.add
      .text(480, 500, caption, { fontFamily: FONT_BODY, fontSize: '16px', color: '#e4ddcc' })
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
  if (!layer) return;
  if (result === 'error' && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
