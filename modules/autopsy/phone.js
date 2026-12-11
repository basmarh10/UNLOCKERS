// @ts-check
/**
 * Énigme « L'autopsie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 *
 * Interface pensée pour un téléphone en portrait (~380 px) : draps dessinés en SVG, lanterne
 * du gardien au-dessus du drap éclairé, gros boutons, retour visuel à chaque appui.
 * Les actions envoyées restent celles du serveur : lift, close, identify, weapon.
 * La vue est redessinée chaque seconde (la lanterne avance) : aucune animation d'entrée,
 * et les choix en cours (drap accusé, arme) sont gardés hors du DOM.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

const DRAPES = [1, 2, 3, 4, 5];
const SVG_NS = 'http://www.w3.org/2000/svg';
const STYLE_ID = 'autopsy-phone-style';

const CSS = `
.au{display:grid;gap:12px}
.au-panel{border:1px solid color-mix(in srgb,var(--brass) 50%,transparent);border-radius:14px;padding:12px;display:grid;gap:10px;
  background:linear-gradient(180deg,var(--panel-2),var(--ink));box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.au-h{margin:0;font:600 .74rem/1.25 var(--f-body,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:var(--brass)}
.au-sub{margin:0;font-size:.86rem;color:var(--muted,#8f9c94)}
.au-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.au-lamp{height:38px;display:grid;place-items:end center;color:var(--muted,#8f9c94);font-size:.62rem;text-transform:uppercase;letter-spacing:.06em}
.au-lamp svg{width:24px;height:34px;filter:drop-shadow(0 0 6px rgba(255,196,106,.85))}
.au-btn{-webkit-tap-highlight-color:transparent;touch-action:manipulation;cursor:pointer;font:inherit;color:var(--fg,#e4ddcc);
  transition:transform .08s ease,background-color .15s,border-color .15s,box-shadow .15s}
.au-btn:focus-visible{outline:2px solid var(--jade);outline-offset:2px}
.au-btn:disabled{cursor:not-allowed;opacity:.45}
.au-btn.is-sent{box-shadow:0 0 0 3px var(--jade)}
.au-drape{display:grid;justify-items:center;gap:2px;padding:6px 2px;min-height:86px;border-radius:10px;
  border:1px solid var(--line);background:var(--panel)}
.au-drape svg{width:100%;max-width:60px;height:auto}
.au-drape:active:not(:disabled){transform:scale(.93);background:var(--panel-2)}
.au-drape .au-n{font:700 1.05rem var(--f-doc,monospace)}
.au-drape .au-flag{min-height:1.1em;font-size:.6rem;letter-spacing:.05em;text-transform:uppercase;color:#f2c46b}
.au-drape.is-lit{border-color:#f2c46b;background:radial-gradient(circle at 50% 35%,rgba(242,196,107,.38),var(--panel) 72%)}
.au-drape.is-next{border-style:dashed;border-color:rgba(242,196,107,.65)}
.au-drape.is-open,.au-drape.is-open:disabled{border-color:var(--jade);background:color-mix(in srgb,var(--jade) 24%,var(--ink));opacity:1}
.au-drape.is-crossed svg{opacity:.3}
.au-drape.is-crossed .au-n{text-decoration:line-through;text-decoration-thickness:2px;opacity:.5}
.au-big{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;padding:10px 14px;border-radius:12px;
  font:700 1.05rem var(--f-body,sans-serif);border:1px solid #e0bd68;color:#1a140a;
  background:linear-gradient(180deg,#e0bd68,#b58c34);box-shadow:0 4px 0 #6e5320}
.au-big:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 #6e5320}
.au-big.danger{border-color:#d2584a;color:#fff3ea;background:linear-gradient(180deg,#c8473a,#922a20);box-shadow:0 4px 0 #561510}
.au-big.danger:active:not(:disabled){box-shadow:0 1px 0 #561510}
.au-big svg{width:40px;height:32px;flex:none}
.au-tags{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.au-tag{min-height:56px;padding:4px 2px;border-radius:10px;border:1px solid var(--line);background:var(--panel);display:grid;place-items:center}
.au-tag svg{width:100%;max-width:56px;height:auto}
.au-tag:active:not(:disabled){transform:scale(.93)}
.au-tag[aria-pressed='true']{border-color:#d2584a;background:color-mix(in srgb,var(--lacquer) 35%,var(--ink));box-shadow:0 0 0 2px rgba(210,88,74,.45)}
.au-alert{display:flex;gap:10px;align-items:center;margin:0;padding:10px 12px;border-radius:10px;font-weight:600;line-height:1.3;
  background:color-mix(in srgb,var(--lacquer) 35%,var(--ink));border:1px solid var(--lacquer);color:#ffd9cf}
.au-alert svg{width:22px;height:30px;flex:none}
.au-alert.warn{background:#3a2c12;border-color:#f2c46b;color:#ffe7b0;animation:au-pulse 1s ease-in-out infinite}
@keyframes au-pulse{50%{box-shadow:0 0 0 4px rgba(242,196,107,.35)}}
.au-exam{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.au-exam li{display:grid;grid-template-columns:28px 1fr auto;align-items:center;gap:8px;padding:6px 2px;border-bottom:1px dotted rgba(43,33,24,.35)}
.au-exam li svg{width:24px;height:24px;color:#6b4a2a}
.au-exam .k{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:#6b5a44}
.au-exam .v{font-size:1.05rem;font-weight:700;color:#201810;text-align:right}
.au-bullet svg{width:100%;max-width:280px;height:auto;display:block;margin:4px auto 8px}
.au-bullet .v{font-size:1.1rem;font-weight:700}
.au-weapons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.au-weapon{display:grid;justify-items:center;gap:4px;padding:10px 6px;min-height:92px;border-radius:12px;border:1px solid var(--line);background:var(--panel);text-align:center;line-height:1.2}
.au-weapon svg{width:60px;height:40px;color:#c9b089}
.au-weapon:active:not(:disabled){transform:scale(.95)}
.au-weapon[aria-pressed='true']{border-color:var(--brass);background:color-mix(in srgb,var(--brass) 18%,var(--ink));color:var(--brass)}
.au-plate{display:grid;gap:2px}
.au-plate-row{display:grid;grid-template-columns:76px 1fr;align-items:center;gap:10px;padding:6px 0;border-bottom:1px dotted rgba(43,33,24,.35)}
.au-plate-row svg{width:76px;height:22px}
.au-plate-row b{display:block;font-size:1rem}
.au-plate-row small{display:block;font-size:.8rem;color:#6b5a44}
.au-traits{margin:0;padding:0;list-style:none;display:grid;gap:8px}
.au-traits li{padding:8px 10px;border-left:3px solid #a3261d;background:rgba(255,255,255,.35);line-height:1.4}
.au-done{display:grid;justify-items:center;gap:10px;padding:18px 12px;border-radius:14px;text-align:center;
  background:radial-gradient(circle at 50% 0,color-mix(in srgb,var(--jade) 35%,transparent),var(--panel) 70%);border:1px solid var(--jade);color:var(--paper,#e8dcc0)}
.au-done svg{width:140px;height:auto}
.au-done p{margin:0;font:400 1.15rem var(--f-display,serif)}
@media (prefers-reduced-motion: reduce){.au-alert.warn{animation:none}.au-btn{transition:none}}
`;

function injectStyle() {
  const document = globalThis.document;
  if (!document || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

/**
 * Dessin SVG statique (balisage écrit ici ; seuls des nombres y sont insérés).
 * @param {string} viewBox
 * @param {string} markup
 * @param {string} [label]  texte lu par les lecteurs d'écran (sinon décoratif)
 */
