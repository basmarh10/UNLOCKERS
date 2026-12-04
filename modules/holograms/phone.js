// @ts-check
/**
 * Énigme « Les hologrammes » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';
import { crossOff } from '../kit/notes.js';

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  mount(
    container,
    view.solved && h('p', { class: 'success' }, 'Le Cartographe est démasqué.'),
    doc(
      'Vos souvenirs',
      'fragments de mémoire',
      h(
        'ul',
        { class: 'traits' },
        view.memories.map((/** @type {string} */ m) => h('li', {}, m)),
      ),
    ),
    !view.solved &&
      crossOff(`holograms:${view.memories.join('|')}`, 'Fondateurs écartés', [
        '1',
        '2',
        '3',
        '4',
        '5',
      ]),
    view.names
      ? h(
          'section',
          { class: 'ctrl' },
          h('p', { class: 'who' }, 'Vous désignez le Cartographe'),
          h(
            'p',
            { class: 'note' },
            'Comparez les souvenirs de toute l’équipe avec les hologrammes de l’écran.',
          ),
          h(
            'div',
            { class: 'grid2' },
            view.names.map((/** @type {string} */ name, /** @type {number} */ i) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'chip accuse',
                  disabled: view.solved,
                  onclick: () => send({ type: 'accuse', founder: i + 1 }),
                },
                `${i + 1}. ${name}`,
              ),
            ),
          ),
        )
      : h(
          'p',
          { class: 'note' },
          `Lisez vos souvenirs à voix haute. ${view.accuser} désigne le coupable.`,
        ),
  );
}

export default { render };
