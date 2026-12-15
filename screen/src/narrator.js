// @ts-check
import { NARRATION } from '../../phone/src/narration.js';
import {
  getNarrationAudio,
  isMuted,
  onMuteChange,
  onNarrationAudioChange,
  setAmbientDucked,
} from './audio.js';
import { callScreen } from '../../modules/kit/call.js';
import { followCaptions, showCaption } from '../../modules/kit/captions.js';
import { themeFor } from './epochTheme.js';
import { hideStage, showStage, stageFor } from './transitionStage.js';

/** @typedef {keyof typeof NARRATION} Voice */
/** @typedef {{ key: Voice, story: boolean, epoch: string | null }} Cue */

/** @type {Record<string, string>} */
const files = import.meta.glob('../../phone/public/audio/*.mp3', {
  eager: true,
  import: 'default',
  query: '?url',
});

/** @param {string} key */
const voiceUrl = (key) => files[`../../phone/public/audio/${key}.mp3`];

/** Nom et époque de chaque énigme (`config.json`), pour la scène « énigme résolue ». */
/** @type {Record<string, { default: { name?: string, epoch?: string } }>} */
const configs = import.meta.glob('../../modules/*/config.json', { eager: true });
/** @type {Record<string, { name: string, epoch: string | null }>} */
const PUZZLES = {};
for (const [path, mod] of Object.entries(configs)) {
  const id = path.split('/').at(-2) ?? path;
  PUZZLES[id] = { name: mod.default?.name ?? id, epoch: mod.default?.epoch ?? null };
}

/**
 * Écran d'appel (Alan, 09/12) : pendant le briefing, les énigmes résolues, les sauts
 * temporels, le Directeur et la fin, on voit l'appel vidéo avec Kleïs et les agents
 * (modules/kit/call.js), posé sur une scène de transition plein écran (transitionStage.js).
 * @type {{ agents: Array<{ slot: string, name: string }>, epoch: string | null }}
 */
const callContext = { agents: [], epoch: null };
/** @type {ReturnType<typeof callScreen> | null} */
let call = null;

/** Voix jouées sur l'écran d'appel. @param {string} key */
const isCallVoice = (key) =>
  key === 'agence' ||
  key.startsWith('apres-') ||
  key === 'victoire' ||
  key === 'defaite' ||
  key.startsWith('epoque-') ||
  key === 'apres-holograms' ||
  key.startsWith('directeur-');

/**
 * Joueurs et époque de l'appel, mis à jour par GameScene à chaque état.
 * @param {Array<{ slot: string, nickname: string, connected?: boolean }>} players
 * @param {string | null | undefined} epoch
 */
export function setCallContext(players, epoch) {
  callContext.agents = players
    .filter((p) => p.connected !== false)
    .map((p) => ({ slot: p.slot, name: p.nickname }));
  if (epoch !== undefined) callContext.epoch = epoch;
}

/** @param {string} key */
const isDirectorVoice = (key) => key === 'apres-holograms' || key.startsWith('directeur-');

/** @type {string | null} */
let callScene = null;

/** @param {Voice} key */
function voiceEpoch(key) {
  if (key === 'agence' || key === 'victoire' || key === 'defaite') return null;
  if (key.startsWith('epoque-')) return key.slice(7);
  // « Énigme résolue » : l'époque de l'énigme qu'on vient de finir, pas de la suivante.
  if (key.startsWith('apres-')) return PUZZLES[key.slice(6)]?.epoch ?? callContext.epoch;
  return callContext.epoch;
}

/** @param {Cue | null} cue */
function updateCall(cue) {
  if (!cue || !isCallVoice(cue.key)) {
    hideStage();
    call?.close();
    call = null;
    callScene = null;
    return;
  }
  const { key, epoch } = cue;
  const director = isDirectorVoice(key);
  const puzzle = key.startsWith('apres-') ? PUZZLES[key.slice(6)]?.name : undefined;
  showStage(stageFor(key, epoch, puzzle), themeFor(epoch).accentCss);
  // Une même scène (intro puis époque, ou révélation puis Directeur) garde le même appel.
  const scene = `${director ? 'directeur' : 'relais'}:${epoch ?? 'agence'}`;
  if (!call || scene !== callScene) {
    call?.close();
    call = callScreen({
      epoch,
      accent: themeFor(epoch).accentCss,
      agents: callContext.agents,
      director,
      title: director ? 'Intrusion sur la ligne' : undefined,
    });
    call.el.classList.add('relay-call');
    document.body.append(call.el);
    callScene = scene;
  }
  call.speak(key.startsWith('directeur-') ? 'directeur' : 'relais');
}

/** @type {Cue[]} */
const queue = [];
/** @type {Cue | undefined} */
let current;
/** @type {HTMLAudioElement | null} */
let player = null;
let paused = false;
let storyActive = false;
/** @type {Set<(active: boolean) => void>} */
const storyListeners = new Set();
/** @type {HTMLElement | undefined} */
let subtitle;
/** @type {HTMLParagraphElement | undefined} */
let subtitleText;
/** @type {HTMLElement | undefined} */
let subtitleName;
/** @type {(() => void) | undefined} */
let stopCaptions;

