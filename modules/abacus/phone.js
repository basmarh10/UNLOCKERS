// @ts-check
/**
 * Énigme « Le boulier » sur les téléphones.
 * Affiche les pièces distribuées et le soroban tactile de l'opérateur.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

const PIECES = {
  ledger: ['comptable', 'Repère la ligne indiquée par l’archiviste et décris ses chiffres.'],
  table: ['interprète', 'Déchiffre le numéro avec ta table et annonce les chiffres dans l’ordre.'],
  telegram: ['archiviste', 'Lis le télégramme pour identifier le produit dans le registre.'],
  abacus: ['opérateur', 'Règle les tiges de gauche à droite, puis tire la poignée du coffre.'],
};
const RODS = ['千', '百', '十', '個'];
const PLACES = ['Milliers', 'Centaines', 'Dizaines', 'Unités'];
const STYLE_ID = 'abacus-style';
/** @type {WeakMap<HTMLElement, { key: string, panel?: ReturnType<typeof controls> }>} */
const panels = new WeakMap();
const CSS = `
.ab-ledger th{text-align:left;font-weight:normal;border-bottom:1px dotted #2b21184d}
.ab-ledger .han,.ab-table dt{font-family:var(--f-han,serif);font-size:1.55rem;white-space:nowrap}
.ab-ledger td{text-align:right}
.ab-table{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0;text-align:center}
.ab-table div{background:#72451b18;border-radius:4px;padding:3px 0}
.ab-table dd{margin:0;font-variant-numeric:tabular-nums}
.ctrl.ab-controls{width:100%;max-width:420px;min-width:0;margin-inline:auto;
  padding:0;border:0;background:none;text-align:center}
.ab-frame{display:grid;grid-template-rows:minmax(0,1fr) auto;aspect-ratio:4/5;min-height:326px;
  border:9px solid #2a1a0e;border-radius:16px;background:#140c06;
  box-shadow:0 0 0 1px #704725,inset 0 0 0 1px #704725,0 6px 12px #0006;overflow:hidden}
.ab-rods,.ab-labels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.ab-rods{position:relative;--bar-position:29;--bar-height:10px}
.ab-rods::after{content:'';position:absolute;inset:calc(var(--bar-position) * 1%) 0 auto;
  height:var(--bar-height);background:linear-gradient(#ffe3a2,#b48640);pointer-events:none}
.ab-rod{position:relative;container-type:size;
  background:linear-gradient(90deg,#785626,#e5c586,#785626) center/3px 100% no-repeat}
.ab-bead{--bead-height:max(40px,12.5cqh);--metal:#d9a441;--edge:#8a5a1c;--lit:#ffd36a;
  position:absolute;left:8%;width:84%;height:var(--bead-height);min-height:40px;padding:0;border:0;
  border-radius:50%;background:radial-gradient(ellipse at 32% 24%,#fff0bf,var(--face,var(--metal)) 43%,var(--edge) 86%);
  box-shadow:0 3px 5px #0008;cursor:pointer;touch-action:manipulation;transition:transform 120ms ease-out}
.ab-rod:first-child .ab-bead{--metal:#d4694f;--edge:#7f3528;--lit:#ff9e7f}
.ab-five{top:2px;--travel:calc(var(--bar-position) * 1cqh - var(--bead-height) - 2px)}
.ab-one{top:calc(100% - 2px - (5 - var(--bead)) * var(--bead-height));
  --travel:calc(var(--bar-height) - (100 - var(--bar-position)) * 1cqh + 2px + 4 * var(--bead-height))}
.ab-bead[aria-pressed='true']{--face:var(--lit);transform:translateY(var(--travel))}
.ab-bead:focus-visible{outline:2px solid #fff3d3;outline-offset:-4px;z-index:1}
.ab-bead:disabled{cursor:default}
.ab-labels{background:#2a1a0e;color:#ffe0a2;line-height:1.15;padding-top:5px}
.ab-place{display:block;font:1.2rem var(--f-han,serif)}
.ab-digit{display:block;font-size:.8rem;font-variant-numeric:tabular-nums}
.ab-total{margin:0;color:#ffe0a2;font-size:2rem;font-weight:bold;font-variant-numeric:tabular-nums}
.ab-pull.chip{min-height:54px;border-color:#ad823e;background:#dab269;color:#241509;
  font-weight:bold;cursor:pointer}
.ab-pull:disabled{opacity:.55;cursor:default}
.ab-feedback{margin:0}
.ab-feedback[data-result='solved']{color:#a9dbb9}
.ab-feedback[data-result='error']{color:#f08a7a}
@media (prefers-reduced-motion: reduce){.ab-bead{transition:none}}
`;

/**
 * @param {number[]} rods
 * @param {string | undefined} result
 * @param {(action: unknown) => void} send
 */
