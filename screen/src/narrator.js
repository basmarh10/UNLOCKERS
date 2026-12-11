// @ts-check
import { NARRATION } from '../../phone/src/narration.js';
import { getNarrationAudio, onNarrationAudioChange, setAmbientDucked } from './audio.js';
import { callScreen } from '../../modules/kit/call.js';

/** @typedef {keyof typeof NARRATION} Voice */
/** @typedef {{ key: Voice, story: boolean }} Cue */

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
  if (epoch) callContext.epoch = epoch;
}

/** @param {string} key */
const isDirectorVoice = (key) => key === 'apres-holograms' || key.startsWith('directeur-');

/** @type {string | null} */
let callScene = null;

/** Affiche, met à jour ou ferme l'écran d'appel selon la voix en cours. @param {string | null} key */
function updateCall(key) {
  if (!key || !isCallVoice(key)) {
    call?.close();
    call = null;
    callScene = null;
    return;
  }
  const director = isDirectorVoice(key);
  const epoch =
    key === 'agence' ? null : key.startsWith('epoque-') ? key.slice(7) : callContext.epoch;
  // Une même scène (intro puis époque, ou révélation puis Directeur) garde le même appel.
  const scene = `${director ? 'directeur' : 'relais'}:${epoch ?? 'agence'}`;
  if (!call || scene !== callScene) {
    call?.close();
    call = callScreen({
      epoch,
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
/** @type {HTMLElement | undefined} */
let subtitle;
/** @type {HTMLParagraphElement | undefined} */
let subtitleText;

function buildSubtitle() {
  const style = document.createElement('style');
  style.textContent = `
    body:has(.relay-subtitle:not([hidden])) {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
    }
    body:has(.relay-subtitle:not([hidden])) #app { overflow: hidden; }
    .relay-subtitle {
      padding: 8px 16px;
      border-top: 1px solid #3c3828;
      background: #0b0f0e;
      color: #e8dcc0;
      font: 15px/1.35 'IBM Plex Sans', 'Segoe UI', sans-serif;
      text-align: center;
    }
    .relay-subtitle p { max-width: 70rem; margin: 0 auto; }
    .relay-subtitle small { color: #c9a24a; font-size: 12px; }
    /* Appel plus petit et centré : on voit encore le décor derrière. */
    .relay-call {
      position: fixed; z-index: 40; top: 8vh; left: 50%; transform: translateX(-50%);
      width: min(880px, 72vw); height: 60vh;
    }
  `;
  document.head.append(style);

  // Le bandeau a sa propre place sous le canvas et suit la voix jusque sur la scène Fin.
  subtitle = document.createElement('footer');
  subtitle.className = 'relay-subtitle';
  subtitleText = document.createElement('p');
  const hint = document.createElement('small');
  hint.textContent = 'Espace : passer la voix';
  subtitle.append(subtitleText, hint);
  document.body.append(subtitle);
}

/** @param {string} text */
function showSubtitle(text) {
  setAmbientDucked(Boolean(text));
  if (text && !subtitle) buildSubtitle();
  if (subtitle && subtitleText) {
    subtitleText.textContent = text;
    subtitle.hidden = !text;
  }
}

function stopVoice() {
  if (!current || !player) return;
  current = undefined;
  player.pause();
  player.removeAttribute('src');
  player.load();
  showSubtitle('');
}

function nextVoice() {
  stopVoice();
  syncNarration();
}

function syncNarration() {
  if (!current && queue.length === 0) {
    updateCall(null);
    return;
  }
  const audio = paused ? null : getNarrationAudio();
  if (!audio) {
    player?.pause();
    showSubtitle('');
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
  void audio.play().then(
    () => {
      if (current === cue && !audio.paused) {
        showSubtitle(NARRATION[cue.key]);
        updateCall(cue.key);
      }
    },
    (error) => {
      // Une pause ou un changement de voix peut interrompre ce play() avant son démarrage.
      if (current === cue && error.name !== 'AbortError') nextVoice();
    },
  );
}

/** Les voix d'histoire attendent leur tour. @param {...string} keys */
export function queueNarration(...keys) {
  const available = /** @type {Voice[]} */ (keys.filter((key) => voiceUrl(key)));
  if (available.length === 0) return;
  if (current && !current.story) stopVoice();
  for (const key of available) queue.push({ key, story: true });
  syncNarration();
}

/** Une alerte cède la place à l'histoire et ne reste pas en attente. @param {Voice} key */
export function playNarrationAlert(key) {
  if (paused || queue.length > 0 || current?.story || !getNarrationAudio()) return;
  stopVoice();
  queue.push({ key, story: false });
  syncNarration();
}

/** @param {boolean} value */
export function setNarrationPaused(value) {
  if (paused === value) return;
  paused = value;
  syncNarration();
}

export function resetNarration() {
  queue.length = 0;
  paused = false;
  stopVoice();
  updateCall(null);
}

onNarrationAudioChange(syncNarration);
document.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' || !current) return;
  event.preventDefault();
  if (!event.repeat) nextVoice();
});
