// @ts-check
/**
 * Module 3 · Le télégramme (rendu sur le téléphone, DOM sans framework).
 * Fiche : docs/modules/telegram.md.
 *
 * Contrat (docs/PLAN.md) : `render(container, view, send)`, où `view` est le résultat de
 * `viewFor(state, slot, slots)` et `send(action)` envoie `module:action` au serveur.
 * Le téléphone n'a que ses pièces : il ne connaît jamais la solution.
 *
 * @typedef {{ code: string, char: string, meaning: string }} CodebookEntry
 * @typedef {object} TelegramPhoneView
 * @property {Array<'codebook' | 'key' | 'method' | 'controls'>} pieces
 * @property {CodebookEntry[]} [codebook]
 * @property {string} [key]
 * @property {string} [method]
 * @property {{ choices: { char: string, meaning: string }[], composed: string[] }} [controls]
 */

/**
 * Raccourci pour créer un élément.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {Array<Node | string>} [children]
 */
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/** @param {CodebookEntry[]} codebook */
function codebookSection(codebook) {
  const rows = codebook.map((e) =>
    el('tr', {}, [
      el('td', { class: 'tg-code' }, [e.code]),
      el('td', { class: 'tg-char', lang: 'zh' }, [e.char]),
      el('td', {}, [e.meaning]),
    ]),
  );
  return el('section', { class: 'tg-piece' }, [
    el('h3', {}, ['Code télégraphique (extrait)']),
    el('table', { class: 'tg-codebook' }, [el('tbody', {}, rows)]),
  ]);
}

/**
 * @param {NonNullable<TelegramPhoneView['controls']>} controls
 * @param {(action: unknown) => void} send
 */
function controlsSection(controls, send) {
  const display = [0, 1, 2, 3].map((i) => controls.composed[i] ?? '_').join(' ');
  const full = controls.composed.length >= 4;
  const keys = controls.choices.map(({ char, meaning }) => {
    const button = el('button', { type: 'button', class: 'tg-key', lang: 'zh' }, [
      char,
      el('small', {}, [meaning]),
    ]);
    button.toggleAttribute('disabled', full);
    button.addEventListener('click', () => send({ type: 'press', char }));
    return button;
  });
  const erase = el('button', { type: 'button' }, ['⌫ Effacer']);
  erase.addEventListener('click', () => send({ type: 'erase' }));
  const sendButton = el('button', { type: 'button', class: 'tg-send' }, ['Envoyer le message']);
  sendButton.toggleAttribute('disabled', !full);
  sendButton.addEventListener('click', () => send({ type: 'send' }));

  return el('section', { class: 'tg-piece' }, [
    el('h3', {}, ['Manipulateur']),
    el('p', { class: 'tg-composed', lang: 'zh' }, [display]),
    el('div', { class: 'tg-keys' }, keys),
    el('div', { class: 'tg-actions' }, [erase, sendButton]),
  ]);
}

/**
 * Affiche les pièces du joueur pour le télégramme.
 * @param {HTMLElement} container
 * @param {TelegramPhoneView} view
 * @param {(action: unknown) => void} send
 */
export function render(container, view, send) {
  const sections = [];
  if (view.codebook) sections.push(codebookSection(view.codebook));
  if (view.key) {
    sections.push(
      el('section', { class: 'tg-piece' }, [
        el('h3', {}, ['Clé du jour (carnet du Juntong)']),
        el('p', { class: 'tg-key-value' }, [view.key.split('').join(' ')]),
      ]),
    );
  }
  if (view.method) {
    sections.push(
      el('section', { class: 'tg-piece' }, [
        el('h3', {}, ['Méthode de déchiffrement']),
        el('p', {}, [view.method]),
      ]),
    );
  }
  if (view.controls) sections.push(controlsSection(view.controls, send));
  container.replaceChildren(el('div', { class: 'tg-module' }, sections));
}
