// @ts-check
/**
 * Énigme « L'autopsie » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 */
import { doc, h, mount } from '../kit/dom.js';
import { crossOff } from '../kit/notes.js';
import { roleCard } from '../kit/role.js';

const DRAPES = [1, 2, 3, 4, 5];

/** @param {any} view */
function playerRole(view) {
  if (view.role === 'examiner') {
    return roleCard({
      role: 'Examinateur',
      goal: 'Identifie Gu Sanye et l’arme du crime avec les indices de ton équipe.',
      steps: [
        'Repère la lanterne et soulève un drap hors du faisceau.',
        'Décris le corps, puis referme le drap avant le passage de la lanterne.',
        'Valide le drap qui correspond à tous les indices.',
        'Lis le calibre et la forme de l’ogive, puis choisis l’arme.',
      ],
      talk: 'Demande le signalement aux témoins et le nom de l’arme à la personne qui a la planche.',
      warn: 'Le gardien te voit si la lanterne éclaire un drap soulevé.',
    });
  }

  if (view.traits.length && view.reference) {
    return roleCard({
      role: 'Témoin et spécialiste des armes',
      goal: 'Aide à reconnaître Gu Sanye et à retrouver l’arme du crime.',
      steps: [
        'Lis tes indices et annonce les signes physiques qu’ils décrivent.',
        'Barre les draps dont le corps ne correspond pas à tes indices.',
        'Compare le calibre et la forme de l’ogive à ta planche.',
        'Annonce le nom de l’arme qui correspond aux deux indices.',
      ],
      talk: 'Demande à l’examinateur de te décrire les corps, puis de te lire le calibre et l’ogive de la balle.',
    });
  }

  if (view.reference) {
    return roleCard({
      role: 'Spécialiste des armes',
      goal: 'Retrouve l’arme du crime grâce à ta planche.',
      steps: [
        'Compare le calibre et la forme de l’ogive à ta planche.',
        'Annonce le nom de l’arme qui correspond aux deux indices.',
      ],
      talk: 'Demande à l’examinateur de te lire le calibre et l’ogive de la balle.',
    });
  }

  return roleCard({
    role: 'Témoin',
    goal: 'Aide l’examinateur à reconnaître Gu Sanye grâce à tes indices.',
    steps: [
      'Lis tes indices et annonce les signes physiques qu’ils décrivent.',
      'Compare tes indices à ce que décrit l’examinateur.',
      'Barre les draps dont le corps ne correspond pas à tes indices.',
    ],
    talk: 'Demande à l’examinateur le numéro du drap et les signes qu’il observe.',
  });
}

/**
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
function examinerUi(view, send) {
  if (view.solved) {
    return [h('p', { class: 'success' }, 'Affaire classée : vous avez trouvé le tireur.')];
  }
  if (view.step === 2) {
    return [
      doc(
        `La balle (drap ${view.identified})`,
        'Gu Sanye',
        h('p', {}, `Calibre : ${view.bullet.caliber}`),
        h('p', {}, `Ogive : ${view.bullet.tip}`),
      ),
      h(
        'section',
        { class: 'ctrl' },
        h('p', { class: 'who' }, 'Quelle arme a tiré ?'),
        h(
          'div',
          { class: 'grid2' },
          view.weapons.map((/** @type {any} */ w) =>
            h(
              'button',
              {
                type: 'button',
                class: 'chip',
                onclick: () => send({ type: 'weapon', weapon: w.id }),
              },
              w.name,
            ),
          ),
        ),
      ),
    ];
  }
  const revealed = view.revealed;
  const lantern = h(
    'p',
    {},
    h('strong', {}, `Lanterne : drap ${view.lantern}`),
    ` · Ensuite : drap ${view.lanternNext}`,
  );
  if (revealed) {
    return [
      lantern,
      h(
        'button',
        { type: 'button', class: 'chip', onclick: () => send({ type: 'close' }) },
        'Refermer le drap',
      ),
      revealed.body === view.lanternNext &&
        h('p', { class: 'note' }, 'La lanterne arrive sur ce drap. Referme-le vite !'),
      doc(
        `Sous le drap ${revealed.body}`,
        'Examen',
        ...revealed.lines.map((/** @type {string} */ line) => h('p', {}, line)),
      ),
    ];
  }

  return [
    lantern,
    view.caughtAt !== null &&
      h('p', { class: 'note' }, `Le gardien t’a vu au drap ${view.caughtAt}.`),
    h(
      'section',
      { class: 'ctrl' },
      h('p', { class: 'who' }, 'Quel drap veux-tu soulever ?'),
      h(
        'div',
        { class: 'grid5' },
        DRAPES.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              onclick: () => send({ type: 'lift', body: n }),
            },
            `Drap ${n}`,
          ),
        ),
      ),
      h('p', { class: 'who' }, 'Sous quel drap se trouve Gu Sanye ?'),
      h(
        'div',
        { class: 'grid5' },
        DRAPES.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip accuse',
              onclick: () => send({ type: 'identify', body: n }),
            },
            `C’est le ${n}`,
          ),
        ),
      ),
    ),
  ];
}

/** @param {any} view */
function witnessUi(view) {
  return [
    view.traits.length > 0 &&
      doc(
        'Signalement de Gu Sanye',
        'témoignage',
        h(
          'ul',
          { class: 'traits' },
          view.traits.map((/** @type {string} */ t) => h('li', {}, t)),
        ),
      ),
    view.step === 1 &&
      view.traits.length > 0 &&
      crossOff(`autopsy:${view.traits.join('|')}`, 'Draps écartés', DRAPES.map(String)),
    view.reference &&
      doc(
        'Planche des armes',
        'police de la Concession',
        h(
          'table',
          {},
          view.reference.map((/** @type {any} */ w) =>
            h(
              'tr',
              {},
              h('td', {}, w.name),
              h('td', {}, `${w.caliber}, ${w.tip}`),
              h('td', {}, w.faction),
            ),
          ),
        ),
      ),
  ];
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  mount(container, [
    playerRole(view),
    ...(view.role === 'examiner' ? examinerUi(view, send) : witnessUi(view)),
  ]);
}

export default { render };
