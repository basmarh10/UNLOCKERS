// @ts-check
/**
 * « Les ordres croisés » sur l'écran commun, en 960 × 540.
 * Dessine la façade du coffre et les signaux des pièges avec Phaser.
 */
import { prepareLayer } from '../kit/assets.js';

const LAYER = '__overrideLayer';
const SERIF = 'Georgia, serif';
const MONO = 'Consolas, monospace';
const BRASS = '#eed39a';
const PALE = '#f9ebce';
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** @type {string | null} */
let lastTrapId = null;
let voiceIndex = 0;

/** @param {{ id: string, type: string } | null} trap */
function playTrap(trap) {
  if (!trap) {
    lastTrapId = null;
    return;
  }
  if (trap.id === lastTrapId) return;
  lastTrapId = trap.id;
  try {
    let url;
    if (trap.type === 'fakeKleis') {
      url = new URL('./assets/fausse-kleis.mp3', import.meta.url).href;
    } else {
      const voices = [
        new URL('./assets/cartographe-1.mp3', import.meta.url).href,
        new URL('./assets/cartographe-2.mp3', import.meta.url).href,
        new URL('./assets/cartographe-3.mp3', import.meta.url).href,
      ];
      url = voices[voiceIndex];
      voiceIndex = (voiceIndex + 1) % voices.length;
    }
    new Audio(url).play().catch(() => {});
  } catch {
    // Les voix peuvent manquer ou être bloquées par le navigateur.
  }
}

/**
 * @typedef {{ control: string, owner: string, label: string, value: string | number, locked: boolean }} Control
 * @typedef {{ phase: number, controls: Control[], attempts: number, solved: boolean,
 *   trap: { id: string, type: string, control?: string } | null }} ScreenView
 * @param {any} scene Phaser.Scene
 * @param {ScreenView} view
 */
export function render(scene, view) {
  playTrap(view.trap);
  const previousSignal = scene[LAYER]?.signal;
  if (previousSignal) scene.tweens.killTweensOf(previousSignal);
  const { layer } = prepareLayer(scene, LAYER, view, {}, render);
  layer.signal = null;
  const g = scene.add.graphics();
  layer.add(g);

  /** @param {number} x @param {number} y @param {string} value @param {number} size */
  function text(x, y, value, size, color = PALE, fontFamily = SERIF) {
    const label = scene.add
      .text(x, y, value, { fontFamily, fontSize: `${size}px`, color })
      .setOrigin(0.5);
    layer.add(label);
    return label;
  }

  g.fillStyle(0x100e0d).fillRect(0, 88, 960, 452);
  g.fillStyle(0x080706).fillRoundedRect(36, 98, 888, 430, 20);
  g.fillStyle(0x25231f).fillRoundedRect(36, 92, 888, 430, 20);
  g.lineStyle(2, 0x896a40).strokeRoundedRect(36, 92, 888, 430, 20);
  g.lineStyle(1, 0x514334).strokeRoundedRect(45, 101, 870, 412, 14);
  for (const x of [57, 903]) {
    for (const y of [114, 501]) {
      g.fillStyle(0x7f6a4e).fillCircle(x, y, 4);
      g.lineStyle(1, 0x28201a).lineBetween(x - 2, y + 2, x + 2, y - 2);
    }
  }

  text(480, 128, 'Le coffre du Cartographe', 34);
  text(480, 169, `Phase ${view.phase} / 3`, 19, BRASS, MONO);
  for (let i = 1; i <= 3; i += 1) {
    const x = 480 + (i - 2) * 23;
    const color = view.solved || i < view.phase ? 0x85cb96 : i === view.phase ? 0xe7be71 : 0x504b42;
    g.fillStyle(color).fillCircle(x, 197, 5);
    g.lineStyle(1, 0x95764a).strokeCircle(x, 197, 7);
  }

  view.controls.forEach(({ control, owner, label, value, locked }, i) => {
    const x = 66 + i * 210;
    const center = x + 99;
    const edge = locked ? 0x658d67 : 0x6e5c46;
    g.fillStyle(0x141311).fillRoundedRect(x, 225, 198, 208, 10);
    g.lineStyle(2, edge).strokeRoundedRect(x, 225, 198, 208, 10);
    g.fillStyle(0x302a22).fillRoundedRect(x + 9, 234, 180, 39, 5);
    g.fillStyle(0x090908).fillRoundedRect(x + 19, 299, 160, 74, 6);
    g.lineStyle(1, edge).strokeRoundedRect(x + 19, 299, 160, 74, 6);
    text(center, 254, label, 23, BRASS);
    text(center, 336, String(value), 38, control === 'button' ? '#f6aca0' : PALE);
    text(x + 49, 403, owner, 19, BRASS, MONO);
    g.fillStyle(0x0d0e0b).fillCircle(x + 150, 403, 12);
    g.fillStyle(locked ? 0x96ed9a : 0x62615b).fillCircle(x + 150, 403, 7);
  });

  const trap = view.trap;
  const affected = view.controls.find(({ control }) => control === trap?.control);
  if (trap?.type === 'invert') {
    g.fillStyle(0x432820).fillRoundedRect(292, 448, 376, 60, 6);
    g.lineStyle(1, 0xc98d52).strokeRoundedRect(292, 448, 376, 60, 6);
    layer.signal = text(480, 467, 'INTERFÉRENCE ◈', 25, '#ffd08a', MONO);
    text(480, 492, affected?.label ?? '', 17);
  } else if (trap?.type === 'jam') {
    text(480, 477, `Brouillage sur ${affected?.owner ?? ''} ◈`, 24, BRASS, MONO);
  } else if (trap?.type === 'fake') {
    layer.signal = text(870, 482, '◈', 24, BRASS, MONO);
  } else if (trap?.type === 'fakeKleis') {
    const panel = scene.add
      .rectangle(480, 341, 540, 204, 0x260d12, 0.98)
      .setStrokeStyle(2, 0xb54e51);
    layer.add(panel);
    text(480, 312, '◈', 80, '#f76c70', MONO);
    text(480, 395, 'Transmission entrante…', 28);
  }
  if (layer.signal && !reducedMotion()) {
    scene.tweens.add({ targets: layer.signal, alpha: 0.38, duration: 470, yoyo: true, repeat: -1 });
  }
  if (view.solved) text(480, 477, 'Coffre ouvert', 26, '#a8e3ae');
  return layer;
}

/** @param {any} scene Phaser.Scene @param {string | { result: string }} outcome */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer?.visible || reducedMotion()) return;
  if (result === 'solved') scene.cameras.main.flash(240, 90, 158, 111, true);
  if (result === 'error') {
    scene.cameras.main.flash(210, 168, 60, 53, true);
    scene.tweens.killTweensOf(layer);
    layer.x = 0;
    scene.tweens.add({ targets: layer, x: 8, duration: 45, yoyo: true, repeat: 2 });
  }
}

export default { render, onResult };
