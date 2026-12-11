// @ts-check
/**
 * Transitions du téléphone entre les énigmes et les époques.
 * L'overlay vit hors de #app : les rendus de main.js ne l'effacent pas.
 */
import { h } from './dom.js';
import { callScreen } from '../../modules/kit/call.js';
import { followCaptions, showCaption } from '../../modules/kit/captions.js';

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
  justify-content:safe flex-end;overflow:auto;
  padding:24px 20px calc(24px + env(safe-area-inset-bottom));background:var(--ink) center/cover no-repeat;
  color:#f3ead6;animation:il-in .5s ease-out}
.interlude::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.15) 0%,rgba(0,0,0,.55) 45%,rgba(0,0,0,.92) 100%)}
.interlude > *{position:relative}
.interlude .il-kicker{font-size:.75rem;letter-spacing:.2em;text-transform:uppercase;color:var(--brass);margin:0}
.interlude h2{font-family:var(--f-display,Georgia,serif);font-size:2.4rem;margin:.1em 0 0;line-height:1.05}
.interlude .il-year{font-size:1.2rem;color:#e9d9b0;margin:0 0 .8em}
.interlude .voice-caption{margin-bottom:14px}
.interlude .il-row{display:flex;gap:10px}
.interlude button{flex:1;padding:14px;border-radius:10px;border:1px solid var(--brass);font-size:1rem;
  background:color-mix(in srgb,var(--brass) 18%,transparent);color:#f3ead6}
.interlude button.il-go{background:var(--brass);color:var(--ink);font-weight:700}
.interlude.il-short{justify-content:center;align-items:center;text-align:center;background:color-mix(in srgb,var(--ink) 94%,transparent)}
.interlude.il-short::before{display:none}
.interlude .il-spin{width:42px;height:42px;border-radius:50%;border:3px solid color-mix(in srgb,var(--brass) 25%,transparent);
  border-top-color:var(--brass);animation:il-spin .9s linear infinite;margin:0 auto 14px}
@keyframes il-in{from{opacity:0}to{opacity:1}}
@keyframes il-spin{to{transform:rotate(360deg)}}
.interlude .il-call{margin:0 0 14px}
@media (prefers-reduced-motion:reduce){.interlude,.interlude .il-spin{animation:none}}
`;

/**
 * @typedef {object} InterludeOptions
 * @property {string} [text]
 * @property {number} [completion] Durée en millisecondes.
 * @property {(onCaption: (card: string) => void) => Promise<void>} [replay]
 * @property {{ agents: Array<{ slot: string, name?: string }>, self?: string | null }} [call]
 *   Appel avec Kleïs affiché en petit (même scène que sur l'écran commun).
 */

/** @type {(() => void) | null} */
let dismiss = null;

function ensureStyle() {
  if (document.getElementById('interlude-style')) return;
  document.head.append(h('style', { id: 'interlude-style' }, STYLE));
}

export function closeInterlude() {
  dismiss?.();
}

/**
 * @param {HTMLElement} el
 * @param {InterludeOptions} options
 * @param {string} skipLabel
 * @returns {Promise<void>}
 */
function show(el, { text, completion = 2200, replay }, skipLabel, onClose = () => {}) {
  ensureStyle();
  closeInterlude();
  return new Promise((resolve) => {
    const caption = h('p', {});
    const captionBox = h('div', { class: 'voice-caption' }, h('small', {}, 'Kleïs'), caption);
    const stopCaptions = text
      ? followCaptions(text, null, (card) => showCaption(caption, card))
      : null;
    /** @type {Promise<void> | undefined} */
    let playback;
    const close = () => {
      if (dismiss !== close) return;
      dismiss = null;
      window.clearTimeout(timer);
      stopCaptions?.();
      if (playback) {
        captionBox.classList.add('is-floating');
        document.body.append(captionBox);
      }
      onClose();
      el.remove();
      resolve();
    };
    dismiss = close;
    el.append(
      text && captionBox,
      h(
        'div',
        { class: 'il-row' },
        text &&
          replay &&
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                stopCaptions?.();
                const reading = replay((card) => showCaption(caption, card));
                playback = reading;
                const finish = () => {
                  if (playback !== reading) return;
                  playback = undefined;
                  if (dismiss !== close) captionBox.remove();
                };
                void reading.then(finish, finish);
              },
            },
            '🔊 Réécouter',
          ),
        h('button', { type: 'button', class: 'il-go', onclick: close }, skipLabel),
      ),
    );
    document.body.append(el);
    const timer = window.setTimeout(close, completion);
  });
}

/**
 * Plein écran d'arrivée dans une époque.
 * @param {string} epoch
 * @param {InterludeOptions} options
 */
export function showEpoch(epoch, options) {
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
  );
  // Le même appel que sur l'écran commun, en petit : on comprend qu'on parle à Kleïs.
  const call = options.call
    ? callScreen({ epoch, agents: options.call.agents, self: options.call.self, compact: true })
    : null;
  if (call) {
    call.el.classList.add('il-call');
    call.speak('relais');
    el.prepend(call.el);
  }
  return show(el, options, 'Continuer', () => call?.close());
}

/**
 * Annonce de l'énigme suivante.
 * @param {string} nextName
 * @param {InterludeOptions} options
 */
export function showNext(nextName, options) {
  const el = h(
    'section',
    { class: 'interlude il-short', role: 'dialog', 'aria-label': 'Énigme suivante' },
    h('div', {}, h('div', { class: 'il-spin', 'aria-hidden': 'true' })),
    h('p', { class: 'il-kicker' }, 'Énigme résolue'),
    h('h2', { style: 'font-size:1.6rem' }, nextName),
    h('p', { class: 'il-year' }, 'Énigme suivante, chrono relancé'),
  );
  return show(el, options, 'Passer ⏭');
}
