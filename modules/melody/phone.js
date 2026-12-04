// @ts-check
/**
 * Énigme « La mélodie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * Le son est généré par le navigateur (Web Audio) : aucun fichier.
 */
import { PAD_FREQUENCIES, playPads, tone } from '../kit/audio.js';
import { doc, h, mount } from '../kit/dom.js';

/** Formes des pads (pas de nom de note : on joue à l'oreille). */
export const PAD_SHAPES = Object.freeze(['◆', '●', '▲', '■']);
const PAD_COLORS = ['#4fd1ff', '#6fe3a1', '#f2c46b', '#ff7fa8'];

/** Mélodie composée par le musicien (remise à zéro à chaque nouvelle partie). */
const composition = { key: '', notes: /** @type {number[]} */ ([]) };

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const again = () => render(container, view, send);
  if (view.solved) {
    mount(container, h('p', { class: 'success' }, 'La porte reconnaît la mélodie : elle s’ouvre.'));
    return;
  }

  if (view.role === 'listener') {
    const count = view.to - view.from + 1;
    mount(
      container,
      doc(
        'Enregistrement intercepté',
        `notes ${view.from} à ${view.to} sur ${view.total}`,
        h(
          'p',
          {},
          `Vous seul entendez ce morceau (${count} note${count > 1 ? 's' : ''}). Écoutez-le, puis décrivez-le au musicien : plus aigu, plus grave, la même que la précédente…`,
        ),
      ),
      h(
        'button',
        { type: 'button', class: 'btn primary', onclick: () => playPads(view.notes) },
        '▶ Écouter mon morceau',
      ),
      h('p', { class: 'note' }, `Le musicien est ${view.musician}.`),
    );
    return;
  }

  const key = `${view.total}|${view.musician}`;
  if (composition.key !== key) Object.assign(composition, { key, notes: [] });
  mount(
    container,
    h(
      'section',
      { class: 'ctrl' },
      h('p', { class: 'who' }, 'Vous êtes le musicien'),
      h(
        'p',
        { class: 'note' },
        `Touchez les pads pour les entendre et composer la mélodie de ${view.total} notes. Les autres l’ont entendue.`,
      ),
      h(
        'div',
        { class: 'grid4' },
        PAD_SHAPES.map((shape, pad) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip pad',
              style: `color:${PAD_COLORS[pad]}`,
              disabled: composition.notes.length >= view.total,
              onclick: () => {
                tone(PAD_FREQUENCIES[pad]);
                composition.notes.push(pad);
                again();
              },
            },
            shape,
          ),
        ),
      ),
      h(
        'p',
        { class: 'composition', 'aria-label': 'Mélodie composée' },
        Array.from({ length: view.total }, (_, i) =>
          h(
            'span',
            {},
            composition.notes[i] === undefined ? '·' : PAD_SHAPES[composition.notes[i]],
          ),
        ),
      ),
      h(
        'div',
        { class: 'grid2' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: () => {
              composition.notes = [];
              again();
            },
          },
          'Effacer',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            disabled: composition.notes.length === 0,
            onclick: () => playPads(composition.notes),
          },
          '▶ Réécouter',
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn danger',
          disabled: composition.notes.length !== view.total,
          onclick: () => {
            send({ type: 'submit', notes: [...composition.notes] });
            composition.notes = [];
          },
        },
        'Jouer la mélodie à la porte',
      ),
    ),
  );
}

export default { render };
