// @ts-check
/**
 * Les pigments, version 3 (téléphone). Les pots gardent leurs nœuds pendant un maintien.
 */
import { doc, h, mount } from '../kit/dom.js';

/**
 * @typedef {import('./server.js').PhoneView} PhoneView
 * @typedef {import('./server.js').JarView} JarView
 * @typedef {import('./server.js').Piece} Piece
 * @typedef {(action: unknown) => void} Send
 */

const JAR_IMAGE = new URL('./assets/jar.webp', import.meta.url).href;
const HOLD_DELAY = 220;
const quantity = new Intl.NumberFormat('fr', { minimumFractionDigits: 1 });

/** @type {WeakMap<HTMLElement, ReturnType<typeof build>>} */
const phones = new WeakMap();

/**
 * @param {JarView} jar
 * @param {Send} send
 */
function jarTile(jar, send) {
  const { pigment, color } = jar;
  const amount = h('span', { class: 'pg-amount' });
  const button = /** @type {HTMLButtonElement} */ (
    h(
      'button',
      { type: 'button', class: 'pg-jar' },
      h('span', { class: 'pg-jar-label', lang: 'it' }, pigment),
      h('img', { src: JAR_IMAGE, alt: '', draggable: 'false' }),
      h('span', { class: 'pg-dot', style: `background-color:${color}`, 'aria-hidden': 'true' }),
      amount,
    )
  );

  /** @type {{ id: number, events: AbortController, observer: MutationObserver, timer: number, pouring: boolean } | null} */
  let press = null;

  /** @param {'tap' | 'cancel' | 'reset'} reason */
  function release(reason) {
    if (!press) return;
    const { timer, events, observer, pouring } = press;
    press = null;
    clearTimeout(timer);
    events.abort();
    observer.disconnect();
    button.classList.remove('pg-held');
    if (reason === 'reset') return;
    if (pouring) send({ type: 'pour', pigment, on: false });
    else if (reason === 'tap') send({ type: 'drop', pigment });
  }

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || press || button.disabled) return;
    const id = event.pointerId;
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    const observer = new MutationObserver(() => {
      // La coquille déplace le conteneur pendant un rendu. On vérifie après le déplacement.
      if (!button.isConnected) release('cancel');
    });
    const timer = window.setTimeout(() => {
      if (!press) return;
      press.pouring = true;
      send({ type: 'pour', pigment, on: true });
    }, HOLD_DELAY);
    press = { id, events, observer, timer, pouring: false };
    button.classList.add('pg-held');
    observer.observe(document.body, { childList: true, subtree: true });

    /** @param {PointerEvent} pointer */
    const isInside = ({ clientX, clientY }) => {
      const rect = button.getBoundingClientRect();
      return (
        clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom
      );
    };

    // Le relâchement est aussi écouté sur la fenêtre si la page a déplacé le pot entre-temps.
    window.addEventListener(
      'pointerup',
      (pointer) => {
        if (pointer.pointerId === id) release(isInside(pointer) ? 'tap' : 'cancel');
      },
      options,
    );
    window.addEventListener(
      'pointercancel',
      (pointer) => {
        if (pointer.pointerId === id) release('cancel');
      },
      options,
    );
    window.addEventListener(
      'pointermove',
      (pointer) => {
        if (pointer.pointerId === id && !isInside(pointer)) release('cancel');
      },
      options,
    );
    window.addEventListener('blur', () => release('cancel'), options);
    window.addEventListener('pagehide', () => release('cancel'), options);
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) release('cancel');
      },
      options,
    );
  });

  button.addEventListener('pointerleave', (event) => {
    if (press?.id === event.pointerId) release('cancel');
  });
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    // Le pointeur est déjà traité au relâchement. Ce clic sert au clavier et aux aides techniques.
    if (event.detail === 0) send({ type: 'drop', pigment });
  });

  return { button, amount, release };
}

/** @param {Exclude<Piece, { type: 'master' }>} piece */
function renderPaper(piece) {
  switch (piece.type) {
    case 'recipes':
      return doc(
        'Ricettario · carnet de recettes',
        'en italien',
        h(
          'dl',
          { class: 'pg-recipes', lang: 'it' },
          piece.entries.map(({ name, text }) => [h('dt', {}, name), h('dd', {}, text)]),
        ),
      );
    case 'lexicon':
      return doc(
        'Lexique de l’atelier',
        'italien → français',
        h(
          'table',
          {},
          h(
            'tbody',
            {},
            piece.entries.map(({ it, fr }) =>
              h('tr', {}, h('td', { lang: 'it' }, it), h('td', {}, fr)),
            ),
          ),
        ),
        piece.rule && h('p', { class: 'pg-rule' }, piece.rule),
      );
    case 'rule':
      return doc('Règle de l’orpiment', null, h('p', {}, piece.text));
  }
}

