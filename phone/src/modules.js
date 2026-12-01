// @ts-check
/**
 * Rendu téléphone de chaque module (`modules/<id>/phone.js`).
 * On n'importe QUE les fichiers phone.js : jamais server.js, qui contient les solutions.
 */
import pharmacy from '@unlockers/modules/pharmacy/phone.js';

/**
 * @type {Record<string, { render: (container: HTMLElement, view: any, send: (action: unknown) => void) => void }>}
 */
export const PHONE_MODULES = { pharmacy };

/** Nom affiché de chaque module (le téléphone ne lit pas les config.json du serveur). */
export const MODULE_NAMES = { pharmacy: 'Pharmacie' };
