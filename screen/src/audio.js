// @ts-check
import { tone, sfx, PAD_FREQUENCIES } from '../../modules/kit/audio.js';

/**
 * Sons de l'écran commun, générés en Web Audio, et voix MP3 de Kleïs.
 *
 * Réutilise `modules/kit/audio.js` (jamais modifié) pour les sons brefs qui lui ressemblent
 * déjà : erreur, résolu, victoire, lancement, déconnexion. Limite connue : kit n'expose pas de
 * gain maître, donc un son déjà lancé ne peut pas être coupé en vol — seul son déclenchement
 * peut être empêché (sons de moins de 0,5 s, sans conséquence à l'oreille).
 *
 * L'ambiance, l'explosion et Kleïs passent par notre `AudioContext` et son gain maître,
 * pour pouvoir les couper même en cours de lecture.
 *
 * Le navigateur bloque tout son avant un geste (clic ou touche) : un seul couple d'écouteurs
 * `document` (pointerdown + keydown, once) débloque tout. Avant ce geste, AUCUN son n'est joué,
 * y compris via kit : des notes programmées sur un contexte encore suspendu partiraient toutes
 * d'un coup à la reprise plutôt qu'au bon moment.
 */

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let masterGain = null;
let unlocked = false;
let muted = false;
/** Vrai pendant une coupure de connexion : coupe le tic-tac, l'ambiance et Kleïs. */
let connectionLost = false;
/** @type {HTMLAudioElement | null} */
let narrationAudio = null;
/** @type {(() => void) | undefined} */
let narrationAudioListener;
/** @type {Array<() => void>} */
const muteListeners = [];

function ensureContext() {
  if (ctx) return ctx;
  const Ctx = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  if (!Ctx) return null;
  ctx = new Ctx();
  masterGain = ctx.createGain();
  masterGain.gain.value = muted ? 0 : 1;
  masterGain.connect(ctx.destination);
  return ctx;
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  ensureContext()?.resume();
  reconcileAmbient();
  narrationAudioListener?.();
}

/** À appeler une seule fois, depuis `main.js`. */
export function initAudio() {
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') toggleMute();
  });
}

export function isMuted() {
  return muted;
}

/** @param {() => void} cb */
export function onMuteChange(cb) {
  muteListeners.push(cb);
}

/** @param {() => void} cb */
export function offMuteChange(cb) {
  const i = muteListeners.indexOf(cb);
  if (i !== -1) muteListeners.splice(i, 1);
}

export function toggleMute() {
  muted = !muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : 1;
  // Un jingle en cours ne doit pas reprendre en plein milieu si on redémute plus tard.
  if (muted) stopEndJingle();
  for (const cb of muteListeners) cb();
}

/** Kleïs réutilise le même élément, raccordé une seule fois au gain maître. */
export function getNarrationAudio() {
  if (!unlocked || connectionLost || !ctx || !masterGain) return null;
  if (!narrationAudio) {
    narrationAudio = new Audio();
    ctx.createMediaElementSource(narrationAudio).connect(masterGain);
  }
  return narrationAudio;
}

/** @param {() => void} cb */
export function onNarrationAudioChange(cb) {
  narrationAudioListener = cb;
}

// ── Sons brefs (réutilisent modules/kit/audio.js) ──────────────────────────

/** @param {() => void} fn */
function playKit(fn) {
  if (!unlocked || muted) return;
  fn();
}

export const playError = () => playKit(() => sfx.error());
export const playSolved = () => playKit(() => sfx.success());
export const playLaunch = () =>
  playKit(() => {
    tone(PAD_FREQUENCIES[0], 0.15, 0);
    tone(PAD_FREQUENCIES[3], 0.28, 0.12);
  });
export const playDisconnect = () =>
  playKit(() => {
    tone(PAD_FREQUENCIES[1], 0.18, 0, 'sine');
    tone(PAD_FREQUENCIES[0], 0.3, 0.15, 'sine');
  });
export const playTick = () =>
  playKit(() => {
    if (connectionLost) return;
    tone(1100, 0.05, 0, 'square');
  });

// ── Explosion (bruit, contexte propre : kit n'a pas de bruit blanc) ────────

const EXPLOSION_DURATION = 0.6;

/** @param {number} startDelay secondes avant que l'explosion démarre (toujours 0 ici) */
function scheduleExplosion(startDelay = 0) {
  const c = ensureContext();
  if (!c || !masterGain) return;
  const start = c.currentTime + startDelay;
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * EXPLOSION_DURATION), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource();
  noise.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, start);
  filter.frequency.exponentialRampToValueAtTime(60, start + EXPLOSION_DURATION);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.6, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + EXPLOSION_DURATION);
  noise.connect(filter).connect(gain).connect(masterGain);
  noise.start(start);
  noise.stop(start + EXPLOSION_DURATION + 0.05);
}

