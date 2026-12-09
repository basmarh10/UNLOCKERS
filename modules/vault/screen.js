// @ts-check
/**
 * Module final · Le coffre-fort, rendu écran (Sara). Fiche : docs/modules/vault.md.
 *
 * Un anneau par joueur présent, de l'extérieur (dernier arrivé) vers l'intérieur : bande
 * sombre, bords et symboles de la couleur de son agent (docs/modules/README.md), cadre en
 * laiton. Les symboles sont les dessins de `glyphs.js` (les mêmes que sur les téléphones).
 * Une fenêtre claire, sous le repère, montre le symbole courant de chaque anneau, sans
 * jamais dire s'il est juste : l'écran n'indique AUCUN anneau aligné.
 * À droite : qui maintient, la jauge de vérification et, après un essai raté, le nombre
 * d'anneaux mal placés (jamais lesquels).
 */
import { prepareLayer } from '../kit/assets.js';
import { GLYPHS, GLYPH_STROKE } from './glyphs.js';

/**
 * @typedef {{ slot: string, position: number, symbol: string, holding: boolean }} VaultRing
 * @typedef {{ symbols: string[], rings: VaultRing[], holding: number, total: number,
 *   holdSeconds: number, holdRequired: number, check?: { attempt: number, wrong: number } | null,
 *   opened: boolean }} VaultView
 */

const LAYER = '__vaultLayer';
/** Durée d'une rotation d'anneau (chemin le plus court), en millisecondes. */
const ROTATE_DURATION_MS = 220;
const CX = 440;
const CY = 285;
const OUTER_RADIUS = 165;
const RING_STEP = 34;
const BAND_WIDTH = 28;
const FRAME_RADIUS = OUTER_RADIUS + 15;
const GLYPH_SIZE = 19;
const WINDOW_GLYPH_SIZE = 23;
const SIDEBAR_X = 712;

const INK = 0x0b0b0c;
const BAND_DARK = 0x16130f;
const BRASS = 0xc9a24a;
/** Fenêtre du repère : claire, la même pour tous les anneaux (ni vert ni couleur d'agent). */
const GLOW = 0xf6e6c4;
const ALERT = 0xff8a7a;
const FONT_DISPLAY = 'Limelight, Georgia, serif';
const FONT_BODY = "'IBM Plex Sans', 'Segoe UI', sans-serif";

/** Couleur par agent (docs/modules/README.md, « Personnages et places »). */
const SLOT_COLORS = /** @type {Record<string, number>} */ ({
  P1: 0x3ef0ff,
  P2: 0xffd23e,
  P3: 0xff3ea5,
  P4: 0x3eff8b,
});
/** Nom par agent (docs/modules/README.md). */
const SLOT_NAMES = /** @type {Record<string, string>} */ ({
  P1: 'Byte',
  P2: 'Crochet',
  P3: 'Mèche',
  P4: 'Vigie',
});

