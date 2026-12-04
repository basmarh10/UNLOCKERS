// @ts-check
/**
 * Énigme « Les drones » (rendu téléphone, Alan). Contrat : `render(container, view, send)`.
 * Coordonnées partagées avec l'écran : colonnes A, B, C… et lignes 1, 2, 3…
 */
import { doc, h, mount } from '../kit/dom.js';

const col = (/** @type {number} */ x) => String.fromCharCode(65 + x);
const coord = (/** @type {{ x: number, y: number }} */ c) => `${col(c.x)}${c.y + 1}`;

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
      'D = départ · S = sortie · trait épais = mur invisible à l’écran',
    ),
  );
}

/**
 * @param {HTMLElement} container
 * @param {any} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const mine = view.controls?.dirs ?? [];
  // Une flèche qui n'est pas à moi reste visible mais grisée : on voit ce que fait l'autre pilote.
  const arrow = (/** @type {string} */ dir, /** @type {string} */ label) =>
    h(
      'button',
      {
        type: 'button',
        class: 'chip pad',
        disabled: !mine.includes(dir),
        onclick: () => send({ type: 'move', dir }),
      },
      label,
    );
  mount(
    container,
    view.solved && h('p', { class: 'success' }, 'L’agent a traversé le laboratoire.'),
    view.blueprint && blueprint(view),
    view.traps &&
      doc(
        'Relevé des pièges',
        'capteurs',
        h('p', {}, `Cases piégées (invisibles à l’écran) : ${view.traps.map(coord).join(', ')}.`),
      ),
    view.controls
      ? h(
          'section',
          { class: 'ctrl' },
          h(
            'p',
            { class: 'who' },
            !view.controls.shared
              ? 'Vous pilotez l’agent'
              : mine.includes('up')
                ? 'Vous pilotez : haut et bas'
                : 'Vous pilotez : gauche et droite',
          ),
          view.controls.shared &&
            h(
              'p',
              { class: 'note' },
              'Un coéquipier tient les deux autres directions : annoncez chaque pas.',
            ),
          h(
            'div',
            { class: 'dpad' },
            h('span', {}),
            arrow('up', '▲'),
            h('span', {}),
            arrow('left', '◀'),
            h('span', {}),
            arrow('right', '▶'),
            h('span', {}),
            arrow('down', '▼'),
            h('span', {}),
          ),
          h('p', { class: 'note' }, 'Les murs sont invisibles : écoutez celui qui a le plan.'),
        )
      : h('p', { class: 'note' }, `C’est ${view.pilot} qui pilote l’agent : guidez-le.`),
  );
}

export default { render };
