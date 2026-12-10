// @ts-check
// Démo locale réservée à Vite en dev. Comme le bac à sable, elle appelle les vrais
// modules sans Socket.IO. Les imports de solutions restent dans cette entrée.
import { DEFAULT_RULES, SLOTS } from '@unlockers/shared';
import { modules } from '../../modules/index.js';
import { playPads, sfx } from '../../modules/kit/audio.js';
import { EPOCH_MUSIC, EPOCH_TENSION } from '../../modules/kit/music.js';
import { createRng } from '../../modules/kit/rng.js';
import { SYMBOLS } from '../../modules/vault/server.js';
import { h } from './dom.js';
import { MODULE_EPOCHS, PHONE_MODULES } from './modules.js';
import { NARRATION, narrate, narrateIfIdle, stopNarration } from './narration.js';
import { callScreen } from '../../modules/kit/call.js';

/** @typedef {import('@unlockers/shared/types.js').Slot} Slot */
/** @typedef {import('@unlockers/shared/types.js').ModuleActionOutcome<any>} Outcome */
/** @typedef {import('@unlockers/shared/types.js').GameOverPayload} GameOver */
/** @typedef {(typeof modules)[number]} Puzzle */
/** @typedef {import('../../modules/vault/server.js').VaultState} VaultState */
/**
 * @typedef {{
 *   type: 'administer', bottle: number, doses: number
 * } | { type: 'identify' | 'lift', body: number }
 *   | { type: 'close' | 'empty' | 'apply' }
 *   | { type: 'weapon', weapon: string }
 *   | { type: 'press', part: number }
 *   | { type: 'drop', pigment: string }
 *   | { type: 'engage', path: string, dir: string }
 *   | { type: 'move', dir: string }
 *   | { type: 'submit', notes: number[] }
 *   | { type: 'accuse', founder: number }
 *   | { type: 'turn', dir: 1 | -1 }
 *   | { type: 'hold', down: boolean }} Action
 */
/** @typedef {[Slot, Action]} Turn */

