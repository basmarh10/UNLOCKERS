// @ts-check
/**
 * BAC À SABLE DE DEBUG (dev uniquement, jamais dans le build : il importe les server.js,
 * donc les solutions). Lancer `npm run dev` puis ouvrir http://localhost:5174/sandbox.html.
 *
 * Il joue un module tout seul, sans serveur ni Socket.IO : il appelle directement
 * setup / viewFor / screenView / handleAction / tick du module, affiche l'écran (screen.js)
 * et un téléphone par joueur (phone.js), et montre la solution.
 *
 * Un module peut exporter `debug` depuis server.js pour aider le bac à sable :
 *   export const debug = {
 *     solution(state, slots) { return 'texte lisible' },
 *     solve(state, slots) { return [[slot, action], …] }, // actions qui résolvent le module
 *   };
 */
import { h } from './dom.js';
import { mountStage, resetStage, showResult, showState } from './dev-stage.js';
import { MODULE_NAMES, PHONE_MODULES } from './modules.js';

/** @type {Record<string, any>} */
const serverFiles = import.meta.glob('../../modules/*/server.js', { eager: true });
/** @type {Record<string, any>} */
const configFiles = import.meta.glob('../../modules/*/config.json', { eager: true });

const idOf = (/** @type {string} */ path) => path.split('/').at(-2) ?? path;
/** @type {Record<string, { server: any, debug: any, config: any }>} */
const MODULES = {};
for (const [path, mod] of Object.entries(serverFiles)) {
  const id = idOf(path);
  MODULES[id] = {
    server: mod.default,
    debug: mod.debug ?? null,
    config: configFiles[path.replace('server.js', 'config.json')]?.default ?? { id },
  };
}

const SLOTS = ['P1', 'P2', 'P3', 'P4'];
const MAX_ERRORS = 3;

/** Générateur à graine (mulberry32), le même que le serveur. */
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const sb = {
  moduleId: params.get('module') ?? Object.keys(MODULES).sort()[0],
  players: Number(params.get('players') ?? 2),
  seed: Number(params.get('seed') ?? Math.floor(Math.random() * 1e6)),
  /** @type {any} */
  state: null,
  errors: 0,
  status: 'active',
  /** @type {{ text: string, kind: string }[]} */
  log: [],
  showState: false,
};

const slots = () => SLOTS.slice(0, sb.players);
const mod = () => MODULES[sb.moduleId];

function setup() {
  const { server } = mod();
  sb.state = server.setup({ slots: slots(), rng: createRng(sb.seed) });
  sb.errors = 0;
  sb.status = 'active';
  sb.log = [{ text: `Nouvelle génération (graine ${sb.seed}, ${sb.players} joueurs)`, kind: '' }];
  resetStage();
  phoneBoxes.clear();
  history.replaceState(null, '', `?module=${sb.moduleId}&players=${sb.players}&seed=${sb.seed}`);
  renderAll();
}

/**
 * Applique un résultat d'action ou de tick.
 * @param {string | null} slot
 * @param {{ result: string, state: any }} outcome
 */
function apply(slot, outcome) {
  sb.state = outcome.state;
  if (outcome.result === 'error') sb.errors += 1;
  if (outcome.result === 'solved') sb.status = 'solved';
  // Les « ok » du chrono (chaque seconde) ne sont pas journalisés : trop bavards.
  if (slot !== null || outcome.result !== 'ok') {
    sb.log.unshift({ text: `${slot ?? 'chrono'} → ${outcome.result}`, kind: outcome.result });
    showResult({ moduleId: sb.moduleId, slot, result: /** @type {any} */ (outcome.result) });
  }
}

/**
 * Le « serveur » du bac à sable : comme Game.act(), mais en local.
 * @param {string} slot
 * @param {unknown} action
 */
function act(slot, action) {
  if (sb.status !== 'active') return;
  try {
    apply(slot, mod().server.handleAction(sb.state, slot, action, slots()));
  } catch (error) {
    sb.log.unshift({ text: `${slot} → refusé (${error?.message ?? error})`, kind: '' });
  }
  renderAll();
}

// Chrono : appelle tick() chaque seconde, comme le serveur (hook optionnel).
setInterval(() => {
  const tick = mod()?.server.tick;
  if (!tick || sb.status !== 'active' || !sb.state) return;
  const outcome = tick(sb.state, slots());
  if (outcome) {
    apply(null, outcome);
    renderAll();
  }
}, 1000);

function solve() {
  const steps = mod().debug?.solve?.(sb.state, slots());
  if (!steps) return;
  for (const [slot, action] of steps) act(slot, action);
}

/** Conteneur DOM de chaque téléphone, gardé d'un rendu à l'autre. @type {Map<string, HTMLElement>} */
const phoneBoxes = new Map();