function buildSubtitle() {
  const style = document.createElement('style');
  style.textContent = `
    body:has(.relay-subtitle:not([hidden])) {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
    }
    body:has(.relay-subtitle:not([hidden])) #app { overflow: hidden; }
    .relay-subtitle {
      width: min(54rem, calc(100% - 32px));
      margin: 0 auto 16px;
      padding: 10px 24px;
      border-radius: 14px;
      background: rgba(8, 12, 16, .86);
      box-shadow: 0 6px 24px rgba(0, 0, 0, .35);
      color: #e8dcc0;
      font: 28px/1.35 'IBM Plex Sans', 'Segoe UI', sans-serif;
      text-align: center;
    }
    .relay-subtitle p { min-height: 2.7em; margin: 0; overflow-wrap: anywhere; }
    .relay-subtitle small { display: block; font-size: 14px; }
    .relay-subtitle .relay-name { color: var(--relay-accent); font-weight: 600; }
    /* Appel plus petit et centré : on voit encore le décor derrière. */
    /* Deux classes : sinon .call (kit) impose position: relative et l'appel écrase le canvas. */
    .call.relay-call {
      position: fixed; z-index: 40; top: 19vh; left: 50%; transform: translateX(-50%);
      box-sizing: border-box; width: min(880px, 72vw); height: 52vh;
    }
  `;
  document.head.append(style);

  // Le bandeau a sa propre place sous le canvas et suit la voix jusque sur la scène Fin.
  subtitle = document.createElement('footer');
  subtitle.className = 'relay-subtitle';
  subtitleName = document.createElement('small');
  subtitleName.className = 'relay-name';
  subtitleText = document.createElement('p');
  const hint = document.createElement('small');
  hint.textContent = 'Espace : passer la voix · Entrée : tout passer';
  subtitle.append(subtitleName, subtitleText, hint);
  document.body.append(subtitle);
}

/** @param {Cue} [cue] @param {HTMLAudioElement} [audio] */
function showSubtitle(cue, audio) {
  stopCaptions?.();
  stopCaptions = undefined;
  setAmbientDucked(Boolean(cue));
  if (cue && !subtitle) buildSubtitle();
  if (subtitle) subtitle.hidden = !cue;
  if (cue && audio && subtitle && subtitleName && subtitleText) {
    subtitle.style.setProperty('--relay-accent', themeFor(cue.epoch).accentCss);
    subtitleName.textContent = cue.key.startsWith('directeur-') ? 'Le Directeur' : 'Kleïs';
    const text = subtitleText;
    text.textContent = '';
    stopCaptions = followCaptions(NARRATION[cue.key], audio, (card) => showCaption(text, card));
  }
}

function stopVoice() {
  if (!current || !player) return;
  current = undefined;
  player.pause();
  player.removeAttribute('src');
  player.load();
  showSubtitle();
}

function nextVoice() {
  stopVoice();
  syncNarration();
}

function skipAll() {
  queue.length = 0;
  nextVoice();
}

/** @param {(active: boolean) => void} callback */
export function onStoryNarration(callback) {
  storyListeners.add(callback);
  return () => storyListeners.delete(callback);
}

async function syncNarration() {
  const active = Boolean(current?.story || queue.some((cue) => cue.story));
  if (active !== storyActive) {
    storyActive = active;
    for (const listener of storyListeners) listener(active);
  }
  if (!current && queue.length === 0) {
    updateCall(null);
    return;
  }
  // En pause ou en reconnexion, garder la voix et le gel.
  const audio = paused ? null : getNarrationAudio();
  if (!audio) {
    player?.pause();
    showSubtitle();
    updateCall(null);
    return;
  }
  if (!player) {
    player = audio;
    player.addEventListener('ended', nextVoice);
    player.addEventListener('error', nextVoice);
  }
  if (!current) {
    current = queue.shift();
    if (!current) return;
    audio.src = voiceUrl(current.key);
  }
  if (!audio.paused) return;

  const cue = current;
  try {
    await audio.play();
  } catch {
    if (current === cue && !paused && getNarrationAudio()) nextVoice();
    return;
  }
  if (current === cue && !audio.paused) {
    showSubtitle(cue, audio);
    updateCall(cue);
  }
}

/** Les voix d'histoire attendent leur tour. @param {...string} keys */
export function queueNarration(...keys) {
  if (isMuted() || !getNarrationAudio()) return;
  const available = /** @type {Voice[]} */ (keys.filter((key) => voiceUrl(key)));
  if (available.length === 0) return;
  if (current && !current.story) stopVoice();
  for (const key of available) queue.push({ key, story: true, epoch: voiceEpoch(key) });
  syncNarration();
}

/** Une alerte cède la place à l'histoire et ne reste pas en attente. @param {Voice} key */
export function playNarrationAlert(key) {
  if (paused || storyActive || isMuted() || !getNarrationAudio()) return;
  stopVoice();
  queue.push({ key, story: false, epoch: voiceEpoch(key) });
  syncNarration();
}

/** @param {boolean} value */
export function setNarrationPaused(value) {
  if (paused === value) return;
  paused = value;
  syncNarration();
}

export function resetNarration() {
  paused = false;
  skipAll();
}

onNarrationAudioChange(syncNarration);
onMuteChange(() => {
  if (isMuted()) skipAll();
});
globalThis.document?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && storyActive) {
    event.preventDefault();
    if (!event.repeat) skipAll();
    return;
  }
  if (event.code !== 'Space' || !current) return;
  event.preventDefault();
  if (!event.repeat) nextVoice();
});
