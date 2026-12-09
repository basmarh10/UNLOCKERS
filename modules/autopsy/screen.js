// @ts-check
/**
 * Énigme « L'autopsie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Direction artistique : bande dessinée noire (docs/direction-artistique-enigmes.md).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ bodies, lantern, lanternNext, lifted, caughtAt, step, identified, solved }`.
 *
 * Images (modules/autopsy/assets) : décor de la morgue, corps sous un drap.
 * Tant qu'elles ne sont pas chargées, un dessin de secours s'affiche.
 */
import { hasTextures, loadTextures } from '../kit/assets.js';

const IMAGES = Object.freeze({
  'autopsy-bg': new URL('./assets/background.webp', import.meta.url).href,
  'autopsy-drape': new URL('./assets/drape.webp', import.meta.url).href,
});

const C = Object.freeze({
  ink: 0x0b0b0c,
  floor: 0x111a18,
  tile: 0x16211e,
  table: 0x4a4f4c,
  drape: 0xe8e2d4,
  drapeShade: 0xc9c1ae,
  lamp: 0xf2c46b,
  red: 0xc0392b,
  jade: 0x6fae97,
  paper: 0xefe3c4,
  brass: 0xd4a94a,
});
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__autopsyLayer';
const LAST_VIEW = '__autopsyView';

const tableX = (/** @type {number} */ i) => 120 + i * 180;
const TABLE_Y = 420;

/**
 * Encadré de narration façon bande dessinée (crème, contour noir), centré en x.
 * @param {any} scene
 * @param {any} layer
 * @param {number} cx
 * @param {number} y
 * @param {string} text
 * @param {number} fontSize
 */
function caption(scene, layer, cx, y, text, fontSize) {
  const t = scene.add
    .text(cx, y, text, { fontFamily: FONT_DOC, fontSize: `${fontSize}px`, color: '#201810' })
    .setOrigin(0.5);
  const w = t.width + 28;
  const h = t.height + 14;
  const g = scene.add.graphics();
  g.fillStyle(C.ink, 1).fillRect(cx - w / 2 + 4, y - h / 2 + 4, w, h);
  g.fillStyle(C.paper, 1).fillRect(cx - w / 2, y - h / 2, w, h);
  g.lineStyle(3, C.ink, 1).strokeRect(cx - w / 2, y - h / 2, w, h);
  layer.add([g, t]);
}

/**
 * @param {any} scene
 * @param {any} layer
 * @param {number} position
 */
function drawLantern(scene, layer, position) {
  const lamp = scene.add.container(tableX(position), 0);
  const beam = scene.add.graphics();
  beam.fillStyle(C.lamp, 0.22).fillTriangle(0, 190, -100, TABLE_Y + 46, 100, TABLE_Y + 46);
  beam.lineStyle(2, C.ink, 0.6).strokeTriangle(0, 190, -100, TABLE_Y + 46, 100, TABLE_Y + 46);
  beam.fillStyle(C.lamp, 1).fillCircle(0, 186, 12);
  beam.lineStyle(3, C.ink, 1).strokeCircle(0, 186, 12);
  beam.lineStyle(3, C.ink, 1).lineBetween(0, 130, 0, 174);
  lamp.add(beam);
  layer.add(lamp);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ bodies: number, lantern: number, lanternNext: number, lifted: number | null, caughtAt: number | null, step: number, identified: number | null, solved: boolean }} view
 */
