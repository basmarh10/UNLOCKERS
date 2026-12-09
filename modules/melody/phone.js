// @ts-check
/**
 * Énigme « La mélodie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * Le son est généré par le navigateur (Web Audio) : aucun fichier.
 */
import { PAD_FREQUENCIES, playPads, whistleNote } from '../kit/audio.js';
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

/** Formes des pads (pas de nom de note : on joue à l'oreille). */
export const PAD_SHAPES = Object.freeze(['◆', '●', '▲', '■']);
const PAD_COLORS = ['#4fd1ff', '#6fe3a1', '#f2c46b', '#ff7fa8'];
const ordinal = (/** @type {number} */ part) => (part === 1 ? '1er' : `${part}e`);

/** Mélodie composée par le musicien entre deux tentatives traitées par le serveur. */
const composition = { key: '', notes: /** @type {number[]} */ ([]) };

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const again = () => render(container, view, send);
  const soundCheck = doc(
    'Monte le son et coupe le mode silencieux',
    null,
    h(
      'button',
      { type: 'button', class: 'btn primary', onclick: () => whistleNote(PAD_FREQUENCIES[1], 0.3) },
      'Tester le son',
    ),
  );
  const success =
    view.solved && h('p', { class: 'success' }, 'La porte reconnaît la mélodie : elle s’ouvre.');

  if (view.role === 'listener') {
    const part = ordinal(view.part);
    const order = view.part === 1 ? 'en premier' : `après le ${ordinal(view.part - 1)} morceau`;
    mount(
      container,
      roleCard({
        role: `Auditeur, ${part} morceau`,
        goal: 'Aide le musicien à retrouver les notes de ton morceau.',
        steps: [
          'Appuie sur « Réécouter » pour entendre tes notes.',
          `Annonce que tu as le ${part} morceau.`,
          `Fais écouter tes notes ${order}.`,
        ],
        talk: `Demande au musicien (${view.musician}) de jouer ses touches pour comparer vos notes.`,
      }),
      soundCheck,
      success,
      doc(
        `${part} morceau sur ${view.partCount}`,
        view.from === view.to ? `Note ${view.from}` : `Notes ${view.from} à ${view.to}`,
        h(
          'button',
          { type: 'button', class: 'btn primary', onclick: () => playPads(view.notes) },
          'Réécouter',
        ),
      ),
    );
    return;
  }

  const card = roleCard({
    role: 'Musicien',
    goal: 'Recompose la mélodie pour ouvrir la porte.',
    steps: [
      view.partCount === 1
        ? 'Écoute le morceau de l’auditeur.'
        : 'Écoute le 1er morceau, puis les suivants dans l’ordre.',
      `Reproduis les ${view.total} notes dans cet ordre avec tes touches sonores.`,
      'Réécoute ta mélodie, puis joue-la à la porte.',
    ],
    talk:
      view.partCount === 1
        ? 'Demande à l’auditeur de te faire écouter son morceau.'
        : 'Demande à chaque auditeur le numéro de son morceau, puis fais-les jouer à tour de rôle.',
  });
  const key = `${view.instanceId}|${view.total}|${view.musician}|${view.attempts}`;
  if (composition.key !== key) Object.assign(composition, { key, notes: [] });
  if (view.solved) {
    mount(container, card, soundCheck, success);
    return;
  }

  mount(
    container,
    card,
    soundCheck,
    h(
      'section',
      { class: 'ctrl' },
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
                whistleNote(PAD_FREQUENCIES[pad]);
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
          'Réécouter',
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
          },
        },
        'Jouer la mélodie à la porte',
      ),
    ),
  );
}

export default { render };
