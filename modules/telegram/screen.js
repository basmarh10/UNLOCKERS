// @ts-check
/**
 * Module 3 · Le télégramme (rendu sur l'écran commun, Phaser 3). Fiche : docs/modules/telegram.md.
 *
 * Contrat (docs/PLAN.md, « Contrat d'un module ») :
 * - `render(scene, view)` : appelé à chaque `game:state` avec `screenView(state)` ;
 * - `onResult(scene, result)` : appelé sur `module:result` pour les animations.
 *
 * Le rendu vit dans un conteneur Phaser rangé sur la scène : la scène Jeu de Sara peut le
 * déplacer ou le redimensionner (`scene.telegramModule.container`).
 *
 * @typedef {{ groups: string[], received: string[], solved: boolean, decoded: string | null }} TelegramScreenView
 */

const COLORS = Object.freeze({
  paper: 0xf1e4c3,
  ink: '#2b2118',
  stamp: '#9c1c1c',
  ok: 0x3eff8b,
  error: 0xff3e3e,
});

const WIDTH = 520;
const HEIGHT = 260;
const MARGIN = 20;

/** Dimensions du papier, exportées pour le test de débordement. */
export const PAPER = Object.freeze({ width: WIDTH, height: HEIGHT, margin: MARGIN });

/** Tailles prévues (px) : `fitWidth` ne descend en dessous que si la ligne ne tient pas. */
const FONT_SIZES = Object.freeze({ groups: 40, received: 36, decoded: 22 });

/**
 * Réduit la police d'un texte pour qu'il tienne dans `maxWidth`, en une seule fois et en
 * proportion (la largeur d'une police à chasse fixe suit sa taille).
 *
 * Cas vu en partie test : les 4 groupes en 40px faisaient ~530px pour un papier de 520px,
 * et ça dépassait sur la salle. Je repars toujours de la taille prévue, sinon un texte
 * réduit une fois resterait petit pour toujours. Je n'ai pas mis de `wordWrap` sur les
 * chiffres : couper un groupe de 4 en deux lignes le rendrait illisible pour l'opérateur.
 * Attention : la largeur dépend de la police réellement chargée (Courier New n'existe pas
 * partout), c'est pour ça que je mesure au lieu de compter les caractères.
 * @param {any} text objet Phaser.GameObjects.Text
 * @param {number} baseSize taille prévue, en px
 * @param {number} maxWidth largeur disponible, en px
 */
function fitWidth(text, baseSize, maxWidth) {
  text.setFontSize(baseSize);
  if (text.width <= maxWidth) return;
  text.setFontSize(Math.floor((baseSize * maxWidth) / text.width));
}

/**
 * Crée (une seule fois) les objets Phaser du module.
 * @param {any} scene scène Phaser (Phaser.Scene)
 */
function ensureUi(scene) {
  if (scene.telegramModule) return scene.telegramModule;
  const container = scene.add.container(0, 0);
  const paper = scene.add.rectangle(0, 0, WIDTH, HEIGHT, COLORS.paper).setOrigin(0);
  const font = { fontFamily: 'Courier New, monospace', color: COLORS.ink };
  const title = scene.add.text(20, 16, 'TÉLÉGRAMME · SHANGHAI', { ...font, fontSize: '20px' });
  const groups = scene.add.text(MARGIN, 70, '', { ...font, fontSize: `${FONT_SIZES.groups}px` });
  const received = scene.add.text(MARGIN, 140, '', {
    ...font,
    fontSize: `${FONT_SIZES.received}px`,
  });
  const decoded = scene.add
    .text(WIDTH - MARGIN, HEIGHT - MARGIN, '', {
      ...font,
      fontSize: `${FONT_SIZES.decoded}px`,
      color: COLORS.stamp,
    })
    .setOrigin(1, 1);
  container.add([paper, title, groups, received, decoded]);
  scene.telegramModule = { container, paper, groups, received, decoded };
  return scene.telegramModule;
}

/**
 * Affiche le télégramme chiffré, la saisie de l'opérateur et, une fois résolu, le message.
 * @param {any} scene
 * @param {TelegramScreenView} view
 */
export function render(scene, view) {
  const ui = ensureUi(scene);
  const maxWidth = WIDTH - 2 * MARGIN;
  ui.groups.setText(view.groups.join('  '));
  fitWidth(ui.groups, FONT_SIZES.groups, maxWidth);
  const slots = [0, 1, 2, 3].map((i) => view.received[i] ?? '_');
  ui.received.setText(`Reçu : ${slots.join(' ')}`);
  fitWidth(ui.received, FONT_SIZES.received, maxWidth);
  ui.decoded.setText(view.solved && view.decoded ? `DÉCODÉ : « ${view.decoded} »` : '');
  fitWidth(ui.decoded, FONT_SIZES.decoded, maxWidth);
}

/**
 * Animation sur `module:result` : flash vert (résolu), rouge (erreur), rien sinon.
 * @param {any} scene
 * @param {{ result: 'ok' | 'error' | 'solved' }} result
 */
export function onResult(scene, result) {
  const ui = scene.telegramModule;
  if (!ui || result.result === 'ok') return;
  const color = result.result === 'solved' ? COLORS.ok : COLORS.error;
  ui.paper.setFillStyle(color);
  scene.tweens.add({
    targets: ui.container,
    x: ui.container.x + (result.result === 'error' ? 8 : 0),
    duration: 60,
    yoyo: true,
    repeat: result.result === 'error' ? 3 : 0,
    onComplete: () => ui.paper.setFillStyle(COLORS.paper),
  });
}
