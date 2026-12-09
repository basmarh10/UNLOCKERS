// @ts-check
/**
 * Énigme « Le codex miroir » (rendu sur l'écran commun, Phaser 3, Alan).
 * Contrat : `render(scene, view)` et `onResult(scene, result)`. Zone de 960 × 540, le HUD
 * de la coquille occupe le haut (y < 90) : tout le contenu reste dessous.
 * `view` : `{ parts: [{ id, number, active }], progress, total, solved, lastPress }`.
 *
 * Une page du carnet de Léonard : parchemin jauni, écriture en miroir en fond, et la
 * machine volante dessinée à la plume. Chaque pièce est dessinée (drawings.js), numérotée,
 * à sa place sur la machine, et s'anime quand l'opérateur l'actionne.
 * Les dessins SVG deviennent des textures au premier rendu (aucun téléchargement) ;
 * en attendant, une version simple (numéros seuls) reste lisible.
 */
import { prepareLayer } from '../kit/assets.js';
import { DRAWINGS, frameSvg, partSvg } from './drawings.js';

const C = Object.freeze({
  parchment: 0xeedcb3,
  parchmentEdge: 0xc9a66b,
  paper: 0xf3e6c8,
  stain: 0xb48a4e,
  ink: 0x4a2e17,
  inkDark: 0x2a1a0d,
  gold: 0xe2b55a,
});
const INK = '#4a2e17';
const FONT_PEN = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif";
const FONT_HAND = "'Segoe Script', 'Lucida Handwriting', 'Brush Script MT', cursive";
const LAYER = '__codexLayer';
const SEEN = '__codexSeenRevision';
const ANIMATED = '__codexAnimated';
const LOADING = '__codexLoading';

/** Page du carnet (sous le HUD). */
export const PAGE = Object.freeze({ x: 34, y: 96, w: 892, h: 436 });

/** Décor commun de Florence (modules/kit/backgrounds). */
const IMAGES = Object.freeze({
  'florence-bg': new URL('../kit/backgrounds/florence-1503.webp', import.meta.url).href,
});

/**
 * Place de chaque pièce sur la machine : point d'ancrage (x, y) du dessin, largeur affichée,
 * pastille du numéro (nx, ny). L'aile est une paire : l'aile gauche (x = mirror) est la
 * droite en miroir.
 * @type {Readonly<Record<string, { x: number, y: number, w: number, nx: number, ny: number, mirror?: number }>>}
 */
export const PLACES = Object.freeze({
  vite: { x: 480, y: 214, w: 128, nx: 566, ny: 168 },
  ala: { x: 534, y: 334, w: 286, nx: 838, ny: 232, mirror: 426 },
  ruota: { x: 480, y: 378, w: 84, nx: 530, ny: 420 },
  corda: { x: 274, y: 372, w: 92, nx: 222, ny: 392 },
  leva: { x: 396, y: 448, w: 100, nx: 336, ny: 470 },
  vela: { x: 670, y: 424, w: 118, nx: 778, ny: 380 },
});
const ORDER = Object.keys(PLACES);

/** Écriture en miroir décorative (italien de carnet, pas une consigne). */
const SCRIPT = Object.freeze([
  {
    x: 66,
    y: 146,
    align: 0,
    lines: [
      'Della macchina per volare:',
      'come l’uccello batte l’ale,',
      'cosí la vite d’aria sale.',
    ],
  },
  {
    x: 894,
    y: 146,
    align: 1,
    lines: ['La corda tira la ruota,', 'la leva muove le ali,', 'la vela tiene il vento.'],
  },
  { x: 66, y: 470, align: 0, lines: ['foglio XII', 'Firenze, 1503'] },
  { x: 894, y: 486, align: 1, lines: ['pruova con la leva'] },
]);

/** Prefers-reduced-motion : ni secousse ni boucle. */
const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Clé de texture d'un dessin. @param {string} id */
const keyOf = (id) => `codex-part-${id}`;
const FRAME_KEY = 'codex-frame';

