// @ts-check
import Phaser from 'phaser';

/**
 * Rendu net sur Retina / grand écran, sans changer les coordonnées 960×540 dont dépendent
 * `scene.scale.width/height` (lu par `EndScene.js` (Basma) et `endSequence.js`), ni celles,
 * câblées en dur, de `GameScene.js` et des modules (par exemple `override/screen.js`).
 *
 * Un zoom de caméra seul ne suffit pas : chaque `Text` Phaser est rastérisé à sa propre
 * résolution (1 par défaut), indépendante du zoom — zoomer agrandit donc une image déjà
 * floue. Il faut aussi agrandir le canvas réel (`scale.baseSize`, pas `scale.gameSize`) et
 * recentrer la caméra, qui sinon zoome autour de son centre (480..1440, pas 0..960).
 *
 * À appeler une seule fois, juste après `new Phaser.Game(...)` (et après avoir ajouté les
 * scènes, via `game.scene.add(...)`, pour que la boucle ci-dessous les trouve toutes).
 */
export const RENDER_SCALE = 2;

let textResolutionPatched = false;

/** Force la résolution de tout `scene.add.text(...)`, y compris dans les modules (Alan/Basma),
 * les containers, ou après un chargement d'images : un seul point de passage dans Phaser. */
function patchTextResolution() {
  if (textResolutionPatched) return;
  textResolutionPatched = true;

  // `GameObjectFactory.register('text', ...)` n'écraserait rien (il ignore si la fabrique
  // existe déjà) : il faut réassigner `prototype.text` directement.
  const originalText = Phaser.GameObjects.GameObjectFactory.prototype.text;
  Phaser.GameObjects.GameObjectFactory.prototype.text = function (x, y, text, style) {
    const obj = originalText.call(this, x, y, text, style);
    obj.setResolution(RENDER_SCALE);
    return obj;
  };
}

/**
 * Remet la caméra de `scene` à la bonne taille/zoom/centrage. Appelé sur l'événement
 * `create` de la scène (jamais juste après `scene.start()` : au tout premier démarrage la
 * caméra n'existe pas encore, et le vrai démarrage peut être différé par Phaser).
 * @param {Phaser.Scene} scene
 */
function applyCamera(scene) {
  const { width, height } = scene.scale; // 960×540, jamais modifié (voir plus haut)
  const cam = scene.cameras.main;
  cam.setSize(width * RENDER_SCALE, height * RENDER_SCALE);
  cam.setZoom(RENDER_SCALE);
  // Un zoom seul recentre la caméra sur elle-même (on verrait 480..1440, pas 0..960).
  cam.centerOn(width / 2, height / 2);
}

/**
 * @param {Phaser.Game} game
 */
export function setupRetinaDisplay(game) {
  patchTextResolution();

  const scale = game.scale;
  const renderWidth = scale.gameSize.width * RENDER_SCALE;
  const renderHeight = scale.gameSize.height * RENDER_SCALE;

  // `scale.baseSize` pilote le canvas réel, le renderer (WebGL/Canvas) et le calcul des clics
  // (`displayScale`) ; `scale.gameSize` (960×540) n'est volontairement jamais touché. On fixe
  // `baseSize` ici, avant tout redimensionnement de fenêtre ou passage en plein écran : sinon
  // le renderer, qui compare sa propre taille à `baseSize` pour savoir s'il doit se redessiner,
  // reviendrait à 960×540 dès le premier de ces événements.
  scale.baseSize.setSize(renderWidth, renderHeight);
  game.canvas.width = renderWidth;
  game.canvas.height = renderHeight;
  scale.refresh();

  // `game.scene.add(...)` ne crée pas la scène tout de suite si le jeu n'a pas fini de
  // démarrer (le plus souvent le cas ici) : elle reste en attente, et `game.scene.keys` est
  // encore vide. Elle n'est créée (et ajoutée à `keys`) qu'au prochain `Phaser.Core.Events.READY`
  // — géré par le propre gestionnaire de scènes de Phaser, déjà branché sur cet événement avant
  // nous, donc notre écouteur passe forcément après lui.
  game.events.once(Phaser.Core.Events.READY, () => {
    for (const scene of Object.values(game.scene.keys)) {
      scene.events.on('create', () => applyCamera(scene));
    }
  });
}
