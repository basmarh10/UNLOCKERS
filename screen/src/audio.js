// @ts-check
import { tone, playPads, sfx, PAD_FREQUENCIES } from '../../modules/kit/audio.js';

/**
 * Sons de l'écran commun, générés en Web Audio (aucun fichier).
 *
 * Réutilise `modules/kit/audio.js` (jamais modifié) pour les sons brefs qui lui ressemblent
 * déjà : erreur, résolu, victoire, lancement, déconnexion. Limite connue : kit n'expose pas de
 * gain maître, donc un son déjà lancé ne peut pas être coupé en vol — seul son déclenchement
 * peut être empêché (sons de moins de 0,5 s, sans conséquence à l'oreille).
 *
 * L'ambiance et l'explosion utilisent notre propre `AudioContext` + gain maître, pour pouvoir
 * les couper net (mute, fin de partie) même en cours de lecture.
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
  for (const cb of muteListeners) cb();
}

// ── Sons brefs (réutilisent modules/kit/audio.js) ──────────────────────────

/** @param {() => void} fn */
function playKit(fn) {
  if (!unlocked || muted) return;
  fn();
}

export const playError = () => playKit(() => sfx.error());
export const playSolved = () => playKit(() => sfx.success());
/** Accord complet (do·mi·sol·do aigu) : plus riche que `sfx.success()`, pour la victoire. */
export const playVictory = () => playKit(() => playPads([0, 1, 2, 3], 0.22));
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
export const playTick = () => playKit(() => tone(1100, 0.05, 0, 'square'));

// ── Explosion (bruit, contexte propre : kit n'a pas de bruit blanc) ────────

export function playDefeat() {
  if (!unlocked || muted) return;
  const c = ensureContext();
  if (!c || !masterGain) return;
  const duration = 0.6;
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource();
  noise.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, c.currentTime);
  filter.frequency.exponentialRampToValueAtTime(60, c.currentTime + duration);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.6, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
  noise.connect(filter).connect(gain).connect(masterGain);
  noise.start();
  noise.stop(c.currentTime + duration + 0.05);
}

// ── Ambiance par époque (contexte propre, coupable même en cours) ─────────

/** @type {Record<string, { freqs: number[], type: OscillatorType, filter: number }>} */
const EPOCH_VOICES = {
  'shanghai-1941': { freqs: [110, 164.81], type: 'triangle', filter: 900 },
  'florence-1503': { freqs: [146.83, 220], type: 'triangle', filter: 1200 },
  'neo-paris-2087': { freqs: [220, 233.08], type: 'sawtooth', filter: 1600 },
};
const AMBIENT_VOLUME = 0.05;
const AMBIENT_FADE = 0.4;

/** @type {{ oscs: OscillatorNode[], gain: GainNode, epoch: string } | null} */
let ambientVoice = null;
/** @type {string | null} module focus sans époque (télégramme, coffre) : on garde la précédente */
let desiredEpoch = null;
let desiredPlaying = true;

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
    const target = desiredPlaying ? AMBIENT_VOLUME : 0;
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

/** Coupe net (fin de partie, shutdown de GameScene) : ne doit jamais se superposer après « Rejouer ». */
export function stopAmbient() {
  if (ambientVoice) {
    stopVoice(ambientVoice);
    ambientVoice = null;
  }
  desiredEpoch = null;
  desiredPlaying = true;
}
