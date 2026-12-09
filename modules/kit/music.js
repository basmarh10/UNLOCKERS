// @ts-check
/**
 * Musiques de fond par époque (Alan, 09/12). Fichiers dans `modules/kit/music/`.
 *
 * Toutes viennent de Pixabay Music (licence Pixabay : usage libre, gratuit, sans attribution
 * obligatoire). On crédite quand même les auteurs dans la doc du projet.
 * - shanghai-1941 : « Shanghai nostalgia 1930 remix » (modern jazz)
 * - shanghai-1941-tension : « Guzheng Erhu 4 » (rainstreetcat)
 * - florence-1503 : « Medieval Horizons, In the courtyard of the castle » (quatuor à cordes)
 * - neo-paris-2087 : « Neon futuristic music » (ikoliks_aj, synthwave, pas sombre)
 * - neo-paris-2087-tension : « Suspense cyberpunk » (The_Mountain)
 *
 * Volume normalisé (loudnorm -20 LUFS) et compressé à 112 kb/s.
 */

const url = (/** @type {string} */ name) => new URL(`./music/${name}.mp3`, import.meta.url).href;

/** Musique principale de chaque époque. @type {Readonly<Record<string, string>>} */
export const EPOCH_MUSIC = Object.freeze({
  'shanghai-1941': url('shanghai-1941'),
  'florence-1503': url('florence-1503'),
  'neo-paris-2087': url('neo-paris-2087'),
});

/** Variante plus tendue (fin de chrono, énigme finale). @type {Readonly<Record<string, string>>} */
export const EPOCH_TENSION = Object.freeze({
  'shanghai-1941': url('shanghai-1941-tension'),
  'florence-1503': url('florence-1503'),
  'neo-paris-2087': url('neo-paris-2087-tension'),
});
