// @ts-check
/**
 * Énigme « Les engrenages » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';

const selection = {
  path: /** @type {'A' | 'B' | null} */ (null),
  dir: /** @type {'cw' | 'ccw' | null} */ (null),
};

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const again = () => render(container, view, send);
  const choice = (
    /** @type {string} */ label,
    /** @type {boolean} */ pressed,
    /** @type {() => void} */ onclick,
  ) =>
    h('button', { type: 'button', class: 'chip', 'aria-pressed': String(pressed), onclick }, label);

  mount(
    container,
    h('p', { class: 'note' }, 'Rappel : deux roues qui s’engrènent tournent en sens inverse.'),
    view.cracked &&
      doc(
        'Rapport de l’atelier',
        'apprenti',
        h('p', {}, `La roue « ${view.cracked} » est fêlée : son chemin ne tournera pas.`),
      ),
    view.note &&
      doc(
        'Note de Léonard',
        'codex',
        h('p', {}, `L’aile monte quand sa roue tourne dans le ${view.note}.`),
      ),
    view.axle &&
      doc(
        'Croquis de l’axe',
        'détail',
        h(
          'p',
          {},
          `Les roues « ${view.axle[0]} » et « ${view.axle[1]} » sont sur le même axe : elles tournent dans le même sens.`,
        ),
      ),
    view.controls
      ? h(
          'section',
          { class: 'ctrl' },
          h('p', { class: 'who' }, 'Vous tenez la manivelle'),
          h(
            'div',
            { class: 'grid2' },
            choice('Chemin A (haut)', selection.path === 'A', () => {
              selection.path = 'A';
              again();
            }),
            choice('Chemin B (bas)', selection.path === 'B', () => {
              selection.path = 'B';
              again();
            }),
            choice('↻ Sens horaire', selection.dir === 'cw', () => {
              selection.dir = 'cw';
              again();
            }),
            choice('↺ Sens inverse', selection.dir === 'ccw', () => {
              selection.dir = 'ccw';
              again();
            }),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn danger',
              disabled: !selection.path || !selection.dir,
              onclick: () => send({ type: 'engage', path: selection.path, dir: selection.dir }),
            },
            'Tourner la manivelle',
          ),
        )
      : h('p', { class: 'note' }, `C’est ${view.operator} qui tourne la manivelle.`),
  );
}

export default { render };
