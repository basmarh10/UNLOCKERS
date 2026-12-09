// @ts-check
/**
 * Génération d'une « parade d'identification » : 5 suspects décrits par des attributs,
 * dont un seul correspond à tous les indices, et où chaque indice est nécessaire.
 *
 * Construction (pas de tirage au hasard qui échoue) : chaque autre suspect diffère de la
 * cible sur UN seul attribut des indices, et chaque attribut sert au moins une fois.
 */
import { pick, shuffle } from './rng.js';

/**
 * @template {Record<string, readonly any[]>} A
 * @param {() => number} rng
 * @param {A} attributes  attribut → valeurs possibles
 * @param {number} clueCount  nombre d'indices (≤ nombre d'attributs, ≤ 4)
 * @param {number} [size]  nombre de suspects (5 par défaut)
 * @returns {{ items: Record<keyof A, any>[], target: number, clues: (keyof A)[] }}
 */
export function buildLineup(rng, attributes, clueCount, size = 5) {
  const keys = /** @type {(keyof A)[]} */ (Object.keys(attributes));
  const clues = shuffle(rng, keys).slice(0, clueCount);
  const target = Math.floor(rng() * size);
  const random = () =>
    /** @type {Record<keyof A, any>} */ (
      Object.fromEntries(keys.map((k) => [k, pick(rng, attributes[k])]))
    );
  /** @type {Record<keyof A, any>[]} */
  let items = [];
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const goal = random();
    const killers = shuffle(rng, [
      ...clues,
      ...Array.from({ length: size - 1 - clues.length }, () => pick(rng, clues)),
    ]);
    const others = killers.map((killer) => {
      const item = random();
      for (const k of clues) item[k] = goal[k];
      item[killer] = pick(
        rng,
        attributes[killer].filter((v) => v !== goal[killer]),
      );
      return item;
    });
    items = [...others.slice(0, target), goal, ...others.slice(target)];
    if (new Set(items.map((i) => JSON.stringify(i))).size === size) break;
  }
  return { items, target, clues };
}

/**
 * Suspects compatibles avec des indices (pour les tests).
 * @param {Record<string, any>[]} items
 * @param {Record<string, any>} target
 * @param {readonly string[]} clues
 */
export function matching(items, target, clues) {
  return items.filter((item) => clues.every((k) => item[k] === target[k]));
}
