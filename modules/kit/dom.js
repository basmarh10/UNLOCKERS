// @ts-check
/**
 * Petit utilitaire DOM pour les phone.js des modules d'Alan (navigateur uniquement) :
 * `h('button', { class: 'chip', onclick }, 'Texte')`. Les enfants texte passent par
 * createTextNode : aucune injection HTML possible. false / null / '' sont ignorés.
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = globalThis.document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    el.append(
      child instanceof globalThis.Node ? child : globalThis.document.createTextNode(String(child)),
    );
  }
  return el;
}

/**
 * Document papier (classe `doc` de la page téléphone).
 * @param {string} title
 * @param {string | null} tag  petite étiquette (ex. « en chinois »)
 * @param {...any} body
 */
export function doc(title, tag, ...body) {
  return h(
    'article',
    { class: 'doc' },
    h('h3', {}, h('span', {}, title), tag && h('span', { class: 'tag' }, tag)),
    ...body,
  );
}

/**
 * Remplace le contenu d'un conteneur.
 * @param {HTMLElement} container
 * @param {...any} children
 */
export function mount(container, ...children) {
  container.replaceChildren(
    ...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false),
  );
}
