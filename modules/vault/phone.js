// @ts-check
/**
 * Module final : le coffre-fort (rendu téléphone). Fiche : docs/modules/vault.md.
 * Serveur : modules/vault/server.js · écran : modules/vault/screen.js · dessins : glyphs.js.
 *
 * Contrat : `render(container, view, send)`. Le DOM est construit une seule fois puis mis à
 * jour : le bouton « Maintenir » ne doit pas être recréé pendant qu'un doigt appuie dessus.
 *
 * Le téléphone montre :
 * - l'indice que le joueur détient pour un AUTRE agent : une description en mots, jamais le
 *   dessin ;
 * - son propre anneau, gros et tactile (on le fait tourner du doigt, ou avec ↺ ↻), sans
 *   jamais dire s'il est juste ;
 * - le bouton « Maintenir » commun et, après un essai raté, le nombre d'anneaux mal placés.
 *
 * Actions : `{ type: 'turn', dir: 1 | -1 }`, `{ type: 'hold', down: true | false }`.
 * `dir: 1` fait avancer l'anneau d'un cran dans le sens inverse des aiguilles d'une montre
 * (même sens que sur l'écran).
 */
import { roleCard } from '../kit/role.js';
import { GLYPHS, GLYPH_STROKE } from './glyphs.js';

/**
 * @typedef {object} VaultPhoneView
 * @property {string[]} symbols
 * @property {{ slot?: string, position: number, symbol: string, holding: boolean } | null} dial
 * @property {{ slot: string, clue: string } | null} target
 * @property {{ holding: number, total: number }} team
 * @property {number} holdSeconds
 * @property {number} holdRequired
 * @property {number} [epoch]
 * @property {{ attempt: number, wrong: number } | null} [check]
 * @property {boolean} opened
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Angle entre deux crans de l'anneau (8 symboles). */
const NOTCH = 45;
/** Rayon de l'anneau dans le dessin (viewBox de -160 à 160). */
const RING_R = 118;

/** Nom et couleur de chaque agent (docs/modules/README.md, « Personnages et places »). */
const AGENTS = /** @type {Record<string, { name: string, color: string }>} */ ({
  P1: { name: 'Byte', color: '#3ef0ff' },
  P2: { name: 'Crochet', color: '#ffd23e' },
  P3: { name: 'Mèche', color: '#ff3ea5' },
  P4: { name: 'Vigie', color: '#3eff8b' },
});
/** @param {string | undefined} slot */
const agentOf = (slot) => AGENTS[slot ?? ''] ?? { name: slot ?? '?', color: '#c9a24a' };

/** Interface déjà construite pour chaque conteneur. @type {WeakMap<HTMLElement, any>} */
const built = new WeakMap();
const STYLE_ID = 'vault-phone-style-v2';
let nextId = 0;

