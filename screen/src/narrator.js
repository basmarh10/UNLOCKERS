// @ts-check
import { NARRATION } from '../../phone/src/narration.js';
import { getNarrationAudio, onNarrationAudioChange, setAmbientDucked } from './audio.js';
import { callScreen } from '../../modules/kit/call.js';
import { followCaptions, showCaption } from '../../modules/kit/captions.js';
import { themeFor } from './epochTheme.js';

/** @typedef {keyof typeof NARRATION} Voice */
/** @typedef {{ key: Voice, story: boolean, epoch: string | null }} Cue */

export const FIRST_STORY_EPOCH = 'shanghai-1941';
const BRIEFING_AUDIO_TIMEOUT_MS = 10_000;

/** @type {Record<string, string>} */
const files = import.meta.glob('../../phone/public/audio/*.mp3', {
  eager: true,
  import: 'default',
  query: '?url',
});

/** @param {string} key */
const voiceUrl = (key) => files[`../../phone/public/audio/${key}.mp3`];

/**
 * Écran d'appel (Alan, 09/12) : pendant l'intro, les arrivées d'époque et la scène du
 * Directeur, on voit l'appel vidéo avec Kleïs et les agents (modules/kit/call.js).
 * @type {{ agents: Array<{ slot: string, name: string }>, epoch: string | null }}
 */
const callContext = { agents: [], epoch: null };
/** @type {ReturnType<typeof callScreen> | null} */
let call = null;

/** Voix jouées sur l'écran d'appel. @param {string} key */
const isCallVoice = (key) =>
  key === 'agence' ||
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
  if (key === 'agence') return null;
  return key.startsWith('epoque-') ? key.slice(7) : callContext.epoch;
}

/** @param {Cue | null} cue */
function updateCall(cue) {
  if (!cue || !isCallVoice(cue.key)) {
    call?.close();
    call = null;
    callScene = null;
    return;
  }
  const { key, epoch } = cue;
  const director = isDirectorVoice(key);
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
let briefingPlayed = false;
/** @type {(() => void) | undefined} */
let briefingDone;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let briefingTimeout;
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
      position: fixed; z-index: 40; top: 8vh; left: 50%; transform: translateX(-50%);
      width: min(880px, 72vw); height: 60vh;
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
  hint.textContent = 'Espace : passer la voix';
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

function watchBriefingAudio() {
  if (!briefingDone) return;
  clearTimeout(briefingTimeout);
  briefingTimeout = setTimeout(nextVoice, BRIEFING_AUDIO_TIMEOUT_MS);
}

function finishBriefing() {
  const done = briefingDone;
  if (!done) return;
  resetNarration();
  briefingPlayed = true;
  done();
}

function syncNarration() {
  if (!current && queue.length === 0) {
    updateCall(null);
    finishBriefing();
    return;
  }
  const audio = paused ? null : getNarrationAudio();
  if (!audio) {
    if (briefingDone) return finishBriefing();
    player?.pause();
    showSubtitle();
    updateCall(null);
    return;
  }
  if (!player) {
    player = audio;
    player.addEventListener('ended', nextVoice);
    player.addEventListener('error', nextVoice);
    player.addEventListener('timeupdate', watchBriefingAudio);
  }
  if (!current) {
    current = queue.shift();
    if (!current) return;
    audio.src = voiceUrl(current.key);
    watchBriefingAudio();
  }
  if (!audio.paused) return;

  const cue = current;
  void audio.play().then(
    () => {
      if (current === cue && !audio.paused) {
        showSubtitle(cue, audio);
        updateCall(cue);
      }
    },
    (error) => {
      // Une pause ou un changement de voix peut interrompre ce play() avant son démarrage.
      if (current === cue && (briefingDone || error.name !== 'AbortError')) nextVoice();
    },
  );
}

/** Les voix d'histoire attendent leur tour. @param {...string} keys */
export function queueNarration(...keys) {
  const available = /** @type {Voice[]} */ (keys.filter((key) => voiceUrl(key)));
  if (available.length === 0) return;
  if (current && !current.story) stopVoice();
  for (const key of available) queue.push({ key, story: true, epoch: voiceEpoch(key) });
  syncNarration();
}

/** @param {Parameters<typeof setCallContext>[0]} players @param {() => void} onDone */
export function playBriefing(players, onDone) {
  resetNarration();
  briefingPlayed = false;
  briefingDone = onDone;
  setCallContext(players, null);
  queueNarration('agence', `epoque-${FIRST_STORY_EPOCH}`);
  if (!current && queue.length === 0) finishBriefing();
}

export function consumeBriefing() {
  const played = briefingPlayed;
  briefingPlayed = false;
  return played;
}

/** Une alerte cède la place à l'histoire et ne reste pas en attente. @param {Voice} key */
export function playNarrationAlert(key) {
  if (paused || queue.length > 0 || current?.story || !getNarrationAudio()) return;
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
  clearTimeout(briefingTimeout);
  briefingTimeout = undefined;
  briefingDone = undefined;
  queue.length = 0;
  paused = false;
  stopVoice();
  updateCall(null);
}

onNarrationAudioChange(syncNarration);
globalThis.document?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && briefingDone) {
    event.preventDefault();
    if (!event.repeat) finishBriefing();
    return;
  }
  if (event.code !== 'Space' || !current) return;
  event.preventDefault();
  if (!event.repeat) nextVoice();
});
