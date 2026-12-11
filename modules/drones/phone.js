// @ts-check
/**
 * Énigme « Les drones » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * Coordonnées partagées avec l'écran : colonnes A, B, C… et lignes 1, 2, 3…
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

const col = (/** @type {number} */ x) => String.fromCharCode(65 + x);
const coord = (/** @type {{ x: number, y: number }} */ c) => `${col(c.x)}${c.y + 1}`;
const ARROWS = {
  up: { symbol: '↑', name: 'Haut', area: '1 / 2' },
  down: { symbol: '↓', name: 'Bas', area: '3 / 2' },
  left: { symbol: '←', name: 'Gauche', area: '2 / 1' },
  right: { symbol: '→', name: 'Droite', area: '2 / 3' },
};

/** @param {any} view */
function instructions(view) {
  if (view.controls) {
    const shared = view.controls.shared;
    const vertical = view.controls.dirs.includes('up');
    const teammate = vertical ? view.pilot : view.vPilot;
    return roleCard({
      role: shared ? (vertical ? 'Pilote haut et bas' : 'Pilote gauche et droite') : 'Pilote',
      goal: 'Fais avancer l’agent jusqu’à la sortie verte.',
      steps: [
        'Repère la case de l’agent sur l’écran commun.',
        ...(view.hasDrones ? ['Attends que la case visée soit libre de drones.'] : []),
        'Appuie une fois sur la flèche annoncée.',
        ...(shared ? ['Laisse l’autre pilote jouer quand c’est sa direction.'] : []),
      ],
      talk: shared
        ? `Demande le prochain pas aux guides, puis annonce à ${teammate} qui doit jouer.`
        : view.splitPlan
          ? 'Demande le prochain pas au guide qui voit ta case.'
          : 'Demande au guide le prochain pas depuis ta case.',
    });
  }

  const { from, to } = view.blueprint;
  const partial = from !== 0 || to !== view.size - 1;
  const pilots = view.vPilot
    ? `aux pilotes ${view.pilot} et ${view.vPilot}`
    : `au pilote ${view.pilot}`;
  const trapGuide = view.traps?.length > 0;
  return roleCard({
    role: trapGuide ? 'Guide du plan et des pièges' : 'Guide du plan',
    goal: partial
      ? `Guide l’agent dans les colonnes ${col(from)} à ${col(to)}.`
      : 'Guide l’agent jusqu’à la sortie grâce au plan.',
    steps: [
      'Retrouve sur le plan la case affichée à l’écran.',
      'Repère les passages sans trait épais.',
      ...(trapGuide ? ['Annonce les cases piégées à toute l’équipe.'] : []),
      'Donne une direction à la fois.',
    ],
    talk: `Demande ${pilots} la case actuelle.${partial ? ' Demande à l’autre guide de prendre le relais à la limite du plan.' : ''}`,
    warn: trapGuide ? 'Si l’agent entre dans une case piégée, il retourne au départ.' : undefined,
  });
}

/** @param {any} view */
function blueprint(view) {
  const { from, to, cells } = view.blueprint;
  const width = to - from + 1;
  const grid = h('div', {
    class: 'maze',
    style: `grid-template-columns: 22px repeat(${width}, 1fr)`,
  });
  grid.append(h('span', { class: 'maze-label' }, ''));
  for (let x = from; x <= to; x += 1) grid.append(h('span', { class: 'maze-label' }, col(x)));
  for (let y = 0; y < view.size; y += 1) {
    grid.append(h('span', { class: 'maze-label' }, String(y + 1)));
    for (let x = from; x <= to; x += 1) {
      const cell = cells.find((/** @type {any} */ c) => c.x === x && c.y === y);
      const w = cell.walls;
      const isStart = view.start.x === x && view.start.y === y;
      const isExit = view.exit.x === x && view.exit.y === y;
      grid.append(
        h(
          'span',
          {
            class: `maze-cell${w.up ? ' wu' : ''}${w.right ? ' wr' : ''}${w.down ? ' wd' : ''}${w.left ? ' wl' : ''}`,
          },
          isStart ? 'D' : isExit ? 'S' : '',
        ),
      );
    }
  }
  return doc(
    view.blueprint.from === 0 && view.blueprint.to === view.size - 1
      ? 'Plan du laboratoire'
      : `Plan : colonnes ${col(from)} à ${col(to)}`,
    'murs laser',
    grid,
    h(
      'p',
      { class: 'note-doc' },
      'D = départ. S = sortie. Un trait épais signale un mur laser invisible à l’écran. Passe entre les cases sans franchir ces traits.',
    ),
  );
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  /** @type {(keyof typeof ARROWS)[]} */
  const mine = view.controls?.dirs ?? [];
  mount(
    container,
    instructions(view),
    view.solved && h('p', { class: 'success' }, 'L’agent a traversé le laboratoire.'),
    view.blueprint && blueprint(view),
    view.traps &&
      doc(
        'Relevé des pièges',
        'capteurs',
        h('p', {}, `Cases piégées (invisibles à l’écran) : ${view.traps.map(coord).join(', ')}.`),
      ),
    view.controls &&
      h(
        'section',
        { class: 'ctrl' },
        h(
          'div',
          {
            class: 'dpad',
            style: view.controls.shared
              ? `grid-template-columns: repeat(${mine.includes('up') ? 1 : 2}, 1fr)`
              : undefined,
          },
          mine.map((dir) => {
            const { symbol, name, area } = ARROWS[dir];
            return h(
              'button',
              {
                type: 'button',
                class: 'chip pad',
                'aria-label': name,
                style: view.controls.shared ? undefined : `grid-area: ${area}`,
                onclick: () => send({ type: 'move', dir }),
              },
              symbol,
            );
          }),
        ),
      ),
  );
}

export default { render };
