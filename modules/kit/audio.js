// @ts-check
/**
 * Petit synthé Web Audio pour les phone.js (navigateur uniquement, aucun fichier son).
 * Le navigateur n'autorise le son qu'après un geste de l'utilisateur : n'appeler ces
 * fonctions que depuis un clic.
 */

/** Fréquences des 4 pads : do, mi, sol, do aigu. */
export const PAD_FREQUENCIES = Object.freeze([261.63, 329.63, 392.0, 523.25]);

/** @type {AudioContext | null} */
let context = null;

function audio() {
  const Ctx = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctx) return null;
  context ??= new Ctx();
  if (context.state === 'suspended') context.resume();
  return context;
}

/**
 * Joue une note.
 * @param {number} frequency  Hz
 * @param {number} [duration] secondes
 * @param {number} [delay]    secondes avant de jouer
 * @param {OscillatorType} [type]
 */
export function tone(frequency, duration = 0.45, delay = 0, type = 'triangle') {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/**
 * Joue une suite de pads (index 0 à 3).
 * @param {readonly number[]} pads
 * @param {number} [gap] secondes entre deux notes
 */
export function playPads(pads, gap = 0.6) {
  pads.forEach((pad, i) => tone(PAD_FREQUENCIES[pad], 0.45, i * gap));
}

/** Petits sons d'interface : succès et erreur. */
export const sfx = {
  success() {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.25, i * 0.09, 'sine'));
  },
  error() {
    tone(180, 0.35, 0, 'sawtooth');
  },
};