function art(viewBox, markup, label) {
  const el = globalThis.document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  if (label) {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
  } else el.setAttribute('aria-hidden', 'true');
  el.innerHTML = markup;
  return el;
}

/**
 * Table de morgue et drap : fermé, ou replié sur les pieds (corps visible).
 * @param {boolean} open
 */
const drapeArt = (open) =>
  art(
    '0 0 64 50',
    `<path d="M5 41h54" stroke="#6b706c" stroke-width="3" stroke-linecap="round"/>
<path d="M11 42v7M53 42v7" stroke="#4a4f4c" stroke-width="2.5"/>
${
  open
    ? `<path d="M9 39c1-5 4-7 8-7h28c4 0 6 3 6 7Z" fill="#c9a17e" stroke="#5a3d28" stroke-width="1.2"/>
<circle cx="14" cy="31" r="6" fill="#c9a17e" stroke="#5a3d28" stroke-width="1.2"/>
<path d="M40 40c0-8 5-13 11-13 5 0 8 5 8 13Z" fill="#e8e2d4" stroke="#3a332a" stroke-width="1.2"/>
<path d="M46 31c2 2 3 5 3 9" stroke="#b9b09c" fill="none"/>`
    : `<path d="M4 40c0-8 4-12 10-13 1-7 11-8 13-1 9-2 22-1 28 3 3 2 5 6 5 11Z" fill="#e8e2d4" stroke="#3a332a" stroke-width="1.3"/>
<path d="M22 30c4 3 6 7 6 10M38 28c3 4 5 8 5 12M15 30c-2 3-3 6-3 10" stroke="#b9b09c" fill="none"/>`
}`,
  );

