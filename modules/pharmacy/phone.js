// @ts-check
/**
 * Module 1 : la pharmacie (rendu téléphone). Fiche : docs/modules/pharmacie.md.
 *
 * Contrat (PLAN.md) : `render(container, view, send)`, où `view` vient de
 * `viewFor` (server.js) et `send(action)` envoie l'action au serveur.
 * Les classes CSS (`doc`, `ctrl`, `chip`…) sont définies par la page téléphone.
 */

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

const LANG_TAG = { fr: 'rédigé en français', zh: 'rédigé en chinois' };

/**
 * Sélection en cours du préparateur, gardée entre deux rendus (pas encore envoyée).
 * Remise à zéro quand les documents changent, c'est-à-dire à chaque nouvelle partie.
 */
const selection = { key: '', bottle: /** @type {number | null} */ (null), doses: 1 };

/**
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * @param {string} title
 * @param {string | null} lang
 * @param {...any} body
 */
function doc(title, lang, ...body) {
  return h(
    'article',
    { class: 'doc' },
    h('h3', {}, h('span', {}, title), lang && h('span', { class: 'tag' }, LANG_TAG[lang] ?? lang)),
    ...body,
  );
}

/** @param {any} piece */
function renderPiece(piece) {
  switch (piece.type) {
    case 'prescription':
      return doc(
        'Ordonnance · Hôpital Xinhe',
        piece.lang,
        h('p', {}, `Patient : ${piece.patient}`),
        h('p', {}, `Médicament : ${piece.drug}`),
      );
    case 'registry':
      return doc(
        'Registre de la pharmacie',
        piece.lang,
        h(
          'table',
          {},
          piece.entries.map((/** @type {any} */ e) =>
            h(
              'tr',
              {},
              h('td', {}, e.drug, ' ', h('span', { class: 'han' }, e.drugZh)),
              h(
                'td',
                {},
                `${SYMBOL_LABELS[e.symbol]?.glyph ?? '?'} ${SYMBOL_LABELS[e.symbol]?.name ?? e.symbol}`,
              ),
            ),
          ),
        ),
      );
    case 'safety':
      return doc(
        'Fiche de sécurité',
        piece.lang,
        h(
          'p',
          {},
          'Bouchons ',
          piece.contaminated.map((/** @type {string} */ c, /** @type {number} */ i) => [
            i > 0 ? ' et ' : '',
            h('span', { class: 'dot', style: `background:${CAP_LABELS[c]?.css ?? '#999'}` }),
            CAP_LABELS[c]?.name ?? c,
          ]),
          ' : NE PAS UTILISER',
        ),
      );
    case 'dosage':
      return doc(
        'Cahier de garde',
        piece.lang,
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
 * @param {{ canAct: boolean, controller: string, pieces: any[] }} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  container.replaceChildren();
  const key = JSON.stringify(view.pieces);
  if (selection.key !== key) Object.assign(selection, { key, bottle: null, doses: 1 });
  const again = () => render(container, view, send);

  for (const piece of view.pieces) {
    const el = renderPiece(piece);
    if (el) container.append(el);
  }
  if (view.pieces.length === 0) {
    container.append(h('p', { class: 'note' }, "Vous n'avez aucun document : écoutez les autres."));
  }

  if (!view.canAct) {
    container.append(
      h('p', { class: 'note' }, `Le préparateur est ${view.controller}. Lisez-lui vos documents.`),
    );
    return;
  }

  container.append(
    h(
      'section',
      { class: 'ctrl', 'aria-label': 'Contrôles du préparateur' },
      h('p', { class: 'who' }, 'Vous êtes le préparateur'),
      h(
        'p',
        { class: 'note' },
        "Regardez l'armoire sur l'écran commun : les autres ont les informations.",
      ),
      h(
        'div',
        { class: 'grid3' },
        [1, 2, 3, 4, 5, 6].map((n) =>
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
          onclick: () => {
            send({ type: 'administer', bottle: selection.bottle, doses: selection.doses });
          },
        },
        selection.bottle === null
          ? 'Choisissez un flacon'
          : `Administrer : flacon ${selection.bottle}, ${selection.doses} dose${selection.doses > 1 ? 's' : ''}`,
      ),
    ),
  );
}

export default { render };