/** Barre du haut déjà construite pour ce module et ce nombre de joueurs. */
let controlsKey = '';

function renderControls() {
  // Ne pas la reconstruire à chaque rendu (le chrono rend chaque seconde) : sinon la liste
  // déroulante se referme sous le clic.
  const key = `${sb.moduleId}|${sb.players}`;
  if (key === controlsKey && document.getElementById('sb-controls')?.childElementCount) return;
  controlsKey = key;
  const select = /** @type {HTMLSelectElement} */ (
    h(
      'select',
      { id: 'sb-module', 'aria-label': 'Module' },
      Object.keys(MODULES)
        .sort()
        .map((id) =>
          h(
            'option',
            { value: id, selected: id === sb.moduleId },
            `${MODULE_NAMES[id] ?? id} (${MODULES[id].config.epoch ?? 'sans époque'})`,
          ),
        ),
    )
  );
  select.addEventListener('change', () => {
    sb.moduleId = select.value;
    setup();
  });
  const players = /** @type {HTMLSelectElement} */ (
    h(
      'select',
      { id: 'sb-players', 'aria-label': 'Joueurs' },
      [2, 3, 4].map((n) => h('option', { value: n, selected: n === sb.players }, `${n} joueurs`)),
    )
  );
  players.addEventListener('change', () => {
    sb.players = Number(players.value);
    setup();
  });
  document.getElementById('sb-controls')?.replaceChildren(
    select,
    players,
    h(
      'button',
      {
        class: 'btn',
        type: 'button',
        onclick: () => {
          sb.seed = Math.floor(Math.random() * 1e6);
          setup();
        },
      },
      'Nouvelle génération',
    ),
    h('button', { class: 'btn', type: 'button', onclick: setup }, 'Recommencer'),
    h(
      'button',
      {
        class: 'btn primary',
        type: 'button',
        onclick: solve,
        disabled: !mod().debug?.solve,
        title: mod().debug?.solve ? '' : 'Ce module n’exporte pas debug.solve',
      },
      'Résoudre',
    ),
  );
}

function renderDebug() {
  const solution = mod().debug?.solution?.(sb.state, slots());
  document.getElementById('sb-debug')?.replaceChildren(
    h('p', { class: 'eyebrow' }, 'Solution'),
    h('p', { class: 'sb-solution' }, solution ?? 'Ce module n’exporte pas de debug.solution.'),
    h(
      'p',
      { class: 'note' },
      `Statut : ${sb.status === 'solved' ? 'résolu ✓' : 'en cours'} · Erreurs : ${sb.errors}/${MAX_ERRORS}`,
    ),
    h('p', { class: 'eyebrow' }, 'Journal'),
    h(
      'ul',
      { class: 'sb-log' },
      sb.log.slice(0, 12).map((l) => h('li', { class: l.kind }, l.text)),
    ),
    h(
      'button',
      {
        class: 'btn',
        type: 'button',
        onclick: () => {
          sb.showState = !sb.showState;
          renderDebug();
        },
      },
      sb.showState ? 'Masquer l’état brut' : 'Voir l’état brut',
    ),
    h('pre', { hidden: !sb.showState }, sb.showState ? JSON.stringify(sb.state, null, 2) : ''),
  );
}

function renderPhones() {
  const root = /** @type {HTMLElement} */ (document.getElementById('sb-phones'));
  const renderer = PHONE_MODULES[sb.moduleId];
  const frames = slots().map((slot) => {
    let box = phoneBoxes.get(slot);
    if (!box) {
      box = h('div', { class: 'module' });
      phoneBoxes.set(slot, box);
    }
    const view = mod().server.viewFor(sb.state, slot, slots());
    if (renderer) renderer.render(box, view, (action) => act(slot, action));
    else box.replaceChildren(h('pre', { class: 'raw' }, JSON.stringify(view, null, 2)));
    return h(
      'article',
      { class: 'sb-phone' },
      h('header', {}, h('span', { class: 'slot' }, slot), `Téléphone de ${slot}`),
      h('div', { class: 'screen' }, box),
    );
  });
  root.replaceChildren(...frames);
}

function renderScreen() {
  const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
  mountStage(stage);
  showState({
    status: 'playing',
    timeLeft: 300,
    errors: sb.errors,
    maxErrors: MAX_ERRORS,
    focusedModuleId: sb.moduleId,
    modules: [{ id: sb.moduleId, status: sb.status, view: mod().server.screenView(sb.state) }],
    players: [],
  });
}

function renderAll() {
  renderControls();
  renderDebug();
  renderPhones();
  renderScreen();
}

if (!MODULES[sb.moduleId]) sb.moduleId = Object.keys(MODULES).sort()[0];
setup();