/** Petite lanterne tempête en laiton (reprend le dessin de l'écran commun). */
const LANTERN = `<defs><radialGradient id="au-g"><stop stop-color="#fff0b8"/><stop offset="1" stop-color="#ff9d3a" stop-opacity="0"/></radialGradient></defs>
<path d="M8 8V5c0-6 8-6 8 0v3" fill="none" stroke="#c6a463" stroke-width="1.6"/>
<path d="M6 8h12l2 4H4Z" fill="#b48b55" stroke="#3a2a18" stroke-width=".8"/>
<path d="M6 12h12c-1 3 2 6 2 9 0 3-2 5-4 6H8c-2-1-4-3-4-6 0-3 3-6 2-9Z" fill="#d9944a" stroke="#b48b55" stroke-width=".8"/>
<ellipse cx="12" cy="20" rx="6" ry="7" fill="url(#au-g)"/>
<path d="M11.5 23c-1-2 0-4 1.5-6 0 2 2 3 1 5-.5 1.5-2 1.6-2.5 1Z" fill="#fff3ba"/>
<path d="M5 27h14l1 4H4Z" fill="#b48b55" stroke="#3a2a18" stroke-width=".8"/>`;

/**
 * Étiquette de pied (accusation) avec son numéro.
 * @param {number} n
 */
const tagArt = (n) =>
  art(
    '0 0 56 34',
    `<path d="M2 17c4-2 6-1 9 0" stroke="#8c7550" stroke-width="1.5" fill="none"/>
<path d="M12 6h38a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H12l-6-11Z" fill="#efe3c4" stroke="#5a4630" stroke-width="1.3"/>
<circle cx="13" cy="17" r="2.4" fill="#141d1a" stroke="#5a4630"/>
<text x="33" y="23" text-anchor="middle" font-family="Special Elite, Courier New, monospace" font-size="16" font-weight="700" fill="#201810">${Number(n)}</text>`,
    `Drap ${n}`,
  );

/** Icônes des signes physiques (trait de plume, couleur du texte). */
const TRAIT_ICONS = {
  Taille:
    '<path d="M4 20 20 4M7 17l2 2M10 14l1.5 1.5M13 11l2 2M16 8l1.5 1.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  Tatouage:
    '<path d="M4 15c3-6 7-6 9-2s5 4 7-2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="18" cy="8" r="1.5" fill="currentColor"/><path d="M5 19h14" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/>',
  'Dent en or':
    '<path d="M6 5c3-2 9-2 12 0 2 2 1 7 0 10l-2 6c-1 1-2 0-2-1l-1-5h-2l-1 5c0 1-1 2-2 1l-2-6C5 12 4 7 6 5Z" fill="#e0bd68" stroke="currentColor" stroke-width="1.5"/>',
  Cicatrice:
    '<path d="M4 18 20 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 12l3 4M11 9l3 4M15 6l3 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  Bague:
    '<circle cx="12" cy="14" r="6" fill="none" stroke="#c9a24a" stroke-width="2.4"/><path d="M9 6h6l-1.5 3h-3Z" fill="#a3d4f0" stroke="currentColor" stroke-width="1"/>',
};

/** Silhouette de pistolet automatique (choix de l'arme). */
const PISTOL =
  '<path d="M4 8h46l2 3h6v6H30l-3 3h-5l-3 14c0 2-2 3-4 3H9c-2 0-3-2-2-4l5-13-6-2c-2-1-3-3-2-5Z" fill="currentColor"/><path d="M24 20c0 4 2 6 6 6" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="13" cy="11" r="1.5" fill="#141d1a"/>';

/**
 * Balle vue de profil : douille en laiton et ogive pointue ou ronde.
 * @param {string} tip
 * @param {string} [label]
 */
