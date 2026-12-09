// @ts-check
/**
 * Module final : le coffre-fort (rendu téléphone, Alan). Fiche : docs/modules/vault.md.
 * Serveur : Basma (modules/vault/server.js) · écran : Sara.
 *
 * Contrat : `render(container, view, send)`. Le DOM est construit une seule fois puis mis à
 * jour : le bouton « Maintenir » ne doit pas être recréé pendant qu'un doigt appuie dessus.
 *
 * Actions : `{ type: 'turn', dir: 1 | -1 }`, `{ type: 'hold', down: true | false }`.
 */
import { roleCard } from '../kit/role.js';

/**
 * @typedef {object} VaultPhoneView
 * @property {string[]} symbols
 * @property {{ position: number, symbol: string, aligned: boolean, holding: boolean } | null} dial
 * @property {{ slot: string, symbol: string } | null} target
 * @property {{ holding: number, total: number }} team
 * @property {number} holdSeconds
 * @property {number} holdRequired
 * @property {boolean} opened
 */

/** Interface déjà construite pour chaque conteneur. @type {WeakMap<HTMLElement, any>} */
const built = new WeakMap();
const STYLE_ID = 'vault-phone-style';
let nextTeamId = 0;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.vault .role-card { margin-bottom: 0; }
.vault .vault-hold {
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
.vault .vault-hold.pressed {
  transform: translateY(3px) scale(0.97);
  box-shadow: inset 0 3px 8px #0008;
}
`;
  document.head.append(style);
}

/** @param {VaultPhoneView} view */
function makeRole({ dial, target, holdRequired }) {
  if (!dial && !target) {
    return roleCard({
      role: 'Agent en attente',
      goal: 'Retrouve ta place pour participer à l’ouverture du coffre.',
      steps: ['Vérifie ta connexion.', 'Rejoins la partie avec ta place.'],
      talk: 'Demande à ton équipe de confirmer ta place.',
    });
  }

  const steps = [];
  const talk = [];
  if (dial) {
    steps.push('Tourne ta molette jusqu’au symbole qu’un coéquipier te donne.');
    talk.push('Demande à ton équipe qui voit le symbole de ta molette.');
  }
  if (target) {
    steps.push(`Donne à ${target.slot} le symbole que tu vois dans « Cible à transmettre ».`);
    talk.push(`Demande à ${target.slot} de te prévenir quand son anneau est aligné.`);
  }
  if (dial) {
    steps.push(
      `Quand tous les anneaux sont alignés, garde le bouton enfoncé en même temps que ton équipe pendant ${holdRequired} secondes.`,
    );
  } else if (target) {
    steps.push(`Vérifie avec ${target.slot} que son anneau est aligné.`);
  }

  return roleCard({
    role: dial && target ? 'Molette et cible' : dial ? 'Molette' : 'Cible à transmettre',
    goal: 'Aide ton équipe à aligner les anneaux du coffre pour l’ouvrir.',
    steps,
    talk: talk.join(' '),
  });
}

/**
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Construit l'interface une fois.
 * @param {HTMLElement} container
 */
function build(container) {
  injectStyle();
  const ui = {
    /** @type {(action: unknown) => void} */
    send: () => {},
    /** @type {{ pointerId: number, stop: (notify: boolean) => void } | null} */
    press: null,
    roleKey: '',
  };

  const root = el('section', 'vault');
  const target = el('article', 'doc vault-target');
  const targetTitle = el('h3', '', 'Cible à transmettre');
  const targetText = el('p', 'vault-target-text');
  target.append(targetTitle, targetText);

  const dialBox = el('div', 'ctrl vault-dial');
  const dialLabel = el('p', 'who', 'Ta molette');
  const turnLeft = el('button', 'chip vault-turn', '↺');
  turnLeft.setAttribute('type', 'button');
  turnLeft.setAttribute('aria-label', 'Tourner à gauche');
  const symbol = el('span', 'vault-symbol');
  const turnRight = el('button', 'chip vault-turn', '↻');
  turnRight.setAttribute('type', 'button');
  turnRight.setAttribute('aria-label', 'Tourner à droite');
  const row = el('div', 'vault-row');
  row.append(turnLeft, symbol, turnRight);
  const status = el('p', 'note vault-status');
  dialBox.append(dialLabel, row, status);

  const team = el('p', 'vault-team');
  team.id = `vault-team-${++nextTeamId}`;
  const bar = el('div', 'vault-bar');
  const fill = el('span', 'vault-fill');
  bar.append(fill);
  const hold = document.createElement('button');
  hold.className = 'btn danger vault-hold';
  hold.type = 'button';
  hold.textContent = 'Maintenir';
  hold.setAttribute('aria-describedby', team.id);
  const opened = el('p', 'vault-opened', 'Le coffre est ouvert !');

  root.append(target, dialBox, team, bar, hold, opened);
  container.replaceChildren(root);

  turnLeft.addEventListener('click', () => ui.send({ type: 'turn', dir: -1 }));
  turnRight.addEventListener('click', () => ui.send({ type: 'turn', dir: 1 }));

  /** @param {number} pointerId */
  const capture = (pointerId) => {
    try {
      hold.setPointerCapture(pointerId);
    } catch {
      // Si la capture échoue, les écouteurs sur window suivent encore le pointeur.
    }
  };
  hold.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || hold.disabled || ui.press) return;
    event.preventDefault();
    const pointerId = event.pointerId;
    const listeners = new AbortController();
    const { signal } = listeners;
    /** @param {boolean} notify */
    const stop = (notify) => {
      ui.press = null;
      listeners.abort();
      if (hold.hasPointerCapture(pointerId)) hold.releasePointerCapture(pointerId);
      hold.classList.remove('pressed');
      hold.textContent = 'Maintenir';
      if (notify) ui.send({ type: 'hold', down: false });
    };
    /** @param {PointerEvent} end */
    const release = (end) => {
      if (end.pointerId === pointerId) stop(true);
    };
    ui.press = { pointerId, stop };
    window.addEventListener('pointerup', release, { capture: true, signal });
    window.addEventListener('pointercancel', release, { capture: true, signal });
    hold.addEventListener('lostpointercapture', release, { signal });
    window.addEventListener('blur', () => stop(true), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'hidden') stop(true);
      },
      { signal },
    );
    hold.classList.add('pressed');
    hold.textContent = 'Maintenu…';
    capture(pointerId);
    ui.send({ type: 'hold', down: true });
  });
  hold.addEventListener('contextmenu', (event) => event.preventDefault());

  Object.assign(ui, {
    capture,
    root,
    target,
    targetText,
    dialBox,
    turnLeft,
    turnRight,
    symbol,
    status,
    team,
    fill,
    hold,
    opened,
  });
  return ui;
}

/**
 * @param {HTMLElement} container
 * @param {VaultPhoneView} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  let ui = built.get(container);
  if (!ui || !container.contains(ui.root)) {
    ui = build(container);
    built.set(container, ui);
  }
  ui.send = send;

  const dial = view.dial;
  const roleKey = `${Boolean(dial)}:${view.target?.slot ?? ''}:${view.holdRequired}`;
  if (ui.roleKey !== roleKey) {
    if (ui.roleKey) ui.root.firstElementChild?.remove();
    ui.root.prepend(makeRole(view));
    ui.roleKey = roleKey;
  }

  const holding = Boolean(dial?.holding);
  ui.target.hidden = !view.target;
  if (view.target) {
    ui.targetText.textContent = `${view.target.slot} : ${view.target.symbol}`;
  }
  ui.dialBox.hidden = !dial;
  ui.symbol.textContent = dial?.symbol ?? '?';
  ui.symbol.classList.toggle('aligned', Boolean(dial?.aligned));
  ui.status.textContent = dial?.aligned
    ? 'Ton anneau est aligné.'
    : 'Ton anneau n’est pas encore aligné.';
  ui.turnLeft.disabled = !dial || holding || view.opened;
  ui.turnRight.disabled = !dial || holding || view.opened;

  const alignment =
    !dial || view.opened
      ? ''
      : dial.aligned
        ? 'Vérifie que les autres anneaux sont alignés.'
        : 'Aligne ton anneau pour activer le bouton.';
  ui.team.textContent =
    `${view.team.holding} / ${view.team.total} maintiennent. ${alignment}`.trim();
  const progress = view.holdRequired ? Math.min(1, view.holdSeconds / view.holdRequired) : 0;
  ui.fill.style.width = `${Math.round(progress * 100)}%`;

  if (view.opened || !dial) ui.press?.stop(false);
  ui.hold.disabled = !ui.press && (!dial?.aligned || view.opened);
  ui.opened.hidden = !view.opened;

  // La page réinsère le conteneur après render, ce qui peut faire perdre la capture.
  const press = ui.press;
  if (press) {
    queueMicrotask(() => {
      if (
        ui.press === press &&
        ui.hold.isConnected &&
        !ui.hold.hasPointerCapture(press.pointerId)
      ) {
        ui.capture(press.pointerId);
      }
    });
  }
}

export default { render };
