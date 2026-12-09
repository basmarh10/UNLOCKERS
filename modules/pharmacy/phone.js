// @ts-check
/**
 * Énigme « La pharmacie » (rendu téléphone, Alan).
 * Le téléphone garde la loupe, les flacons suspects et la sélection du préparateur.
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

/**
 * @typedef {import('./server.js').CapColor} CapColor
 * @typedef {import('./server.js').Engraving} Engraving
 * @typedef {import('./server.js').Reading} Reading
 * @typedef {import('./server.js').Segment} Segment
 * @typedef {{ index: number, color: CapColor, engravings: Engraving[] }} Bottle
 * @typedef {{ type: 'letter', segments: Segment[] }
 * | { type: 'lexicon', entries: { zh: string, fr: string }[] }
 * | { type: 'loupe', bottles: Bottle[] }
 * | { type: 'dosage', entries: { drug: string, doses: number[] }[], chart: Reading[] | null }} Piece
 * @typedef {{ canAct: boolean, controller: string, solved: boolean, pieces: Piece[] }} PhoneView
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ lens: { bottle: number, point: Point } | null, suspects: Set<number>, bottle: number | null, doses: number }} Notes
 */

const DOSES = [1, 2, 3, 4];
const LABELS = ['moins de 39', '39 à 39,9', '40 et plus'];
const LETTER_HINT = 'Certaines lettres sont plus appuyées : lis-les dans l’ordre.';
const LETTER_WARNING = 'Repère dans la lettre le signe qui trahit les flacons contaminés.';
const LEXICON_STEPS = [
  'Trouve le nom français dans la pharmacopée.',
  'Repère les deux flacons qui portent cette étiquette chinoise sur l’écran commun.',
];
const LOUPE_STEPS = [
  'Pose le doigt sur chaque flacon indiqué et fais glisser la loupe sur son étiquette.',
  'Marque comme suspect le flacon qui porte le signe décrit dans la lettre.',
  'Sélectionne le flacon sain et la dose annoncée, puis appuie sur Administrer.',
];

/** @param {PhoneView} view */
function instructions({ pieces, controller }) {
  const dosage = pieces.find((piece) => piece.type === 'dosage');
  const preparer = `préparateur (${controller})`;
  const doseSteps = [
    dosage?.chart
      ? 'Lis la température la plus haute sur la courbe sous ta table de posologie.'
      : 'Lis la température la plus haute sur la courbe à droite de l’armoire, sur l’écran commun.',
    'Croise la ligne du médicament et la colonne de cette température pour lire la dose.',
  ];
  switch (
    pieces
      .map(({ type }) => type)
      .sort()
      .join('+')
  ) {
    case 'letter':
      return roleCard({
        role: 'Lettre',
        goal: 'Déchiffre le nom du médicament prescrit.',
        steps: [LETTER_HINT, LETTER_WARNING],
        talk: `Donne le nom à la pharmacopée et à la posologie. Indique au ${preparer} quel signe chercher.`,
      });
    case 'lexicon':
      return roleCard({
        role: 'Pharmacopée',
        goal: 'Identifie les deux flacons du médicament prescrit.',
        steps: LEXICON_STEPS,
        talk: `Demande le nom du médicament à la personne qui lit la lettre. Donne les deux numéros au ${preparer}.`,
      });
    case 'loupe':
      return roleCard({
        role: 'Loupe et administration',
        goal: 'Écarte le flacon contaminé et administre le remède.',
        steps: LOUPE_STEPS,
        talk: 'Demande les deux numéros à la pharmacopée, le signe à la personne qui lit la lettre et la dose à la posologie.',
      });
    case 'dosage':
      return roleCard({
        role: 'Posologie',
        goal: 'Détermine la dose à administrer.',
        steps: doseSteps,
        talk: `Demande le nom du médicament à la personne qui lit la lettre. Annonce la dose au ${preparer}.`,
      });
    case 'letter+loupe':
      return roleCard({
        role: 'Lettre, loupe et administration',
        goal: 'Identifie le médicament, puis administre le contenu du flacon sain.',
        steps: [LETTER_HINT, ...LOUPE_STEPS],
        talk: 'Donne le nom du médicament à la personne qui a la pharmacopée et la posologie. Demande-lui les deux numéros de flacon et la dose.',
      });
    case 'dosage+letter':
      return roleCard({
        role: 'Lettre et posologie',
        goal: 'Identifie le médicament prescrit et détermine sa dose.',
        steps: [LETTER_HINT, LETTER_WARNING, ...doseSteps],
        talk: `Donne le nom à la pharmacopée. Indique au ${preparer} quel signe chercher et quelle dose administrer.`,
      });
    case 'dosage+lexicon':
      return roleCard({
        role: 'Pharmacopée et posologie',
        goal: 'Identifie les deux flacons du médicament prescrit et détermine sa dose.',
        steps: [...LEXICON_STEPS, ...doseSteps],
        talk: `Demande le nom du médicament au ${preparer} qui lit la lettre. Donne-lui les deux numéros et la dose.`,
      });
  }
  return null;
}

