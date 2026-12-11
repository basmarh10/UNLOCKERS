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
const STYLE_ID = 'pharmacy-phone-style';

/* Interface du préparateur pour un téléphone en portrait (~380 px) : flacons dessinés,
   gros boutons, état visible (flacon, dose, suspects) et retour visuel à chaque appui. */
const CSS = `
.ph-tap{-webkit-tap-highlight-color:transparent;touch-action:manipulation;cursor:pointer;font:inherit;
  transition:transform .08s ease,background-color .15s,border-color .15s,box-shadow .15s}
.ph-tap:active:not(:disabled){transform:scale(.94)}
.ph-tap.is-hit{box-shadow:0 0 0 3px var(--jade)}
.ph-panel{border:1px solid color-mix(in srgb,var(--brass) 50%,transparent);border-radius:14px;padding:12px;display:grid;gap:12px;
  background:linear-gradient(180deg,var(--panel-2),var(--ink))}
.ph-step{display:grid;gap:8px}
.ph-step-h{margin:0;display:flex;align-items:center;gap:8px;font:600 .74rem/1.2 var(--f-body,sans-serif);
  letter-spacing:.14em;text-transform:uppercase;color:var(--brass)}
.ph-step-h b{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--brass);
  color:#1a140a;font-size:.78rem;letter-spacing:0}
.ph-vials{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ph-vial{position:relative;display:grid;justify-items:center;gap:2px;padding:6px 2px 4px;min-height:96px;border-radius:12px;
  border:1px solid var(--line);background:var(--panel);color:var(--fg,#e4ddcc)}
.ph-vial img{width:32px;height:66px;object-fit:contain;pointer-events:none}
.ph-vial span{font:700 .95rem var(--f-doc,monospace)}
.ph-vial[aria-pressed='true']{border-color:var(--brass);background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--brass) 32%,transparent),var(--panel) 75%);
  box-shadow:0 0 0 2px color-mix(in srgb,var(--brass) 45%,transparent)}
.ph-vial .ph-flag{position:absolute;top:4px;right:4px;display:none;width:18px;height:18px;border-radius:50%;background:var(--lacquer);
  color:#fff;font:700 .7rem/18px var(--f-body,sans-serif);text-align:center}
.ph-vial.is-suspect .ph-flag{display:block}
.ph-vial.is-suspect img{opacity:.45;filter:grayscale(.6)}
.ph-doses{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ph-dose{display:grid;justify-items:center;gap:4px;min-height:64px;padding:8px 2px;border-radius:12px;
  border:1px solid var(--line);background:var(--panel);color:var(--fg,#e4ddcc)}
.ph-dose i{display:flex;gap:3px;height:12px}
.ph-pill{display:block;width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#d8cfbd 60%,#a99f8a);}
.ph-dose span{font-size:.82rem}
.ph-dose[aria-pressed='true']{border-color:var(--brass);background:color-mix(in srgb,var(--brass) 18%,var(--ink));color:var(--brass)}
.ph-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:60px;padding:10px 14px;border-radius:12px;
  font:700 1.05rem var(--f-body,sans-serif);color:#fff3ea;border:1px solid #d2584a;
  background:linear-gradient(180deg,#c8473a,#922a20);box-shadow:0 4px 0 #561510}
.ph-go:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 #561510}
.ph-go:disabled{opacity:.45;cursor:not-allowed}
.ph-go svg{width:26px;height:26px;flex:none}
.ph-hint{margin:0;font-size:.84rem;color:var(--muted,#8f9c94)}
.ph-suspect{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px}
.ph-suspect svg{width:16px;height:16px}
.ph-suspect[aria-pressed='true']{border-color:var(--lacquer);background:color-mix(in srgb,var(--lacquer) 35%,var(--ink));color:#ffd9cf}
.ph-card:has(.ph-suspect[aria-pressed='true']){background:#d9b8a4;border-color:var(--lacquer)}
.ph-saved{display:grid;justify-items:center;gap:8px;padding:18px 12px;border-radius:14px;text-align:center;
  background:radial-gradient(circle at 50% 0,color-mix(in srgb,var(--jade) 35%,transparent),var(--panel) 70%);border:1px solid var(--jade);color:var(--paper,#e8dcc0)}
.ph-saved svg{width:52px;height:52px}
.ph-saved p{margin:0;font:400 1.15rem var(--f-display,serif)}
@media (prefers-reduced-motion: reduce){.ph-tap{transition:none}}
`;