const bulletArt = (tip, label) =>
  art(
    '0 0 120 32',
    `<rect x="4" y="7" width="66" height="18" rx="2" fill="#c9a24a" stroke="#5a4320" stroke-width="1.5"/>
<path d="M10 7v18M64 7v18" stroke="#8a6a2c" stroke-width="1.5"/>
<path d="${tip === 'pointue' ? 'M70 7h14c14 0 28 5 32 9-4 4-18 9-32 9H70Z' : 'M70 7h22c12 0 16 4 16 9s-4 9-16 9H70Z'}" fill="#b0866a" stroke="#5a3d28" stroke-width="1.5"/>
<path d="M74 11h12" stroke="#e8c9b0" stroke-width="1.5" stroke-linecap="round"/>`,
    label,
  );

/**
 * Bouton tactile : retour visuel immédiat (anneau vert), petite vibration, puis l'action.
 * @param {Record<string, any>} attrs
 * @param {() => void} onPress
 * @param {...any} children
 */
function pressable(attrs, onPress, ...children) {
  return h(
    'button',
    {
      type: 'button',
      ...attrs,
      class: `au-btn ${attrs.class ?? ''}`,
      onclick: (/** @type {MouseEvent} */ event) => {
        const btn = /** @type {HTMLElement} */ (event.currentTarget);
        btn.classList.add('is-sent');
        globalThis.navigator?.vibrate?.(12);
        onPress();
      },
    },
    ...children,
  );
}

/** Choix en cours de l'examinateur, gardés entre deux rendus (la vue change chaque seconde). */
const picks = {
  accuse: /** @type {number | null} */ (null),
  weapon: /** @type {string | null} */ (null),
};
/** Draps barrés par les témoins, par signalement (local au téléphone). */
/** @type {Map<string, Set<number>>} */
const crossed = new Map();

/** @param {any} view */
function playerRole(view) {
  if (view.role === 'examiner') {
    return roleCard({
      role: 'Examinateur',
      goal: 'Identifie Gu Sanye et l’arme du crime avec les indices de ton équipe.',
      steps: [
        'Repère la lanterne et soulève un drap hors du faisceau.',
        'Décris le corps, puis referme le drap avant le passage de la lanterne.',
        'Valide le drap qui correspond à tous les indices.',
        'Lis le calibre et la forme de l’ogive, puis choisis l’arme.',
      ],
      talk: 'Demande le signalement aux témoins et le nom de l’arme à la personne qui a la planche.',
      warn: 'Le gardien te voit si la lanterne éclaire un drap soulevé.',
    });
  }

  if (view.traits.length && view.reference) {
    return roleCard({
      role: 'Témoin et spécialiste des armes',
      goal: 'Aide à reconnaître Gu Sanye et à retrouver l’arme du crime.',
      steps: [
        'Lis tes indices et annonce les signes physiques qu’ils décrivent.',
        'Barre les draps dont le corps ne correspond pas à tes indices.',
        'Compare le calibre et la forme de l’ogive à ta planche.',
        'Annonce le nom de l’arme qui correspond aux deux indices.',
      ],
      talk: 'Demande à l’examinateur de te décrire les corps, puis de te lire le calibre et l’ogive de la balle.',
    });
  }

  if (view.reference) {
    return roleCard({
      role: 'Spécialiste des armes',
      goal: 'Retrouve l’arme du crime grâce à ta planche.',
      steps: [
        'Compare le calibre et la forme de l’ogive à ta planche.',
        'Annonce le nom de l’arme qui correspond aux deux indices.',
      ],
      talk: 'Demande à l’examinateur de te lire le calibre et l’ogive de la balle.',
    });
  }

  return roleCard({
    role: 'Témoin',
    goal: 'Aide l’examinateur à reconnaître Gu Sanye grâce à tes indices.',
    steps: [
      'Lis tes indices et annonce les signes physiques qu’ils décrivent.',
      'Compare tes indices à ce que décrit l’examinateur.',
      'Barre les draps dont le corps ne correspond pas à tes indices.',
    ],
    talk: 'Demande à l’examinateur le numéro du drap et les signes qu’il observe.',
  });
}

/**
 * Rangée de la ronde : la lanterne au-dessus du drap éclairé, « ensuite » au-dessus du suivant.
 * @param {any} view
 */
function lanternRow(view) {
  return h(
    'div',
    { class: 'au-row', 'aria-hidden': 'true' },
    DRAPES.map((n) =>
      h(
        'div',
        { class: 'au-lamp' },
        n === view.lantern ? art('0 0 24 32', LANTERN) : n === view.lanternNext ? 'ensuite' : '',
      ),
    ),
  );
}