/** Les positions restent valables à un autre format d'écran grâce aux fractions. */
/** @type {Map<string, Notes>} */
const notebooks = new Map();

const ENGRAVINGS = {
  compass: 'M8 3.4a4.6 4.6 0 1 1 0 9.2a4.6 4.6 0 1 1 0-9.2 M8 1v3 M8 12v3 M1 8h3 M12 8h3',
  needle:
    'M8 3.4a4.6 4.6 0 1 1 0 9.2a4.6 4.6 0 1 1 0-9.2 M8 1v3 M8 12v3 M1 8h3 M12 8h3 M10 5 9 9 6 11 7 7Z',
  cross: 'M6 2h4v4h4v4h-4v4H6v-4H2V6h4Z',
  star: 'm8 1 2 4.5 5 .4-3.8 3.3 1.2 4.8L8 11.4 3.6 14l1.2-4.8L1 5.9l5-.4Z',
};

/**
 * @template {keyof SVGElementTagNameMap} T
 * @param {T} tag
 * @param {Record<string, string | number>} attrs
 * @param {...SVGElement} children
 * @returns {SVGElementTagNameMap[T]}
 */
function svg(tag, attrs, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  element.append(...children);
  return element;
}

/** @param {Reading[]} readings */
function chartPaper(readings) {
  const y = (/** @type {number} */ value) => 126 - (value - 37) * 28;
  const points = readings.map(({ temperature }, i) => ({ x: 34 + i * 48, y: y(temperature) }));
  const text = readings
    .map(({ hour, temperature }) => `${hour} h, ${temperature.toFixed(1).replace('.', ',')} °C`)
    .join('. ');
  const graph = svg('svg', {
    class: 'ph-chart',
    viewBox: '0 0 300 150',
    role: 'img',
    'aria-label': `Courbe de fièvre. ${text}.`,
  });
  for (const degree of [37, 38, 39, 40, 41]) {
    const text = svg('text', { x: 24, y: y(degree) + 4, 'text-anchor': 'end' });
    text.textContent = String(degree);
    graph.append(svg('path', { class: 'ph-chart-grid', d: `M29 ${y(degree)}H285` }), text);
  }
  graph.append(
    svg('path', { class: 'ph-chart-axis', d: 'M29 14V126H285' }),
    svg('polyline', {
      class: 'ph-chart-line',
      points: points.map((p) => `${p.x},${p.y}`).join(' '),
    }),
  );
  readings.forEach(({ hour, temperature }, i) => {
    const point = points[i];
    const timeLabel = svg('text', { x: point.x, y: 143, 'text-anchor': 'middle' });
    timeLabel.textContent = `${hour} h`;
    const valueLabel = svg('text', { x: point.x, y: point.y - 6, 'text-anchor': 'middle' });
    valueLabel.textContent = temperature.toFixed(1).replace('.', ',');
    graph.append(
      svg('circle', { class: 'ph-chart-point', cx: point.x, cy: point.y, r: 3 }),
      timeLabel,
      valueLabel,
    );
  });
  return doc('Courbe de fièvre', 'Chambre 12 · °C', graph);
}

