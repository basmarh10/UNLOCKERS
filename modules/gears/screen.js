// @ts-check
/**
 * Énigme « Les engrenages » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ paths: { A: string[], B: string[] }, solved, engaged }`.
 */

const C = Object.freeze({ wood: 0x6b4a2b, brass: 0xc9a24a, dark: 0x3b2a18, sail: 0xe9d9b4 });
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__gearsLayer';
const CRANK = { x: 130, y: 300 };
const WING = { x: 830, y: 300 };

/**
 * Une roue dentée dans son propre conteneur (pour pouvoir la faire tourner).
 * @param {any} scene
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} color
 */
function gear(scene, x, y, r, color) {
  const box = scene.add.container(x, y);
  const g = scene.add.graphics();
  const teeth = Math.max(8, Math.round(r / 4));
  g.fillStyle(color, 1);
  for (let i = 0; i < teeth; i += 1) {
    const a = (i * Math.PI * 2) / teeth;
    g.fillCircle(Math.cos(a) * r, Math.sin(a) * r, 5);
  }
  g.fillCircle(0, 0, r - 2);
  g.fillStyle(C.dark, 1).fillCircle(0, 0, r * 0.35);
  g.lineStyle(2, C.dark, 0.6)
    .lineBetween(-r * 0.7, 0, r * 0.7, 0)
    .lineBetween(0, -r * 0.7, 0, r * 0.7);
  box.add(g);
  return box;
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ paths: { A: string[], B: string[] }, solved: boolean, engaged: { path: string, dir: string } | null }} view
 */
export function render(scene, view) {
  scene[LAYER]?.destroy(true);
  const layer = scene.add.container(0, 0);
  scene[LAYER] = layer;
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(0x2b1f14, 1).fillRoundedRect(70, 110, 820, 400, 12);
  g.lineStyle(2, C.brass, 0.4).strokeRoundedRect(78, 118, 804, 384, 10);
  layer.add(
    scene.add
      .text(480, 136, 'LA MACHINE VOLANTE  ·  ENGRENAGES', {
        fontFamily: FONT_DISPLAY,
        fontSize: '20px',
        color: '#c9a24a',
      })
      .setOrigin(0.5),
  );

  /** @type {any[]} */
  const spinning = [];
  const crank = gear(scene, CRANK.x, CRANK.y, 34, C.brass);
  layer.add(crank);
  spinning.push(crank);
  layer.add(
    scene.add
      .text(CRANK.x, CRANK.y + 52, 'Manivelle', {
        fontFamily: FONT_DOC,
        fontSize: '14px',
        color: '#e8dcc0',
      })
      .setOrigin(0.5),
  );

  for (const [id, y] of /** @type {const} */ ([
    ['A', 205],
    ['B', 395],
  ])) {
    const names = view.paths[id];
    const step = 560 / (names.length + 1);
    const r = Math.min(40, step / 2 - 6);
    layer.add(
      scene.add.text(100, y - 10, id, {
        fontFamily: FONT_DISPLAY,
        fontSize: '22px',
        color: '#c9a24a',
      }),
    );
    g.lineStyle(3, C.wood, 1).lineBetween(CRANK.x, CRANK.y, 200 + step, y);
    g.lineBetween(200 + step * names.length, y, WING.x, WING.y);
    names.forEach((name, i) => {
      const x = 200 + step * (i + 1);
      const wheel = gear(scene, x, y, r, 0xa8823a);
      layer.add(wheel);
      if (view.engaged?.path === id) spinning.push(wheel);
      layer.add(
        scene.add
          .text(x, y + r + 16, name, { fontFamily: FONT_DOC, fontSize: '14px', color: '#e8dcc0' })
          .setOrigin(0.5),
      );
    });
  }

  const wingGear = gear(scene, WING.x, WING.y, 34, C.brass);
  layer.add(wingGear);
  spinning.push(wingGear);
  const sail = scene.add.graphics();
  sail.fillStyle(C.sail, 1).fillTriangle(0, 0, 90, -70, 60, 10);
  const wing = scene.add.container(WING.x, WING.y - 30, [sail]);
  layer.add(wing);
  layer.add(
    scene.add
      .text(WING.x, WING.y + 52, 'Aile', {
        fontFamily: FONT_DOC,
        fontSize: '14px',
        color: '#e8dcc0',
      })
      .setOrigin(0.5),
  );

  if (view.solved) {
    spinning.forEach((wheel, i) =>
      scene.tweens.add({ targets: wheel, angle: i % 2 ? -360 : 360, duration: 2400, repeat: -1 }),
    );
    scene.tweens.add({
      targets: wing,
      y: WING.y - 90,
      angle: -12,
      duration: 1200,
      ease: 'Sine.easeOut',
    });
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
