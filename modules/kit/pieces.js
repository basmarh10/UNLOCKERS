// @ts-check
/**
 * Répartition des pièces d'information entre les places présentes.
 *
 * Règle commune aux modules d'Alan : la pièce `i` va à `slots[i % n]`, dans l'ordre donné
 * par le module. Le module choisit l'ordre pour que deux pièces qui, ensemble, donnent la
 * solution (ex. un texte étranger et son lexique) tombent sur deux téléphones différents.
 * La redistribution est automatique : on rappelle simplement la fonction avec les places restantes.
 */

/**
 * @template {string} T
 * @param {readonly T[]} pieces  types de pièces, dans l'ordre de distribution
 * @param {readonly string[]} slots  places présentes
 * @returns {Record<string, T[]>}  place → pièces
 */
export function distribute(pieces, slots) {
  /** @type {Record<string, T[]>} */
  const bySlot = Object.fromEntries(slots.map((s) => [s, []]));
  pieces.forEach((piece, i) => bySlot[slots[i % slots.length]].push(piece));
  return bySlot;
}

/**
 * Place qui tient les contrôles, choisie par un index fixé à la génération ; si cette
 * place est partie (redistribution), on retombe sur une place présente.
 * @param {readonly string[]} slots
 * @param {number} index
 */
export function controllerAt(slots, index) {
  return slots[index % slots.length];
}