/** @param {Bottle} bottle */
function bottleImage({ color, engravings }) {
  return h(
    'div',
    { class: 'ph-bottle-image', 'aria-hidden': 'true' },
    h('img', {
      src: new URL(`./assets/bottle-${color}.webp`, import.meta.url).href,
      alt: '',
      draggable: 'false',
    }),
    h(
      'div',
      { class: 'ph-bottle-label' },
      engravings.map(({ type, x, y }) =>
        svg(
          'svg',
          {
            class: 'ph-engraving',
            viewBox: '0 0 16 16',
            style: `left:${x * 100}%;top:${y * 100}%`,
          },
          svg('path', { d: ENGRAVINGS[type] }),
        ),
      ),
    ),
  );
}

/**
 * @param {Bottle[]} bottles
 * @param {Notes} notes
 */
function loupePaper(bottles, notes) {
  let visibleLens = /** @type {HTMLElement | null} */ (null);
  const cards = bottles.map((bottle) => {
    const { index } = bottle;
    const lens = h(
      'div',
      { class: 'ph-lens', hidden: true, 'aria-hidden': 'true' },
      h('div', { class: 'ph-lens-view' }, bottleImage(bottle)),
      h('span', { class: 'ph-lens-rim' }),
    );

    /** @param {Point} point */
    function showLens({ x, y }) {
      if (visibleLens && visibleLens !== lens) visibleLens.hidden = true;
      visibleLens = lens;
      lens.style.setProperty('--ph-lens-x', `${x * 100}%`);
      lens.style.setProperty('--ph-lens-y', `${y * 100}%`);
      lens.hidden = false;
    }

    if (notes.lens?.bottle === index) showLens(notes.lens.point);

    /** @param {PointerEvent} event */
    function moveLens(event) {
      const { left, top, width, height } = face.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - left) / width));
      const y = Math.max(0, Math.min(1, (event.clientY - top) / height));
      notes.lens = { bottle: index, point: { x, y } };
      showLens(notes.lens.point);
    }

    const face = h(
      'div',
      {
        class: 'ph-bottle-face',
        onpointerdown: (/** @type {PointerEvent} */ event) => {
          if (!event.isPrimary || event.button !== 0) return;
          face.setPointerCapture(event.pointerId);
          moveLens(event);
        },
        onpointermove: (/** @type {PointerEvent} */ event) => {
          if (face.hasPointerCapture(event.pointerId)) moveLens(event);
        },
      },
      bottleImage(bottle),
      lens,
    );
    const suspect = h(
      'button',
      {
        type: 'button',
        class: 'ph-suspect chip',
        'aria-label': `Flacon ${index} suspect`,
        'aria-pressed': String(notes.suspects.has(index)),
        onclick: () => {
          if (notes.suspects.has(index)) notes.suspects.delete(index);
          else notes.suspects.add(index);
          suspect.setAttribute('aria-pressed', String(notes.suspects.has(index)));
        },
      },
      'Suspect',
    );
    return h('div', { class: 'ph-card' }, h('p', {}, `Flacon ${index}`), face, suspect);
  });

  return doc('Inspection des flacons', 'Loupe ×3', h('div', { class: 'ph-bottles' }, cards));
}