/** @param {number} hex */
const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Angle (radians) du symbole d'index `k` quand l'anneau est à `position` (0 = sous le
 * repère, en haut de l'écran).
 * @param {number} k
 * @param {number} position
 * @param {number} total
 */
const symbolAngle = (k, position, total) => ((k - position) / total) * Math.PI * 2 - Math.PI / 2;

/** Écart le plus court (positif ou négatif) de `from` à `to` sur un cercle de `total` pas. */
function shortestDelta(from, to, total) {
  let d = to - from;
  d -= total * Math.round(d / total);
  return d;
}

/** @param {number} t */
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/**
 * Dessine un symbole de `glyphs.js` centré en (x, y), dans un carré de `size` pixels.
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {string} id
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @param {number} color
 */
function drawGlyph(g, id, x, y, size, color) {
  const s = size / 100;
  const px = (/** @type {number} */ v) => x + (v - 50) * s;
  const py = (/** @type {number} */ v) => y + (v - 50) * s;
  g.lineStyle(Math.max(1.4, GLYPH_STROKE * s), color, 1);
  g.fillStyle(color, 1);
  for (const shape of GLYPHS[id] ?? []) {
    if (shape.k === 'circle') {
      if (shape.fill) g.fillCircle(px(shape.x), py(shape.y), shape.r * s);
      else g.strokeCircle(px(shape.x), py(shape.y), shape.r * s);
    } else if (shape.k === 'line') {
      g.lineBetween(px(shape.x1), py(shape.y1), px(shape.x2), py(shape.y2));
    } else if (shape.k === 'rect') {
      const [rx, ry, w, h] = [px(shape.x), py(shape.y), shape.w * s, shape.h * s];
      const r = (shape.r ?? 0) * s;
      if (shape.fill) {
        if (r > 0) g.fillRoundedRect(rx, ry, w, h, r);
        else g.fillRect(rx, ry, w, h);
      } else if (r > 0) g.strokeRoundedRect(rx, ry, w, h, r);
      else g.strokeRect(rx, ry, w, h);
    } else {
      /** @type {{ x: number, y: number }[]} */
      const points = [];
      for (let i = 0; i < shape.p.length; i += 2) {
        points.push({ x: px(shape.p[i]), y: py(shape.p[i + 1]) });
      }
      if (shape.fill) g.fillPoints(points, true);
      else g.strokePoints(points, true, true);
    }
  }
}

/**
 * Position affichée pour un anneau en cours de rotation, interpolée entre `from` et `to` par
 * le chemin le plus court, et vrai si le mouvement est terminé.
 * @param {any} scene Phaser.Scene
 * @param {{ from: number, to: number, start: number }} anim
 * @param {number} total
 */
function animatedPosition(scene, anim, total) {
  const t = Math.min(1, (scene.time.now - anim.start) / ROTATE_DURATION_MS);
  const delta = shortestDelta(anim.from, anim.to, total);
  return { position: anim.from + delta * easeOutCubic(t), done: t >= 1 };
}

/**
 * Repère les anneaux dont la position a changé depuis la dernière vue reçue et programme leur
 * rotation (chemin le plus court). Sans animation si prefers-reduced-motion.
 * @param {any} scene Phaser.Scene
 * @param {VaultView} view
 */
function scheduleRotations(scene, view) {
  const prevPositions = scene.__vaultLastPositions ?? {};
  const anims = scene.__vaultAnimations ?? {};
  const total = view.symbols.length;

  for (const ring of view.rings) {
    const before = prevPositions[ring.slot];
    if (before !== undefined && before !== ring.position) {
      if (reducedMotion()) {
        delete anims[ring.slot];
      } else {
        const existing = anims[ring.slot];
        const from = existing ? animatedPosition(scene, existing, total).position : before;
        anims[ring.slot] = { from, to: ring.position, start: scene.time.now };
      }
    }
    prevPositions[ring.slot] = ring.position;
  }

  scene.__vaultLastPositions = prevPositions;
  scene.__vaultAnimations = anims;
  if (Object.keys(anims).length > 0) ensureTicker(scene);
}

/**
 * Vue à afficher ce rendu : positions interpolées pour les anneaux en cours de rotation.
 * @param {any} scene Phaser.Scene
 * @param {VaultView} view
 */
function withDisplayPositions(scene, view) {
  const anims = scene.__vaultAnimations;
  if (!anims || Object.keys(anims).length === 0) return view;
  const total = view.symbols.length;
  const rings = view.rings.map((ring) => {
    const anim = anims[ring.slot];
    if (!anim) return ring;
    const { position, done } = animatedPosition(scene, anim, total);
    if (done) {
      delete anims[ring.slot];
      return ring;
    }
    return { ...ring, position };
  });
  return { ...view, rings };
}

/**
 * Redessine (via `render`) chaque frame tant qu'une rotation est en cours : `prepareLayer` ne
 * rejoue pas seul, et un rendu ne survient sinon qu'à l'arrivée d'une nouvelle vue du serveur.
 * @param {any} scene Phaser.Scene
 */
function ensureTicker(scene) {
  if (scene.__vaultTickFn) return;
  const tick = () => {
    const anims = scene.__vaultAnimations;
    if (!anims || Object.keys(anims).length === 0) {
      scene.events.off('update', tick);
      scene.__vaultTickFn = null;
      return;
    }
    const view = scene.__vaultLastView;
    if (view) render(scene, view);
  };
  scene.__vaultTickFn = tick;
  scene.events.on('update', tick);
}

/**
 * Remet à zéro l'état d'animation si le calque a été détruit (redémarrage de la scène) : même
 * signal que `prepareLayer` utilise pour détecter un calque périmé.
 * @param {any} scene Phaser.Scene
 */
function resetIfStale(scene) {
  if (scene[LAYER]?.scene) return;
  if (scene.__vaultTickFn) scene.events.off('update', scene.__vaultTickFn);
  scene.__vaultTickFn = null;
  scene.__vaultLastView = null;
  scene.__vaultLastPositions = null;
  scene.__vaultAnimations = null;
}

/**
 * Plaque en laiton du coffre, moyeu central et repère doré fixe, au-dessus du cadre.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {boolean} everyone toute l'équipe maintient (cadre plus lumineux)
 */
function drawFrame(scene, layer, everyone) {
  const g = scene.add.graphics();
  g.fillStyle(BAND_DARK, 1).fillCircle(CX, CY, FRAME_RADIUS);
  g.lineStyle(everyone ? 7 : 5, BRASS, 1).strokeCircle(CX, CY, FRAME_RADIUS);
  g.lineStyle(2, BRASS, 0.5).strokeCircle(CX, CY, FRAME_RADIUS - 9);
  // Rivets de la plaque
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle(BRASS, 0.8).fillCircle(
      CX + Math.cos(a) * (FRAME_RADIUS - 4),
      CY + Math.sin(a) * (FRAME_RADIUS - 4),
      2,
    );
  }
  const tipY = CY - FRAME_RADIUS - 8;
  const baseY = tipY - 18;
  g.fillStyle(BRASS, 1).fillTriangle(CX - 11, baseY, CX + 11, baseY, CX, tipY);
  layer.add(g);
}