/**
 * Fabrique les textures des dessins à partir des SVG (une seule fois par jeu).
 * Renvoie vrai si elles sont prêtes ; sinon lance la fabrication et appelle `onReady`.
 * @param {any} scene
 * @param {() => void} onReady
 */
function ensureDrawings(scene, onReady) {
  const wanted = [
    [FRAME_KEY, frameSvg(2)],
    // Rastérisé à 3 fois la taille affichée : net même sur un grand écran (hidpi.js).
    ...ORDER.map((id) => [keyOf(id), partSvg(id, Math.ceil((3 * PLACES[id].w) / DRAWINGS[id].w))]),
  ];
  const missing = wanted.filter(([key]) => !scene.textures?.exists(key));
  if (missing.length === 0) return true;
  const ImageCtor = globalThis.Image;
  if (!ImageCtor || scene[LOADING]) return false;
  scene[LOADING] = true;
  let left = missing.length;
  const done = () => {
    left -= 1;
    if (left > 0) return;
    scene[LOADING] = false;
    if (wanted.every(([key]) => scene.textures.exists(key))) onReady();
  };
  for (const [key, svg] of missing) {
    const img = new ImageCtor();
    img.onload = () => {
      if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
      done();
    };
    img.onerror = done;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return false;
}

/**
 * Petit hasard déterministe (le même dessin d'un rendu à l'autre).
 * @param {number} n
 */
const wobble = (n) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Page de parchemin aux bords irréguliers, taches et ombre.
 * @param {any} g Phaser.GameObjects.Graphics
 */
function drawPage(g) {
  const { x, y, w, h } = PAGE;
  /** @type {{ x: number, y: number }[]} */
  const edge = [];
  for (let i = 0; i < 36; i += 1) edge.push({ x: x + (w * i) / 36, y: y + wobble(i) * 4 });
  for (let i = 0; i < 12; i += 1) edge.push({ x: x + w - wobble(i + 50) * 4, y: y + (h * i) / 12 });
  for (let i = 0; i < 36; i += 1)
    edge.push({ x: x + w - (w * i) / 36, y: y + h - wobble(i + 90) * 5 });
  for (let i = 0; i < 12; i += 1)
    edge.push({ x: x + wobble(i + 140) * 4, y: y + h - (h * i) / 12 });
  g.fillStyle(0x0b0b0c, 0.55);
  g.fillPoints(
    edge.map((p) => ({ x: p.x + 7, y: p.y + 8 })),
    true,
  );
  g.fillStyle(C.parchmentEdge, 1);
  g.fillPoints(edge, true);
  g.fillStyle(C.parchment, 1);
  g.fillRoundedRect(x + 10, y + 10, w - 20, h - 20, 18);
  // Taches et jaunissement
  const stains = [
    [140, 470, 90, 0.1],
    [820, 150, 70, 0.08],
    [610, 250, 120, 0.05],
    [300, 210, 60, 0.07],
    [860, 470, 50, 0.1],
  ];
  for (const [sx, sy, r, a] of stains) {
    g.fillStyle(C.stain, a);
    g.fillEllipse(sx, sy, r * 2, r * 1.4);
    g.fillStyle(C.stain, a * 0.7);
    g.fillEllipse(sx + r * 0.2, sy - r * 0.1, r * 1.2, r * 0.8);
  }
  g.lineStyle(2, C.stain, 0.35);
  g.strokeRoundedRect(x + 10, y + 10, w - 20, h - 20, 18);
}

/**
 * Pastille du numéro, écrite à la plume (pleine quand la pièce est actionnée).
 * @param {any} scene
 * @param {any} parent
 * @param {number} x
 * @param {number} y
 * @param {number} number
 * @param {boolean} active
 */
function drawNumber(scene, parent, x, y, number, active) {
  const g = scene.add.graphics();
  if (active) g.fillStyle(C.gold, 0.35).fillCircle(x, y, 25);
  g.fillStyle(active ? C.ink : C.paper, 1).fillCircle(x, y, 16);
  g.lineStyle(2.2, C.ink, 1).strokeCircle(x, y, 16);
  g.lineStyle(1, C.ink, 0.5).strokeCircle(x + 1, y - 1, 18.5);
  parent.add(g);
  parent.add(
    scene.add
      .text(x, y, String(number), {
        fontFamily: FONT_PEN,
        fontSize: '22px',
        fontStyle: 'bold italic',
        color: active ? '#f3e6c8' : INK,
      })
      .setOrigin(0.5),
  );
}

/**
 * Tache d'encre (erreur) : elle reste jusqu'au prochain appui.
 * @param {any} scene
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 */
function inkBlot(scene, x, y, seed) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(C.inkDark, 0.85);
  const blob = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r = 15 + wobble(seed + i) * 11;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.85 };
  });
  g.fillPoints(blob, true);
  for (let i = 0; i < 7; i += 1) {
    const a = wobble(seed + 30 + i) * Math.PI * 2;
    const d = 30 + wobble(seed + 60 + i) * 22;
    g.fillCircle(Math.cos(a) * d, Math.sin(a) * d, 2 + wobble(seed + 90 + i) * 4);
  }
  return g;
}

