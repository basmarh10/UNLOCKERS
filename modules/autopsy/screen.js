// @ts-check
/**
 * Énigme « L'autopsie » (rendu sur l'écran commun, Phaser 3, Alan).
 * Direction artistique : bande dessinée noire (docs/direction-artistique-enigmes.md).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540.
 * `view` : `{ bodies, lantern, lanternNext, lifted, caughtAt, step, identified, solved }`.
 *
 * Images (modules/autopsy/assets) : décor de la morgue, corps sous un drap, lanterne (SVG).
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

const LANTERN_KEY = 'autopsy-lantern';
const LANTERN_URL = new URL('./assets/lantern.svg', import.meta.url).href;
const HALO_KEY = 'autopsy-halo';
/** Objets animés de la lanterne (pour arrêter leurs tweens avant de redessiner). */
const LAMP = '__autopsyLamp';
/** Haut de la lanterne (anse) : le gardien la porte à hauteur de hanche, au-dessus des draps. */
const LAMP_TOP = 296;
const LAMP_W = 58;
const LAMP_H = 80;

const reducedMotion = () =>
  Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/**
 * Texture de halo : dégradé radial chaud, opaque au centre et nul au bord (aucun bord net).
 * Fabriquée une seule fois sur un canvas, puis teintée et étirée à volonté.
 * @param {any} scene
 */
function ensureHalo(scene) {
  if (scene.textures.exists(HALO_KEY)) return true;
  const texture = scene.textures.createCanvas?.(HALO_KEY, 256, 256);
  const ctx = texture?.getContext?.();
  if (!ctx) return false;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,226,160,1)');
  grad.addColorStop(0.22, 'rgba(255,196,110,0.62)');
  grad.addColorStop(0.5, 'rgba(232,150,72,0.22)');
  grad.addColorStop(0.78, 'rgba(200,120,50,0.06)');
  grad.addColorStop(1, 'rgba(200,120,50,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  texture.refresh();
  return true;
}

/**
 * Charge le dessin de la lanterne, puis redessine. Le SVG est rastérisé à la main en 3×
 * (net sur grand écran) : Vite l'inline en data URI non base64, que le chargeur Phaser refuse.
 * @param {any} scene
 * @param {any} layer
 */
function loadLantern(scene, layer) {
  if (scene.textures.exists(LANTERN_KEY) || scene.__autopsyLanternLoading) return;
  const Img = globalThis.Image;
  if (!Img || !scene.textures.createCanvas) return;
  scene.__autopsyLanternLoading = true;
  const img = new Img();
  img.onload = () => {
    scene.__autopsyLanternLoading = false;
    if (!scene.textures.exists(LANTERN_KEY)) {
      const texture = scene.textures.createCanvas(LANTERN_KEY, LAMP_W * 3, LAMP_H * 3);
      texture.getContext().drawImage(img, 0, 0, LAMP_W * 3, LAMP_H * 3);
      texture.refresh();
    }
    if (scene[LAYER] === layer && layer.scene) render(scene, scene[LAST_VIEW]);
  };
  img.onerror = () => {
    scene.__autopsyLanternLoading = false;
  };
  img.src = LANTERN_URL;
}

/**
 * Arrête les animations de la lanterne précédente et renvoie sa position x (pour la suite
 * du déplacement), ou null s'il n'y en avait pas.
 * @param {any} scene
 * @returns {number | null}
 */
function stopLantern(scene) {
  const parts = scene[LAMP];
  if (!parts) return null;
  scene[LAMP] = null;
  scene.tweens.killTweensOf(parts.objects);
  return parts.body?.active ? parts.body.x : null;
}

/**
 * Lanterne tempête du gardien : sprite en laiton porté qui se balance, petite flamme qui
 * vacille, et halo doux (mode additif) qui éclaire le sol et le drap en dessous.
 * Le drap éclairé reste celui du serveur : la lanterne arrive toujours sur `tableX(position)`.
 * @param {any} scene
 * @param {any} layer
 * @param {number} position
 * @param {number | null} fromX  position de la lanterne au rendu précédent
 * @param {boolean} caught  le gardien vient de surprendre l'équipe
 */