const CSS = `
.vlt { --agent: #c9a24a; }
.vlt .role-card { margin-bottom: 0; }
.vlt-card { border: 1px solid var(--line, #2f403a); border-radius: 14px; padding: 12px 14px;
  background: var(--panel, #17221f); }
.vlt-kicker { margin: 0; font-size: .72rem; letter-spacing: .12em; text-transform: uppercase;
  color: var(--muted, #8f9c94); }
.vlt-clue { border-color: var(--target, #c9a24a); background:
  linear-gradient(180deg, color-mix(in srgb, var(--target, #c9a24a) 14%, transparent), transparent 70%),
  var(--panel, #17221f); }
.vlt-agent { margin: 4px 0 0; display: flex; align-items: center; gap: 8px; font-weight: 600; }
.vlt-dot { width: 12px; height: 12px; border-radius: 50%; background: var(--target, #c9a24a);
  box-shadow: 0 0 8px var(--target, #c9a24a); flex: none; }
.vlt-clue-text { margin: 10px 0 6px; font-family: var(--f-doc, 'Courier New', monospace);
  font-size: 1.32rem; line-height: 1.3; color: var(--paper, #e8dcc0); }
.vlt-small { margin: 0; font-size: .86rem; line-height: 1.35; color: var(--muted, #8f9c94); }
.vlt-dial { text-align: center; }
.vlt-dial .vlt-agent { justify-content: center; }
.vlt-dial .vlt-dot { background: var(--agent); box-shadow: 0 0 8px var(--agent); }
.vlt-ring { display: block; width: min(100%, 320px); aspect-ratio: 1; margin: 6px auto 0;
  touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  cursor: grab; }
.vlt-ring.dragging { cursor: grabbing; }
.vlt-ring.locked { opacity: .55; cursor: default; }
.vlt-rot { transform: rotate(var(--r, 0deg)); transition: transform .28s cubic-bezier(.2,.8,.3,1); }
.vlt-up { transform: rotate(calc(var(--k) * -${NOTCH}deg - var(--r, 0deg)));
  transition: transform .28s cubic-bezier(.2,.8,.3,1); }
.vlt-ring.dragging .vlt-rot, .vlt-ring.dragging .vlt-up { transition-duration: .12s; }
.vlt-glyph { color: color-mix(in srgb, var(--agent) 70%, #e8dcc0); }
.vlt-center { color: var(--paper, #e8dcc0); }
.vlt-turns { display: grid; grid-template-columns: 72px 1fr 72px; align-items: center; gap: 8px;
  margin-top: 8px; }
.vlt-turn { min-height: 60px; font-size: 1.8rem; border-radius: 14px; touch-action: manipulation; }
.vlt-team { display: grid; gap: 8px; }
.vlt-dots { display: flex; justify-content: center; gap: 10px; }
.vlt-dots span { width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid var(--brass, #c9a24a); }
.vlt-dots span.on { background: var(--brass, #c9a24a); box-shadow: 0 0 10px var(--brass, #c9a24a); }
.vlt-team-text { margin: 0; text-align: center; font-weight: 600; }
.vlt-bar { height: 10px; border-radius: 999px; background: var(--ink, #0f1716);
  border: 1px solid var(--line, #2f403a); overflow: hidden; }
.vlt-fill { display: block; height: 100%; width: 0; background: var(--brass, #c9a24a);
  transition: width .3s; }
.vlt-check { margin: 0; padding: 10px 12px; border-radius: 12px; text-align: center;
  font-weight: 600; color: #ffd9d3; background: color-mix(in srgb, var(--lacquer, #b3362b) 35%, transparent);
  border: 1px solid var(--lacquer, #b3362b); }
.vlt-check.flash { animation: vlt-flash .6s ease-out 2; }
@keyframes vlt-flash { 50% { background: var(--lacquer, #b3362b); } }
.vlt-hold { width: 100%; min-height: 104px; border-radius: 22px; font-size: 1.35rem;
  font-family: var(--f-display, Georgia, serif); letter-spacing: .04em; color: var(--paper, #e8dcc0);
  border: 3px solid var(--brass, #c9a24a);
  background: radial-gradient(circle at 50% 35%, #4a3a1c, #1d1710 75%);
  box-shadow: 0 6px 0 #0008, inset 0 1px 0 #fff3;
  touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent; }
.vlt-hold small { display: block; margin-top: 4px; font-family: var(--f-body, sans-serif);
  font-size: .8rem; letter-spacing: 0; color: var(--muted, #8f9c94); }
.vlt-hold.pressed { transform: translateY(4px) scale(.98); border-color: var(--agent);
  box-shadow: 0 2px 0 #0008, 0 0 24px color-mix(in srgb, var(--agent) 60%, transparent),
  inset 0 3px 10px #0009; }
.vlt-hold:disabled { opacity: .5; }
.vlt-opened { margin: 0; text-align: center; color: var(--brass, #c9a24a);
  font-family: var(--f-display, Georgia, serif); font-size: 1.5rem; }
@media (prefers-reduced-motion: reduce) {
  .vlt-rot, .vlt-up, .vlt-fill { transition: none; }
  .vlt-check.flash { animation: none; }
}
`;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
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
 * @param {string} tag
 * @param {Record<string, string | number>} [attrs]
 */
function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

/**
 * Dessin d'un symbole (boîte de 100 × 100 ramenée à `size`, centré sur 0, 0), en
 * `currentColor`.
 * @param {string} id
 * @param {number} size
 */