/**
 * Animation d'une pièce : `press` (on vient de l'actionner) ou boucle tranquille (active).
 * @param {any} scene
 * @param {string} id
 * @param {any[]} images  dessin(s) de la pièce (deux pour l'aile)
 * @param {'press' | 'idle'} mode
 */
function animate(scene, id, images, mode) {
  const [main, mirror] = images;
  const press = mode === 'press';
  const loop = { ease: 'Sine.easeInOut', yoyo: true, repeat: press ? 2 : -1 };
  if (id === 'ruota') {
    // La roue tourne
    scene.tweens.add({
      targets: main,
      angle: 360,
      duration: press ? 900 : 7000,
      ease: press ? 'Cubic.easeOut' : 'Linear',
      repeat: press ? 0 : -1,
    });
  } else if (id === 'vite') {
    // La vis aérienne pivote sur son mât
    scene.tweens.add({ targets: main, scaleX: -main.scaleX, duration: press ? 220 : 900, ...loop });
  } else if (id === 'ala') {
    // Les ailes battent
    const angle = press ? 20 : 6;
    const duration = press ? 220 : 1200;
    scene.tweens.add({ targets: main, angle: -angle, duration, ...loop });
    if (mirror) scene.tweens.add({ targets: mirror, angle, duration, ...loop });
  } else if (id === 'vela') {
    // La voile se gonfle
    scene.tweens.add({
      targets: main,
      scaleX: main.scaleX * (press ? 1.22 : 1.07),
      duration: press ? 300 : 1500,
      ...loop,
      repeat: press ? 1 : -1,
    });
  } else if (id === 'corda' && press) {
    // La corde se tend
    scene.tweens.add({
      targets: main,
      scaleY: main.scaleY * 1.14,
      duration: 160,
      ease: 'Quad.easeOut',
      yoyo: true,
      repeat: 2,
    });
  } else if (id === 'leva' && press) {
    // Le levier s'abaisse
    scene.tweens.add({
      targets: main,
      angle: main.angle - 16,
      duration: 220,
      ease: 'Quad.easeOut',
      yoyo: true,
      repeat: 1,
    });
  }
}

/**
 * @typedef {{ part: number, revision: number, result: string }} Press
 * @typedef {{ parts: { id?: string, number: number, active: boolean }[], progress: number, total: number, solved: boolean, lastPress?: Press | null }} ScreenView
 */

/**
 * @param {any} scene Phaser.Scene
 * @param {ScreenView} view
 */