export function render(scene, view) {
  let layer = scene[LAYER];
  if (layer?.scene) layer.removeAll(true);
  else {
    layer = scene.add.container(0, 0);
    scene[LAYER] = layer;
  }
  scene[LAST_VIEW] = view;
  const withImages = hasTextures(scene, IMAGES);
  if (!withImages) {
    loadTextures(scene, IMAGES, () => {
      if (scene[LAYER] === layer && layer.scene) render(scene, scene[LAST_VIEW]);
    });
  }

  const g = scene.add.graphics();
  layer.add(g);
  if (withImages) {
    layer.add(scene.add.image(480, 270, 'autopsy-bg').setDisplaySize(960, 540));
    layer.bringToTop(g);
  } else {
    g.fillStyle(C.floor, 1).fillRect(40, 110, 880, 410);
    g.lineStyle(1, C.tile, 1);
    for (let x = 40; x <= 920; x += 44) g.lineBetween(x, 110, x, 520);
    for (let y = 110; y <= 520; y += 44) g.lineBetween(40, y, 920, y);
  }

  // Plaque de la morgue
  g.fillStyle(C.brass, 1).fillRect(400, 96, 160, 30);
  g.lineStyle(3, C.ink, 1).strokeRect(400, 96, 160, 30);
  layer.add(
    scene.add
      .text(480, 111, '停尸房 · MORGUE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '17px',
        color: '#201810',
      })
      .setOrigin(0.5),
  );

  for (let i = 0; i < view.bodies; i += 1) {
    const x = tableX(i);
    const lifted = view.lifted === i;
    const caught = view.caughtAt === i;
    if (withImages) {
      const body = scene.add.image(x, TABLE_Y + 40, 'autopsy-drape').setOrigin(0.5, 1);
      body.setScale(165 / body.width);
      if (lifted) body.setAlpha(0.35); // drap soulevé : le corps n'est visible que sur le téléphone
      if (caught) body.setTint(0xff8a7a);
      layer.add(body);
    } else {
      const t = scene.add.graphics();
      layer.add(t);
      t.fillStyle(C.table, 1).fillRoundedRect(x - 62, TABLE_Y + 34, 124, 14, 4);
      t.fillStyle(caught ? C.red : C.drape, lifted ? 0.4 : 1).fillRoundedRect(
        x - 60,
        TABLE_Y - 8,
        120,
        46,
        18,
      );
      t.fillCircle(x - 42, TABLE_Y - 10, 16);
      t.lineStyle(3, C.ink, 1).strokeRoundedRect(x - 60, TABLE_Y - 8, 120, 46, 18);
    }
    if (lifted) {
      layer.add(
        scene.add
          .text(x, TABLE_Y - 40, 'drap soulevé', {
            fontFamily: FONT_DOC,
            fontSize: '13px',
            color: '#efe3c4',
          })
          .setOrigin(0.5),
      );
    }
    if (view.identified === i) {
      g.lineStyle(5, C.jade, 1).strokeRoundedRect(x - 86, TABLE_Y - 70, 172, 120, 12);
    }
    // Numéro sur une étiquette de pied (comme dans une vraie morgue)
    const tag = scene.add.graphics();
    tag.fillStyle(C.paper, 1).fillRect(x - 22, TABLE_Y + 50, 44, 20);
    tag.lineStyle(2, C.ink, 1).strokeRect(x - 22, TABLE_Y + 50, 44, 20);
    layer.add(tag);
    layer.add(
      scene.add
        .text(x, TABLE_Y + 60, `N° ${i + 1}`, {
          fontFamily: FONT_DOC,
          fontSize: '13px',
          color: '#201810',
        })
        .setOrigin(0.5),
    );
  }

  if (view.step === 1) {
    drawLantern(scene, layer, view.lantern);
    caption(
      scene,
      layer,
      480,
      225,
      `Lanterne : drap ${view.lantern + 1} · Ensuite : drap ${view.lanternNext + 1}`,
      20,
    );
    if (view.caughtAt !== null) {
      caption(scene, layer, 480, 275, `Le gardien vous a vus au drap ${view.caughtAt + 1}.`, 20);
    }
  }

  caption(
    scene,
    layer,
    480,
    160,
    view.step === 1
      ? 'Identifiez Gu Sanye grâce à son signalement.'
      : view.solved
        ? 'Vous avez identifié l’arme du crime.'
        : 'Identifiez l’arme du crime à partir de la balle.',
    24,
  );
  return layer;
}

/**
 * @param {any} scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer) return;
  if (result === 'error' && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