/** @param {Send} send */
function masterPanel(send) {
  const name = h('strong', { lang: 'it' });
  const target = h('span', { class: 'pg-swatch', 'aria-hidden': 'true' });
  const mix = h('span', { class: 'pg-swatch', 'aria-hidden': 'true' });
  const proximity = h('p', { class: 'pg-proximity', 'aria-live': 'polite' });
  const empty = /** @type {HTMLButtonElement} */ (
    h(
      'button',
      { type: 'button', class: 'btn', onclick: () => send({ type: 'empty' }) },
      'Vider le godet',
    )
  );
  const apply = /** @type {HTMLButtonElement} */ (
    h(
      'button',
      { type: 'button', class: 'btn danger', onclick: () => send({ type: 'apply' }) },
      'Appliquer',
    )
  );
  const root = h(
    'section',
    { class: 'ctrl pg-master' },
    h('p', { class: 'who' }, 'Maître d’atelier'),
    h('p', {}, 'Donnez au lecteur le nom de la couleur ', name, '.'),
    h('div', { class: 'pg-swatches' }, h('div', {}, target, 'Cible'), h('div', {}, mix, 'Godet')),
    proximity,
    h('div', { class: 'pg-actions' }, empty, apply),
  );
  return { root, name, target, mix, proximity, empty, apply };
}

/**
 * @param {HTMLElement} container
 * @param {PhoneView} view
 * @param {string} key
 * @param {Send} send
 */
function build(container, view, key, send) {
  /** @type {Send} */
  const dispatch = (action) => ui.send(action);
  const papers = view.pieces.filter((piece) => piece.type !== 'master').map(renderPaper);
  const master = view.pieces.some((piece) => piece.type === 'master')
    ? masterPanel(dispatch)
    : null;
  const tiles = view.jars.map((jar) => jarTile(jar, dispatch));
  const root = h(
    'div',
    { class: 'pg-module' },
    master?.root,
    h(
      'section',
      { class: 'ctrl' },
      h('p', { class: 'who' }, 'Vos pots'),
      h(
        'p',
        { class: 'note' },
        'Maintenez pour verser. Touchez brièvement pour ajouter une goutte.',
      ),
      h(
        'div',
        { class: 'pg-jars' },
        tiles.map(({ button }) => button),
      ),
    ),
    papers,
  );
  const ui = { key, send, root, master, tiles };
  mount(container, root);
  return ui;
}

/**
 * @param {HTMLElement} container
 * @param {PhoneView} view
 * @param {Send} send
 */
export function render(container, view, send) {
  const key = JSON.stringify([
    view.jars.map(({ pigment }) => pigment),
    view.pieces.map((piece) =>
      piece.type === 'lexicon' && piece.rule ? 'lexicon-rule' : piece.type,
    ),
  ]);
  let ui = phones.get(container);
  if (!ui || ui.key !== key || !container.contains(ui.root)) {
    ui?.tiles.forEach(({ release }) => release('reset'));
    ui = build(container, view, key, send);
    phones.set(container, ui);
  }
  ui.send = send;
  ui.tiles.forEach(({ button, amount, release }, index) => {
    const value = view.jars[index].amount;
    amount.textContent = `${quantity.format(value / 10)} ${value > 10 ? 'parts' : 'part'}`;
    button.disabled = view.solved;
    if (view.solved) release('reset');
  });

  const piece = view.pieces.find((piece) => piece.type === 'master');
  if (ui.master && piece) {
    const { name, target, mix, proximity, empty, apply } = ui.master;
    name.textContent = piece.name;
    target.style.backgroundColor = piece.target;
    mix.style.backgroundColor = piece.mix ?? '';
    mix.classList.toggle('pg-empty', piece.mix === null);
    const status = view.solved
      ? 'La fresque est achevée.'
      : piece.mix
        ? piece.proximity
        : 'Godet vide';
    if (proximity.textContent !== status) proximity.textContent = status;
    empty.disabled = view.solved;
    apply.disabled = view.solved;
  }
}

export default { render };