/** @type {Record<string, { debug?: { solve: (state: any, slots: Slot[]) => Turn[] } }>} */
const solutions = import.meta.glob('../../modules/*/server.js', { eager: true });
/** @type {Record<string, string>} */
const epochImages = import.meta.glob('../../modules/kit/transitions/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

const EPOCHS = {
  'shanghai-1941': 'Shanghai 1941',
  'florence-1503': 'Florence 1503',
  'neo-paris-2087': 'Néo-Paris 2087',
};
const DIRECTIONS = { up: 'en haut', down: 'en bas', left: 'à gauche', right: 'à droite' };
const PIGMENTS = {
  lapislazzuli: 'bleu',
  giallolino: 'jaune clair',
  orpimento: 'jaune orpiment',
  cinabro: 'rouge',
  biacca: 'blanc',
  'nero di vite': 'noir',
};
const PUZZLE_SECONDS = 240;
const MAX_ERRORS = DEFAULT_RULES.maxErrors;
const TICK_MS = 1000;
const ACTION_TICKS = 2;
const REVEAL_SECONDS = 4;
const NEXT_MS = 2500;

/** @param {string} id */
const element = (id) => /** @type {HTMLElement} */ (document.getElementById(`demo-${id}`));
/** @param {string} id */
const button = (id) => /** @type {HTMLButtonElement} */ (element(id));
const settings = /** @type {HTMLFormElement} */ (element('settings'));
/** @param {string} name */
const field = (name) => /** @type {HTMLSelectElement} */ (settings.elements.namedItem(name));
const title = element('title');
const run = element('run');
const stage = element('stage');
const time = element('time');
const errorsDisplay = element('errors');
const phones = element('phones');
const journal = element('log');
const ending = element('ending');
const transition = element('transition');
const pause = button('pause');
const skip = button('skip');
const mute = button('mute');
const startError = element('start-error');
const launch = /** @type {HTMLButtonElement} */ (settings.querySelector('button[type="submit"]'));

// La scène référence Phaser dès son import. Si le CDN échoue, le titre reste disponible.
const stageApi = 'Phaser' in window ? await import('./dev-stage.js') : null;

const params = new URLSearchParams(location.search);
const players = params.get('players') ?? '';
field('players').value = ['2', '3', '4'].includes(players) ? players : '4';
field('end').value = params.get('end') === 'lose' ? 'lose' : 'win';
field('speed').value = params.get('speed') === '2' ? '2' : '1';

let mounted = false;
let running = false;
let paused = false;
let muted = false;
let skipRequested = false;
let skippable = false;
let skippedCount = 0;
let errors = 0;
let elapsed = 0;
let speed = 1;
let lastEpoch = '';
/** @type {(() => void) | null} */
let skipTransition = null;

/** @type {{ resolve: () => void, remaining: number, started: number, id: number } | null} */
let timer = null;

function finishWait() {
  if (!timer) return;
  const { id, resolve } = timer;
  clearTimeout(id);
  timer = null;
  resolve();
}

function armTimer() {
  if (!timer || paused) return;
  timer.started = performance.now();
  timer.id = window.setTimeout(finishWait, timer.remaining);
}

/** @param {number} ms */
function wait(ms) {
  return new Promise(
    /** @param {() => void} resolve */ (resolve) => {
      timer = { resolve, remaining: ms / speed, started: 0, id: 0 };
      armTimer();
    },
  );
}

// Un seul lecteur est réutilisé : Safari autorise la lecture par élément après le clic.
const music = new Audio();
music.loop = true;
let wantedTrack = '';
let fadeFrame = 0;
let endingMusicTimer = 0;
let volume = 0;
music.volume = volume;
/** @type {AudioContext | undefined} */
let audio;
/** @type {GainNode | undefined} */
let gain;

function unlockSound() {
  // Le gain reste pilotable sur iOS, où volume sur un élément Audio peut être ignoré.
  if (!audio && globalThis.AudioContext) {
    audio = new AudioContext();
    gain = audio.createGain();
    gain.gain.value = volume;
    music.volume = 1;
    audio.createMediaElementSource(music).connect(gain).connect(audio.destination);
  }
  void audio?.resume().catch(() => {});
}

/** @param {number} target @param {() => void} [done] */
function fade(target, done) {
  cancelAnimationFrame(fadeFrame);
  const from = volume;
  if (from === target) {
    done?.();
    return;
  }
  const start = performance.now();
  const step = (/** @type {number} */ now) => {
    const progress = Math.min(1, ((now - start) * speed) / 550);
    volume = from + (target - from) * progress;
    if (gain) gain.gain.value = volume;
    else music.volume = volume;
    if (progress < 1) fadeFrame = requestAnimationFrame(step);
    else done?.();
  };
  fadeFrame = requestAnimationFrame(step);
}

const MUSIC_VOLUME = 0.35;
/** Sous la voix de Kleïs, la musique descend presque au silence. */
const MUSIC_UNDER_VOICE = 0.05;
let voiceOn = false;

/** @param {Promise<void> | undefined} playback */
async function underVoice(playback) {
  // Pas de nouvelle voix (une autre parle déjà) : on ne touche pas au volume.
  if (!playback) return;
  voiceOn = true;
  syncMusic();
  try {
    await playback;
  } finally {
    voiceOn = false;
    syncMusic();
  }
}

function syncMusic() {
  if (muted || paused || !wantedTrack) {
    fade(0, () => music.pause());
    return;
  }
  const play = () => {
    if (music.src !== wantedTrack) music.src = wantedTrack;
    music.play().catch(() => {});
    fade(voiceOn ? MUSIC_UNDER_VOICE : MUSIC_VOLUME);
  };
  if (music.src === wantedTrack) play();
  else fade(0, play);
}

/** @param {string} [url] */
function changeMusic(url = '') {
  wantedTrack = url;
  syncMusic();
}

function tensionTrack() {
  // La piste de tension de Florence est référencée dans le kit mais le MP3 manque.
  return lastEpoch === 'florence-1503'
    ? EPOCH_TENSION['shanghai-1941']
    : EPOCH_TENSION[lastEpoch] || EPOCH_TENSION['neo-paris-2087'];
}

function updateControls() {
  pause.textContent = paused ? 'Reprendre' : 'Pause';
  pause.disabled = !running;
  skip.disabled = !running || paused || !skippable || skipRequested;
  mute.textContent = muted ? 'Activer le son' : 'Couper le son';
}

pause.addEventListener('click', () => {
  paused = !paused;
  if (paused) {
    if (timer) {
      clearTimeout(timer.id);
      timer.remaining = Math.max(0, timer.remaining - (performance.now() - timer.started));
    }
    stopNarration();
  } else {
    armTimer();
  }
  syncMusic();
  updateControls();
});

skip.addEventListener('click', () => {
  skipRequested = true;
  updateControls();
  if (skipTransition) skipTransition();
  else finishWait();
});

document.addEventListener('keydown', (event) => {
  if (!skipTransition || (event.key !== ' ' && event.key !== 'Enter')) return;
  event.preventDefault();
  if (!event.repeat) skipTransition();
});

mute.addEventListener('click', () => {
  muted = !muted;
  if (muted) stopNarration();
  else {
    unlockSound();
    sfx.success();
  }
  syncMusic();
  updateControls();
});

/** @param {number} seconds */
function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** @param {number} seconds */
function displayTime(seconds) {
  stageApi?.showTime(seconds);
  time.textContent = formatTime(seconds);
  time.classList.toggle('urgent', seconds < 30);
}

function displayErrors() {
  errorsDisplay.replaceChildren(
    ...Array.from({ length: MAX_ERRORS }, (_, i) =>
      h('i', { class: i < errors ? 'on' : '', 'aria-hidden': 'true' }),
    ),
  );
  errorsDisplay.setAttribute(
    'aria-label',
    `${errors} erreur${errors > 1 ? 's' : ''} sur ${MAX_ERRORS}`,
  );
}

/** @param {string} message @param {string} [kind] */
function log(message, kind = '') {
  journal.append(h('li', { class: kind }, message));
  if (journal.childElementCount > 40) journal.firstElementChild?.remove();
  journal.scrollTop = journal.scrollHeight;
}

/** @param {Action} action */
function describe(action) {
  switch (action.type) {
    case 'administer':
      return `administre ${action.doses} dose(s) du flacon ${action.bottle}`;
    case 'identify':
      return `désigne le corps sous le drap ${action.body}`;
    case 'lift':
      return `soulève le drap ${action.body}`;
    case 'close':
      return 'referme le drap';
    case 'weapon':
      return 'désigne l’arme du tireur';
    case 'press':
      return `actionne la pièce ${action.part}`;
    case 'drop':
      return `verse une part du pot ${PIGMENTS[/** @type {keyof typeof PIGMENTS} */ (action.pigment)] ?? action.pigment}`;
    case 'empty':
      return 'vide le godet';
    case 'apply':
      return 'applique le mélange sur la fresque';
    case 'engage':
      return `engage les roues ${action.path} et tourne ${action.dir === 'cw' ? 'dans le sens horaire' : 'dans le sens antihoraire'}`;
    case 'move':
      return `guide l’agent ${DIRECTIONS[/** @type {keyof typeof DIRECTIONS} */ (action.dir)]}`;
    case 'submit':
      return 'joue la mélodie';
    case 'accuse':
      return `accuse le fondateur ${action.founder}`;
    case 'turn':
      return `tourne son anneau ${action.dir === 1 ? 'à droite' : 'à gauche'}`;
    case 'hold':
      return action.down ? 'maintient le verrou' : 'relâche le verrou';
  }
}

/** @param {string} epoch */
const epochVoice = (epoch) => /** @type {keyof typeof NARRATION} */ (`epoque-${epoch}`);
/** @param {string} epoch */
const epochName = (epoch) => EPOCHS[/** @type {keyof typeof EPOCHS} */ (epoch)];

function closeTransition() {
  skipTransition = null;
  transition.replaceChildren();
}

/**
 * @param {keyof typeof NARRATION} key @param {string} name
 * @param {string} [epoch]
 * @param {boolean} [next]
 */
/** Agents de l'appel avec Kleïs (pseudos de démo). @type {Array<{ slot: string, name: string }>} */
let callAgents = [];
/** Vue écran des hologrammes résolus, pour choisir la voix du Directeur. @type {any} */
let lastHologram = null;
const DEMO_NAMES = ['Alan', 'Sara', 'Basma', 'Yanis'];
const FEMALE_FOUNDERS = new Set(['Ada Ferrand', 'Mei Tanaka', 'Lucia Moreau', 'Sofia Lind']);
const directorKey = () => {
  const name = lastHologram?.unmasked
    ? lastHologram.founders?.[lastHologram.unmasked - 1]?.name
    : null;
  return /** @type {keyof typeof NARRATION} */ (
    FEMALE_FOUNDERS.has(name) ? 'directeur-f' : 'directeur-h'
  );
};

async function voiceTransition(key, name, epoch, next = false) {
  let passed = false;
  const pass = () => {
    passed = true;
    stopNarration();
    finishWait();
    closeTransition();
  };
  skipTransition = pass;
  const panel = h(
    'section',
    {
      class: `demo-transition-panel${epoch ? ' epoch' : ''}${next ? ' next' : ''}`,
      'aria-label': name,
    },
    next && h('p', {}, 'Énigme suivante'),
    h('h3', {}, name),
    h('p', { class: 'demo-voice-text' }, NARRATION[key]),
    h('button', { type: 'button', class: 'btn primary', onclick: pass }, 'Passer ⏭'),
  );
  if (epoch) {
    const image = epochImages[`../../modules/kit/transitions/${epoch}.webp`];
    panel.style.setProperty('--epoch-image', `url("${image}")`);
  }
  // Intro, époques et scène du Directeur : on voit l'appel vidéo avec Kleïs.
  const director = key === 'apres-holograms' || key.startsWith('directeur-');
  const call =
    key === 'agence' || epoch || director
      ? callScreen({ epoch: epoch ?? lastEpoch ?? null, agents: callAgents, director })
      : null;
  if (call) {
    call.el.classList.add('demo-call');
    call.speak(key.startsWith('directeur-') ? 'directeur' : 'relais');
    panel.prepend(call.el);
  }
  transition.replaceChildren(panel);

  // Une voix coupée par Pause est relancée à la reprise.
  while (!passed && !muted) {
    if (paused) await wait(0);
    if (passed || muted) break;
    await underVoice(narrate(key));
    if (!paused) break;
  }
  if (epoch && !passed) await wait(1000);
  if (next && muted && !passed) await wait(NEXT_MS);
  call?.close();
  closeTransition();
  if (paused) await wait(0);
}

/** @param {string} id @param {any} state @param {Slot[]} slots */
function solve(id, state, slots) {
  return solutions[`../../modules/${id}/server.js`]?.debug?.solve(state, slots) ?? [];
}

/** @param {Turn} turn @param {number} offset @returns {Turn} */
function wrongTurn([slot, action], offset) {
  switch (action.type) {
    case 'administer':
      return [slot, { ...action, doses: (action.doses % 4) + 1 }];
    case 'identify':
      return [slot, { ...action, body: (action.body % 5) + 1 }];
    case 'press':
      return [slot, { ...action, part: ((action.part + offset) % 6) + 1 }];
    case 'set':
      // Boulier : tirer la poignée sans l'avoir réglé (le code ne commence jamais par 0).
      return [slot, { type: 'pull' }];
    default:
      throw new Error('Action de démonstration inconnue');
  }
}

/** @param {VaultState} state @param {Slot[]} slots @returns {Turn[]} */
function vaultTurns(state, slots) {
  /** @type {Turn[]} */
  const turns = [];
  for (const slot of slots) {
    const ring = state.rings[slot];
    if (!ring) throw new Error(`Anneau absent pour ${slot}`);
    const forward = (ring.target - ring.position + SYMBOLS.length) % SYMBOLS.length;
    const dir = forward <= SYMBOLS.length / 2 ? 1 : -1;
    const count = dir === 1 ? forward : SYMBOLS.length - forward;
    for (let i = 0; i < count; i += 1) turns.push([slot, { type: 'turn', dir }]);
  }
  // Chaque appui reste actif jusqu'à ce que le tick valide le maintien commun.
  for (const slot of slots) turns.push([slot, { type: 'hold', down: true }]);
  return turns;
}

/**
 * debug.solve donne le trajet sans tenir compte de la patrouille. On essaye le
 * même trajet avec les vrais ticks et la cadence exacte de la démo.
 * @param {Puzzle} puzzle @param {any} state @param {Slot[]} slots
 */
function safeDroneRoute({ server }, state, slots) {
  const advance = (/** @type {number} */ ticks) => {
    for (let i = 0; i < ticks; i += 1) {
      const step = server.tick?.(state, slots);
      if (step?.result === 'error') return false;
      if (step) state = step.state;
    }
    return true;
  };
  for (const [slot, action] of solve('drones', state, slots)) {
    const step = server.handleAction(state, slot, action, slots);
    if (step.result !== 'ok') return step.result === 'solved';
    state = step.state;
    if (!advance(ACTION_TICKS)) return false;
  }
  return false;
}

/** @param {Puzzle} puzzle @param {import('@unlockers/shared/types.js').ModuleSetupContext} context */
function setup(puzzle, context) {
  if (puzzle.config.id !== 'drones') return puzzle.server.setup(context);
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const state = puzzle.server.setup(context);
    if (safeDroneRoute(puzzle, state, context.slots)) return state;
  }
  // Une disposition de secours vérifiée pour chaque taille et la même cadence.
  const rng = createRng(0);
  const state = puzzle.server.setup({ ...context, rng });
  if (!safeDroneRoute(puzzle, state, context.slots))
    throw new Error('Trajet des drones introuvable');
  return state;
}

