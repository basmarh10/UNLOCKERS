// @ts-check
/**
 * Énigme « Le codex miroir » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * La page du codex est affichée en écriture miroir (comme Léonard) : on peut la lire en
 * tenant le téléphone devant un miroir. Lexique en carnet, légende et commandes avec les
 * mêmes dessins de pièces que l'écran commun (drawings.js, SVG inline).
 */
import { h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';
import { partSvg } from './drawings.js';

const STYLE_ID = 'codex-phone-style';
const CSS = `
.cx-page{position:relative;overflow:hidden;color:#3b2412;padding:16px 16px 14px;border-radius:4px;
  background:radial-gradient(circle at 85% 12%,rgba(160,110,50,.18),transparent 40%),
  radial-gradient(circle at 10% 90%,rgba(160,110,50,.22),transparent 45%),#efe0bd;
  box-shadow:inset 0 0 36px rgba(120,76,28,.45),0 3px 0 rgba(0,0,0,.4);
  font-family:'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif}
.cx-head{margin:0 0 10px;display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
.cx-title{font-size:1.1rem;font-style:italic;font-weight:700}
.cx-tag{font:600 .68rem/1.4 var(--f-body,sans-serif);letter-spacing:.04em;padding:2px 7px;border-radius:3px;
  background:#3b2412;color:#efe0bd}
.cx-mirror{transform:scaleX(-1);text-align:left;position:relative;z-index:1}
.cx-mirror p{margin:0 0 .5em;font-size:1.4rem;line-height:1.65;font-style:italic;letter-spacing:.02em;
  background:repeating-linear-gradient(transparent 0 calc(1.65em - 1px),rgba(59,36,18,.18) calc(1.65em - 1px) 1.65em)}
.cx-mirror b{font-style:normal;font-weight:700;letter-spacing:.08em;color:#2a160a;
  text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.cx-water{position:absolute;right:-18px;bottom:-14px;width:150px;opacity:.13;pointer-events:none}
.cx-water svg{width:100%;height:auto}
.cx-hint{margin:8px 0 0;font:.82rem/1.35 var(--f-body,sans-serif);color:#6b4a2a}
.cx-notebook{padding-left:44px;background:
  linear-gradient(90deg,transparent 32px,rgba(179,54,43,.55) 32px 34px,transparent 34px),#f1e6c9}
.cx-notebook::before{content:'';position:absolute;left:8px;top:10px;bottom:10px;width:14px;
  background:radial-gradient(circle,var(--panel) 4px,transparent 5px) 0 0/14px 38px repeat-y}
.cx-lex{list-style:none;margin:0;padding:0}
.cx-lex li{display:flex;align-items:baseline;gap:6px;height:38px;padding-top:8px;font-size:1.08rem;
  border-bottom:1px solid rgba(70,90,120,.3)}
.cx-lex i{font-weight:700;color:#2a160a}
.cx-lex .cx-leader{flex:1;border-bottom:2px dotted rgba(59,36,18,.35);transform:translateY(-4px)}
.cx-lex span:last-child{font-family:var(--f-doc,monospace);font-size:.95rem}
.cx-legend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.cx-card{position:relative;display:grid;justify-items:center;gap:2px;padding:8px 6px 8px;border-radius:6px;
  border:1px solid rgba(59,36,18,.35);background:rgba(255,248,230,.5)}
.cx-card svg{width:84px;height:72px}
.cx-card .cx-name{font-style:italic;font-size:1.05rem;font-weight:700}
.cx-num{position:absolute;top:6px;left:6px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;
  border:2px solid #3b2412;background:#f6ecd4;color:#3b2412;font-style:italic;font-weight:700;font-size:1.05rem;
  box-shadow:1px -1px 0 0 rgba(59,36,18,.35)}
.cx-ctrl{display:grid;gap:12px;padding:14px;border-radius:12px;border:1px solid var(--brass);
  background:linear-gradient(180deg,var(--panel-2),var(--ink))}
.cx-ctrl-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.cx-ctrl-head .who{margin:0;font-size:.78rem;text-transform:uppercase;letter-spacing:.12em;color:var(--brass)}
.cx-drops{display:flex;gap:7px;margin:0}
.cx-drops i{width:14px;height:14px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid var(--brass)}
.cx-drops i.on{background:var(--brass)}
.cx-pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.cx-btn{position:relative;overflow:hidden;font:inherit;min-height:124px;padding:10px 6px 6px;border-radius:10px;cursor:pointer;
  border:2px solid #6b4a2a;background:radial-gradient(circle at 50% 40%,#f6ecd4,#e6d3a8);color:#3b2412;
  display:grid;place-items:center;box-shadow:0 4px 0 #4a3420;transition:transform .08s,box-shadow .08s;
  touch-action:manipulation;-webkit-user-select:none;user-select:none}
.cx-btn svg{width:96px;height:82px;pointer-events:none}
.cx-btn .cx-num{width:38px;height:38px;font-size:1.35rem;top:6px;left:6px}
.cx-btn:active,.cx-btn.cx-sent{transform:translateY(3px);box-shadow:0 1px 0 #4a3420}
.cx-btn:focus-visible{outline:3px solid var(--brass);outline-offset:2px}
.cx-btn:disabled{opacity:.55;cursor:default}
.cx-btn.cx-sent::after{content:'';position:absolute;inset:0;margin:auto;width:20px;height:20px;border-radius:50%;
  background:color-mix(in srgb,var(--brass) 50%,transparent);animation:cx-ripple .5s ease-out forwards}
.cx-btn.cx-ok{border-color:var(--jade);box-shadow:0 4px 0 var(--panel-2),0 0 0 3px color-mix(in srgb,var(--jade) 55%,transparent)}
.cx-btn.cx-ok .cx-num{background:#3b2412;color:#f6ecd4}
.cx-btn.cx-ok svg{animation:cx-wiggle .6s ease-out}
.cx-btn.cx-err{border-color:var(--lacquer);animation:cx-shake .4s}
.cx-btn.cx-err::before{content:'';position:absolute;right:10px;bottom:10px;width:46px;height:40px;
  border-radius:58% 42% 55% 45%/50% 60% 40% 50%;background:#2a160a;opacity:.85;
  box-shadow:-22px -8px 0 -14px #2a160a,10px -30px 0 -16px #2a160a;animation:cx-blot .3s ease-out}
.cx-status{margin:0;min-height:1.4em;text-align:center;font-weight:600}
.cx-status.ok{color:var(--jade)}.cx-status.err{color:#f08a7a}.cx-status.win{color:var(--brass)}
@keyframes cx-ripple{to{width:260px;height:260px;opacity:0}}
@keyframes cx-wiggle{30%{transform:rotate(-8deg) scale(1.08)}60%{transform:rotate(6deg)}}
@keyframes cx-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
@keyframes cx-blot{from{transform:scale(.2)}}
@media (prefers-reduced-motion:reduce){.cx-btn,.cx-btn svg,.cx-btn::after,.cx-btn::before{animation:none!important;transition:none}}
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
 * Dessin d'une pièce en SVG inline (dessin statique de drawings.js, sans donnée joueur).
 * @param {string} id
 */
function drawing(id) {
  const box = h('span', { class: 'cx-art', 'aria-hidden': 'true' });
  box.innerHTML = partSvg(id);
  return box.firstElementChild ?? box;
}

/** @param {any} view */
function instructions(view) {
  const roles = [];
  const steps = [];
  const talk = [];
  let goal = 'Lis les consignes cachées dans la page du codex.';

  if (view.codex) {
    roles.push('Lecteur');
    steps.push(
      'Lis de droite à gauche ou utilise un miroir.',
      view.codex.length > 1
        ? 'Repère les noms en majuscules et lis la dernière phrase en entier.'
        : 'Repère les noms en majuscules dans leur ordre.',
    );
    talk.push(`Lis les mots italiens dans l’ordre au traducteur (${view.translator}).`);
    if (!view.legend) talk.push('Demande-lui de transmettre la traduction au guide.');
  }

  if (view.lexicon) {
    roles.push('Traducteur');
    goal = 'Traduis les consignes du codex en français.';
    steps.push('Traduis la consigne avec ton lexique.');
    if (!view.controls) steps.push('Garde les noms des pièces à actionner dans l’ordre du codex.');
    talk.push(
      `Demande les mots italiens au lecteur (${view.reader}).`,
      `Donne au guide (${view.guide}) les noms français des pièces à actionner.`,
    );
  }

  if (view.legend) {
    roles.push('Guide');
    goal = 'Retrouve les numéros des pièces à actionner.';
    steps.push('Retrouve chaque numéro dans ta légende.');
    if (!view.codex && !view.controls) steps.push('Prépare la liste des numéros dans l’ordre.');
    talk.push(`Demande les noms français dans l’ordre au traducteur (${view.translator}).`);
    if (!view.controls)
      talk.push(`Annonce les numéros dans l’ordre à l’opérateur (${view.operator}).`);
  }

  if (view.controls) {
    roles.push('Opérateur');
    goal = 'Actionne les pièces dans l’ordre indiqué par le codex.';
    if (!view.lexicon && !view.legend) steps.push('Attends la liste complète des numéros.');
    steps.push('Appuie une fois sur chaque numéro, dans l’ordre.');
    if (!view.legend) talk.push(`Demande les numéros dans l’ordre au guide (${view.guide}).`);
  }

  return roleCard({
    role: roles.join(' + '),
    goal,
    steps,
    talk: talk.join(' '),
    warn: view.controls ? 'Une erreur remet la séquence à zéro.' : undefined,
  });
}

/**
 * Ligne du codex : les noms en majuscules (les pièces) ressortent à l'encre plus forte.
 * @param {string} line
 */
function codexLine(line) {
  return h(
    'p',
    {},
    line.split(/([A-Z]{2,})/).map((part, i) => (i % 2 === 1 ? h('b', {}, part) : part)),
  );
}

/** @param {string[]} lines */
function codexPage(lines) {
  return h(
    'article',
    { class: 'cx-page' },
    h(
      'header',
      { class: 'cx-head' },
      h('span', { class: 'cx-title' }, 'Page du codex'),
      h('span', { class: 'cx-tag' }, 'écriture miroir · italien'),
    ),
    h('span', { class: 'cx-water' }, drawing('ala')),
    h('div', { class: 'cx-mirror' }, lines.map(codexLine)),
    h('p', { class: 'cx-hint' }, 'Léonard écrit à l’envers : lis de droite à gauche.'),
  );
}

/** @param {{ it: string, fr: string }[]} lexicon */
function notebook(lexicon) {
  return h(
    'article',
    { class: 'cx-page cx-notebook' },
    h(
      'header',
      { class: 'cx-head' },
      h('span', { class: 'cx-title' }, 'Lexique'),
      h('span', { class: 'cx-tag' }, 'italien → français'),
    ),
    h(
      'ul',
      { class: 'cx-lex' },
      lexicon.map((e) =>
        h('li', {}, h('i', {}, e.it), h('span', { class: 'cx-leader' }), h('span', {}, e.fr)),
      ),
    ),
  );
}

/** @param {{ id?: string, number: number, fr: string }[]} legend */
function legendPage(legend) {
  return h(
    'article',
    { class: 'cx-page' },
    h(
      'header',
      { class: 'cx-head' },
      h('span', { class: 'cx-title' }, 'Légende du croquis'),
      h('span', { class: 'cx-tag' }, 'pièces de la machine'),
    ),
    h(
      'div',
      { class: 'cx-legend' },
      legend.map((e) =>
        h(
          'div',
          { class: 'cx-card' },
          h('span', { class: 'cx-num', 'aria-label': `numéro ${e.number}` }, String(e.number)),
          e.id && drawing(e.id),
          h('span', { class: 'cx-name' }, e.fr),
        ),
      ),
    ),
  );
}

/** Dernière révision d'appui déjà montrée, par conteneur (pas de rejeu au premier rendu). */
const seenPress = new WeakMap();

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function controls(container, view, send) {
  const { parts, lastPress } = view.controls;
  const seen = seenPress.get(container);
  const fresh = Boolean(lastPress && seen !== undefined && seen !== lastPress.revision);
  seenPress.set(container, lastPress?.revision ?? 0);
  const done = view.progress >= view.total;
  const feedback = fresh ? lastPress : null;
  const status = done
    ? ['win', 'La machine prend son envol !']
    : feedback?.result === 'error'
      ? ['err', `Pièce ${feedback.part} : mauvaise pièce, la machine repart de zéro.`]
      : feedback
        ? ['ok', `Pièce ${feedback.part} actionnée.`]
        : ['', ''];
  return h(
    'section',
    { class: 'cx-ctrl' },
    h(
      'div',
      { class: 'cx-ctrl-head' },
      h('p', { class: 'who' }, 'Commandes de la machine'),
      h(
        'p',
        { class: 'cx-drops', 'aria-label': `${view.progress} pièces sur ${view.total}` },
        Array.from({ length: view.total }, (_, i) =>
          h('i', { class: i < view.progress ? 'on' : '' }),
        ),
      ),
    ),
    h(
      'div',
      { class: 'cx-pad' },
      parts.map((/** @type {string} */ id, /** @type {number} */ i) => {
        const number = i + 1;
        const hit = feedback?.part === number;
        const button = h(
          'button',
          {
            type: 'button',
            class: `cx-btn${hit ? (feedback.result === 'error' ? ' cx-err' : ' cx-ok') : ''}`,
            'aria-label': `Pièce ${number}`,
            disabled: done,
            onclick: () => {
              button.classList.remove('cx-sent', 'cx-ok', 'cx-err');
              void button.offsetWidth; // relance l'animation d'appui
              button.classList.add('cx-sent');
              const nav = globalThis.navigator;
              if (nav?.userActivation?.isActive) nav.vibrate?.(15);
              send({ type: 'press', part: number });
            },
          },
          h('span', { class: 'cx-num' }, String(number)),
          drawing(id),
        );
        return button;
      }),
    ),
    h('p', { class: `cx-status ${status[0]}`, role: 'status', 'aria-live': 'polite' }, status[1]),
  );
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  // La coquille peut redessiner sans changement de vue : on garde le DOM (et ses animations).
  const key = JSON.stringify(view);
  if (container.dataset.codexView === key && container.firstChild) return;
  container.dataset.codexView = key;
  injectStyle();
  const progress = h(
    'p',
    { class: 'progress-dots', 'aria-label': `${view.progress} pièces sur ${view.total}` },
    Array.from({ length: view.total }, (_, i) => h('i', { class: i < view.progress ? 'on' : '' })),
  );
  mount(
    container,
    instructions(view),
    view.codex && codexPage(view.codex),
    view.lexicon && notebook(view.lexicon),
    view.legend && legendPage(view.legend),
    view.controls ? controls(container, view, send) : progress,
  );
}

export default { render };