function glyph(id, size) {
  const s = size / 100;
  const g = svg('g', {
    transform: `scale(${s}) translate(-50 -50)`,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': GLYPH_STROKE,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  for (const shape of GLYPHS[id] ?? []) {
    /** @type {SVGElement} */
    let node;
    if (shape.k === 'circle') node = svg('circle', { cx: shape.x, cy: shape.y, r: shape.r });
    else if (shape.k === 'line') {
      node = svg('line', { x1: shape.x1, y1: shape.y1, x2: shape.x2, y2: shape.y2 });
    } else if (shape.k === 'rect') {
      node = svg('rect', {
        x: shape.x,
        y: shape.y,
        width: shape.w,
        height: shape.h,
        rx: shape.r ?? 0,
      });
    } else node = svg('polygon', { points: shape.p.join(' ') });
    if ('fill' in shape && shape.fill) node.setAttribute('fill', 'currentColor');
    g.append(node);
  }
  return g;
}

/** Écart le plus court (positif ou négatif) de `from` à `to` sur un cercle de `total` crans. */
function shortestDelta(/** @type {number} */ from, /** @type {number} */ to, total = 8) {
  let d = to - from;
  d -= total * Math.round(d / total);
  return d;
}

/** @param {number | number[]} pattern */
function vibrate(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Pas de vibreur : tant pis.
  }
}

/** @param {VaultPhoneView} view */
function makeRole({ dial, target }) {
  if (!dial && !target) {
    return roleCard({
      role: 'Agent en attente',
      goal: 'Retrouve ta place pour participer à l’ouverture du coffre.',
      steps: ['Vérifie ta connexion.', 'Rejoins la partie avec ta place.'],
      talk: 'Demande à ton équipe de confirmer ta place.',
    });
  }
  const steps = [];
  if (target) {
    steps.push(`Lis à ${agentOf(target.slot).name} la description de son symbole, mot pour mot.`);
  }
  if (dial) {
    steps.push(
      'Écoute la description de TON symbole, puis tourne ton anneau jusqu’au dessin qui lui correspond.',
      'Quand chacun pense avoir trouvé, maintenez TOUS le bouton en même temps : le coffre vérifie.',
    );
  }
  return roleCard({
    role: 'Gardien d’anneau',
    goal: 'Personne ne voit si son anneau est juste : seul le coffre le dira, quand toute l’équipe maintient.',
    steps,
    talk: 'Certains symboles se ressemblent (deux boussoles, deux flacons, deux roues) : décrivez le détail qui les distingue.',
  });
}

/**
 * Construit l'interface une fois.
 * @param {HTMLElement} container
 */
