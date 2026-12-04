// @ts-check
/**
 * Modules connus du téléphone, découverts automatiquement dans modules/<id>/ :
 * ajouter un module (le sien ou celui d'un autre) ne demande aucune modification ici.
 *
 * On n'importe QUE phone.js (rendu) et config.json (nom affiché) : jamais server.js,
 * qui contient les solutions et ne doit pas finir dans le téléphone.
 */

/** @type {Record<string, { render?: Function, default?: { render?: Function } }>} */
const phoneFiles = import.meta.glob('../../modules/*/phone.js', { eager: true });
/** @type {Record<string, { default: { id: string, name: string, epoch?: string } }>} */
const configFiles = import.meta.glob('../../modules/*/config.json', { eager: true });

/** @param {string} path ex. ../../modules/pharmacy/phone.js → pharmacy */
const moduleIdOf = (path) => path.split('/').at(-2) ?? path;

/**
 * Rendu téléphone de chaque module : `render(container, view, send)`.
 * @type {Record<string, { render: (container: HTMLElement, view: any, send: (action: unknown) => void) => void }>}
 */
export const PHONE_MODULES = {};
for (const [path, mod] of Object.entries(phoneFiles)) {
  const render = mod.render ?? mod.default?.render;
  if (typeof render === 'function')
    PHONE_MODULES[moduleIdOf(path)] = { render: /** @type {any} */ (render) };
}

/** Nom affiché de chaque module (champ `name` de son config.json). */
/** @type {Record<string, string>} */
export const MODULE_NAMES = {};
/** Époque de chaque module (champ `epoch` de son config.json, s'il existe). */
/** @type {Record<string, string>} */
export const MODULE_EPOCHS = {};
for (const [path, mod] of Object.entries(configFiles)) {
  MODULE_NAMES[moduleIdOf(path)] = mod.default?.name ?? moduleIdOf(path);
  if (mod.default?.epoch) MODULE_EPOCHS[moduleIdOf(path)] = mod.default.epoch;
}
