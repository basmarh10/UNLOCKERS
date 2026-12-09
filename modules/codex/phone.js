// @ts-check
/**
 * Énigme « Le codex miroir » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * La page du codex est affichée en écriture miroir (comme Léonard) : on peut la lire en
 * tenant le téléphone devant un miroir.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

/** @param {any} view */
function instructions(view) {
  const roles = [];
  const steps = [];
  const talk = [];
  let goal = 'Lis les consignes cachées dans la page du codex.';

  if (view.codex) {
    roles.push('Lecteur');
    steps.push(
      'Lis de droite à gauche ou utilise un miroir.',
      view.codex.length > 1
        ? 'Repère les noms en majuscules et lis la dernière phrase en entier.'
        : 'Repère les noms en majuscules dans leur ordre.',
    );
    talk.push(`Lis les mots italiens dans l’ordre au traducteur (${view.translator}).`);
    if (!view.legend) talk.push('Demande-lui de transmettre la traduction au guide.');
  }

  if (view.lexicon) {
    roles.push('Traducteur');
    goal = 'Traduis les consignes du codex en français.';
    steps.push('Traduis la consigne avec ton lexique.');
    if (!view.controls) steps.push('Garde les noms des pièces à actionner dans l’ordre du codex.');
    talk.push(
      `Demande les mots italiens au lecteur (${view.reader}).`,
      `Donne au guide (${view.guide}) les noms français des pièces à actionner.`,
    );
  }

  if (view.legend) {
    roles.push('Guide');
    goal = 'Retrouve les numéros des pièces à actionner.';
    steps.push('Retrouve chaque numéro dans ta légende.');
    if (!view.codex && !view.controls) steps.push('Prépare la liste des numéros dans l’ordre.');
    talk.push(`Demande les noms français dans l’ordre au traducteur (${view.translator}).`);
    if (!view.controls)
      talk.push(`Annonce les numéros dans l’ordre à l’opérateur (${view.operator}).`);
  }

  if (view.controls) {
    roles.push('Opérateur');
    goal = 'Actionne les pièces dans l’ordre indiqué par le codex.';
    if (!view.lexicon && !view.legend) steps.push('Attends la liste complète des numéros.');
    steps.push('Appuie une fois sur chaque numéro, dans l’ordre.');
    if (!view.legend) talk.push(`Demande les numéros dans l’ordre au guide (${view.guide}).`);
  }

  return roleCard({
    role: roles.join(' + '),
    goal,
    steps,
    talk: talk.join(' '),
    warn: view.controls ? 'Une erreur remet la séquence à zéro.' : undefined,
  });
}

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
    instructions(view),
    view.codex &&
      doc(
        'Page du codex',
        'écriture miroir · italien',
        ...view.codex.map((/** @type {string} */ line) => h('p', { class: 'mirror' }, line)),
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
          h('p', { class: 'who' }, 'Commandes de la machine'),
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
        )
      : progress,
  );
}

export default { render };
