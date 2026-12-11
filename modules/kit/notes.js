// @ts-check
/**
 * Carnet d'élimination pour les téléphones (navigateur uniquement) : chaque joueur barre
 * les suspects qu'il a écartés. Purement local au téléphone, le serveur n'en sait rien.
 * L'état survit aux nouveaux rendus grâce à la clé (propre à la partie).
 */
import { h } from './dom.js';

/** @type {Map<string, Set<string>>} */
const crossed = new Map();

/**
 * @param {string} key  identifiant stable de la partie et de l'énigme
 * @param {string} title
 * @param {string[]} labels
 */
export function crossOff(key, title, labels) {
  if (!crossed.has(key)) crossed.set(key, new Set());
  const set = /** @type {Set<string>} */ (crossed.get(key));
  return h(
    'section',
    { class: 'ctrl notes' },
    h('p', { class: 'who' }, title),
    h(
      'div',
      { class: 'grid5' },
      labels.map((label) =>
        h(
          'button',
          {
            type: 'button',
            class: set.has(label) ? 'chip crossed' : 'chip',
            'aria-pressed': set.has(label) ? 'true' : 'false',
            onclick: (/** @type {MouseEvent} */ e) => {
              const btn = /** @type {HTMLElement} */ (e.currentTarget);
              if (set.has(label)) set.delete(label);
              else set.add(label);
              btn.classList.toggle('crossed', set.has(label));
              btn.setAttribute('aria-pressed', set.has(label) ? 'true' : 'false');
            },
          },
          label,
        ),
      ),
    ),
    h('p', { class: 'note' }, 'Touchez pour barrer ceux que vous avez écartés.'),
  );
}