function build(container) {
  injectStyle();
  const uid = ++nextId;
  const ui = {
    /** @type {(action: unknown) => void} */
    send: () => {},
    /** @type {{ pointerId: number, epoch: number, stop: (notify: boolean) => void } | null} */
    press: null,
    /** @type {VaultPhoneView | null} */
    view: null,
    roleKey: '',
    /** Angle affiché de l'anneau (continu, pour tourner par le chemin le plus court). */
    angle: 0,
    /** @type {number | null} */
    position: null,
    centerSymbol: '',
    symbolsKey: '',
    lastAttempt: 0,
    canTurn: false,
  };

  const root = el('section', 'vault vlt');

  // Indice pour un autre agent : uniquement des mots
  const clue = el('article', 'vlt-card vlt-clue');
  const clueAgent = el('p', 'vlt-agent');
  const clueDot = el('span', 'vlt-dot');
  const clueName = el('span');
  clueAgent.append(clueDot, clueName);
  const clueText = el('p', 'vlt-clue-text');
  clue.append(
    el('p', 'vlt-kicker', 'Tu connais le symbole de'),
    clueAgent,
    clueText,
    el('p', 'vlt-small', 'Lis-le à voix haute. Toi seul as cette description.'),
  );

  // Son anneau
  const dialBox = el('div', 'vlt-card vlt-dial');
  const dialAgent = el('p', 'vlt-agent');
  const dialName = el('span');
  dialAgent.append(el('span', 'vlt-dot'), dialName);
  const ring = svg('svg', { viewBox: '-160 -160 320 320', role: 'img' });
  ring.classList.add('vlt-ring');
  const rot = svg('g');
  rot.classList.add('vlt-rot');
  const glyphLayer = svg('g');
  rot.append(
    svg('circle', { r: RING_R, fill: 'none', stroke: '#16130f', 'stroke-width': 64 }),
    svg('circle', { r: RING_R + 32, fill: 'none', stroke: 'var(--agent)', 'stroke-width': 3 }),
    svg('circle', { r: RING_R - 32, fill: 'none', stroke: 'var(--agent)', 'stroke-width': 3 }),
    glyphLayer,
  );
  // Fenêtre sous le repère, repère doré et gros symbole courant au centre
  const center = svg('g');
  center.classList.add('vlt-center');
  ring.append(
    svg('circle', { r: 157, fill: 'none', stroke: '#c9a24a', 'stroke-width': 5 }),
    rot,
    svg('rect', {
      x: -34,
      y: -RING_R - 34,
      width: 68,
      height: 68,
      rx: 12,
      fill: 'none',
      stroke: '#c9a24a',
      'stroke-width': 4,
    }),
    svg('polygon', { points: '-12,-160 12,-160 0,-146', fill: '#c9a24a' }),
    svg('circle', { r: 72, fill: '#0b0b0c', stroke: '#c9a24a', 'stroke-width': 3 }),
    center,
  );
  const turnLeft = el('button', 'chip vlt-turn', '↺');
  turnLeft.setAttribute('type', 'button');
  turnLeft.setAttribute('aria-label', 'Tourner l’anneau d’un cran vers la gauche');
  const turnRight = el('button', 'chip vlt-turn', '↻');
  turnRight.setAttribute('type', 'button');
  turnRight.setAttribute('aria-label', 'Tourner l’anneau d’un cran vers la droite');
  const dialHint = el('p', 'vlt-small');
  const turns = el('div', 'vlt-turns');
  turns.append(turnLeft, dialHint, turnRight);
  dialBox.append(el('p', 'vlt-kicker', 'Ton anneau'), dialAgent, ring, turns);

  // Équipe, verdict du dernier essai, bouton commun
  const team = el('div', 'vlt-team');
  const dots = el('div', 'vlt-dots');
  const teamText = el('p', 'vlt-team-text');
  teamText.id = `vlt-team-${uid}`;
  teamText.setAttribute('aria-live', 'polite');
  const bar = el('div', 'vlt-bar');
  const fill = el('span', 'vlt-fill');
  bar.append(fill);
  team.append(dots, teamText, bar);
  const check = el('p', 'vlt-check');
  check.setAttribute('role', 'status');
  const hold = /** @type {HTMLButtonElement} */ (el('button', 'vlt-hold'));
  hold.type = 'button';
  hold.setAttribute('aria-describedby', teamText.id);
  const holdLabel = el('span', '', 'Maintenir');
  const holdSmall = el('small', '', 'Garde le doigt appuyé');
  hold.append(holdLabel, holdSmall);
  const opened = el('p', 'vlt-opened', 'Le coffre est ouvert !');

  root.append(clue, dialBox, team, check, hold, opened);
  container.replaceChildren(root);

  /** @param {1 | -1} dir */
  const turn = (dir) => {
    if (!ui.canTurn) return;
    ui.send({ type: 'turn', dir });
    vibrate(8);
  };
  // ↺ tourne l'anneau vers la gauche : le symbole de droite passe sous le repère (dir 1)
  turnLeft.addEventListener('click', () => turn(1));
  turnRight.addEventListener('click', () => turn(-1));

  // Tourner l'anneau du doigt : un cran tous les 45° parcourus autour du centre
  /** @type {{ pointerId: number, last: number, acc: number } | null} */
  let drag = null;
  /** @param {PointerEvent} event */
  const angleOf = (event) => {
    const box = ring.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) < box.width * 0.12) return null; // trop près du centre : instable
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  ring.addEventListener('pointerdown', (event) => {
    if (!ui.canTurn || drag) return;
    const a = angleOf(event);
    if (a === null) return;
    event.preventDefault();
    drag = { pointerId: event.pointerId, last: a, acc: 0 };
    ring.classList.add('dragging');
    try {
      ring.setPointerCapture(event.pointerId);
    } catch {
      // Sans capture, on suit quand même le doigt tant qu'il reste sur l'anneau.
    }
  });
  ring.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const a = angleOf(event);
    if (a === null) return;
    let d = a - drag.last;
    d -= 360 * Math.round(d / 360);
    drag.last = a;
    drag.acc += d;
    // Sens des aiguilles d'une montre (angle qui augmente à l'écran) = dir -1
    while (drag.acc >= NOTCH * 0.8) {
      drag.acc -= NOTCH;
      turn(-1);
    }
    while (drag.acc <= -NOTCH * 0.8) {
      drag.acc += NOTCH;
      turn(1);
    }
  });
  /** @param {PointerEvent} event */
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    ring.classList.remove('dragging');
  };
  ring.addEventListener('pointerup', endDrag);
  ring.addEventListener('pointercancel', endDrag);
  ring.addEventListener('lostpointercapture', endDrag);
  ring.addEventListener('contextmenu', (event) => event.preventDefault());

  /** @param {number} pointerId */
  const capture = (pointerId) => {
    try {
      hold.setPointerCapture(pointerId);
    } catch {
      // Si la capture échoue, les écouteurs sur window suivent encore le pointeur.
    }
  };
  /** @param {boolean} pressed */
  const showPressed = (pressed) => {
    hold.classList.toggle('pressed', pressed);
    holdLabel.textContent = pressed ? 'Maintenu…' : 'Maintenir';
    holdSmall.textContent = pressed
      ? 'Ne lâche pas avant la vérification'
      : 'Garde le doigt appuyé';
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
      showPressed(false);
      if (notify) ui.send({ type: 'hold', down: false });
      if (ui.view) update(ui, ui.view);
    };
    /** @param {PointerEvent} end */
    const release = (end) => {
      if (end.pointerId === pointerId) stop(true);
    };
    ui.press = { pointerId, epoch: ui.view?.epoch ?? 0, stop };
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
    showPressed(true);
    capture(pointerId);
    vibrate(20);
    ui.send({ type: 'hold', down: true });
    if (ui.view) update(ui, ui.view);
  });
  // Appui long : ni menu contextuel, ni loupe, ni sélection de texte
  hold.addEventListener('contextmenu', (event) => event.preventDefault());
  hold.addEventListener('selectstart', (event) => event.preventDefault());

  Object.assign(ui, {
    capture,
    root,
    clue,
    clueName,
    clueText,
    dialBox,
    dialName,
    ring,
    glyphLayer,
    center,
    turnLeft,
    turnRight,
    dialHint,
    dots,
    teamText,
    fill,
    check,
    hold,
    opened,
  });
  return ui;
}