function controls(rods, result, send) {
  const buttons = PLACES.map((place, rod) =>
    Array.from({ length: 5 }, (_, k) =>
      h('button', {
        class: `ab-bead ${k === 0 ? 'ab-five' : 'ab-one'}`,
        type: 'button',
        style: `--bead:${k}`,
        'aria-label': k === 0 ? `${place} : perle de 5` : `${place} : perle de 1 (${k} sur 4)`,
        onclick: () => {
          const value = rods[rod];
          const low = value % 5;
          const high = value - low;
          const next = k === 0 ? 5 - high + low : high + (k <= low ? k - 1 : k);
          send({ type: 'set', rod, value: next });
        },
      }),
    ),
  );
  const digits = RODS.map(() => h('span', { class: 'ab-digit' }));
  const total = h('p', { class: 'ab-total' });
  const pull = h(
    'button',
    { class: 'chip ab-pull', type: 'button', onclick: () => send({ type: 'pull' }) },
    'Tirer la poignée du coffre',
  );
  const feedback = h('p', { class: 'ab-feedback', role: 'status' });
  const element = h(
    'section',
    { class: 'ctrl ab-controls' },
    h('h3', { class: 'who' }, 'Boulier'),
    h(
      'div',
      { class: 'ab-frame' },
      h(
        'div',
        { class: 'ab-rods' },
        buttons.map((beads, rod) =>
          h('div', { class: 'ab-rod', role: 'group', 'aria-label': PLACES[rod] }, beads),
        ),
      ),
      h(
        'div',
        { class: 'ab-labels' },
        RODS.map((place, rod) =>
          h('div', {}, h('span', { class: 'ab-place', lang: 'zh' }, place), digits[rod]),
        ),
      ),
    ),
    total,
    pull,
    feedback,
  );

  /**
   * @param {number[]} nextRods
   * @param {string | undefined} nextResult
   * @param {(action: unknown) => void} nextSend
   */
  function update(nextRods, nextResult, nextSend) {
    send = nextSend;
    rods = nextRods;
    const solved = nextResult === 'solved';
    rods.forEach((value, rod) => {
      digits[rod].textContent = String(value);
      buttons[rod].forEach((button, k) => {
        button.setAttribute('aria-pressed', String(k === 0 ? value >= 5 : k <= value % 5));
        button.toggleAttribute('disabled', solved);
      });
    });
    total.textContent = `${rods[0]}\u202f${rods.slice(1).join('')}`;
    pull.toggleAttribute('disabled', solved);
    feedback.dataset.result = nextResult ?? '';
    const message = solved
      ? 'Le coffre est ouvert.'
      : nextResult === 'error'
        ? 'Le coffre reste fermé.'
        : '';
    if (feedback.textContent !== message) feedback.textContent = message;
  }

  update(rods, result, send);
  return { element, update };
}

/**
 * @typedef {{ pieces: (keyof typeof PIECES)[], ledger?: { name: string, number: string }[],
 *   table?: { digits: string[], rule: string }, telegram?: string, rods?: number[],
 *   lastResult?: string }} PhoneView
 * @param {HTMLElement} container
 * @param {PhoneView} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  // Les perles restent en place dans le DOM pour glisser et garder le focus.
  const { pieces, ledger, table, telegram, rods, lastResult } = view;
  const key = JSON.stringify([pieces, ledger, table, telegram, Boolean(rods)]);
  const document = globalThis.document;
  const cached = panels.get(container);
  if (cached?.key === key && container.firstChild) {
    const panel = cached.panel;
    if (rods && panel) {
      const parent = container.parentElement;
      const focused = panel.element.querySelector('button:focus');
      // La page rattache le module avant de déplacer les perles.
      queueMicrotask(() => {
        if (panels.get(container) !== cached) return;
        if (container.parentElement !== parent) panel.element.getBoundingClientRect();
        panel.update(rods, lastResult, send);
        if (focused instanceof HTMLElement && document.activeElement === document.body) {
          focused.focus({ preventScroll: true });
        }
      });
    }
    return;
  }
  const panel = rods ? controls(rods, lastResult, send) : undefined;
  panels.set(container, { key, panel });
  if (!document.getElementById(STYLE_ID)) document.head.append(h('style', { id: STYLE_ID }, CSS));

  const roles = pieces.map((piece) => PIECES[piece][0]).join(' et ');
  mount(
    container,
    roleCard({
      role: roles.charAt(0).toUpperCase() + roles.slice(1),
      goal: 'Le laissez-passer de Gu Sanye t’ouvre le pavillon. Retrouve le numéro du lot expédié à l’Unité 1644 pour ouvrir le coffre du Dr Kuroda.',
      steps: pieces.map((piece) => PIECES[piece][1]),
      talk: 'Mettez en commun le télégramme, le registre et la table de Suzhou.',
    }),
    ledger &&
      doc(
        'REGISTRE · 藥品出貨',
        null,
        h(
          'table',
          { class: 'ab-ledger' },
          h(
            'tbody',
            {},
            ledger.map(({ name, number }) =>
              h(
                'tr',
                {},
                h('th', { scope: 'row' }, name),
                h('td', { class: 'han', lang: 'zh' }, number),
              ),
            ),
          ),
        ),
      ),
    table &&
      doc(
        'Chiffres de Suzhou',
        null,
        h(
          'dl',
          { class: 'ab-table' },
          table.digits.map((digit, value) =>
            h('div', {}, h('dt', { lang: 'zh' }, digit), h('dd', {}, value)),
          ),
        ),
        h('p', {}, table.rule),
      ),
    telegram && doc('Télégramme', null, h('p', {}, telegram)),
    panel?.element,
  );
}

export default { render };