export function render(scene, view) {
  // Les animations du rendu précédent visent des objets qui vont disparaître.
  if (scene[ANIMATED]?.length) scene.tweens?.killTweensOf(scene[ANIMATED]);
  scene[ANIMATED] = [];
  const { layer, ready: bgReady } = prepareLayer(scene, LAYER, view, IMAGES, render, 'florence-bg');
  const drawn = ensureDrawings(scene, () => {
    if (scene[LAYER]?.scene) render(scene, scene[`${LAYER}View`]);
  });
  const motion = !calm();

  // Un appui pas encore montré ? (jamais au premier rendu : pas de rejeu à la reconnexion)
  const press = view.lastPress ?? null;
  const seen = scene[SEEN];
  const fresh = Boolean(drawn && press && seen !== undefined && seen !== press.revision);
  if (drawn) scene[SEEN] = press?.revision ?? 0;

  const page = scene.add.graphics();
  layer.add(page);
  if (bgReady) page.fillStyle(0x0b0b0c, 0.35).fillRect(0, 90, 960, 450);
  drawPage(page);

  // Écriture en miroir de Léonard, à l'encre pâle
  for (const block of SCRIPT) {
    layer.add(
      scene.add
        .text(block.x, block.y, block.lines.join('\n'), {
          fontFamily: FONT_HAND,
          fontSize: '15px',
          fontStyle: 'italic',
          color: '#6b4423',
          align: block.align ? 'right' : 'left',
          lineSpacing: 4,
        })
        .setOrigin(block.align, 0)
        .setFlipX(true)
        .setAlpha(0.32),
    );
  }

  layer.add(
    scene.add
      .text(480, 124, 'Actionnez les pièces dans l’ordre du codex.', {
        fontFamily: FONT_PEN,
        fontSize: '21px',
        fontStyle: 'italic',
        color: INK,
      })
      .setOrigin(0.5),
  );

  const machine = scene.add.container(0, 0);
  layer.add(machine);
  if (drawn) machine.add(scene.add.image(480, 270, FRAME_KEY).setDisplaySize(960, 540));

  /** @type {{ id: string, number: number, active: boolean, images: any[] }[]} */
  const placed = [];
  view.parts.forEach((part, i) => {
    const id = part.id && PLACES[part.id] ? part.id : ORDER[i % ORDER.length];
    const place = PLACES[id];
    const d = DRAWINGS[id];
    /** @type {any[]} */
    const images = [];
    if (drawn) {
      for (const flip of place.mirror === undefined ? [false] : [false, true]) {
        const img = scene.add
          .image(flip ? place.mirror : place.x, place.y, keyOf(id))
          // Image retournée : la charnière est de l'autre côté du dessin.
          .setOrigin(flip ? 1 - d.origin[0] : d.origin[0], d.origin[1])
          .setDisplaySize(place.w, (d.h * place.w) / d.w)
          .setFlipX(flip)
          .setAlpha(part.active ? 1 : 0.8);
        machine.add(img);
        images.push(img);
      }
      // Pièces actionnées au repos : corde tendue, levier abaissé.
      if (part.active && id === 'corda') images[0].scaleY *= 1.06;
      if (part.active && id === 'leva') images[0].setAngle(-14);
    } else {
      const g = scene.add.graphics();
      g.lineStyle(2, C.ink, 0.6).strokeCircle(place.nx, place.ny + 36, 20);
      machine.add(g);
    }
    placed.push({ id, number: part.number, active: part.active, images });
    scene[ANIMATED].push(...images);
  });
  // Numéros par-dessus les dessins
  for (const p of placed)
    drawNumber(scene, machine, PLACES[p.id].nx, PLACES[p.id].ny, p.number, p.active);

  // Animations : boucles des pièces actives, puis l'appui qu'on vient de recevoir
  const pressed = fresh && press ? placed.find((p) => p.number === press.part) : undefined;
  if (motion) {
    for (const p of placed) {
      if (p.active && p.images.length > 0 && p !== pressed) animate(scene, p.id, p.images, 'idle');
    }
  }
  if (pressed && press) showPress(scene, machine, pressed, press, motion);

  if (view.solved && motion) {
    // La machine décolle doucement de la page
    scene[ANIMATED].push(machine);
    scene.tweens.add({
      targets: machine,
      y: -10,
      duration: 1600,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  drawCounter(scene, layer, view);
  return layer;
}

/**
 * Retour visuel de l'appui : pièce qui s'anime, ou secousse et tache d'encre en cas d'erreur.
 * @param {any} scene
 * @param {any} machine
 * @param {{ id: string, images: any[] }} pressed
 * @param {Press} press
 * @param {boolean} motion
 */
function showPress(scene, machine, pressed, press, motion) {
  const place = PLACES[pressed.id];
  if (press.result === 'error') {
    const center = pressed.images[0]?.getCenter?.() ?? { x: place.nx, y: place.ny + 30 };
    const blot = inkBlot(scene, center.x, center.y, press.revision * 7);
    machine.add(blot);
    scene[ANIMATED].push(blot);
    if (!motion) return;
    blot.setScale(0.2);
    scene.tweens.add({ targets: blot, scale: 1, duration: 260, ease: 'Back.easeOut' });
    for (const img of pressed.images) {
      scene.tweens.add({ targets: img, x: img.x + 5, duration: 45, yoyo: true, repeat: 4 });
    }
    return;
  }
  if (!motion) return;
  const ring = scene.add.graphics({ x: place.nx, y: place.ny });
  ring.lineStyle(3, C.gold, 1).strokeCircle(0, 0, 18);
  machine.add(ring);
  scene[ANIMATED].push(ring);
  scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 700, ease: 'Quad.easeOut' });
  animate(scene, pressed.id, pressed.images, 'press');
}

/**
 * Compteur « Pièces actionnées X / N » sur un ruban de parchemin, une goutte d'encre
 * par pièce.
 * @param {any} scene
 * @param {any} layer
 * @param {{ progress: number, total: number, solved: boolean }} view
 */
function drawCounter(scene, layer, view) {
  const [cx, cy, w, h] = [480, 506, 340, 36];
  const left = cx - w / 2;
  const right = cx + w / 2;
  const g = scene.add.graphics();
  // Bouts du ruban repliés derrière
  g.fillStyle(C.parchmentEdge, 1);
  g.fillTriangle(left - 26, cy - 12, left + 4, cy - 12, left + 4, cy + 22);
  g.fillTriangle(left - 26, cy - 12, left - 12, cy + 5, left - 26, cy + 22);
  g.fillTriangle(right + 26, cy - 12, right - 4, cy - 12, right - 4, cy + 22);
  g.fillTriangle(right + 26, cy - 12, right + 12, cy + 5, right + 26, cy + 22);
  g.fillStyle(C.paper, 1).fillRect(left, cy - h / 2, w, h);
  g.lineStyle(2, C.ink, 0.9).strokeRect(left, cy - h / 2, w, h);
  g.lineStyle(1, C.ink, 0.4).strokeRect(left + 4, cy - h / 2 + 4, w - 8, h - 8);
  layer.add(g);
  const label = view.solved
    ? 'La machine prend son envol !'
    : `Pièces actionnées  ${view.progress} / ${view.total}`;
  layer.add(
    scene.add
      .text(view.solved ? cx : cx - 40, cy, label, {
        fontFamily: FONT_PEN,
        fontSize: '19px',
        fontStyle: 'italic',
        color: INK,
      })
      .setOrigin(0.5),
  );
  if (view.solved) return;
  const drops = scene.add.graphics();
  for (let i = 0; i < view.total; i += 1) {
    const x = right - 22 - (view.total - 1 - i) * 18;
    if (i < view.progress) drops.fillStyle(C.ink, 1).fillCircle(x, cy + 1, 6);
    drops.lineStyle(1.6, C.ink, 1).strokeCircle(x, cy + 1, 6);
  }
  layer.add(drops);
}

/**
 * @param {any} scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer || result !== 'error' || calm()) return;
  scene.tweens.add({ targets: layer, x: 6, duration: 50, yoyo: true, repeat: 3 });
}

export default { render, onResult };
