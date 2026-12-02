// @ts-check
/**
 * Énigme « Les hologrammes » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ founders: [{ number, name, lines }], solved, unmasked }`.
 */
import { prepareLayer } from '../kit/assets.js';

const C = Object.freeze({ holo: 0x4fd1ff, base: 0x1f3a5c, red: 0xff4f6d });
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__hologramsLayer';

/** Décor commun de Néo-Paris (bande dessinée noire, modules/kit/backgrounds). */
const IMAGES = Object.freeze({
  'neo-bg': new URL('../kit/backgrounds/neo-paris-2087.webp', import.meta.url).href,
  'holograms-figure': new URL('./assets/hologram.webp', import.meta.url).href,
});

/**
 * @param {any} scene Phaser.Scene
 * @param {{ founders: { number: number, name: string, lines: string[] }[], solved: boolean, unmasked: number | null }} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, IMAGES, render, 'neo-bg');
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  layer.add(
    scene.add
      .text(480, 122, 'LES FONDATEURS DE L’AGENCE  ·  QUI EST LE CARTOGRAPHE ?', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#4fd1ff',
      })
      .setOrigin(0.5),
  );

  view.founders.forEach((f, i) => {
    const x = 120 + i * 180;
    const caught = view.unmasked === f.number;
    const color = caught ? C.red : C.holo;
    const figure = scene.add.container(x, 0);
    if (scene.textures.exists('holograms-figure')) {
      // Hologramme dessiné (fond noir lumineux) : mode additif, le noir disparaît.
      const img = scene.add.image(0, 345, 'holograms-figure').setOrigin(0.5, 1);
      img.setScale(205 / img.height).setBlendMode('ADD');
      if (caught) img.setTint(0xff6f8a);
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
      scene.add
        .text(x, 360, `${f.number}. ${f.name}`, {
          fontFamily: FONT_BODY,
          fontSize: '14px',
          color: caught ? '#ff8c9c' : '#cfe9ff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5),
    );
    layer.add(
      scene.add
        .text(x, 380, f.lines.join('\n'), {
          fontFamily: FONT_BODY,
          fontSize: '11px',
          color: '#9cc2e0',
          align: 'center',
          lineSpacing: 3,
        })
        .setOrigin(0.5, 0),
    );
  });

  layer.add(
    scene.add
      .text(
        480,
        514,
        view.solved
          ? 'Le Cartographe est démasqué : c’est le fondateur de l’Agence.'
          : 'Croisez vos souvenirs : un seul fondateur correspond à tous.',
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