/**
 * Met à jour l'interface (sans recréer le bouton).
 * @param {any} ui
 * @param {VaultPhoneView} view
 */
function update(ui, view) {
  const dial = view.dial;
  const pressing = Boolean(ui.press);
  const busy = pressing || Boolean(dial?.holding);

  // Indice pour l'autre agent
  ui.clue.hidden = !view.target;
  if (view.target) {
    const who = agentOf(view.target.slot);
    ui.clue.style.setProperty('--target', who.color);
    ui.clueName.textContent = `${who.name} (${view.target.slot})`;
    ui.clueText.textContent = `« ${view.target.clue ?? '?'} »`;
  }

  // Son anneau
  ui.dialBox.hidden = !dial;
  if (dial) {
    const me = agentOf(dial.slot);
    ui.root.style.setProperty('--agent', me.color);
    ui.dialName.textContent = dial.slot ? `${me.name} (${dial.slot})` : 'Ton anneau';
    const symbolsKey = view.symbols.join('|');
    if (ui.symbolsKey !== symbolsKey) {
      ui.symbolsKey = symbolsKey;
      ui.glyphLayer.replaceChildren(
        ...view.symbols.map((id, k) => {
          const slotG = svg('g', { transform: `rotate(${k * NOTCH}) translate(0 ${-RING_R})` });
          const up = svg('g');
          up.classList.add('vlt-up', 'vlt-glyph');
          up.style.setProperty('--k', String(k));
          up.append(glyph(id, 46));
          slotG.append(up);
          return slotG;
        }),
      );
    }
    if (ui.position === null) ui.angle = -dial.position * NOTCH;
    else ui.angle -= shortestDelta(ui.position, dial.position, view.symbols.length) * NOTCH;
    ui.position = dial.position;
    ui.ring.style.setProperty('--r', `${ui.angle}deg`);
    if (ui.centerSymbol !== dial.symbol) {
      ui.centerSymbol = dial.symbol;
      ui.center.replaceChildren(glyph(dial.symbol, 104));
    }
    ui.ring.setAttribute(
      'aria-label',
      `Ton anneau, cran ${dial.position + 1} sur ${view.symbols.length}. Glisse le doigt dessus pour le tourner.`,
    );
  } else {
    ui.position = null;
  }
  ui.canTurn = Boolean(dial) && !busy && !view.opened;
  ui.ring.classList.toggle('locked', !ui.canTurn);
  ui.turnLeft.disabled = !ui.canTurn;
  ui.turnRight.disabled = !ui.canTurn;
  ui.dialHint.textContent = busy
    ? 'Relâche le bouton pour tourner.'
    : 'Glisse le doigt sur l’anneau ou utilise les flèches.';

  // Équipe et maintien
  const { holding, total } = view.team;
  if (ui.dots.childElementCount !== total) {
    ui.dots.replaceChildren(...Array.from({ length: total }, () => el('span')));
  }
  [...ui.dots.children].forEach((dot, i) => dot.classList.toggle('on', i < holding));
  const everyone = total > 0 && holding === total;
  ui.teamText.textContent = view.opened
    ? 'Toute l’équipe a tenu : le coffre s’ouvre.'
    : everyone
      ? 'Toute l’équipe maintient : le coffre vérifie…'
      : `${holding} / ${total} agents maintiennent. Il faut tout le monde en même temps.`;
  const progress = view.holdRequired ? Math.min(1, view.holdSeconds / view.holdRequired) : 0;
  ui.fill.style.width = `${Math.round(progress * 100)}%`;

  // Dernier essai raté : combien d'anneaux sont faux, jamais lesquels
  const check = view.check;
  ui.check.hidden = !check || view.opened;
  if (check) {
    const plural = check.wrong > 1 ? 's' : '';
    ui.check.textContent = `Essai ${check.attempt} raté : ${check.wrong} ${check.wrong > 1 ? 'anneaux' : 'anneau'} mal placé${plural}. Vérifiez vos descriptions.`;
    if (check.attempt !== ui.lastAttempt) {
      if (ui.lastAttempt) {
        ui.check.classList.remove('flash');
        void ui.check.offsetWidth;
        ui.check.classList.add('flash');
      }
      ui.lastAttempt = check.attempt;
    }
  }

  ui.hold.disabled = !ui.press && (!dial || view.opened);
  ui.opened.hidden = !view.opened;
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
  ui.view = view;

  const roleKey = `${Boolean(view.dial)}:${view.target?.slot ?? ''}`;
  if (ui.roleKey !== roleKey) {
    if (ui.roleKey) ui.root.firstElementChild?.remove();
    ui.root.prepend(makeRole(view));
    ui.roleKey = roleKey;
  }

  // Le serveur a remis tous les maintiens à zéro (essai raté, pause, joueur parti) : on
  // relâche le bouton même si le doigt est encore dessus. Une vue en retard (même `epoch`)
  // ne relâche rien ; une vue qui confirme le maintien met à jour l'epoch suivie.
  const epoch = view.epoch ?? 0;
  if (ui.press) {
    if (view.opened || !view.dial) ui.press.stop(false);
    else if (view.dial.holding) ui.press.epoch = epoch;
    else if (epoch !== ui.press.epoch) ui.press.stop(false);
  }

  update(ui, view);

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
