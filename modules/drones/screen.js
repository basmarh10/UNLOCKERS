// @ts-check
/**
 * Énigme « Les drones » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * Les murs ne sont PAS dessinés : ils sont invisibles à l'écran (c'est l'énigme).
 */
import { comicCaption, prepareLayer } from '../kit/assets.js';

const C = Object.freeze({
  floor: 0x14181c,
  line: 0x3a4652,
  neon: 0x5fd4e6,
  exit: 0x9fd88a,
  drone: 0xe2582f,
});
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";
const LAYER = '__dronesLayer';

/** Décor : la salle de sécurité, dans une cave voûtée, avec un grand panneau sombre au centre. */
const IMAGES = Object.freeze({
  'drones-bg': new URL('./assets/background.webp', import.meta.url).href,
  'drones-drone': new URL('./assets/drone.webp', import.meta.url).href,
});
const MESSAGES = {
  wall: 'Mur laser !',
  drone: 'Repéré par un drone : retour au départ',
  trap: 'Piège déclenché : retour au départ',
};
const OBJECTIVE = 'Amenez l’agent jusqu’à la sortie verte.';
const PLAN_REMINDER = 'Les murs sont invisibles : guidez le pilote avec le plan';

/**
 * @param {any} scene Phaser.Scene
 * @param {any} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, IMAGES, render, 'drones-bg');

  const banner = { fontFamily: FONT_BODY, backgroundColor: '#14181c', color: '#ffffff' };
  layer.add(
    scene.add
      .text(480, 96, OBJECTIVE, {
        ...banner,
        fontSize: '22px',
        fontStyle: 'bold',
        padding: { x: 14, y: 5 },
      })
      .setOrigin(0.5),
  );

  const cell = Math.floor(230 / view.size);
  const ox = 480 - (cell * view.size) / 2;
  const oy = 160;
  const center = (/** @type {{ x: number, y: number }} */ c) => ({
    x: ox + c.x * cell + cell / 2,
    y: oy + c.y * cell + cell / 2,
  });

  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(C.floor, 1).fillRoundedRect(
    ox - 16,
    oy - 16,
    cell * view.size + 32,
    cell * view.size + 32,
    10,
  );
  g.lineStyle(1, C.line, 1);
  for (let i = 0; i <= view.size; i += 1) {
    g.lineBetween(ox + i * cell, oy, ox + i * cell, oy + cell * view.size);
    g.lineBetween(ox, oy + i * cell, ox + cell * view.size, oy + i * cell);
  }
  for (let i = 0; i < view.size; i += 1) {
    const style = { fontFamily: FONT_BODY, fontSize: '13px', color: '#a9b8c6' };
    layer.add(
      scene.add
        .text(ox + i * cell + cell / 2, oy - 28, String.fromCharCode(65 + i), style)
        .setOrigin(0.5),
    );
    layer.add(
      scene.add.text(ox - 30, oy + i * cell + cell / 2, String(i + 1), style).setOrigin(0.5),
    );
  }

  const exit = center(view.exit);
  g.fillStyle(C.exit, 0.25).fillRect(
    exit.x - cell / 2 + 3,
    exit.y - cell / 2 + 3,
    cell - 6,
    cell - 6,
  );
  g.lineStyle(2, C.exit, 1).strokeRect(
    exit.x - cell / 2 + 3,
    exit.y - cell / 2 + 3,
    cell - 6,
    cell - 6,
  );
  const start = center(view.start);
  g.lineStyle(2, C.neon, 0.5).strokeRect(
    start.x - cell / 2 + 3,
    start.y - cell / 2 + 3,
    cell - 6,
    cell - 6,
  );

  for (const d of view.drones) {
    const p = center(d);
    g.fillStyle(C.drone, 0.18).fillCircle(p.x, p.y, cell * 0.62);
    if (scene.textures.exists('drones-drone')) {
      const drone = scene.add.image(p.x, p.y, 'drones-drone');
      drone.setScale((cell * 0.95) / drone.width);
      layer.add(drone);
    } else {
      g.fillStyle(C.drone, 1).fillCircle(p.x, p.y, cell * 0.18);
    }
  }

  const agent = center(view.agent);
  const dot = scene.add.circle(agent.x, agent.y, cell * 0.24, C.neon);
  layer.add(dot);
  if (!view.solved)
    scene.tweens.add({ targets: dot, alpha: 0.5, duration: 600, yoyo: true, repeat: -1 });

  layer.add(
    scene.add
      .text(480, 418, PLAN_REMINDER, { ...banner, fontSize: '23px', padding: { x: 12, y: 5 } })
      .setOrigin(0.5),
  );
  const caption = view.solved
    ? 'Sortie atteinte.'
    : MESSAGES[/** @type {keyof typeof MESSAGES} */ (view.flash)];
  if (caption) comicCaption(scene, layer, 480, 491, caption);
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