/**
 * Moyeu central du coffre (poignée à quatre branches), dessiné par-dessus les anneaux.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {number} radius rayon libre au centre
 */
function drawHub(scene, layer, radius) {
  const r = Math.min(40, radius);
  const g = scene.add.graphics();
  g.fillStyle(0x221c14, 1).fillCircle(CX, CY, r);
  g.lineStyle(3, BRASS, 1).strokeCircle(CX, CY, r);
  g.lineStyle(5, BRASS, 0.9);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.lineBetween(CX, CY, CX + Math.cos(a) * (r - 8), CY + Math.sin(a) * (r - 8));
  }
  g.fillStyle(BRASS, 1).fillCircle(CX, CY, 7);
  layer.add(g);
}

/**
 * Fenêtre claire sous le repère, la même pour tous les anneaux : on y lit le symbole courant
 * de chaque anneau, sans savoir s'il est juste.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {number} innerRadius
 */
function drawWindow(scene, layer, innerRadius) {
  const g = scene.add.graphics();
  const top = CY - OUTER_RADIUS - BAND_WIDTH / 2 + 1;
  const bottom = CY - innerRadius + BAND_WIDTH / 2 - 1;
  g.fillStyle(GLOW, 0.13).fillRoundedRect(CX - 17, top, 34, bottom - top, 6);
  g.lineStyle(2, BRASS, 0.9).strokeRoundedRect(CX - 17, top, 34, bottom - top, 6);
  layer.add(g);
}

