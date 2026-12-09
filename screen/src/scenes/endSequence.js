// @ts-check
/**
 * Séquence de fin de GameScene (Sara) : victoire ou défaite, jouée juste avant que
 * `sceneRouter.js` ne bascule vers la scène Fin (Basma) — voir `HOLD_MS`, qui fixe ce délai.
 *
 * Victoire : flash doré, halo qui s'étend, fondu au noir. La durée totale (1700 ms) laisse le
 * temps à la lueur d'ouverture du coffre (modules/vault/screen.js#drawOpened, ~1560 ms) de
 * jouer entièrement, puisque GameScene continue d'afficher le module en focus pendant ce délai.
 * Défaite : secousse caméra, flash rouge-brique, deux anneaux de choc, fondu au noir.
 *
 * Un seul flash par issue (jamais de flashs répétés) ; secousse et anneaux coupés si
 * `prefers-reduced-motion` (le flash et le fondu, de simples changements d'opacité, restent).
 */
import { playVictory, playDefeat, stopAmbient } from '../audio.js';

const END_DEPTH = 50;

/** Délai (ms) à tenir dans GameScene avant que `sceneRouter.js` bascule vers la scène Fin. */
export const HOLD_MS = Object.freeze({ won: 1700, lost: 1200 });

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Anneau qui s'étend depuis le centre de l'écran et s'efface.
 * @param {any} scene Phaser.Scene
 * @param {{ x: number, y: number, color: number, delay: number, maxRadius: number }} opts
 */
function burst(scene, { x, y, color, delay, maxRadius }) {
  const ring = scene.add
    .circle(x, y, 8, color, 0)
    .setStrokeStyle(4, color, 0.9)
    .setDepth(END_DEPTH);
  scene.tweens.add({
    targets: ring,
    radius: maxRadius,
    alpha: 0,
    duration: 500,
    delay,
    onComplete: () => ring.destroy(),
  });
}

/**
 * Fondu au noir plein écran, dans les `duration` dernières ms du délai de fin.
 * @param {any} scene Phaser.Scene
 * @param {{ w: number, h: number, delay: number, duration: number }} opts
 */
function fadeToBlack(scene, { w, h, delay, duration }) {
  const overlay = scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0).setDepth(END_DEPTH + 1);
  scene.tweens.add({ targets: overlay, fillAlpha: 1, duration, delay });
}

/**
 * Joue la séquence de fin correspondant à `over.result` ('won' ou 'lost'). Remet d'abord à
 * zéro les effets caméra en cours (le flash/la secousse du dernier `module:result`, le cas
 * échéant) : la séquence de fin remplace net ce qui jouait, elle ne s'y enchaîne pas.
 * @param {any} scene Phaser.Scene
 * @param {import('@unlockers/shared/types.js').GameOverPayload} over
 */
export function playEndSequence(scene, over) {
  const { width: w, height: h } = scene.scale;
  const cx = w / 2;
  const cy = h / 2;
  const camera = scene.cameras.main;
  camera.resetFX();
  stopAmbient(); // coupée avant la scène Fin : jamais en même temps que la victoire/défaite

  if (over.result === 'won') {
    camera.flash(500, 230, 200, 130);
    playVictory();
    if (!reducedMotion()) {
      burst(scene, { x: cx, y: cy, color: 0xc9a24a, delay: 0, maxRadius: Math.max(w, h) * 0.55 });
    }
  } else {
    camera.flash(420, 209, 66, 43);
    playDefeat();
    if (!reducedMotion()) {
      camera.shake(500, 0.02);
      burst(scene, { x: cx, y: cy, color: 0xc9a24a, delay: 0, maxRadius: Math.max(w, h) * 0.5 });
      burst(scene, { x: cx, y: cy, color: 0xb3362b, delay: 120, maxRadius: Math.max(w, h) * 0.6 });
    }
  }

  const hold = HOLD_MS[over.result] ?? HOLD_MS.lost;
  fadeToBlack(scene, { w, h, delay: Math.max(0, hold - 400), duration: 400 });
}