/**
 * Les cinq draps de l'examinateur : toucher un drap le soulève.
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function drapeRow(view, send) {
  const open = view.revealed?.body ?? null;
  return h(
    'div',
    { class: 'au-row', role: 'group', 'aria-label': 'Soulever un drap' },
    DRAPES.map((n) => {
      const lit = n === view.lantern;
      const next = n === view.lanternNext;
      const state = n === open ? 'is-open' : lit ? 'is-lit' : next ? 'is-next' : '';
      const flag = n === open ? 'ouvert' : lit ? 'éclairé' : next ? 'bientôt' : '';
      return pressable(
        {
          class: `au-drape ${state}`,
          disabled: open !== null,
          'aria-label': `Soulever le drap ${n}${lit ? ' (éclairé par la lanterne)' : ''}`,
        },
        () => send({ type: 'lift', body: n }),
        drapeArt(n === open),
        h('span', { class: 'au-n' }, n),
        h('span', { class: 'au-flag' }, flag),
      );
    }),
  );
}

/** @param {{ body: number, lines: string[] }} revealed */
function examSheet(revealed) {
  return doc(
    `Sous le drap ${revealed.body}`,
    'examen',
    h(
      'ul',
      { class: 'au-exam' },
      revealed.lines.map((line) => {
        const [key, ...rest] = line.split(' : ');
        const icon = /** @type {Record<string, string>} */ (TRAIT_ICONS)[key];
        return h(
          'li',
          {},
          icon ? art('0 0 24 24', icon) : h('span'),
          h('span', { class: 'k' }, key),
          h('span', { class: 'v' }, rest.join(' : ')),
        );
      }),
    ),
  );
}

/**
 * Accusation en deux temps (choisir l'étiquette, puis valider) : une erreur coûte cher.
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function accusePanel(view, send) {
  const locked = view.revealed !== null;
  const label = (/** @type {number | null} */ n) =>
    n === null ? 'Choisis une étiquette' : `C’est le drap ${n}`;
  const confirm = pressable(
    { class: 'au-big danger', disabled: locked || picks.accuse === null },
    () => {
      if (picks.accuse !== null) send({ type: 'identify', body: picks.accuse });
    },
    label(picks.accuse),
  );
  const tags = DRAPES.map((n) =>
    pressable(
      { class: 'au-tag', disabled: locked, 'aria-pressed': String(picks.accuse === n) },
      () => {
        picks.accuse = n;
        tags.forEach((tag, i) => {
          tag.setAttribute('aria-pressed', String(DRAPES[i] === n));
          if (DRAPES[i] !== n) tag.classList.remove('is-sent');
        });
        confirm.removeAttribute('disabled');
        confirm.textContent = label(n);
      },
      tagArt(n),
    ),
  );
  return h(
    'section',
    { class: 'au-panel', 'aria-label': 'Identifier Gu Sanye' },
    h('p', { class: 'au-h' }, 'Sous quel drap est Gu Sanye ?'),
    h(
      'p',
      { class: 'au-sub' },
      locked ? 'Referme d’abord le drap.' : 'Touche une étiquette, puis valide.',
    ),
    h('div', { class: 'au-tags', role: 'group', 'aria-label': 'Étiquettes' }, tags),
    confirm,
  );
}

/**
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function weaponStep(view, send) {
  const confirm = pressable(
    { class: 'au-big danger', disabled: picks.weapon === null },
    () => {
      if (picks.weapon !== null) send({ type: 'weapon', weapon: picks.weapon });
    },
    'Désigner cette arme',
  );
  /** @type {HTMLElement[]} */
  const cards = view.weapons.map((/** @type {any} */ w) =>
    pressable(
      { class: 'au-weapon', 'aria-pressed': String(picks.weapon === w.id) },
      () => {
        picks.weapon = w.id;
        cards.forEach((card, i) => {
          card.setAttribute('aria-pressed', String(view.weapons[i].id === w.id));
          if (view.weapons[i].id !== w.id) card.classList.remove('is-sent');
        });
        confirm.removeAttribute('disabled');
      },
      art('0 0 60 40', PISTOL),
      h('span', {}, w.name),
    ),
  );
  return [
    doc(
      `La balle (drap ${view.identified})`,
      'Gu Sanye',
      h(
        'div',
        { class: 'au-bullet' },
        bulletArt(view.bullet.tip, `Balle à ogive ${view.bullet.tip}`),
        h('p', {}, 'Calibre : ', h('span', { class: 'v' }, view.bullet.caliber)),
        h('p', {}, 'Ogive : ', h('span', { class: 'v' }, view.bullet.tip)),
      ),
    ),
    h(
      'section',
      { class: 'au-panel', 'aria-label': 'Choisir l’arme' },
      h('p', { class: 'au-h' }, 'Quelle arme a tiré ?'),
      h('div', { class: 'au-weapons' }, cards),
      confirm,
    ),
  ];
}

