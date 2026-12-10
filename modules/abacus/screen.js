// @ts-check
/**
 * Énigme « Le boulier » sur l'écran commun, en 960 × 540.
 * Dessine le soroban de Kuroda et signale le résultat de la tentative.
 */
import { prepareLayer } from '../kit/assets.js';

const LAYER = '__abacusLayer';
const RODS = ['千', '百', '十', '個'];
const FONT = "Georgia, 'Noto Serif CJK SC', 'Microsoft YaHei', serif";
const BEAD_HEIGHT = 28;
const BAR_TOP = 263;
const BAR_HEIGHT = 10;
const TRACK_TOP = 188;
const TRACK_BOTTOM = 439;
const BRASS = [0x8a5a1c, 0xd9a441, 0xffd36a, 0xffefb9];
const COPPER = [0x7f3528, 0xd4694f, 0xff9e7f, 0xffdbc9];

/**
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {number} x
 * @param {number} y
 * @param {number[]} colors
 * @param {boolean} active
 */
function bead(g, x, y, [edge, metal, lit, shine], active) {
  g.fillStyle(0x000000, 0.3).fillEllipse(x, y + 3, 80, BEAD_HEIGHT);
  g.fillStyle(edge).fillEllipse(x, y, 80, BEAD_HEIGHT);
  g.fillStyle(active ? lit : metal).fillEllipse(x - 1, y - 1, 74, 24);
  g.fillStyle(shine, 0.7).fillEllipse(x - 15, y - 6, 28, 6);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ rods: number[], attempts: number, solved: boolean }} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, {}, render);
  const g = scene.add.graphics();
  layer.add(g);

  g.fillStyle(0x100a07).fillRect(-8, 90, 976, 450);
  for (let i = 0; i < 30; i += 1) {
    g.fillStyle(0x51331e, (1 - i / 30) * 0.45).fillRect(-8, 90 + i * 15, 976, 15);
  }

  // Cadre en bois et traverse en laiton.
  g.fillStyle(0x000000, 0.5).fillRoundedRect(248, 180, 464, 313, 16);
  g.fillStyle(0x2a1a0e).fillRoundedRect(248, 174, 464, 313, 16);
  g.lineStyle(2, 0x704725).strokeRoundedRect(248, 174, 464, 313, 16);
  g.fillStyle(0x140c06).fillRoundedRect(261, TRACK_TOP - 1, 438, 254, 5);
  g.lineStyle(1, 0x704725).strokeRoundedRect(261, TRACK_TOP - 1, 438, 254, 5);

  const labels = view.rods.flatMap((value, rod) => {
    const x = 315 + rod * 110;
    const colors = rod === 0 ? COPPER : BRASS;
    g.fillStyle(0x785626).fillRect(x - 2, TRACK_TOP, 4, TRACK_BOTTOM - TRACK_TOP);
    g.fillStyle(0xe5c586).fillRect(x - 1, TRACK_TOP, 2, TRACK_BOTTOM - TRACK_TOP);

    const high = value >= 5;
    const radius = BEAD_HEIGHT / 2;
    bead(g, x, high ? BAR_TOP - radius : TRACK_TOP + radius, colors, high);
    for (let i = 0; i < 4; i += 1) {
      const active = i < value % 5;
      const start = active ? BAR_TOP + BAR_HEIGHT : TRACK_BOTTOM - 4 * BEAD_HEIGHT;
      bead(g, x, start + i * BEAD_HEIGHT + radius, colors, active);
    }
    return [
      scene.add
        .text(x, 453, RODS[rod], { fontFamily: FONT, fontSize: '19px', color: '#ffe0a2' })
        .setOrigin(0.5),
      scene.add
        .text(x, 474, String(value), { fontFamily: FONT, fontSize: '14px', color: '#ffe0a2' })
        .setOrigin(0.5),
    ];
  });
  g.fillStyle(0xb48640).fillRect(261, BAR_TOP, 438, BAR_HEIGHT);
  g.fillStyle(0xe1b76a).fillRect(261, BAR_TOP, 438, 6);
  g.fillStyle(0xffe3a2).fillRect(261, BAR_TOP, 438, 2);

  const number = `${view.rods[0]}\u202f${view.rods.slice(1).join('')}`;
  layer.add([
    scene.add
      .text(480, 117, 'Le boulier de Kuroda', {
        fontFamily: FONT,
        fontSize: '32px',
        color: '#f5e1b5',
      })
      .setOrigin(0.5),
    scene.add
      .text(480, 152, "Pavillon d'isolement · hôpital Xinhe", {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#d8b687',
      })
      .setOrigin(0.5),
    ...labels,
    scene.add
      .text(480, 513, `Le boulier affiche ${number}`, {
        fontFamily: FONT,
        fontSize: '24px',
        color: view.solved ? '#a9dbb9' : '#f5e1b5',
      })
      .setOrigin(0.5),
  ]);
  return layer;
}

/**
 * @param {any} scene Phaser.Scene
 * @param {string | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer?.visible || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    return;
  if (result === 'solved') scene.cameras.main.flash(240, 90, 158, 111, true);
  if (result === 'error') {
    scene.cameras.main.flash(210, 168, 60, 53, true);
    scene.tweens.killTweensOf(layer);
    layer.x = 0;
    scene.tweens.add({ targets: layer, x: 8, duration: 45, yoyo: true, repeat: 2 });
  }
}

export default { render, onResult };
