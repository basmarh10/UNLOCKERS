// @ts-check
/**
 * Module final · Le coffre-fort, rendu écran (Sara). Fiche : docs/modules/vault.md.
 *
 * Un anneau par joueur présent, de l'extérieur (dernier arrivé) vers l'intérieur : bande
 * sombre, bords et symboles de la couleur de son agent (docs/modules/README.md), cadre en
 * laiton. Celui sous le repère est agrandi ; aligné, il passe dans une case claire tenue
 * entièrement dans la bande (jamais vert : c'est la couleur de Vigie). À droite, l'état de
 * chaque agent (✓ si aligné) et la jauge de maintien simultané.
 */
import { prepareLayer } from '../kit/assets.js';

/**
 * @typedef {{ slot: string, position: number, symbol: string, aligned: boolean, holding: boolean }} VaultRing
 * @typedef {{ symbols: string[], rings: VaultRing[], holding: number, total: number,
 *   holdSeconds: number, holdRequired: number, opened: boolean }} VaultView
 */

const LAYER = '__vaultLayer';
/** Durée d'une rotation d'anneau (chemin le plus court), en millisecondes. */
const ROTATE_DURATION_MS = 200;
const CX = 440;
const CY = 280;
const OUTER_RADIUS = 165;
const RING_STEP = 34;
const FRAME_RADIUS = OUTER_RADIUS + 14;
const SIDEBAR_X = 730;

