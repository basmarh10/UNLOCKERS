// @ts-check
/**
 * Énigme « L'autopsie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';
import { crossOff } from '../kit/notes.js';

const DRAPES = [1, 2, 3, 4, 5];

/**
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function examinerUi(view, send) {
  if (view.solved) {
    return [h('p', { class: 'success' }, 'Affaire classée : vous avez trouvé le tireur.')];
  }
  if (view.step === 2) {
    return [
      doc(
        `La balle (drap ${view.identified})`,
        'Gu Sanye',
        h('p', {}, `Calibre : ${view.bullet.caliber}`),
        h('p', {}, `Ogive : ${view.bullet.tip}`),
      ),
      h(
        'section',
        { class: 'ctrl' },
        h('p', { class: 'who' }, 'Quelle arme a tiré ?'),
        h(
          'div',
          { class: 'grid2' },
          view.weapons.map((/** @type {any} */ w) =>
            h(
              'button',
              {
                type: 'button',
                class: 'chip',
                onclick: () => send({ type: 'weapon', weapon: w.id }),
              },
              w.name,
            ),
          ),
        ),
        h('p', { class: 'note' }, 'Un coéquipier a la planche des armes.'),
      ),
    ];
  }
  const revealed = view.revealed;
  return [
    revealed
      ? doc(
          `Sous le drap ${revealed.body}`,
          `${revealed.secondsLeft} s`,
          ...revealed.lines.map((/** @type {string} */ line) => h('p', {}, line)),
        )
      : h(
          'p',
          { class: 'note' },
          'Regardez la lanterne du gardien sur l’écran : ne soulevez jamais le drap qu’elle éclaire.',
        ),
    h(
      'section',
      { class: 'ctrl' },
      h('p', { class: 'who' }, 'Vous êtes l’examinateur'),
      h(
        'div',
        { class: 'grid5' },
        DRAPES.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              disabled: Boolean(revealed),
              onclick: () => send({ type: 'lift', body: n }),
            },
            `Drap ${n}`,
          ),
        ),
      ),
      h('p', { class: 'note' }, 'Quand vous êtes sûrs :'),
      h(
        'div',
        { class: 'grid5' },
        DRAPES.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip accuse',
              onclick: () => send({ type: 'identify', body: n }),
            },
            `C’est le ${n}`,
          ),
        ),
      ),
    ),
  ];
}

/** @param {any} view */
function witnessUi(view) {
  return [
    view.traits.length > 0 &&
      doc(
        'Signalement de Gu Sanye',
        'témoignage',
        h(
          'ul',
          { class: 'traits' },
          view.traits.map((/** @type {string} */ t) => h('li', {}, t)),
        ),
      ),
    view.step === 1 &&
      view.traits.length > 0 &&
      crossOff(`autopsy:${view.traits.join('|')}`, 'Draps écartés', DRAPES.map(String)),
    view.reference &&
      doc(
        'Planche des armes',
        'police de la Concession',
        h(
          'table',
          {},
          view.reference.map((/** @type {any} */ w) =>
            h(
              'tr',
              {},
              h('td', {}, w.name),
              h('td', {}, `${w.caliber}, ${w.tip}`),
              h('td', {}, w.faction),
            ),
          ),
        ),
      ),
    h(
      'p',
      { class: 'note' },
      view.step === 1
        ? `L’examinateur est ${view.examiner}. Décrivez-lui Gu Sanye, et criez quand la lanterne approche !`
        : `${view.examiner} a trouvé la balle : aidez-le à reconnaître l’arme.`,
    ),
  ];
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  mount(container, view.role === 'examiner' ? examinerUi(view, send) : witnessUi(view));
}

export default { render };
