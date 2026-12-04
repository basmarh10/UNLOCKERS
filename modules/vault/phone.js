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
  const ui = {
    /** @type {(action: unknown) => void} */
    send: () => {},
    pressing: false,
  };

  const root = el('section', 'vault');
  const target = el('article', 'doc vault-target');
  const targetTitle = el('h3', '', 'Cible d’un coéquipier');
  const targetText = el('p', 'vault-target-text');
  target.append(targetTitle, targetText);

  const dialBox = el('div', 'ctrl vault-dial');
  const dialLabel = el('p', 'who', 'Votre anneau');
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
  const bar = el('div', 'vault-bar');
  const fill = el('span', 'vault-fill');
  bar.append(fill);
  const hold = el('button', 'btn danger vault-hold', 'Maintenir appuyé');
  hold.setAttribute('type', 'button');
  const opened = el('p', 'vault-opened', 'Le coffre est ouvert !');

  root.append(target, dialBox, team, bar, hold, opened);
  container.replaceChildren(root);

  turnLeft.addEventListener('click', () => ui.send({ type: 'turn', dir: -1 }));
  turnRight.addEventListener('click', () => ui.send({ type: 'turn', dir: 1 }));

  // Maintien : appui = down:true, relâchement (ou doigt qui glisse, appli quittée) = down:false.
  const release = () => {
    if (!ui.pressing) return;
    ui.pressing = false;
    hold.classList.remove('pressed');
    ui.send({ type: 'hold', down: false });
  };
  hold.addEventListener('pointerdown', (event) => {
    if (hold.disabled || ui.pressing) return;
    event.preventDefault();
    ui.pressing = true;
    hold.classList.add('pressed');
    try {
      hold.setPointerCapture(event.pointerId);
    } catch {
      // Pas de capture possible : les écouteurs globaux ci-dessous prennent le relais.
    }
    ui.send({ type: 'hold', down: true });
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    hold.addEventListener(type, release);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') release();
  });
  hold.addEventListener('contextmenu', (event) => event.preventDefault());

  Object.assign(ui, {
    root,
    target,
    targetText,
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
  const holding = Boolean(dial?.holding);
  ui.target.hidden = !view.target;
  if (view.target) {
    ui.targetText.textContent = `${view.target.slot} doit amener son anneau sur ${view.target.symbol}. Dites-le-lui !`;
  }
  ui.symbol.textContent = dial?.symbol ?? '?';
  ui.symbol.classList.toggle('aligned', Boolean(dial?.aligned));
  ui.status.textContent = !dial
    ? 'Vous n’avez pas d’anneau.'
    : dial.aligned
      ? 'Aligné : maintenez le bouton avec toute l’équipe.'
      : 'Pas encore aligné : un coéquipier connaît votre cible.';
  ui.turnLeft.disabled = !dial || holding || view.opened;
  ui.turnRight.disabled = !dial || holding || view.opened;

  ui.team.textContent = `${view.team.holding} / ${view.team.total} agents maintiennent`;
  const progress = view.holdRequired ? Math.min(1, view.holdSeconds / view.holdRequired) : 0;
  ui.fill.style.width = `${Math.round(progress * 100)}%`;

  // Le bouton reste actif pendant un appui en cours, même si une vue arrive entre-temps.
  ui.hold.disabled = !ui.pressing && (!dial?.aligned || view.opened);
  ui.hold.textContent = holding || ui.pressing ? 'Maintenez…' : 'Maintenir appuyé';
  ui.opened.hidden = !view.opened;
}

export default { render };