const INK = 0x0b0b0c;
const BAND_DARK = 0x16130f;
const BRASS = 0xc9a24a;
/** Case d'alignement : ni vert (couleur de Vigie, P4), ni la couleur d'un autre agent. */
const GLOW = 0xf6e6c4;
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
 * Angle (radians) du symbole d'index `k` quand la molette est à `position` (0 = sous le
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
 * rotation (chemin le plus court, ~200 ms). Sans animation si prefers-reduced-motion.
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
 * Vue à afficher ce rendu : positions interpolées pour les anneaux en cours de rotation
 * (alignement masqué tant que le mouvement n'est pas fini), vue reçue sinon.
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
    return { ...ring, position, aligned: false };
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
 * Plaque en laiton du coffre et repère doré fixe, bien au-dessus et en dehors du cadre (pas
 * sous le titre ni le chrono de GameScene).
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 */
function drawFrame(scene, layer) {
  const g = scene.add.graphics();
  g.fillStyle(BAND_DARK, 1).fillCircle(CX, CY, FRAME_RADIUS);
  g.lineStyle(5, BRASS, 1).strokeCircle(CX, CY, FRAME_RADIUS);
  g.lineStyle(2, BRASS, 0.5).strokeCircle(CX, CY, FRAME_RADIUS - 9);

  const tipY = CY - FRAME_RADIUS - 10;
  const baseY = tipY - 18;
  g.fillStyle(BRASS, 1).fillTriangle(CX - 11, baseY, CX + 11, baseY, CX, tipY);
  layer.add(g);
}

/**
 * Un anneau : bande sombre bordée de la couleur de l'agent (bords plus marqués s'il
 * maintient), ses symboles posés dessus dans cette même couleur. Celui sous le repère est
 * agrandi ; aligné, il passe dans une case claire tenue entièrement dans la bande.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {VaultRing} ring
 * @param {string[]} symbols
 * @param {number} radius
 */
function drawRing(scene, layer, ring, symbols, radius) {
  const color = SLOT_COLORS[ring.slot] ?? BRASS;
  const bandWidth = ring.holding ? 26 : 22;
  const edgeWidth = ring.holding ? 3 : 2;

  const band = scene.add.graphics();
  band.lineStyle(bandWidth, BAND_DARK, 1).strokeCircle(CX, CY, radius);
  band.lineStyle(edgeWidth, color, 1).strokeCircle(CX, CY, radius + bandWidth / 2 - 1);
  band.lineStyle(edgeWidth, color, 1).strokeCircle(CX, CY, radius - bandWidth / 2 + 1);
  layer.add(band);

  symbols.forEach((sym, k) => {
    const current = k === ring.position;
    const a = symbolAngle(k, ring.position, symbols.length);
    const x = CX + Math.cos(a) * radius;
    const y = CY + Math.sin(a) * radius;

    if (current && ring.aligned) {
      // Case claire tenue dans l'épaisseur de la bande : jamais de chevauchement.
      const caseH = bandWidth - 6;
      const caseW = caseH + 4;
      const box = scene.add.graphics();
      box.fillStyle(GLOW, 1).fillRoundedRect(x - caseW / 2, y - caseH / 2, caseW, caseH, 4);
      layer.add(box);
      layer.add(
        scene.add
          .text(x, y, sym, {
            fontFamily: FONT_BODY,
            fontSize: '15px',
            fontStyle: 'bold',
            color: cssColor(INK),
          })
          .setOrigin(0.5),
      );
      return;
    }

    layer.add(
      scene.add
        .text(x, y, sym, {
          fontFamily: FONT_BODY,
          fontSize: current ? '16px' : '12px',
          fontStyle: current ? 'bold' : 'normal',
          color: cssColor(color),
        })
        .setOrigin(0.5),
    );
  });
}

/**
 * Liste des agents (aligné ✓ / tourne…) et jauge de maintien simultané.
 * @param {any} scene Phaser.Scene
 * @param {any} layer
 * @param {VaultView} view
 */
function drawSidebar(scene, layer, view) {
  let y = 130;
  const sorted = [...view.rings].sort((a, b) => a.slot.localeCompare(b.slot));
  for (const ring of sorted) {
    const color = SLOT_COLORS[ring.slot] ?? BRASS;
    const name = SLOT_NAMES[ring.slot] ?? ring.slot;
    layer.add(scene.add.circle(SIDEBAR_X, y, 5, color, 1));
    layer.add(
      scene.add
        .text(
          SIDEBAR_X + 14,
          y,
          `${ring.slot} ${name} · ${ring.aligned ? 'aligné ✓' : 'tourne…'}`,
          {
            fontFamily: FONT_BODY,
            fontSize: '13px',
            color: ring.aligned ? cssColor(GLOW) : '#c7d0ca',
          },
        )
        .setOrigin(0, 0.5),
    );
    y += 24;
  }

  y += 14;
  layer.add(
    scene.add.text(SIDEBAR_X, y, `${view.holding} / ${view.total} agents maintiennent`, {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: '#c7d0ca',
    }),
  );

  y += 24;
  const barW = 150;
  const barH = 10;
  const bar = scene.add.graphics();
  bar.fillStyle(0x1c2420, 1).fillRoundedRect(SIDEBAR_X, y, barW, barH, 5);
  const progress = view.holdRequired ? Math.min(1, view.holdSeconds / view.holdRequired) : 0;
  if (progress > 0) bar.fillStyle(BRASS, 1).fillRoundedRect(SIDEBAR_X, y, barW * progress, barH, 5);
  bar.lineStyle(1, INK, 1).strokeRoundedRect(SIDEBAR_X, y, barW, barH, 5);
  layer.add(bar);
  layer.add(
    scene.add
      .text(SIDEBAR_X + barW + 10, y + barH / 2, `${view.holdSeconds}/${view.holdRequired}s`, {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#8f9c94',
      })
      .setOrigin(0, 0.5),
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
      .text(CX, CY + OUTER_RADIUS + 30, 'LE COFFRE EST OUVERT', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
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
  drawFrame(scene, layer);
  // L'extérieur est le dernier joueur arrivé (docs/modules/vault.md).
  [...displayView.rings]
    .reverse()
    .forEach((ring, i) =>
      drawRing(scene, layer, ring, displayView.symbols, OUTER_RADIUS - i * RING_STEP),
    );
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
