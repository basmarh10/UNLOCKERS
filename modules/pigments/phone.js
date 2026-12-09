// @ts-check
/**
 * Les pigments, version 3 (téléphone).
 */
import { doc, h, mount } from '../kit/dom.js';
import { roleCard } from '../kit/role.js';

/**
 * @typedef {import('./server.js').PhoneView} PhoneView
 * @typedef {import('./server.js').JarView} JarView
 * @typedef {import('./server.js').Piece} Piece
 * @typedef {(action: unknown) => void} Send
 */

const JAR_IMAGE = new URL('./assets/jar.webp', import.meta.url).href;

/** @param {number} amount */
const parts = (amount) => `${amount} ${amount > 1 ? 'parts' : 'part'}`;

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
      {
        type: 'button',
        class: 'pg-jar',
        onclick: () => send({ type: 'drop', pigment }),
      },
      h('span', { class: 'pg-jar-label', lang: 'it' }, pigment),
      h('img', { src: JAR_IMAGE, alt: '', draggable: 'false' }),
      h('span', { class: 'pg-dot', style: `background-color:${color}`, 'aria-hidden': 'true' }),
      amount,
    )
  );

  return { button, amount };
}

/** @param {Piece[]} pieces */
function apprenticeCard(pieces) {
  const pour = 'Verse depuis tes pots quand le maître te le demande.';
  if (pieces.some((piece) => piece.type === 'recipes')) {
    return roleCard({
      role: 'Lecteur du carnet',
      goal: 'Retrouve la recette de la couleur annoncée.',
      steps: [
        'Repère la couleur dans ton carnet.',
        'Lis les quantités et les couleurs à voix haute.',
        pour,
      ],
      talk: 'Demande au maître le nom italien de la couleur.',
    });
  }
  const lexicon = pieces.find((piece) => piece.type === 'lexicon');
  if (lexicon) {
    return roleCard({
      role: lexicon.rule ? 'Traducteur et gardien du jaune' : 'Traducteur',
      goal: lexicon.rule
        ? 'Traduis la recette et aide le maître à choisir le bon jaune.'
        : 'Traduis la recette pour que le maître sache quels pots utiliser.',
      steps: [
        'Traduis les nombres et les couleurs avec ton lexique, puis annonce-les au maître.',
        ...(lexicon.rule
          ? ['Si tu entends « giallo », vérifie la règle et annonce le nom du pot jaune.']
          : []),
        pour,
      ],
      talk: 'Demande au lecteur de te lire la recette.',
    });
  }
  return roleCard({
    role: 'Gardien du jaune',
    goal: 'Guide le choix du jaune et verse le pigment de ton pot.',
    steps: [
      'Écoute la recette pour repérer « giallo » et « bianco ».',
      'Si la recette demande du jaune, lis ta règle et annonce le nom du pot.',
      pour,
    ],
    talk: 'Demande au lecteur si la recette contient « giallo » et « bianco ».',
  });
}

/** @param {Piece[]} pieces */
function playerCard(pieces) {
  if (!pieces.some((piece) => piece.type === 'master')) return apprenticeCard(pieces);
  const translates = pieces.some((piece) => piece.type === 'lexicon');
  return roleCard({
    role: translates ? 'Maître d’atelier, traducteur et gardien du jaune' : 'Maître d’atelier',
    goal: 'Fais préparer la couleur de la fresque et applique-la.',
    steps: [
      'Annonce le nom de la couleur au lecteur.',
      translates
        ? 'Traduis la recette avec ton lexique et vérifie la règle si tu entends « giallo ».'
        : 'Écoute la traduction et fais vérifier le choix du jaune si la recette en demande.',
      'Dis à chacun quel pot verser et combien de parts, puis verse les tiennes si besoin.',
      'Vérifie les parts dans le godet et applique.',
    ],
    talk: translates
      ? 'Demande au lecteur de te lire la recette et dis-lui combien de parts verser.'
      : 'Demande la recette au lecteur, les quantités au traducteur et le bon pot au gardien du jaune.',
  });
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
  const teammates = h('ul');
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
    h('p', {}, 'Couleur à annoncer : ', name),
    h('div', { class: 'pg-swatches' }, h('div', {}, target, 'Cible'), h('div', {}, mix, 'Godet')),
    h('p', { class: 'who' }, 'Pots de tes coéquipiers'),
    teammates,
    h('div', { class: 'pg-actions' }, empty, apply),
  );
  return { root, name, target, mix, teammates, empty, apply };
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
  const feedback = h('p', { class: 'pg-proximity', 'aria-live': 'polite' });
  const contents = h('ul');
  const emptyBowl = h('p', {}, 'Godet vide');
  const root = h(
    'div',
    { class: 'pg-module' },
    playerCard(view.pieces),
    master?.root,
    h(
      'section',
      { class: 'ctrl' },
      h('p', { class: 'who' }, 'Tes pots'),
      h('p', { class: 'note' }, 'Un appui verse 1 part.'),
      h(
        'div',
        { class: 'pg-jars' },
        tiles.map(({ button }) => button),
      ),
    ),
    feedback,
    papers,
    h('section', { class: 'ctrl' }, h('p', { class: 'who' }, 'Dans le godet'), emptyBowl, contents),
  );
  const ui = { key, send, root, master, tiles, feedback, contents, emptyBowl };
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
    ui = build(container, view, key, send);
    phones.set(container, ui);
  }
  ui.send = send;
  ui.tiles.forEach(({ button, amount }, index) => {
    amount.textContent = parts(view.jars[index].amount);
    button.disabled = view.solved;
  });
  const status = view.solved ? 'La fresque est achevée.' : (view.feedback ?? '');
  if (ui.feedback.textContent !== status) ui.feedback.textContent = status;
  ui.emptyBowl.hidden = view.contents.length > 0;
  ui.contents.hidden = view.contents.length === 0;
  ui.contents.replaceChildren(
    ...view.contents.map(({ pigment, amount }) =>
      h('li', {}, h('span', { lang: 'it' }, pigment), ` : ${parts(amount)}`),
    ),
  );

  const piece = view.pieces.find((piece) => piece.type === 'master');
  if (ui.master && piece) {
    const { name, target, mix, teammates, empty, apply } = ui.master;
    name.textContent = piece.name;
    target.style.backgroundColor = piece.target;
    mix.style.backgroundColor = view.mix ?? '';
    mix.classList.toggle('pg-empty', view.mix === null);
    teammates.replaceChildren(
      ...piece.teammates.map(({ slot, pigments }) =>
        h('li', {}, `${slot} : `, h('span', { lang: 'it' }, pigments.join(', '))),
      ),
    );
    empty.disabled = view.solved;
    apply.disabled = view.solved;
  }
}

export default { render };
