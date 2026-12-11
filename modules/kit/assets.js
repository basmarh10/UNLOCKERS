// @ts-check
/**
 * Chargement d'images à la demande pour les screen.js des modules d'Alan (Phaser 3).
 *
 * Le module dessine d'abord sa version « secours » (formes Phaser), demande ses images,
 * puis se redessine quand elles sont prêtes. Une image manquante ne casse rien : le
 * dessin de secours reste affiché.
 */

/**
 * Vrai si toutes les textures sont déjà chargées.
 * @param {any} scene Phaser.Scene
 * @param {Record<string, string>} images  clé de texture → URL
 */
export function hasTextures(scene, images) {
  return Object.keys(images).every((key) => scene.textures.exists(key));
}

/**
 * Prépare le conteneur d'un module : toujours le même conteneur (la coquille garde la main
 * sur sa position et sa visibilité), images chargées à la demande, décor plein écran.
 * @param {any} scene Phaser.Scene
 * @param {string} name  propriété de la scène où ranger le conteneur (ex. '__codexLayer')
 * @param {any} view     dernière vue reçue (pour redessiner quand les images arrivent)
 * @param {Record<string, string>} images  clé de texture → URL
 * @param {(scene: any, view: any) => void} rerender  le render() du module
 * @param {string} [backgroundKey]  clé de l'image de décor, posée en 960 × 540
 * @returns {{ layer: any, ready: boolean }}
 */
export function prepareLayer(scene, name, view, images, rerender, backgroundKey) {
  let layer = scene[name];
  if (layer?.scene) layer.removeAll(true);
  else {
    layer = scene.add.container(0, 0);
    scene[name] = layer;
  }
  scene[`${name}View`] = view;
  const ready = hasTextures(scene, images);
  if (!ready) {
    loadTextures(scene, images, () => {
      if (scene[name] === layer && layer.scene) rerender(scene, scene[`${name}View`]);
    });
  }
  if (ready && backgroundKey) {
    layer.add(scene.add.image(480, 270, backgroundKey).setDisplaySize(960, 540));
  }
  return { layer, ready };
}

/**
 * Encadré de narration façon bande dessinée (crème, contour noir, ombre portée), centré.
 * @param {any} scene
 * @param {any} layer
 * @param {number} cx
 * @param {number} cy
 * @param {string} text
 */
export function comicCaption(scene, layer, cx, cy, text) {
  const t = scene.add
    .text(cx, cy, text, {
      fontFamily: "'Special Elite', 'Courier New', monospace",
      fontSize: '15px',
      color: '#201810',
      align: 'center',
      wordWrap: { width: 600 },
    })
    .setOrigin(0.5);
  const w = t.width + 28;
  const h = t.height + 14;
  const g = scene.add.graphics();
  g.fillStyle(0x0b0b0c, 1).fillRect(cx - w / 2 + 4, cy - h / 2 + 4, w, h);
  g.fillStyle(0xefe3c4, 1).fillRect(cx - w / 2, cy - h / 2, w, h);
  g.lineStyle(3, 0x0b0b0c, 1).strokeRect(cx - w / 2, cy - h / 2, w, h);
  layer.add([g, t]);
}

/**
 * Charge les textures manquantes, puis appelle `onReady` une seule fois.
 * @param {any} scene Phaser.Scene
 * @param {Record<string, string>} images  clé de texture → URL
 * @param {() => void} onReady
 */
export function loadTextures(scene, images, onReady) {
  const missing = Object.entries(images).filter(([key]) => !scene.textures.exists(key));
  if (missing.length === 0) return;
  for (const [key, url] of missing) scene.load.image(key, url);
  scene.load.once('complete', () => {
    if (hasTextures(scene, images)) onReady();
  });
  if (!scene.load.isLoading()) scene.load.start();
}
