// @ts-check
/**
 * Énigme « Les pigments » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';

/** Pots choisis par le peintre (remis à zéro quand la liste des pots change). */
const selection = { key: '', jars: /** @type {string[]} */ ([]) };

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const again = () => render(container, view, send);
  if (view.jars) {
    const key = view.jars.join('|');
    if (selection.key !== key) Object.assign(selection, { key, jars: [] });
  }

  mount(
    container,
    view.recipes &&
      doc(
        view.torn ? 'Ricettario · page déchirée' : 'Ricettario · carnet de recettes',
        view.torn ? 'la moitié du carnet' : 'en italien',
        h(
          'table',
          {},
          view.recipes.map((/** @type {any} */ r) =>
            h('tr', {}, h('td', {}, h('em', {}, r.pigment)), h('td', {}, `→ ${r.color}`)),
          ),
        ),
      ),
    view.lexicon &&
      doc(
        'Lexique des couleurs',
        'italien → français',
        h(
          'table',
          {},
          view.lexicon.map((/** @type {any} */ e) =>
            h('tr', {}, h('td', {}, h('em', {}, e.it)), h('td', {}, e.fr)),
          ),
        ),
      ),
    view.rule &&
      doc(
        'Règle de l’atelier',
        'Léonard',
        h(
          'p',
          {},
          'L’orpiment est un poison : ne le mélangez JAMAIS avec la biacca. Prenez un autre jaune.',
        ),
      ),
    view.jars
      ? h(
          'section',
          { class: 'ctrl' },
          h('p', { class: 'who' }, 'Vous êtes le peintre'),
          h(
            'p',
            { class: 'note' },
            `Regardez la tache sur la fresque. Choisissez ${view.count} pots, puis mélangez.`,
          ),
          h(
            'div',
            { class: 'grid2' },
            view.jars.map((/** @type {string} */ jar) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'chip',
                  'aria-pressed': String(selection.jars.includes(jar)),
                  onclick: () => {
                    selection.jars = selection.jars.includes(jar)
                      ? selection.jars.filter((j) => j !== jar)
                      : [...selection.jars, jar];
                    again();
                  },
                },
                jar,
              ),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn danger',
              disabled: selection.jars.length < 2,
              onclick: () => send({ type: 'mix', jars: [...selection.jars] }),
            },
            selection.jars.length < 2
              ? 'Choisissez au moins 2 pots'
              : `Mélanger : ${selection.jars.join(' + ')}`,
          ),
        )
      : h(
          'p',
          { class: 'note' },
          `C’est ${view.operator} qui peint. Il faut ${view.count} pigments : aidez-le à les trouver.`,
        ),
  );
}

export default { render };