/**
 * @param {Puzzle} puzzle @param {Slot[]} slots @param {() => number} rng
 * @param {number} index @param {number} total @param {boolean} lose
 * @returns {Promise<'solved' | 'skipped' | 'too_many_errors' | 'time_up'>}
 */
async function playPuzzle(puzzle, slots, rng, index, total, lose) {
  const { config, server } = puzzle;
  const { id, name, isFinal } = config;
  let state = setup(puzzle, { slots, rng });
  let timeLeft = PUZZLE_SECONDS;
  let solved = false;
  const epoch = MODULE_EPOCHS[id];
  const newEpoch = epoch && epoch !== lastEpoch;
  if (newEpoch) lastEpoch = epoch;
  const failHere = lose && index === 2;
  let mistakes = failHere
    ? MAX_ERRORS - errors
    : Number(id === 'pharmacy' || (!lose && id === 'autopsy'));
  /** @type {Turn[] | null} */
  let turns = null;
  skipRequested = false;

  element('puzzle').textContent =
    `Énigme ${index + 1} sur ${total} · ${name} · ${epochName(lastEpoch) ?? 'Final'}`;
  changeMusic(isFinal ? tensionTrack() : EPOCH_MUSIC[lastEpoch]);
  log(`Énigme ${index + 1} · ${name}`);

  const team = slots.map((slot) => {
    const box = h('div', { class: 'module' });
    const viewport = h('div', { class: 'demo-phone-view', tabindex: '0' }, box);
    const role = h('span', { class: 'demo-phone-role' });
    const tap = h('span', { class: 'demo-tap', 'aria-hidden': 'true' });
    const heading = `demo-phone-${slot}`;
    const frame = h(
      'section',
      { class: 'demo-phone', 'aria-labelledby': heading },
      h('h3', { id: heading }, h('span', {}, slot), role, tap),
      viewport,
    );
    return { slot, box, viewport, role, tap, frame, lastView: '' };
  });
  phones.replaceChildren(...team.map(({ frame }) => frame));

  /** @param {Slot} [actor] */
  function renderPhones(actor) {
    const renderer = PHONE_MODULES[id];
    for (const phone of team) {
      const { slot, box, viewport, role, frame, tap } = phone;
      const view = server.viewFor(state, slot, slots);
      const viewKey = JSON.stringify(view);
      if (viewKey !== phone.lastView) {
        phone.lastView = viewKey;
        const { scrollTop, scrollLeft } = viewport;
        if (renderer) renderer.render(box, view, () => {});
        else box.replaceChildren(h('pre', {}, JSON.stringify(view, null, 2)));
        role.textContent = box.querySelector('.role-name')?.textContent ?? '';
        for (const item of box.querySelectorAll('button, summary, input, select, a, [tabindex]')) {
          item.setAttribute('tabindex', '-1');
        }
        viewport.scrollTop = scrollTop;
        viewport.scrollLeft = scrollLeft;
      }
      if (actor) frame.classList.toggle('is-active', slot === actor);
      if (slot === actor && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        tap.animate(
          [
            { opacity: 1, transform: 'scale(0.65)' },
            { opacity: 0, transform: 'scale(1.6)' },
          ],
          420 / speed,
        );
      }
    }
  }

  function renderScreen() {
    stageApi?.showState({
      status: 'playing',
      timeLeft,
      errors,
      maxErrors: MAX_ERRORS,
      focusedModuleId: id,
      modules: [{ id, status: solved ? 'solved' : 'active', view: server.screenView(state) }],
      players: [],
    });
  }

  /** @param {Outcome} outcome @param {Turn} [turn] */
  function apply(outcome, turn) {
    state = outcome.state;
    const { result } = outcome;
    solved = result === 'solved';
    /** @type {Promise<void> | undefined} */
    let warning;
    if (result === 'error') {
      errors += 1;
      displayErrors();
      if (!muted) {
        sfx.error();
        if (errors === 1) warning = underVoice(narrateIfIdle('erreur'));
        if (errors === 2) warning = underVoice(narrateIfIdle('derniere-chance'));
      }
    }
    if (turn || result !== 'ok') {
      const message = turn ? `${turn[0]} ${describe(turn[1])}` : 'Chrono';
      log(result === 'error' ? `${message} · Erreur !` : message, result);
    }
    renderScreen();
    renderPhones(turn?.[0]);
    if (turn || result !== 'ok')
      stageApi?.showResult({ moduleId: id, slot: turn?.[0] ?? 'chrono', result });
    if (solved) {
      log(isFinal ? 'Le coffre est ouvert !' : 'Énigme résolue !', 'solved');
      if (!muted) sfx.success();
    }
    return warning;
  }

  renderScreen();
  renderPhones();
  displayTime(timeLeft);
  if (newEpoch) await voiceTransition(epochVoice(epoch), epochName(epoch), epoch);
  skippable = true;
  updateControls();
  const voice = /** @type {keyof typeof NARRATION} */ (id);
  if (voice !== 'telegram' && NARRATION[voice] && !muted) await voiceTransition(voice, name);
  for (let tick = 0; !skipRequested && timeLeft > 0 && !solved && errors < MAX_ERRORS; tick += 1) {
    if (tick % ACTION_TICKS === 0) {
      /** @type {Turn | undefined} */
      let turn;
      if (mistakes > 0) {
        const correct = solve(id, state, slots)[0];
        turn = correct && wrongTurn(correct, mistakes - 1);
        mistakes -= 1;
      } else if (id === 'override') {
        // Final : on recalcule à chaque coup, car les pièges changent la donne en cours de route.
        turn = solve(id, state, slots)[0];
      } else {
        turns ??= id === 'vault' ? vaultTurns(state, slots) : solve(id, state, slots);
        turn = turns.shift();
      }
      if (turn) {
        const [slot, action] = turn;
        if (action.type === 'submit' && !muted) playPads(action.notes, 0.26 / speed);
        await apply(server.handleAction(state, slot, action, slots), turn);
      }
    }
    if (solved || errors >= MAX_ERRORS) break;
    await wait(TICK_MS);
    if (skipRequested) break;
    timeLeft -= 1;
    elapsed += 1;
    displayTime(timeLeft);
    if (timeLeft === 29) {
      if (!isFinal) changeMusic(tensionTrack());
      if (!muted) void underVoice(narrateIfIdle('trente-secondes'));
    }
    const outcome = server.tick?.(state, slots);
    if (outcome) await apply(outcome);
  }
  skippable = false;
  updateControls();
  if (skipRequested) {
    skippedCount += 1;
    log('Énigme passée.');
    return 'skipped';
  }
  if (errors >= MAX_ERRORS) return 'too_many_errors';
  if (solved) {
    await wait(REVEAL_SECONDS * 1000);
    elapsed += REVEAL_SECONDS;
    if (id === 'holograms') lastHologram = server.screenView(state);
    return 'solved';
  }
  log('Temps écoulé.', 'error');
  if (!muted) sfx.error();
  return 'time_up';
}