function drawLantern(scene, layer, position, fromX, caught) {
  const x = tableX(position);
  const motion = !reducedMotion();
  const startX = motion && fromX !== null ? fromX : x;
  const halo = ensureHalo(scene);
  /** @type {any[]} */
  const moving = [];
  /** @type {any[]} */
  const objects = [];

  if (halo) {
    // Flaque de lumière sur le sol et les draps, plus large que haute (perspective du sol).
    const floor = scene.add
      .image(startX, TABLE_Y + 4, HALO_KEY)
      .setDisplaySize(330, 190)
      .setBlendMode('ADD')
      .setTint(caught ? 0xff9a7a : 0xffc070)
      .setAlpha(0.68);
    // Lueur autour du verre, plus discrète.
    const aura = scene.add
      .image(startX, LAMP_TOP + 52, HALO_KEY)
      .setDisplaySize(170, 170)
      .setBlendMode('ADD')
      .setTint(0xffcf86)
      .setAlpha(0.4);
    layer.add([floor, aura]);
    moving.push(floor, aura);
    objects.push(floor, aura);
    if (motion) {
      scene.tweens.add({
        targets: floor,
        alpha: { from: 0.6, to: 0.74 },
        duration: 260,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  // Le corps de la lanterne pivote autour de son anneau (balancement de la marche).
  const body = scene.add.container(startX, LAMP_TOP);
  if (scene.textures.exists(LANTERN_KEY)) {
    body.add(scene.add.image(0, 0, LANTERN_KEY).setOrigin(0.5, 0).setDisplaySize(LAMP_W, LAMP_H));
  } else {
    const g = scene.add.graphics();
    g.fillStyle(0x7a5a2c, 1).fillRoundedRect(-14, 10, 28, 8, 3);
    g.fillStyle(0xe3a358, 0.85).fillRoundedRect(-13, 18, 26, 36, 8);
    g.fillStyle(0x7a5a2c, 1).fillRoundedRect(-18, 54, 36, 14, 4);
    g.lineStyle(2, C.brass, 1).strokeRoundedRect(-13, 18, 26, 36, 8);
    body.add(g);
  }
  if (halo) {
    const flame = scene.add
      .image(1, 53, HALO_KEY)
      .setDisplaySize(26, 34)
      .setBlendMode('ADD')
      .setTint(0xffe2a0)
      .setAlpha(0.9);
    body.add(flame);
    objects.push(flame);
    if (motion) {
      scene.tweens.add({
        targets: flame,
        alpha: { from: 0.65, to: 1 },
        duration: 110,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      scene.tweens.add({
        targets: flame,
        scaleY: { from: flame.scaleY * 0.86, to: flame.scaleY * 1.1 },
        duration: 170,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
  layer.add(body);
  moving.push(body);
  objects.push(body);

  if (motion) {
    scene.tweens.add({
      targets: body,
      angle: { from: -3, to: 3 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    if (startX !== x) {
      scene.tweens.add({ targets: moving, x, duration: 380, ease: 'Sine.easeInOut' });
    }
  }
  scene[LAMP] = { body, objects };
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ bodies: number, lantern: number, lanternNext: number, lifted: number | null, caughtAt: number | null, step: number, identified: number | null, solved: boolean }} view
 */
export function render(scene, view) {
  const lampX = stopLantern(scene);
  let layer = scene[LAYER];
  if (layer?.scene) layer.removeAll(true);
  else {
    layer = scene.add.container(0, 0);
    scene[LAYER] = layer;
  }
  scene[LAST_VIEW] = view;
  const withImages = hasTextures(scene, IMAGES);
  loadLantern(scene, layer);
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
    drawLantern(scene, layer, view.lantern, lampX, view.caughtAt === view.lantern);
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
  if (result === 'error' && !reducedMotion()) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