/** @param {Piece} piece */
function renderPaper(piece) {
  switch (piece.type) {
    case 'letter':
      return doc(
        'Lettre de Sœur Marie-Clémence',
        'Hôpital de la Concession',
        h(
          'p',
          {
            class: 'ph-letter',
            style: 'font:400 1.05rem/1.6 Georgia, serif;color:#594432;white-space:pre-line',
          },
          piece.segments.map(({ text, mark }) =>
            mark
              ? h(
                  'strong',
                  {
                    class: 'ph-ink',
                    style: 'font-weight:900;color:#160c06;text-shadow:0.35px 0 currentColor',
                  },
                  text,
                )
              : text,
          ),
        ),
      );
    case 'lexicon':
      return doc(
        'Pharmacopée',
        'chinois → français',
        h(
          'table',
          {},
          h(
            'tbody',
            {},
            piece.entries.map(({ zh, fr }) =>
              h('tr', {}, h('td', { class: 'han big', lang: 'zh' }, zh), h('td', {}, fr)),
            ),
          ),
        ),
      );
    case 'dosage':
      return [
        doc(
          'Posologie',
          'Fièvre maximale · °C',
          h(
            'table',
            { class: 'ph-dosage' },
            h(
              'thead',
              {},
              h(
                'tr',
                {},
                h('th', { scope: 'col' }, 'Médicament'),
                LABELS.map((label) => h('th', { scope: 'col' }, label)),
              ),
            ),
            h(
              'tbody',
              {},
              piece.entries.map(({ drug, doses }) =>
                h(
                  'tr',
                  {},
                  h('th', { scope: 'row' }, drug),
                  doses.map((dose) => h('td', {}, dose)),
                ),
              ),
            ),
          ),
        ),
        piece.chart && chartPaper(piece.chart),
      ];
  }
}

/**
 * @param {string} label
 * @param {number[]} values
 * @param {(n: number) => string} text
 * @param {number | null} selected
 * @param {(n: number) => void} select
 */
function choices(label, values, text, selected, select) {
  const buttons = values.map((value) =>
    h(
      'button',
      {
        type: 'button',
        class: 'chip',
        'aria-pressed': String(value === selected),
        onclick: () => {
          select(value);
          buttons.forEach((button, i) =>
            button.setAttribute('aria-pressed', String(values[i] === value)),
          );
        },
      },
      text(value),
    ),
  );
  return h('div', { class: 'grid4', role: 'group', 'aria-label': label }, buttons);
}

/**
 * @param {Bottle[]} bottles
 * @param {Notes} notes
 * @param {(action: unknown) => void} send
 */
function controls(bottles, notes, send) {
  const administer = h(
    'button',
    {
      type: 'button',
      class: 'btn danger',
      disabled: notes.bottle === null,
      onclick: () => send({ type: 'administer', bottle: notes.bottle, doses: notes.doses }),
    },
    'Administrer',
  );
  return h(
    'section',
    { class: 'ctrl', 'aria-label': 'Contrôles du préparateur' },
    h('p', { class: 'who' }, 'Administration'),
    choices(
      'Flacon',
      bottles.map(({ index }) => index),
      (n) => `Flacon ${n}`,
      notes.bottle,
      (n) => {
        notes.bottle = n;
        administer.removeAttribute('disabled');
      },
    ),
    choices(
      'Dose',
      DOSES,
      (n) => `${n} dose${n === 1 ? '' : 's'}`,
      notes.doses,
      (n) => {
        notes.doses = n;
      },
    ),
    administer,
  );
}

/**
 * @param {HTMLElement} container
 * @param {PhoneView} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const card = instructions(view);
  const papers = view.pieces.map(renderPaper);
  const inspection = view.pieces.find((piece) => piece.type === 'loupe');
  if (!view.canAct || !inspection) {
    mount(container, card, papers);
    return;
  }

  const { bottles } = inspection;
  const key = JSON.stringify(bottles);
  let notes = notebooks.get(key);
  if (!notes) {
    notes = { lens: null, suspects: new Set(), bottle: null, doses: 1 };
    notebooks.set(key, notes);
  }
  mount(
    container,
    card,
    papers,
    loupePaper(bottles, notes),
    view.solved
      ? h('p', { class: 'success' }, 'Le patient de la chambre 12 respire mieux.')
      : controls(bottles, notes, send),
  );
}

export default { render };
