// @ts-check
/**
 * Petit synthé Web Audio pour les phone.js (navigateur uniquement, aucun fichier son).
 * La mélodie est sifflée (`whistle`), les autres sons restent des bips (`tone`).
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

/** @type {AudioNode | null} Écho partagé par les sifflements (petit couloir réverbérant). */
let whistleBus = null;

/** @param {AudioContext} ctx */
function whistleOut(ctx) {
  if (whistleBus) return whistleBus;
  const input = ctx.createGain();
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.19;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2600;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  input.connect(ctx.destination);
  input.connect(delay);
  delay.connect(damp).connect(feedback).connect(delay);
  damp.connect(wet).connect(ctx.destination);
  whistleBus = input;
  return input;
}

/**
 * Sifflement humain (Alan, 09/12) : la mélodie est celle que le Directeur sifflait au
 * bureau. Une sinusoïde une octave au-dessus du pad, qui glisse vers chaque note comme
 * des lèvres, avec un vibrato qui arrive après l'attaque, un souffle filtré et un écho.
 * @param {readonly number[]} frequencies  Hz (fréquences des pads, sifflées une octave plus haut)
 * @param {number} [gap]   secondes par note
 * @param {number} [hold]  durée tenue de chaque note (secondes)
 */
export function whistle(frequencies, gap = 0.6, hold = 0.42) {
  const ctx = audio();
  if (!ctx || frequencies.length === 0) return;
  const out = whistleOut(ctx);
  const t0 = ctx.currentTime + 0.02;
  const end = t0 + (frequencies.length - 1) * gap + hold;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const harmonic = ctx.createOscillator();
  harmonic.type = 'sine';
  const harmonicGain = ctx.createGain();
  harmonicGain.gain.value = 0.06;

  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5.6;
  const depth = ctx.createGain();
  depth.gain.value = 0;
  vibrato.connect(depth);
  depth.connect(osc.frequency);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);

  // Souffle : bruit blanc filtré autour de la note.
  const noise = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * (end - t0 + 0.3)), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 6;
  const breath = ctx.createGain();
  breath.gain.value = 0.05;

  frequencies.forEach((pad, i) => {
    const f = pad * 2;
    const start = t0 + i * gap;
    // Petite remontée de lèvres vers la note, puis vibrato qui s'installe.
    osc.frequency.setValueAtTime(f * 0.94, start);
    osc.frequency.exponentialRampToValueAtTime(f, start + 0.06);
    harmonic.frequency.setValueAtTime(f * 2 * 0.94, start);
    harmonic.frequency.exponentialRampToValueAtTime(f * 2, start + 0.06);
    band.frequency.setValueAtTime(f, start);
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(f * 0.012, start + 0.22);
    amp.gain.setTargetAtTime(0.22, start, 0.02);
    // Respiration entre deux notes détachées.
    amp.gain.setTargetAtTime(0.02, start + hold, 0.03);
  });
  amp.gain.setTargetAtTime(0.0001, end, 0.05);

  osc.connect(amp);
  harmonic.connect(harmonicGain).connect(amp);
  noise.connect(band).connect(breath).connect(amp);
  amp.connect(out);
  for (const node of [osc, harmonic, vibrato, noise]) {
    node.start(t0);
    node.stop(end + 0.4);
  }
}

/** Une seule note sifflée (pads et test du son de la mélodie). @param {number} frequency */
export function whistleNote(frequency, hold = 0.42) {
  whistle([frequency], 0, hold);
}

/**
 * Joue une suite de pads (index 0 à 3), sifflée.
 * @param {readonly number[]} pads
 * @param {number} [gap] secondes entre deux notes
 */
export function playPads(pads, gap = 0.6) {
  whistle(
    pads.map((pad) => PAD_FREQUENCIES[pad]),
    gap,
  );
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
