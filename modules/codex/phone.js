// @ts-check
/**
 * Énigme « Le codex miroir » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * La page du codex est affichée en écriture miroir (comme Léonard) : on peut la lire en
 * tenant le téléphone devant un miroir.
 */
import { doc, h, mount } from '../kit/dom.js';

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const progress = h(
    'p',
    { class: 'progress-dots', 'aria-label': `${view.progress} pièces sur ${view.total}` },
    Array.from({ length: view.total }, (_, i) => h('i', { class: i < view.progress ? 'on' : '' })),
  );
  mount(
    container,
    view.codex &&
      doc(
        'Page du codex',
        'écriture miroir · italien',
        ...view.codex.map((/** @type {string} */ line) => h('p', { class: 'mirror' }, line)),
        h('p', { class: 'note-doc' }, 'Astuce : tenez votre téléphone devant un miroir.'),
      ),
    view.lexicon &&
      doc(
        'Lexique',
        'italien → français',
        h(
          'table',
          {},
          view.lexicon.map((/** @type {any} */ e) =>
            h('tr', {}, h('td', {}, h('em', {}, e.it)), h('td', {}, e.fr)),
          ),
        ),
      ),
    view.legend &&
      doc(
        'Légende du croquis',
        'numéros de la machine',
        h(
          'table',
          {},
          view.legend.map((/** @type {any} */ e) =>
            h('tr', {}, h('td', {}, `N° ${e.number}`), h('td', {}, e.fr)),
          ),
        ),
      ),
    view.controls
      ? h(
          'section',
          { class: 'ctrl' },
          h('p', { class: 'who' }, 'Vous actionnez la machine'),
          progress,
          h(
            'div',
            { class: 'grid3' },
            Array.from({ length: view.controls.count }, (_, i) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'chip',
                  onclick: () => send({ type: 'press', part: i + 1 }),
                },
                `Pièce ${i + 1}`,
              ),
            ),
          ),
          h('p', { class: 'note' }, 'Une mauvaise pièce bloque la machine : on recommence.'),
        )
      : h(
          'p',
          { class: 'note' },
          `C’est ${view.operator} qui actionne la machine. Aidez-le à trouver l’ordre.`,
        ),
    !view.controls && progress,
  );
}

export default { render };
