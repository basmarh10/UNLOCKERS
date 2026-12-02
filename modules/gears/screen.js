// @ts-check
/**
 * Énigme « Les engrenages » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ paths: { A: string[], B: string[] }, solved, engaged }`.
 * Direction artistique : bande dessinée noire, décor de l'atelier (modules/kit/backgrounds).
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const IMAGES = Object.freeze({
  'florence-bg': new URL('../kit/backgrounds/florence-1503.webp', import.meta.url).href,
  'gears-gear': new URL('./assets/gear.webp', import.meta.url).href,
});
const INK = 0x0b0b0c;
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
  if (scene.textures.exists('gears-gear')) {
    const img = scene.add.image(0, 0, 'gears-gear');
    img.setScale((r * 2.2) / img.width);
    if (color === C.brass) img.setTint(0xffe3a0); // manivelle et aile : roues dorées
    box.add(img);
    return box;
  }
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
  const { layer, ready } = prepareLayer(scene, LAYER, view, IMAGES, render, 'florence-bg');
  const g = scene.add.graphics();
  layer.add(g);
  // Planche de bois sombre où Léonard monte son mécanisme
  g.fillStyle(INK, 0.5).fillRect(76, 116, 820, 380);
  g.fillStyle(0x2b1f14, ready ? 0.82 : 1).fillRect(70, 110, 820, 380);
  g.lineStyle(5, INK, 1).strokeRect(70, 110, 820, 380);
  comicCaption(scene, layer, 480, 110, 'La machine volante : faites monter l’aile');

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
          .text(x, y + r + 16, name, {
            fontFamily: FONT_DOC,
            fontSize: '14px',
            color: '#e8dcc0',
            backgroundColor: '#0b0b0c',
            padding: { x: 4, y: 1 },
          })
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
