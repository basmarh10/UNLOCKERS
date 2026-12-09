// @ts-check
/**
 * Énigme « Les hologrammes » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';
import { crossOff } from '../kit/notes.js';
import { roleCard } from '../kit/role.js';

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const multiple = view.memories.length > 1;
  const read = multiple ? 'Lis tes souvenirs à voix haute.' : 'Lis ton souvenir à voix haute.';
  const role = view.names
    ? {
        role: 'Témoin et accusateur',
        goal: 'Trouve le seul fondateur qui correspond à tous les souvenirs.',
        steps: [
          read,
          'Écoute les souvenirs des autres témoins.',
          'Compare tous les traits décrits aux fiches à l’écran.',
          'Appuie sur le bouton du numéro qui correspond à tous les traits.',
        ],
        talk: 'Demande à chaque témoin quels numéros à l’écran correspondent à ses souvenirs.',
      }
    : {
        role: 'Témoin',
        goal: 'Aide à démasquer le Cartographe grâce à ce que tu as vu.',
        steps: [
          read,
          multiple ? 'Repère les traits décrits.' : 'Repère le trait décrit.',
          multiple
            ? 'Annonce les numéros à l’écran qui ont tous ces traits.'
            : 'Annonce les numéros à l’écran qui ont ce trait.',
        ],
        talk: `Demande à ${view.accuser}, qui accuse, quels numéros restent possibles.`,
      };

  mount(
    container,
    roleCard(role),
    view.solved && h('p', { class: 'success' }, 'Le Cartographe est démasqué.'),
    doc(
      multiple ? 'Tes souvenirs' : 'Ton souvenir',
      null,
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
      : null,
  );
}

export default { render };