export function playDefeat() {
  if (!unlocked || muted) return;
  scheduleExplosion(0);
  // Le jingle de défaite démarre une fois l'explosion finie : les deux ne se couvrent jamais.
  scheduleJingle(DEFEAT_NOTES, EXPLOSION_DURATION);
}

// ── Jingles de fin (victoire / défaite) ────────────────────────────────────
//
// Composition originale (aucune mélodie de jeu existante), en Web Audio pur : chaque note est
// un oscillateur + une enveloppe de gain programmés sur `ctx`, connectés au gain maître (donc
// coupables par le mute). Chaque nœud créé est gardé dans `jingleNodes` pour pouvoir le stopper
// immédiatement (coupure nette) avant la fin, sur « Rejouer » ou sur mute — y compris une note
// pas encore commencée : `osc.stop()` après un `start()` déjà programmé l'annule proprement.

/** @typedef {{ freq: number, type: OscillatorType, start: number, duration: number, peak: number }} JingleNote */

/** Victoire : arpège montant, un petit scintillement, puis un accord tenu qui s'éteint. */
const VICTORY_NOTES = /** @type {JingleNote[]} */ ([
  { freq: 523.25, type: 'triangle', start: 0.0, duration: 0.14, peak: 0.3 }, // do5
  { freq: 659.25, type: 'triangle', start: 0.12, duration: 0.14, peak: 0.3 }, // mi5
  { freq: 783.99, type: 'triangle', start: 0.24, duration: 0.14, peak: 0.3 }, // sol5
  { freq: 1046.5, type: 'triangle', start: 0.36, duration: 0.2, peak: 0.32 }, // do6
  { freq: 783.99, type: 'square', start: 0.62, duration: 0.1, peak: 0.18 }, // sol5 (scintillement)
  { freq: 1046.5, type: 'square', start: 0.72, duration: 0.1, peak: 0.18 }, // do6
  { freq: 1318.51, type: 'square', start: 0.82, duration: 0.16, peak: 0.2 }, // mi6
  { freq: 523.25, type: 'triangle', start: 1.05, duration: 3.0, peak: 0.16 }, // accord tenu
  { freq: 659.25, type: 'triangle', start: 1.05, duration: 3.0, peak: 0.14 },
  { freq: 783.99, type: 'triangle', start: 1.05, duration: 3.0, peak: 0.14 },
  { freq: 1046.5, type: 'triangle', start: 1.05, duration: 3.0, peak: 0.12 },
]);

/** Défaite : descente lente en mineur, puis une note grave tenue qui s'éteint. */
const DEFEAT_NOTES = /** @type {JingleNote[]} */ ([
  { freq: 440.0, type: 'triangle', start: 0.0, duration: 0.35, peak: 0.26 }, // la4
  { freq: 392.0, type: 'triangle', start: 0.32, duration: 0.35, peak: 0.24 }, // sol4
  { freq: 349.23, type: 'triangle', start: 0.64, duration: 0.4, peak: 0.24 }, // fa4
  { freq: 293.66, type: 'triangle', start: 1.0, duration: 0.5, peak: 0.24 }, // ré4
  { freq: 220.0, type: 'sawtooth', start: 1.4, duration: 2.6, peak: 0.18 }, // la3 tenu
]);

/** @type {{ osc: OscillatorNode, gain: GainNode }[]} */
let jingleNodes = [];

/**
 * @param {AudioContext} c
 * @param {number} baseTime
 * @param {JingleNote} note
 */
function scheduleNote(c, baseTime, { freq, type, start, duration, peak }) {
  if (!masterGain) return;
  const startTime = baseTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain).connect(masterGain);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
  jingleNodes.push({ osc, gain });
}

/**
 * @param {JingleNote[]} notes
 * @param {number} [startDelay] secondes avant la première note (défaite : après l'explosion)
 */
function scheduleJingle(notes, startDelay = 0) {
  const c = ensureContext();
  if (!c || !masterGain) return;
  stopEndJingle(); // jamais deux jingles en même temps (ex. Rejouer très rapide)
  const baseTime = c.currentTime + startDelay;
  for (const note of notes) scheduleNote(c, baseTime, note);
}

/** Victoire : remplace l'ancien accord `playPads` par ce jingle, lui aussi coupable net. */
export function playVictory() {
  if (!unlocked || muted) return;
  scheduleJingle(VICTORY_NOTES);
}