/**
 * Un anneau : bande sombre bordée de la couleur de l'agent (bords plus marqués s'il
 * maintient), ses symboles dessinés dessus dans cette même couleur. Celui sous le repère est
 * un peu plus grand et plus clair, quel qu'il soit.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {VaultRing} ring
 * @param {string[]} symbols
 * @param {number} radius
 */
function drawRing(scene, layer, ring, symbols, radius) {
  const color = SLOT_COLORS[ring.slot] ?? BRASS;
  const edgeWidth = ring.holding ? 4 : 2;

  const band = scene.add.graphics();
  band.lineStyle(BAND_WIDTH, BAND_DARK, 1).strokeCircle(CX, CY, radius);
  if (ring.holding) band.lineStyle(BAND_WIDTH, color, 0.16).strokeCircle(CX, CY, radius);
  band.lineStyle(edgeWidth, color, 1).strokeCircle(CX, CY, radius + BAND_WIDTH / 2 - 1);
  band.lineStyle(edgeWidth, color, 1).strokeCircle(CX, CY, radius - BAND_WIDTH / 2 + 1);
  layer.add(band);

  const g = scene.add.graphics();
  const nearest = ((Math.round(ring.position) % symbols.length) + symbols.length) % symbols.length;
  symbols.forEach((id, k) => {
    const a = symbolAngle(k, ring.position, symbols.length);
    const x = CX + Math.cos(a) * radius;
    const y = CY + Math.sin(a) * radius;
    const current = k === nearest;
    drawGlyph(g, id, x, y, current ? WINDOW_GLYPH_SIZE : GLYPH_SIZE, current ? GLOW : color);
  });
  layer.add(g);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {object} [style]
 */
function label(scene, x, y, text, style = {}) {
  return scene.add.text(x, y, text, {
    fontFamily: FONT_BODY,
    fontSize: '15px',
    color: '#c7d0ca',
    ...style,
  });
}

/**
 * Qui maintient, jauge de vérification et verdict du dernier essai (nombre seulement).
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {VaultView} view
 */
function drawSidebar(scene, layer, view) {
  let y = 108;
  layer.add(
    label(scene, SIDEBAR_X, y, 'MAINTIEN COMMUN', {
      fontFamily: FONT_DISPLAY,
      fontSize: '16px',
      color: cssColor(BRASS),
    }),
  );
  y += 36;
  const sorted = [...view.rings].sort((a, b) => a.slot.localeCompare(b.slot));
  for (const ring of sorted) {
    const color = SLOT_COLORS[ring.slot] ?? BRASS;
    const name = SLOT_NAMES[ring.slot] ?? ring.slot;
    const dot = scene.add.graphics();
    if (ring.holding) dot.fillStyle(color, 1).fillCircle(SIDEBAR_X + 7, y, 7);
    dot.lineStyle(2, color, 1).strokeCircle(SIDEBAR_X + 7, y, 7);
    layer.add(dot);
    layer.add(
      label(scene, SIDEBAR_X + 24, y, `${name} · ${ring.holding ? 'maintient' : 'en attente'}`, {
        color: ring.holding ? cssColor(GLOW) : '#8f9c94',
      }).setOrigin(0, 0.5),
    );
    y += 28;
  }

  y += 8;
  const everyone = view.total > 0 && view.holding === view.total;
  layer.add(
    label(
      scene,
      SIDEBAR_X,
      y,
      view.opened
        ? 'Coffre ouvert'
        : everyone
          ? 'Vérification…'
          : `${view.holding} / ${view.total} maintiennent`,
      { color: everyone || view.opened ? cssColor(GLOW) : '#c7d0ca' },
    ),
  );

  y += 28;
  const barW = 200;
  const barH = 12;
  const bar = scene.add.graphics();
  bar.fillStyle(0x1c2420, 1).fillRoundedRect(SIDEBAR_X, y, barW, barH, 6);
  const progress = view.holdRequired ? Math.min(1, view.holdSeconds / view.holdRequired) : 0;
  if (progress > 0) bar.fillStyle(BRASS, 1).fillRoundedRect(SIDEBAR_X, y, barW * progress, barH, 6);
  bar.lineStyle(1, INK, 1).strokeRoundedRect(SIDEBAR_X, y, barW, barH, 6);
  layer.add(bar);

  y += 30;
  if (view.check && !view.opened) {
    const { attempt, wrong } = view.check;
    const plural = wrong > 1 ? 's' : '';
    layer.add(
      label(scene, SIDEBAR_X, y, `Essai ${attempt} raté`, {
        fontSize: '14px',
        color: cssColor(ALERT),
      }),
    );
    layer.add(
      label(
        scene,
        SIDEBAR_X,
        y + 20,
        `${wrong} ${wrong > 1 ? 'anneaux' : 'anneau'} mal placé${plural}`,
        {
          fontFamily: FONT_DISPLAY,
          fontSize: '19px',
          color: cssColor(ALERT),
        },
      ),
    );
    y += 56;
  }
  layer.add(
    label(
      scene,
      SIDEBAR_X,
      y,
      'Le coffre ne vérifie que si\ntoute l’équipe maintient\nen même temps.',
      { fontSize: '13px', color: '#8f9c94', lineSpacing: 3 },
    ),
  );
}

/**
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 */
function drawOpened(scene, layer) {
  // Lueur stable (reste affichée) + une impulsion en plus si les animations sont permises.
  layer.add(scene.add.circle(CX, CY, FRAME_RADIUS, GLOW, 0.12));
  if (!reducedMotion()) {
    const pulse = scene.add.circle(CX, CY, FRAME_RADIUS, GLOW, 0);
    layer.add(pulse);
    scene.tweens.add({ targets: pulse, fillAlpha: 0.3, duration: 260, yoyo: true, repeat: 2 });
  }
  layer.add(
    scene.add
      .text(CX, CY + FRAME_RADIUS + 26, 'LE COFFRE EST OUVERT', {
        fontFamily: FONT_DISPLAY,
        fontSize: '20px',
        color: cssColor(BRASS),
      })
      .setOrigin(0.5),
  );
}

/**
 * @param {any} scene Phaser.Scene
 * @param {VaultView} view
 */
export function render(scene, view) {
  resetIfStale(scene);
  scene.__vaultLastView = view;
  scheduleRotations(scene, view);
  const displayView = withDisplayPositions(scene, view);

  const { layer } = prepareLayer(scene, LAYER, displayView, {}, render);
  const everyone = view.total > 0 && view.holding === view.total;
  drawFrame(scene, layer, everyone);
  const count = displayView.rings.length;
  const innerRadius = OUTER_RADIUS - Math.max(0, count - 1) * RING_STEP;
  // L'extérieur est le dernier joueur arrivé (docs/modules/vault.md).
  [...displayView.rings]
    .reverse()
    .forEach((ring, i) =>
      drawRing(scene, layer, ring, displayView.symbols, OUTER_RADIUS - i * RING_STEP),
    );
  drawWindow(scene, layer, innerRadius);
  drawHub(scene, layer, innerRadius - BAND_WIDTH / 2 - 4);
  drawSidebar(scene, layer, displayView);
  if (displayView.opened) drawOpened(scene, layer);
  return layer;
}

/**
 * @param {any} scene Phaser.Scene
 * @param {{ moduleId: string, slot: string | null, result: 'ok' | 'error' | 'solved' }} payload
 */
export function onResult(scene, payload) {
  const layer = scene[LAYER];
  if (!layer || payload.result !== 'error') return;
  if (!reducedMotion()) {
    scene.tweens.add({ targets: layer, x: 6, duration: 45, yoyo: true, repeat: 4 });
  }
}

export default { render, onResult };
