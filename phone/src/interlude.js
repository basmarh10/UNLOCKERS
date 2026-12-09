// @ts-check
/**
 * Transitions du téléphone (Alan, 09/12). En mode histoire, les énigmes s'enchaînent une à
 * une : le téléphone l'annonce au lieu de changer d'écran sans prévenir.
 *
 * - Nouvelle époque : plein écran avec l'image de transition, le nom de l'époque, la voix du
 *   narrateur, et « Continuer ».
 * - Énigme suivante (même époque) : court écran de chargement « Énigme résolue, suivante : … ».
 *
 * L'overlay vit hors de #app : les rendus de main.js ne l'effacent pas.
 */
import { h } from './dom.js';
import { NARRATION, narrate, stopNarration } from './narration.js';

const IMAGES = Object.freeze({
  'shanghai-1941': new URL('../../modules/kit/transitions/shanghai-1941.webp', import.meta.url)
    .href,
  'florence-1503': new URL('../../modules/kit/transitions/florence-1503.webp', import.meta.url)
    .href,
  'neo-paris-2087': new URL('../../modules/kit/transitions/neo-paris-2087.webp', import.meta.url)
    .href,
});

const TITLES = Object.freeze({
  'shanghai-1941': ['Shanghai', 'avril 1941'],
  'florence-1503': ['Florence', '1503'],
  'neo-paris-2087': ['Néo-Paris', '2087'],
});

const STYLE = `
.interlude{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;justify-content:flex-end;
  padding:24px 20px calc(24px + env(safe-area-inset-bottom));background:#0b0f0e center/cover no-repeat;
  color:#f3ead6;animation:il-in .5s ease-out}
.interlude::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.15) 0%,rgba(0,0,0,.55) 45%,rgba(0,0,0,.92) 100%)}
.interlude > *{position:relative}
.interlude .il-kicker{font-size:.75rem;letter-spacing:.2em;text-transform:uppercase;color:#c9a24a;margin:0}
.interlude h2{font-family:var(--f-display,Georgia,serif);font-size:2.4rem;margin:.1em 0 0;line-height:1.05}
.interlude .il-year{font-size:1.2rem;color:#e9d9b0;margin:0 0 .8em}
.interlude .il-text{line-height:1.45;margin:0 0 1.2em;max-width:34em}
.interlude .il-row{display:flex;gap:10px}
.interlude button{flex:1;padding:14px;border-radius:10px;border:1px solid #c9a24a;font-size:1rem;
  background:rgba(201,162,74,.18);color:#f3ead6}
.interlude button.il-go{background:#c9a24a;color:#1a140b;font-weight:700}
.interlude.il-short{justify-content:center;align-items:center;text-align:center;background:rgba(8,12,11,.94)}
.interlude.il-short::before{display:none}
.interlude .il-spin{width:42px;height:42px;border-radius:50%;border:3px solid rgba(201,162,74,.25);
  border-top-color:#c9a24a;animation:il-spin .9s linear infinite;margin:0 auto 14px}
@keyframes il-in{from{opacity:0}to{opacity:1}}
@keyframes il-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.interlude,.interlude .il-spin{animation:none}}
`;

/** Durée maximale du plein écran d'époque (la voix continue après sa fermeture). */
const EPOCH_SECONDS = 12;

/** @type {HTMLElement | null} */
let current = null;
/** @type {number | undefined} */
let timer;

function ensureStyle() {
  if (document.getElementById('interlude-style')) return;
  document.head.append(h('style', { id: 'interlude-style' }, STYLE));
}

export function closeInterlude() {
  clearTimeout(timer);
  current?.remove();
  current = null;
}

/** @param {HTMLElement} el */
function show(el) {
  ensureStyle();
  closeInterlude();
  current = el;
  document.body.append(el);
}

/**
 * Plein écran d'arrivée dans une époque.
 * @param {string} epoch
 */
export function showEpoch(epoch) {
  const key = /** @type {keyof typeof NARRATION} */ (`epoque-${epoch}`);
  const [title, year] = TITLES[/** @type {keyof typeof TITLES} */ (epoch)] ?? [epoch, ''];
  const image = IMAGES[/** @type {keyof typeof IMAGES} */ (epoch)];
  const el = h(
    'section',
    {
      class: 'interlude',
      role: 'dialog',
      'aria-label': `Arrivée : ${title} ${year}`,
      style: image ? `background-image:url("${image}")` : '',
    },
    h('p', { class: 'il-kicker' }, 'Saut temporel · le chrono tourne déjà'),
    h('h2', {}, title),
    h('p', { class: 'il-year' }, year),
    NARRATION[key] && h('p', { class: 'il-text' }, NARRATION[key]),
    h(
      'div',
      { class: 'il-row' },
      NARRATION[key] &&
        h('button', { type: 'button', onclick: () => narrate(key) }, '🔊 Réécouter'),
      h(
        'button',
        {
          type: 'button',
          class: 'il-go',
          onclick: () => {
            stopNarration();
            closeInterlude();
          },
        },
        'Continuer',
      ),
    ),
  );
  show(el);
  if (NARRATION[key]) narrate(key);
  // Le chrono de l'énigme tourne déjà : on ne cache pas les commandes plus de quelques secondes.
  timer = window.setTimeout(closeInterlude, EPOCH_SECONDS * 1000);
}

/**
 * Court écran de chargement entre deux énigmes de la même époque.
 * @param {string} nextName
 */
export function showNext(nextName) {
  const el = h(
    'section',
    { class: 'interlude il-short', role: 'status' },
    h('div', {}, h('div', { class: 'il-spin', 'aria-hidden': 'true' })),
    h('p', { class: 'il-kicker' }, 'Énigme résolue'),
    h('h2', { style: 'font-size:1.6rem' }, nextName),
    h('p', { class: 'il-year' }, 'Énigme suivante, chrono relancé'),
  );
  show(el);
  timer = window.setTimeout(closeInterlude, 2200);
}
