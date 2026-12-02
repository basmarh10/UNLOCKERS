// @ts-check
/**
 * Énigme « La pharmacie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * Les classes CSS (`doc`, `ctrl`, `chip`…) viennent de la page téléphone.
 */
import { doc, h, mount } from '../kit/dom.js';

export const SYMBOL_LABELS = Object.freeze({
  cross: { glyph: '✚', name: 'croix' },
  crescent: { glyph: '☾', name: 'croissant' },
  star: { glyph: '★', name: 'étoile' },
  circle: { glyph: '●', name: 'cercle' },
  triangle: { glyph: '▲', name: 'triangle' },
  diamond: { glyph: '◆', name: 'losange' },
});

export const CAP_LABELS = Object.freeze({
  red: { css: '#b3362b', name: 'rouge' },
  green: { css: '#4f8a5b', name: 'vert' },
  blue: { css: '#3f6aa8', name: 'bleu' },
  amber: { css: '#d08a2c', name: 'ambre' },
  white: { css: '#e8e2d4', name: 'blanc' },
});

/** Sélection du préparateur, remise à zéro quand les documents changent (nouvelle partie). */
const selection = { key: '', bottle: /** @type {number | null} */ (null), doses: 1 };

const symbol = (/** @type {string} */ id) =>
  `${SYMBOL_LABELS[id]?.glyph ?? '?'} ${SYMBOL_LABELS[id]?.name ?? id}`;

/** @param {any} piece */
function renderPiece(piece) {
  switch (piece.type) {
    case 'prescription':
      return doc(
        'Ordonnance · Hôpital Xinhe',
        'en français',
        h('p', {}, `Patient : ${piece.patient}`),
        h('p', {}, `Médicament : ${piece.drug}`),
      );
    case 'registry':
      return doc(
        '药房登记簿 · Registre',
        'en chinois',
        h('p', { class: 'note-doc' }, 'Médicament → symbole sur l’étiquette'),
        h(
          'table',
          {},
          piece.entries.map((/** @type {any} */ e) =>
            h('tr', {}, h('td', { class: 'han big' }, e.zh), h('td', {}, symbol(e.symbol))),
          ),
        ),
      );
    case 'lexicon':
      return doc(
        'Lexique de l’interne',
        'chinois → français',
        h(
          'table',
          {},
          piece.entries.map((/** @type {any} */ e) =>
            h('tr', {}, h('td', { class: 'han big' }, e.zh), h('td', {}, e.fr)),
          ),
        ),
      );
    case 'safety':
      return doc(
        'Fiche de sécurité',
        'en français',
        h(
          'p',
          {},
          piece.contaminated.length > 1 ? 'Bouchons ' : 'Bouchon ',
          piece.contaminated.map((/** @type {string} */ c, /** @type {number} */ i) => [
            i > 0 ? ' et ' : '',
            h('span', { class: 'dot', style: `background:${CAP_LABELS[c]?.css ?? '#999'}` }),
            CAP_LABELS[c]?.name ?? c,
          ]),
          ' : contaminé, NE PAS UTILISER',
        ),
      );
    case 'dosage':
      return doc(
        'Cahier de garde',
        null,
        h(
          'table',
          {},
          piece.entries.map((/** @type {any} */ e) =>
            h(
              'tr',
              {},
              h('td', {}, e.patient),
              h('td', {}, `${e.doses} dose${e.doses > 1 ? 's' : ''}`),
            ),
          ),
        ),
      );
    default:
      return null;
  }
}

/**
 * @param {HTMLElement} container
 * @param {{ canAct: boolean, controller: string, bottleCount: number, useDosage: boolean, pieces: any[] }} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const key = JSON.stringify(view.pieces);
  if (selection.key !== key) Object.assign(selection, { key, bottle: null, doses: 1 });
  const again = () => render(container, view, send);

  const pieces = view.pieces.map(renderPiece);
  const empty =
    view.pieces.length === 0 &&
    h('p', { class: 'note' }, 'Vous n’avez aucun document : écoutez les autres.');

  if (!view.canAct) {
    mount(
      container,
      pieces,
      empty,
      h('p', { class: 'note' }, `Le préparateur est ${view.controller}. Lisez-lui vos documents.`),
    );
    return;
  }

  const bottles = Array.from({ length: view.bottleCount }, (_, i) => i + 1);
  const doseLabel = view.useDosage
    ? `, ${selection.doses} dose${selection.doses > 1 ? 's' : ''}`
    : '';
  mount(
    container,
    pieces,
    empty,
    h(
      'section',
      { class: 'ctrl', 'aria-label': 'Contrôles du préparateur' },
      h('p', { class: 'who' }, 'Vous êtes le préparateur'),
      h(
        'p',
        { class: 'note' },
        'Regardez l’armoire sur l’écran commun : les autres ont les informations.',
      ),
      h(
        'div',
        { class: view.bottleCount === 4 ? 'grid4' : 'grid3' },
        bottles.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              'aria-pressed': String(selection.bottle === n),
              onclick: () => {
                selection.bottle = n;
                again();
              },
            },
            `Flacon ${n}`,
          ),
        ),
      ),
      view.useDosage &&
        h(
          'div',
          { class: 'grid4' },
          [1, 2, 3, 4].map((n) =>
            h(
              'button',
              {
                type: 'button',
                class: 'chip',
                'aria-pressed': String(selection.doses === n),
                onclick: () => {
                  selection.doses = n;
                  again();
                },
              },
              `${n} dose${n > 1 ? 's' : ''}`,
            ),
          ),
        ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn danger',
          disabled: selection.bottle === null,
          onclick: () =>
            send({ type: 'administer', bottle: selection.bottle, doses: selection.doses }),
        },
        selection.bottle === null
          ? 'Choisissez un flacon'
          : `Administrer : flacon ${selection.bottle}${doseLabel}`,
      ),
    ),
  );
}

export default { render };
