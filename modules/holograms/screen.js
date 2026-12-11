// @ts-check
/**
 * Énigme « Les hologrammes » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ founders: [{ number, name, lines }], solved, unmasked }`.
 */
import { prepareLayer } from '../kit/assets.js';

const C = Object.freeze({ holo: 0x5fd4e6, base: 0x3a4652, red: 0xe2582f });
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__hologramsLayer';
/** Pied des hologrammes : sur l'estrade du décor. */
const BASE_Y = 407;
const COLUMN_WIDTH = 174;

/** Décor : la galerie des fondateurs, une rotonde sous coupole de verre avec une estrade. */
const IMAGES = Object.freeze({
  'holograms-bg': new URL('./assets/background.webp', import.meta.url).href,
  'holograms-figure': new URL('./assets/hologram.webp', import.meta.url).href,
});

/**
 * @param {any} text Phaser.GameObjects.Text
 * @param {number} width
 * @param {number} height
 */
function fitText(text, width, height) {
  return text.setScale(Math.min(1, width / text.width, height / text.height));
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ founders: { number: number, name: string, lines: string[] }[], solved: boolean, unmasked: number | null }} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, IMAGES, render, 'holograms-bg');
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cartographer = view.founders.find((founder) => founder.number === view.unmasked);
  const objective = cartographer
    ? `Le Cartographe est ${cartographer.name}.`
    : 'Croisez vos souvenirs pour démasquer le Cartographe.';

  layer.add(
    fitText(
      scene.add
        .text(480, 128, objective, {
          fontFamily: FONT_BODY,
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#e6eef4',
          backgroundColor: 'rgba(12,16,20,0.9)',
          padding: { x: 14, y: 6 },
        })
        .setOrigin(0.5),
      896,
      52,
    ),
  );

  view.founders.forEach((f, i) => {
    const x = 112 + i * 184;
    const caught = view.unmasked === f.number;
    const color = caught ? C.red : C.holo;
    const figure = scene.add.container(x, 0);
    if (scene.textures.exists('holograms-figure')) {
      // Hologramme dessiné (fond noir lumineux) : mode additif, le noir disparaît.
      const img = scene.add.image(0, BASE_Y, 'holograms-figure').setOrigin(0.5, 1);
      img.setScale(205 / img.height).setBlendMode('ADD');
      if (caught) img.setTint(0xff7a4a);
      figure.add(img);
    } else {
      const g = scene.add.graphics();
      // Socle et faisceau du projecteur
      g.fillStyle(C.base, 1).fillEllipse(0, 330, 110, 26);
      g.fillStyle(color, 0.08).fillTriangle(-50, 330, 50, 330, 0, 160);
      // Silhouette
      g.fillStyle(color, 0.35).fillCircle(0, 192, 24);
      g.fillRoundedRect(-34, 220, 68, 96, 22);
      g.lineStyle(2, color, 0.9).strokeCircle(0, 192, 24).strokeRoundedRect(-34, 220, 68, 96, 22);
      figure.add(g);
    }
    layer.add(figure);
    if (!calm) {
      scene.tweens.add({
        targets: figure,
        alpha: 0.75,
        duration: 140 + i * 37,
        yoyo: true,
        repeat: -1,
        repeatDelay: 1800 + i * 400,
      });
    }
    layer.add(
      fitText(
        scene.add
          .text(x, 411, `${f.number}. ${f.name}`, {
            fontFamily: FONT_BODY,
            fontSize: '17px',
            color: caught ? '#ff9a6b' : '#e6eef4',
            fontStyle: 'bold',
            backgroundColor: 'rgba(12,16,20,0.9)',
            padding: { x: 6, y: 2 },
          })
          .setOrigin(0.5, 0),
        COLUMN_WIDTH,
        23,
      ),
    );
    layer.add(
      fitText(
        scene.add
          .text(x, 436, f.lines.join('\n'), {
            fontFamily: FONT_BODY,
            fontSize: '15px',
            color: '#e6eef4',
            backgroundColor: 'rgba(12,16,20,0.9)',
            padding: { x: 6, y: 3 },
            align: 'center',
            wordWrap: { width: COLUMN_WIDTH - 12 },
          })
          .setOrigin(0.5, 0),
        COLUMN_WIDTH,
        92,
      ),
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