/** @param {GameOver['result']} result @param {GameOver['reason']} reason */
function finish(result, reason) {
  running = false;
  updateControls();
  closeTransition();
  stopNarration();
  stageApi?.showOver({ result, reason, time: elapsed, errors });
  ending.dataset.result = result;
  element('ending-title').textContent =
    result === 'won' ? 'Victoire · anomalie neutralisée' : 'Échec · ligne temporelle corrompue';
  const skipped = skippedCount
    ? ` · ${skippedCount} énigme${skippedCount === 1 ? ' passée' : 's passées'}`
    : '';
  element('summary').textContent =
    `${formatTime(elapsed)} de jeu simulé · ${errors} erreur${errors === 1 ? '' : 's'}${skipped}`;
  ending.hidden = false;
  if (result === 'lost') {
    changeMusic(tensionTrack());
    endingMusicTimer = window.setTimeout(() => changeMusic(), 1700 / speed);
  } else {
    changeMusic();
  }
  if (!muted) void underVoice(narrate(result === 'won' ? 'victoire' : 'defaite'));
}

/** @param {boolean} automatic */
async function start(automatic) {
  if (running || !stageApi) return;
  startError.hidden = true;
  clearTimeout(endingMusicTimer);
  stopNarration();
  const slots = SLOTS.slice(0, Number(field('players').value));
  const compatible = modules.filter(
    ({ config }) => slots.length >= config.minPlayers && slots.length <= config.maxPlayers,
  );
  const story = [
    ...Object.keys(EPOCHS).flatMap((epoch) =>
      compatible.filter(({ config }) => !config.isFinal && MODULE_EPOCHS[config.id] === epoch),
    ),
    ...compatible.filter(({ config }) => config.isFinal),
  ];
  const rng = createRng(Math.floor(Math.random() * 2 ** 32));
  const lose = field('end').value === 'lose';
  speed = Number(field('speed').value);
  running = true;
  paused = false;
  muted = automatic;
  skippable = false;
  skippedCount = 0;
  elapsed = 0;
  errors = 0;
  lastEpoch = '';
  wantedTrack = '';
  if (!muted) {
    unlockSound();
    sfx.success();
  }
  title.hidden = true;
  run.hidden = false;
  ending.hidden = true;
  phones.dataset.players = String(slots.length);
  journal.replaceChildren();
  if (!mounted) {
    stageApi.mountStage(stage);
    mounted = true;
  }
  stageApi.resetStage();
  displayTime(PUZZLE_SECONDS);
  displayErrors();
  updateControls();
  try {
    callAgents = slots.map((slot, i) => ({ slot, name: DEMO_NAMES[i] ?? slot }));
    lastHologram = null;
    await voiceTransition('agence', 'Appel entrant');
    for (const [index, puzzle] of story.entries()) {
      const outcome = await playPuzzle(puzzle, slots, rng, index, story.length, lose);
      if (outcome === 'too_many_errors' || outcome === 'time_up') {
        finish('lost', outcome);
        return;
      }
      const next = story[index + 1];
      if (next && outcome === 'solved') {
        const key = /** @type {keyof typeof NARRATION} */ (`apres-${puzzle.config.id}`);
        if (NARRATION[key]) {
          await voiceTransition(key, next.config.name, undefined, true);
          if (puzzle.config.id === 'holograms') {
            await voiceTransition(directorKey(), 'Intrusion sur la ligne', undefined, true);
          }
          continue;
        }
        transition.replaceChildren(
          h(
            'section',
            { class: 'demo-transition-panel next', role: 'status' },
            h('p', {}, 'Énigme suivante'),
            h('h3', {}, next.config.name),
          ),
        );
        await wait(NEXT_MS);
        closeTransition();
      }
    }
    finish('won', 'final_solved');
  } catch (error) {
    console.error('La démo a été interrompue.', error);
    running = false;
    closeTransition();
    changeMusic();
    stopNarration();
    run.hidden = true;
    title.hidden = false;
    startError.textContent = 'La démo a été interrompue. Relance la partie.';
    startError.hidden = false;
  }
}

settings.addEventListener('submit', (event) => {
  event.preventDefault();
  void start(false);
});
button('replay').addEventListener('click', () => void start(muted));
if (stageApi) {
  launch.disabled = false;
  if (params.get('auto') === '1') void start(true);
} else {
  startError.textContent = 'Phaser est indisponible. Recharge la page avec une connexion au CDN.';
  startError.hidden = false;
}
