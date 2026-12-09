// @ts-check
/**
 * Énigme « Les engrenages » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

const list = new Intl.ListFormat('fr');

/** @param {any} view */
function instructions(view) {
  const clues = [
    {
      held: view.cracked,
      role: 'Inspecteur',
      goal: 'repérer le chemin bloqué',
      step: 'Repère à l’écran la roue fêlée et son chemin.',
      ask: 'Demande au joueur qui a le rapport quel chemin est bloqué.',
      share: 'du chemin que tu écartes',
    },
    {
      held: view.note,
      role: 'Lecteur de la note',
      goal: 'connaître le sens de rotation de l’aile',
      step: 'Lis la note et déduis dans quel sens l’aile doit tourner.',
      ask: 'Demande au lecteur de la note dans quel sens l’aile doit tourner.',
      share: 'du sens de l’aile que tu annonces',
    },
  ];
  if (view.hasAxleClue) {
    clues.push({
      held: view.axle,
      role: 'Mécanicien',
      goal: 'repérer les roues qui tournent dans le même sens',
      step: 'Retrouve à l’écran les deux roues décrites dans le croquis.',
      ask: 'Demande au mécanicien quelles roues partagent un axe.',
      share: 'des deux roues que tu identifies sur le même axe',
    });
  }

  const held = clues.filter((clue) => clue.held);
  const roles = held.map((clue) => clue.role);
  const steps = held.map((clue) => clue.step);
  if (view.controls) {
    roles.push('Opérateur');
    steps.push(
      'Pars du sens voulu pour l’aile et remonte le chemin intact.',
      'Sélectionne le chemin et le sens de la manivelle, puis tourne-la.',
    );
    return roleCard({
      role: list.format(roles),
      goal: 'Fais monter l’aile avec les indices de l’équipe.',
      steps,
      talk: clues
        .filter((clue) => !clue.held)
        .map((clue) => clue.ask)
        .join(' '),
      warn: view.hasAxleClue
        ? 'Inverse le sens à chaque contact, de l’aile à la manivelle. Sur un même axe, garde le même sens.'
        : 'Inverse le sens à chaque contact, de l’aile à la manivelle.',
    });
  }

  steps.push(`Annonce ${held.length === 1 ? 'ton indice' : 'tes indices'} à ${view.operator}.`);
  return roleCard({
    role: list.format(roles),
    goal: `Aide ${view.operator} à ${list.format(held.map((clue) => clue.goal))}.`,
    steps,
    talk: `Demande à ${view.operator} de tenir compte ${list.format(held.map((clue) => clue.share))}.`,
  });
}

/** @param {(action: unknown) => void} send */
function controls(send) {
  const pathChoices = /** @type {const} */ ([
    ['A', 'Chemin A (haut)'],
    ['B', 'Chemin B (bas)'],
  ]);
  const dirChoices = /** @type {const} */ ([
    ['cw', '↻ Sens horaire'],
    ['ccw', '↺ Sens inverse'],
  ]);
  let path = /** @type {'A' | 'B' | null} */ (null);
  let dir = /** @type {'cw' | 'ccw' | null} */ (null);
  const choice = (/** @type {string} */ label, /** @type {() => void} */ onclick) =>
    h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick }, label);
  const paths = pathChoices.map(([value, label]) =>
    choice(label, () => {
      path = value;
      update();
    }),
  );
  const dirs = dirChoices.map(([value, label]) =>
    choice(label, () => {
      dir = value;
      update();
    }),
  );
  const submit = h(
    'button',
    {
      type: 'button',
      class: 'btn danger',
      disabled: true,
      onclick: () => send({ type: 'engage', path, dir }),
    },
    'Tourner la manivelle',
  );

  function update() {
    pathChoices.forEach(([value], i) =>
      paths[i].setAttribute('aria-pressed', String(path === value)),
    );
    dirChoices.forEach(([value], i) => dirs[i].setAttribute('aria-pressed', String(dir === value)));
    submit.toggleAttribute('disabled', !path || !dir);
  }

  return h('section', { class: 'ctrl' }, h('div', { class: 'grid2' }, paths, dirs), submit);
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  mount(
    container,
    instructions(view),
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
        h('p', {}, `L’aile monte quand sa roue tourne ${view.note}.`),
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
    view.controls && controls(send),
  );
}

export default { render };