function injectStyle() {
  const document = globalThis.document;
  if (!document || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

/**
 * Petit dessin SVG statique (balisage écrit ici, aucune donnée injectée).
 * @param {string} viewBox
 * @param {string} markup
 */
function art(viewBox, markup) {
  const el = globalThis.document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = markup;
  return el;
}

/**
 * Flacon du bouton de choix : la même image que sur l'écran commun et sous la loupe.
 * @param {CapColor} color
 */
const vialImage = (color) =>
  h('img', {
    src: new URL(`./assets/bottle-${color}.webp`, import.meta.url).href,
    alt: '',
    draggable: 'false',
  });

/** Seringue (bouton Administrer). */
const SYRINGE =
  '<path d="M4 20 9 15M7 22l-5-5M9 15l8-8 3 3-8 8ZM17 7l3-3M18 3l3 3M12 12l2 2M14 10l2 2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
/** Signe d'alerte (flacon suspect). */
const WARN =
  '<path d="M8 1.5 15 14H1Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="12" r=".9" fill="currentColor"/>';

/** Bref anneau vert et vibration : le joueur sait que son appui a été pris en compte. */
const tapFeedback = (/** @type {Event} */ event) => {
  const el = /** @type {HTMLElement} */ (event.currentTarget);
  el.classList.add('is-hit');
  setTimeout(() => el.classList.remove('is-hit'), 250);
  globalThis.navigator?.vibrate?.(10);
};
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
 * @param {(index: number) => void} [onSuspect]  prévient les contrôles (flacon barré)
 */
function loupePaper(bottles, notes, onSuspect) {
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
        class: 'ph-suspect chip ph-tap',
        'aria-label': `Flacon ${index} suspect`,
        'aria-pressed': String(notes.suspects.has(index)),
        onclick: (/** @type {Event} */ event) => {
          tapFeedback(event);
          if (notes.suspects.has(index)) notes.suspects.delete(index);
          else notes.suspects.add(index);
          suspect.setAttribute('aria-pressed', String(notes.suspects.has(index)));
          onSuspect?.(index);
        },
      },
      art('0 0 16 16', WARN),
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
 * Titre d'une étape de l'administration (pastille numérotée).
 * @param {number} n
 * @param {string} text
 */
const stepTitle = (n, text) => h('p', { class: 'ph-step-h' }, h('b', {}, n), text);

/**
 * Contrôles du préparateur : choisir un flacon dessiné, une dose, puis administrer.
 * Renvoie aussi `markSuspect` pour que la loupe barre le flacon correspondant.
 * @param {Bottle[]} bottles
 * @param {Notes} notes
 * @param {(action: unknown) => void} send
 */
function controls(bottles, notes, send) {
  const summary = () =>
    notes.bottle === null
      ? 'Choisis un flacon'
      : `Administrer ${notes.doses} dose${notes.doses === 1 ? '' : 's'} du n° ${notes.bottle}`;
  const label = h('span', {}, summary());
  const administer = h(
    'button',
    {
      type: 'button',
      class: 'ph-go ph-tap',
      disabled: notes.bottle === null,
      onclick: (/** @type {Event} */ event) => {
        tapFeedback(event);
        send({ type: 'administer', bottle: notes.bottle, doses: notes.doses });
      },
    },
    art('0 0 24 24', SYRINGE),
    label,
  );
  const refresh = () => {
    label.textContent = summary();
    if (notes.bottle !== null) administer.removeAttribute('disabled');
  };

  /** @type {Map<number, HTMLElement>} */
  const vials = new Map();
  for (const { index, color } of bottles) {
    const vial = h(
      'button',
      {
        type: 'button',
        class: `ph-vial ph-tap${notes.suspects.has(index) ? ' is-suspect' : ''}`,
        'aria-pressed': String(notes.bottle === index),
        'aria-label': `Flacon ${index}`,
        onclick: (/** @type {Event} */ event) => {
          tapFeedback(event);
          notes.bottle = index;
          vials.forEach((other, i) => other.setAttribute('aria-pressed', String(i === index)));
          refresh();
        },
      },
      h('em', { class: 'ph-flag', 'aria-hidden': 'true' }, '!'),
      vialImage(color),
      h('span', {}, index),
    );
    vials.set(index, vial);
  }

  const doses = DOSES.map((n) =>
    h(
      'button',
      {
        type: 'button',
        class: 'ph-dose ph-tap',
        'aria-pressed': String(notes.doses === n),
        onclick: (/** @type {Event} */ event) => {
          tapFeedback(event);
          notes.doses = n;
          doses.forEach((button, i) => button.setAttribute('aria-pressed', String(DOSES[i] === n)));
          refresh();
        },
      },
      h(
        'i',
        { 'aria-hidden': 'true' },
        Array.from({ length: n }, () => h('span', { class: 'ph-pill' })),
      ),
      h('span', {}, `${n} dose${n === 1 ? '' : 's'}`),
    ),
  );

  const panel = h(
    'section',
    { class: 'ph-panel', 'aria-label': 'Contrôles du préparateur' },
    h(
      'div',
      { class: 'ph-step' },
      stepTitle(1, 'Flacon sain'),
      h('div', { class: 'ph-vials', role: 'group', 'aria-label': 'Flacon' }, [...vials.values()]),
      h('p', { class: 'ph-hint' }, 'Un « ! » rouge marque les flacons que tu as jugés suspects.'),
    ),
    h(
      'div',
      { class: 'ph-step' },
      stepTitle(2, 'Dose'),
      h('div', { class: 'ph-doses', role: 'group', 'aria-label': 'Dose' }, doses),
    ),
    h('div', { class: 'ph-step' }, stepTitle(3, 'Administration'), administer),
  );
  /** @param {number} index */
  const markSuspect = (index) =>
    vials.get(index)?.classList.toggle('is-suspect', notes.suspects.has(index));
  return { panel, markSuspect };
}

/**
 * @param {HTMLElement} container
 * @param {PhoneView} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  injectStyle();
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
  if (view.solved) {
    mount(
      container,
      card,
      papers,
      h(
        'div',
        { class: 'ph-saved' },
        art('0 0 24 24', SYRINGE),
        h('p', {}, 'Le patient de la chambre 12 respire mieux.'),
      ),
    );
    return;
  }
  const { panel, markSuspect } = controls(bottles, notes, send);
  mount(container, card, papers, loupePaper(bottles, notes, markSuspect), panel);
}

export default { render };
