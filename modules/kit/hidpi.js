// @ts-check
/**
 * Rendu net de l'écran commun sur les grands écrans (Alan).
 *
 * Le jeu est dessiné en 960 × 540, puis le navigateur étire le canvas pour remplir l'écran :
 * sur un écran 1920 px à 150 %, chaque pixel est agrandi 3 fois et tout paraît flou.
 * Ici on dessine le canvas k fois plus grand et on zoome la caméra de k : les modules gardent
 * leurs coordonnées 960 × 540, mais les traits, les images et les textes sont rendus en pleine
 * résolution. Aucun module n'a besoin de changer.
 *
 * Usage : `new Phaser.Game(hiDpi(Phaser, { width: 960, height: 540, ... }))`.
 */

/**
 * Facteur de rendu : pixels physiques de l'écran ÷ largeur logique, entre 1 et 3.
 * @param {number} width  largeur logique du jeu
 */
export function hiDpiFactor(width) {
  const physical = (globalThis.screen?.width ?? width) * (globalThis.devicePixelRatio ?? 1);
  return Math.min(3, Math.max(1, Math.ceil(physical / width)));
}

/**
 * Renvoie une config Phaser rendue k fois plus grande, caméras zoomées de k.
 * @template {{ width: number, height: number, callbacks?: any }} C
 * @param {any} Phaser  le module Phaser (le kit ne l'importe pas lui-même)
 * @param {C} config  config logique (960 × 540)
 * @param {number} [k]  facteur imposé (sinon calculé)
 * @returns {C}
 */
export function hiDpi(Phaser, config, k = hiDpiFactor(config.width)) {
  if (k === 1) return config;
  const { width, height } = config;

  // Les textes sont rastérisés à 1× par défaut : on les rastérise à k.
  const factory = Phaser.GameObjects.GameObjectFactory.prototype;
  if (!factory.__hiDpiText) {
    const text = factory.text;
    factory.text = function (/** @type {any[]} */ ...args) {
      const object = text.apply(this, args);
      return object.setResolution(factory.__hiDpiText);
    };
  }
  factory.__hiDpiText = k;

  /** @param {any} scene */
  const zoom = (scene) => {
    const camera = scene.cameras?.main;
    if (camera) camera.setZoom(k).centerOn(width / 2, height / 2);
  };
  /** @param {any} scene */
  const watch = (scene) => scene.sys.events.on(Phaser.Scenes.Events.CREATE, () => zoom(scene));

  const postBoot = config.callbacks?.postBoot;
  return {
    ...config,
    width: width * k,
    height: height * k,
    callbacks: {
      ...config.callbacks,
      /** @param {any} game */
      postBoot(game) {
        // Une scène sans préchargement a déjà fait son create() ici : on la zoome tout de suite.
        game.scene.scenes.forEach((/** @type {any} */ scene) => {
          watch(scene);
          zoom(scene);
        });
        // Les scènes ajoutées après le démarrage (routeur de scènes) sont zoomées aussi.
        const add = game.scene.add.bind(game.scene);
        game.scene.add = (/** @type {any[]} */ ...args) => {
          const scene = add(...args);
          if (scene) watch(scene);
          return scene;
        };
        postBoot?.(game);
      },
    },
  };
}