/**
 * Coupe net les deux jingles (victoire/défaite), y compris les notes pas encore jouées :
 * appelé sur « Rejouer » avant la fin, et sur mute (voir `toggleMute`).
 */
export function stopEndJingle() {
  if (!ctx) {
    jingleNodes = [];
    return;
  }
  const now = ctx.currentTime;
  for (const { osc, gain } of jingleNodes) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    try {
      osc.stop(now + 0.01);
    } catch {
      // déjà arrêtée (note déjà terminée) : rien à faire
    }
  }
  jingleNodes = [];
}

// ── Ambiance par époque (contexte propre, coupable même en cours) ─────────

/** @type {Record<string, { freqs: number[], type: OscillatorType, filter: number }>} */
const EPOCH_VOICES = {
  'shanghai-1941': { freqs: [110, 164.81], type: 'triangle', filter: 900 },
  'florence-1503': { freqs: [146.83, 220], type: 'triangle', filter: 1200 },
  'neo-paris-2087': { freqs: [220, 233.08], type: 'sawtooth', filter: 1600 },
};
const AMBIENT_VOLUME = 0.05;
// Alan, 09/12 : la musique gênait la voix de Kleïs, on la baisse beaucoup plus.
const AMBIENT_DUCKING = 0.12;
const AMBIENT_FADE = 0.4;

/** @type {{ oscs: OscillatorNode[], gain: GainNode, epoch: string } | null} */
let ambientVoice = null;
/** @type {string | null} module focus sans époque (télégramme, coffre) : on garde la précédente */
let desiredEpoch = null;
let desiredPlaying = true;
let ambientDucked = false;

/** @param {NonNullable<typeof ambientVoice>} voice */
function stopVoice(voice) {
  if (!ctx) return;
  const now = ctx.currentTime;
  voice.gain.gain.cancelScheduledValues(now);
  voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
  voice.gain.gain.linearRampToValueAtTime(0, now + AMBIENT_FADE);
  voice.oscs.forEach((o) => o.stop(now + AMBIENT_FADE + 0.05));
}

/** @param {string} epoch */
function startVoice(epoch) {
  const c = ensureContext();
  const def = EPOCH_VOICES[epoch];
  if (!c || !masterGain || !def) return null;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(AMBIENT_VOLUME, c.currentTime + AMBIENT_FADE);
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = def.filter;
  filter.connect(gain).connect(masterGain);
  const oscs = def.freqs.map((f) => {
    const osc = c.createOscillator();
    osc.type = def.type;
    osc.frequency.value = f;
    osc.connect(filter);
    osc.start();
    return osc;
  });
  return { oscs, gain, epoch };
}

function reconcileAmbient() {
  if (!unlocked) return; // rien avant le geste (voir en-tête du fichier)
  if (ambientVoice && ambientVoice.epoch !== desiredEpoch) {
    stopVoice(ambientVoice);
    ambientVoice = null;
  }
  if (!ambientVoice && desiredEpoch) {
    ambientVoice = startVoice(desiredEpoch);
  }
  if (ambientVoice && ctx) {
    const volume = AMBIENT_VOLUME * (ambientDucked ? AMBIENT_DUCKING : 1);
    const target = desiredPlaying && !connectionLost ? volume : 0;
    const now = ctx.currentTime;
    ambientVoice.gain.gain.cancelScheduledValues(now);
    ambientVoice.gain.gain.setValueAtTime(ambientVoice.gain.gain.value, now);
    ambientVoice.gain.gain.linearRampToValueAtTime(target, now + AMBIENT_FADE);
  }
}

/** @param {string | undefined} epoch */
export function setAmbientEpoch(epoch) {
  desiredEpoch = epoch ?? desiredEpoch;
  reconcileAmbient();
}

/** @param {boolean} playing */
export function setAmbientPlaying(playing) {
  desiredPlaying = playing;
  reconcileAmbient();
}

/** @param {boolean} ducked */
export function setAmbientDucked(ducked) {
  if (ambientDucked === ducked) return;
  ambientDucked = ducked;
  reconcileAmbient();
}

/**
 * Pendant une coupure de connexion (voir connectionBanner.js) : coupe le tic-tac et met
 * l'ambiance et Kleïs en sourdine jusqu'à la reprise.
 * @param {boolean} lost
 */
export function setConnectionLost(lost) {
  connectionLost = lost;
  reconcileAmbient();
  narrationAudioListener?.();
}

/** Coupe net (fin de partie, shutdown de GameScene) : ne doit jamais se superposer après « Rejouer ». */
export function stopAmbient() {
  if (ambientVoice) {
    stopVoice(ambientVoice);
    ambientVoice = null;
  }
  desiredEpoch = null;
  desiredPlaying = true;
}
