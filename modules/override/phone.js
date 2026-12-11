// @ts-check
/**
 * « Les ordres croisés » sur les téléphones.
 * Affiche les consignes à transmettre et les commandes de l'agent.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

const STYLE_ID = 'override-style';
const CSS = `
.ov-orders,.ov-console{display:grid;gap:8px}
.ov-heading{margin:0;color:#e3c88e;font-size:1rem}
.ov-status{margin:0 0 2px;color:#c9b895;font-size:.85rem}
.ov-order.doc{background:#eadab3;color:#342617;padding:10px 12px;line-height:1.4}
.ov-order h3{margin:0;font:inherit;letter-spacing:normal;text-transform:none}
.ov-order[data-fake]{color:#69283b;border-left:3px solid #8e3b51;animation:ov-glitch 1.4s steps(2) infinite}
.ctrl.ov-control{gap:7px;background:linear-gradient(155deg,#25201b,#151311);border-color:#806239}
.ov-row{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;align-items:center;gap:8px}
.ov-value{margin:0;text-align:center;color:#ffe1a3;font-size:1.8rem;line-height:1.15;
  font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.ov-control .chip,.ov-alert .chip{box-sizing:border-box;min-width:48px;min-height:48px;
  padding:6px;border-color:#967342;background:#33271c;color:#ffe3aa;cursor:pointer;touch-action:manipulation}
.ov-control .chip:focus-visible,.ov-alert .chip:focus-visible{outline:2px solid #fff3d3;outline-offset:2px}
.ov-control .chip:disabled{opacity:.55;cursor:default}
.ov-control .ov-lock{background:#d6af65;color:#25180b;font-weight:bold}
.ov-control .ov-lock[data-locked]{background:#244834;border-color:#609c70;color:#cdf2d4;opacity:1}
.ov-control[data-control='button'] .ov-plus{background:#622928;border-color:#ab5a4d;color:#ffe1db}
.ov-interrupt{position:relative;display:grid;place-content:center;justify-items:center;gap:16px;
  text-align:center;min-height:300px;padding:24px;overflow:hidden}
.page.game .ov-interrupt{position:fixed;inset:0;z-index:40}
.ov-interrupt p{position:relative;margin:0;font-size:clamp(1.35rem,6vw,2.4rem);font-weight:bold}
.ov-jam{background:#060606;color:#fff}
.ov-jam::before{content:'';position:absolute;inset:-12px;opacity:.42;pointer-events:none;
  background:radial-gradient(circle,#fff 1px,transparent 1.5px) 2px 3px/7px 9px,
    radial-gradient(circle,#a6a6a6 1px,transparent 1.5px) 3px 4px/11px 5px,
    repeating-linear-gradient(0deg,#000 0 3px,#282828 4px 5px);
  animation:ov-snow .36s steps(3) infinite}
.ov-jam p{padding:10px 18px;background:#060606}
.ov-alert{background:radial-gradient(ellipse at center,#7e2228,#380b12);color:#fff3e9}
.ov-alert p{max-width:28rem}
.ov-alert .chip{padding-inline:22px;border-color:#ffaba2;background:#ffd9cf;color:#54141a;font-weight:bold}
@keyframes ov-glitch{50%{text-shadow:1px 0 #b3486855,-1px 0 #19727455}}
@keyframes ov-snow{50%{transform:translate(6px,-7px)}}
@media (prefers-reduced-motion: reduce){.ov-order[data-fake],.ov-jam::before{animation:none}}
`;

/**
 * @typedef {{ control: string, label: string, value: string | number, locked: boolean }} Control
 * @typedef {{ phase: number, attempts: number, controls?: Control[], orders?: {text: string, fake?: boolean}[],
 *   jammed?: boolean, alert?: string }} PhoneView
 * @typedef {(action: unknown) => void} Send
 */

/** @type {WeakMap<HTMLElement, { key: string, role?: HTMLElement, send: Send }>} */
const panels = new WeakMap();