/**
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function examinerUi(view, send) {
  if (view.solved) {
    return [
      h(
        'div',
        { class: 'au-done' },
        bulletArt('pointue'),
        h('p', {}, 'Affaire classée : vous avez trouvé le tireur.'),
      ),
    ];
  }
  if (view.step === 2) return weaponStep(view, send);

  const revealed = view.revealed;
  return [
    view.caughtAt !== null &&
      h(
        'p',
        { class: 'au-alert', role: 'alert' },
        art('0 0 24 32', LANTERN),
        `Le gardien t’a vu au drap ${view.caughtAt}.`,
      ),
    revealed &&
      revealed.body === view.lanternNext &&
      h(
        'p',
        { class: 'au-alert warn', role: 'alert' },
        art('0 0 24 32', LANTERN),
        'La lanterne arrive sur ce drap. Referme-le vite !',
      ),
    h(
      'section',
      { class: 'au-panel', 'aria-label': 'La ronde du gardien' },
      h('p', { class: 'au-h' }, revealed ? 'Drap soulevé' : 'Touche un drap pour le soulever'),
      h(
        'p',
        { class: 'au-sub' },
        `Lanterne : drap ${view.lantern} · Ensuite : drap ${view.lanternNext}`,
      ),
      lanternRow(view),
      drapeRow(view, send),
      revealed &&
        pressable(
          { class: 'au-big' },
          () => send({ type: 'close' }),
          drapeArt(false),
          'Refermer le drap',
        ),
    ),
    revealed && examSheet(revealed),
    accusePanel(view, send),
  ];
}

/** @param {any} view */
function witnessUi(view) {
  const key = view.traits.join('|');
  if (!crossed.has(key)) crossed.set(key, new Set());
  const set = /** @type {Set<number>} */ (crossed.get(key));
  return [
    view.traits.length > 0 &&
      doc(
        'Signalement de Gu Sanye',
        'témoignage',
        h(
          'ul',
          { class: 'au-traits' },
          view.traits.map((/** @type {string} */ t) => h('li', {}, t)),
        ),
      ),
    view.step === 1 &&
      view.traits.length > 0 &&
      h(
        'section',
        { class: 'au-panel', 'aria-label': 'Draps écartés' },
        h('p', { class: 'au-h' }, 'Draps écartés'),
        h(
          'p',
          { class: 'au-sub' },
          'Touche un drap pour le barrer, encore une fois pour le garder.',
        ),
        h(
          'div',
          { class: 'au-row' },
          DRAPES.map((n) =>
            h(
              'button',
              {
                type: 'button',
                class: `au-btn au-drape${set.has(n) ? ' is-crossed' : ''}`,
                'aria-pressed': String(set.has(n)),
                'aria-label': `Drap ${n} écarté`,
                onclick: (/** @type {MouseEvent} */ e) => {
                  const btn = /** @type {HTMLElement} */ (e.currentTarget);
                  if (set.has(n)) set.delete(n);
                  else set.add(n);
                  btn.classList.toggle('is-crossed', set.has(n));
                  btn.setAttribute('aria-pressed', String(set.has(n)));
                  globalThis.navigator?.vibrate?.(8);
                },
              },
              drapeArt(false),
              h('span', { class: 'au-n' }, n),
            ),
          ),
        ),
      ),
    view.reference &&
      doc(
        'Planche des armes',
        'police de la Concession',
        h(
          'div',
          { class: 'au-plate' },
          view.reference.map((/** @type {any} */ w) =>
            h(
              'div',
              { class: 'au-plate-row' },
              bulletArt(w.tip),
              h(
                'div',
                {},
                h('b', {}, w.name),
                h('small', {}, `${w.caliber}, ogive ${w.tip}`),
                h('small', {}, w.faction),
              ),
            ),
          ),
        ),
      ),
  ];
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  injectStyle();
  if (view.role === 'examiner') {
    if (view.step !== 2) picks.weapon = null;
    if (view.step !== 1) picks.accuse = null;
  }
  mount(container, [
    playerRole(view),
    h('div', { class: 'au' }, view.role === 'examiner' ? examinerUi(view, send) : witnessUi(view)),
  ]);
}

export default { render };