/** @param {Control} command @param {Send} send */
function controlPanel({ control, label, value, locked }, send) {
  const counter = control === 'button';
  return h(
    'section',
    { class: 'ctrl ov-control', 'data-control': control, 'aria-label': label },
    h('h3', { class: 'who' }, label),
    h(
      'div',
      { class: 'ov-row' },
      h(
        'button',
        {
          class: 'chip',
          type: 'button',
          disabled: locked,
          'data-ov-focus': `${control}-minus`,
          'aria-label': counter ? 'Remettre le compteur à zéro' : `${label}, vers la gauche`,
          onclick: () => send({ type: 'turn', control, dir: -1 }),
        },
        counter ? '−' : '◀',
      ),
      h('p', { class: 'ov-value', 'aria-live': 'polite' }, value),
      h(
        'button',
        {
          class: 'chip ov-plus',
          type: 'button',
          disabled: locked,
          'data-ov-focus': `${control}-plus`,
          'aria-label': counter ? 'Appuyer sur le bouton rouge' : `${label}, vers la droite`,
          onclick: () => send({ type: 'turn', control, dir: 1 }),
        },
        counter ? '+' : '▶',
      ),
    ),
    h(
      'button',
      {
        class: 'chip ov-lock',
        type: 'button',
        disabled: locked,
        'data-locked': locked,
        'data-ov-focus': `${control}-lock`,
        onclick: () => send({ type: 'lock', control }),
      },
      locked ? '✓ Verrouillé' : 'Verrouiller',
    ),
  );
}

/** @param {HTMLElement} container @param {PhoneView} view @param {Send} send */
export function render(container, view, send) {
  const document = globalThis.document;
  if (!document.getElementById(STYLE_ID)) document.head.append(h('style', { id: STYLE_ID }, CSS));

  const panel = panels.get(container) ?? { key: '', send };
  panels.set(container, panel);
  panel.send = send;
  const key = JSON.stringify(view);
  const focused = container.querySelector('button:focus')?.getAttribute('data-ov-focus');
  if (focused) {
    // La coquille rattache le conteneur après le rendu.
    queueMicrotask(() => {
      if (document.activeElement === document.body) {
        const button = /** @type {HTMLElement | null} */ (
          container.querySelector(`button[data-ov-focus="${focused}"]:enabled`)
        );
        button?.focus({ preventScroll: true });
      }
    });
  }
  if (panel.key === key && container.firstChild) return;
  panel.key = key;

  if (view.jammed) {
    mount(
      container,
      h('section', { class: 'ov-interrupt ov-jam', role: 'status' }, h('p', {}, 'Brouillage ◈')),
    );
    return;
  }
  if (view.alert) {
    mount(
      container,
      h(
        'section',
        { class: 'ov-interrupt ov-alert', role: 'alert' },
        h('p', {}, view.alert),
        h(
          'button',
          {
            type: 'button',
            class: 'chip',
            'data-ov-focus': 'obey',
            onclick: () => panel.send({ type: 'obey' }),
          },
          'Obéir',
        ),
      ),
    );
    return;
  }

  panel.role ??= roleCard({
    role: 'Agent',
    goal: 'Ouvre le coffre du Cartographe. Tes consignes sont chez un coéquipier, et tu as les siennes.',
    steps: [
      'Lis les consignes au joueur indiqué.',
      'Règle tes commandes avec ses indications.',
      'Verrouille chaque commande une fois réglée.',
    ],
    talk: 'Lis à voix haute les consignes de ton écran.',
    warn: 'Le Cartographe va essayer de vous piéger : ses messages portent le losange ◈.',
  });
  mount(
    container,
    panel.role,
    h(
      'section',
      { class: 'ov-orders' },
      h('h3', { class: 'ov-heading' }, 'Consignes à transmettre'),
      view.orders?.map(({ text, fake }) => {
        const card = doc(text, null);
        card.classList.add('ov-order');
        card.toggleAttribute('data-fake', Boolean(fake));
        return card;
      }),
    ),
    h(
      'section',
      { class: 'ov-console' },
      h('h3', { class: 'ov-heading' }, 'Tes commandes'),
      h(
        'p',
        { class: 'ov-status' },
        `Phase ${view.phase} / 3 · ${view.attempts} erreur${view.attempts > 1 ? 's' : ''}`,
      ),
      view.controls?.map((command) => controlPanel(command, (action) => panel.send(action))),
    ),
  );
}

export default { render };
