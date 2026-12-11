// @ts-check
/**
 * Énigme « Les engrenages » (Florence 1503, Alan), écran commun Phaser 3 de 960 × 540.
 */
import { prepareLayer } from '../kit/assets.js';

/**
 * @typedef {'A' | 'B'} PathId
 * @typedef {{ paths: Record<PathId, string[]>, solved: boolean,
 *   engaged: { path: PathId, dir: 'cw' | 'ccw' } | null, axle: [string, string] | null }} GearsView
 * @typedef {[number, number]} Point
 */

const IMAGES = Object.freeze({
  'gears-bg': new URL('./assets/background.webp', import.meta.url).href,
  'gears-gear': new URL('./assets/gear.webp', import.meta.url).href,
});
const INK = 0x0b0b0c;
const PAPER = 0xf3e4bf;
const BRASS = 0xd7ae58;
const WOOD = 0x8b5a31;
const FONT_DOC = "'Special Elite', 'Courier New', monospace";
const LAYER = '__gearsLayer';
const RADIUS = 42;
const CRANK_X = 150;
const WING = { x: 706, y: 318 };
const WING_JOINTS = /** @type {const} */ ([
  [1, -3],
  [18, 8],
]);
const ROWS = /** @type {const} */ ([
  ['A', 213],
  ['B', 386],
]);
const TURN = 2 * Math.PI;
const FALLBACK_TEETH = 12;

/**
 * @param {any} scene Phaser.Scene
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {number} size
 */
function inkText(scene, x, y, text, size) {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT_DOC,
      fontSize: `${size}px`,
      color: '#0b0b0c',
    })
    .setOrigin(0, 0.5);
}

/**
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} color
 */
function pin(g, x, y, r, color = BRASS) {
  g.fillStyle(INK, 1).fillCircle(x, y, r);
  g.fillStyle(color, 1).fillCircle(x, y, r - 1.5);
}

/**
 * Trace les flèches dans le repère de l'écran, où les angles croissants tournent vers la droite.
 * @param {any} g Phaser.GameObjects.Graphics
 * @param {number} x
 * @param {number} y
 * @param {1 | -1} sign
 */
function circularArrow(g, x, y, sign) {
  const end = (sign * 1.5 - 0.5) * Math.PI;
  const points = Array.from({ length: 19 }, (_, i) => {
    const angle = end - sign * (i / 18) * 1.65 * Math.PI;
    return { x: x + 7 * Math.cos(angle), y: y + 7 * Math.sin(angle) };
  }).reverse();
  const tip = points[points.length - 1];
  g.lineStyle(1.6, INK, 1).strokePoints(points);
  g.fillStyle(INK, 1).fillTriangle(
    tip.x - 3.5,
    tip.y + 3.5,
    tip.x,
    tip.y - 3,
    tip.x + 3.5,
    tip.y + 3.5,
  );
}

/**
 * Une roue dans son propre conteneur, avec une demi-dent de décalage une fois sur deux.
 * @param {any} scene Phaser.Scene
 * @param {number} x
 * @param {number} y
 * @param {number} index
 * @param {boolean} brass
 */
function gear(scene, x, y, index, brass) {
  const wheel = scene.add.container(x, y);
  const hasImage = scene.textures.exists('gears-gear');
  const teeth = hasImage ? 24 : FALLBACK_TEETH;
  const restAngle = (index % 2) * (Math.PI / teeth);
  wheel.rotation = restAngle;
  if (hasImage) {
    const img = scene.add.image(0, 0, 'gears-gear');
    img.setScale((2 * RADIUS) / img.width);
    if (brass) img.setTint(0xffe3a0);
    wheel.add(img);
  } else {
    const g = scene.add.graphics();
    g.fillStyle(brass ? BRASS : 0xa8823a, 1);
    for (let i = 0; i < teeth; i += 1) {
      const a = (i * TURN) / teeth;
      g.fillCircle(Math.cos(a) * (RADIUS - 5), Math.sin(a) * (RADIUS - 5), 5);
    }
    g.fillCircle(0, 0, RADIUS - 6);
    g.lineStyle(2, INK, 1).strokeCircle(0, 0, RADIUS - 6);
    g.lineBetween(-26, 0, 26, 0).lineBetween(0, -26, 0, 26);
    pin(g, 0, 0, 11);
    wheel.add(g);
  }
  return { wheel, restAngle };
}

/**
 * Échantillonne une courbe de Bézier pour le tracé Phaser.
 * @param {Point} start
 * @param {Point} first
 * @param {Point} second
 * @param {Point} end
 */
function curve([x0, y0], [x1, y1], [x2, y2], [x3, y3]) {
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const u = 1 - t;
    const a = u ** 3;
    const b = 3 * u ** 2 * t;
    const c = 3 * u * t ** 2;
    const d = t ** 3;
    return { x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 };
  });
}

/** @param {any} g Phaser.GameObjects.Graphics */
function drawWing(g) {
  const leading = [
    ...curve([0, 0], [16, -35], [45, -62], [74, -70]),
    ...curve([74, -70], [112, -87], [161, -84], [192, -60]),
  ];
  const outline = [
    ...leading,
    ...curve([192, -60], [166, -64], [151, -53], [145, -33]),
    ...curve([145, -33], [125, -47], [105, -30], [94, -9]),
    ...curve([94, -9], [73, -23], [55, -8], [47, 11]),
    ...curve([47, 11], [28, 1], [14, 14], [0, 0]),
  ];
  const ribs = [
    curve([0, 0], [47, -38], [115, -67], [192, -60]),
    curve([0, 0], [45, -30], [105, -56], [145, -33]),
    curve([0, 0], [35, -22], [73, -34], [94, -9]),
    curve([0, 0], [19, -10], [38, -14], [47, 11]),
  ];
  g.fillStyle(0xefdbaf, 1).fillPoints(outline, true);
  g.fillStyle(0xc29a62, 0.3).fillPoints([...leading, ...ribs[0].slice().reverse()], true);
  g.lineStyle(2, INK, 1).strokePoints(outline, true);
  g.lineStyle(3.5, INK, 0.9);
  for (const rib of ribs) g.strokePoints(rib);
  g.lineStyle(1.6, WOOD, 1);
  for (const rib of ribs) g.strokePoints(rib);
  g.lineStyle(1, INK, 0.25);
  for (let i = 0; i < 7; i += 1) {
    const x = 81 + i * 7;
    const y = -40 - i * 2;
    g.lineBetween(x, y, x + 6, y - 6);
  }
  g.lineStyle(7, INK, 1).strokePoints(leading);
  g.lineStyle(4, WOOD, 1).strokePoints(leading);
  g.lineStyle(10, INK, 1).lineBetween(1, -3, 18, 8);
  g.lineStyle(6, WOOD, 1).lineBetween(1, -3, 18, 8);
  for (const [x, y] of WING_JOINTS) pin(g, x, y, 4);
}

/**
 * @param {any} scene Phaser.Scene
 * @param {GearsView} view
 */
export function render(scene, view) {
  const { layer } = prepareLayer(scene, LAYER, view, IMAGES, render);
  if (scene.textures.exists('gears-bg')) {
    layer.add(scene.add.image(480, 270, 'gears-bg').setDisplaySize(960, 540));
  }

  const sketch = scene.add.graphics();
  layer.add(sketch);
  sketch.fillStyle(INK, 0.28).fillRect(77, 131, 840, 351);
  sketch.fillStyle(PAPER, 0.85).fillRect(72, 125, 840, 351);
  sketch.lineStyle(3, INK, 1).strokeRect(72, 125, 840, 351);
  sketch.lineStyle(1, INK, 0.23).strokeRect(78, 131, 828, 339);
  for (const x of [83, 901]) {
    pin(sketch, x, 136, 3.5);
    pin(sketch, x, 465, 3.5);
  }
  sketch.fillStyle(INK, 0.85).fillRoundedRect(192, 76, 576, 42, 4);
  layer.add(
    scene.add
      .text(480, 97, 'Tourne la manivelle pour lever l’aile.', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#f7ebcc',
      })
      .setOrigin(0.5),
  );

  sketch.fillStyle(0xf7ebcc, 1).fillRoundedRect(595, 138, 295, 46, 4);
  sketch.lineStyle(1.5, INK, 1).strokeRoundedRect(595, 138, 295, 46, 4);
  circularArrow(sketch, 611, 150, 1);
  circularArrow(sketch, 611, 172, -1);
  layer.add(inkText(scene, 626, 150, "sens des aiguilles d'une montre", 13));
  layer.add(inkText(scene, 626, 172, 'sens inverse', 13));

  // Arbre vertical et poignée coudée, entre les deux roues d'entrée.
  sketch.lineStyle(12, INK, 1).lineBetween(CRANK_X, ROWS[0][1], CRANK_X, ROWS[1][1]);
  sketch.lineStyle(6, WOOD, 1).lineBetween(CRANK_X, ROWS[0][1], CRANK_X, ROWS[1][1]);
  const handle = [
    { x: CRANK_X, y: 293 },
    { x: 135, y: 293 },
    { x: 120, y: 309 },
    { x: 112, y: 309 },
  ];
  sketch.lineStyle(10, INK, 1).strokePoints(handle);
  sketch.lineStyle(6, BRASS, 1).strokePoints(handle);
  sketch.fillStyle(INK, 1).fillRoundedRect(97, 303, 24, 12, 5);
  sketch.fillStyle(WOOD, 1).fillRoundedRect(99, 305, 20, 8, 3);
  pin(sketch, CRANK_X, 293, 8);
  layer.add(inkText(scene, 168, 296, 'Manivelle', 16));

  const tracks = ROWS.map(([id, y]) => {
    // Chemin A au-dessus de sa rangée, chemin B en dessous : la poignée occupe le milieu.
    layer.add(inkText(scene, 93, id === 'A' ? y - 60 : y + 60, `Chemin ${id}`, 18));
    const names = ['Manivelle', ...view.paths[id], 'Aile'];
    const wheels = names.map((name, i) => {
      const x = CRANK_X + i * (2 * RADIUS - 6);
      const end = i === 0 || i === names.length - 1;
      const entry = gear(scene, x, y, i, end);
      layer.add(entry.wheel);
      if (!end) {
        const tag = inkText(scene, x, y + RADIUS + 15, name, 16)
          .setOrigin(0.5)
          .setBackgroundColor('#f6e8c5')
          .setPadding(4, 2);
        layer.add(tag);
      }
      return entry;
    });
    return { id, names, wheels, output: wheels[wheels.length - 1] };
  });

  const rods = scene.add.graphics();
  const canvas = scene.add.graphics();
  drawWing(canvas);
  const wing = scene.add.container(WING.x, WING.y, [canvas]);
  layer.add([rods, wing, inkText(scene, 814, 355, 'Aile', 16).setOrigin(0.5)]);

  // Chaque bielle relie un maneton excentré à un point d'attache de l'aile.
  const drawRods = () => {
    const cos = Math.cos(wing.rotation);
    const sin = Math.sin(wing.rotation);
    rods.clear();
    tracks.forEach(({ output: { wheel, restAngle } }, i) => {
      const phase = wheel.rotation - restAngle + (i === 0 ? 0.35 : -0.35);
      const x = wheel.x + 14 * Math.cos(phase);
      const y = wheel.y + 14 * Math.sin(phase);
      const [dx, dy] = WING_JOINTS[i];
      const jointX = wing.x + dx * cos - dy * sin;
      const jointY = wing.y + dx * sin + dy * cos;
      rods.lineStyle(7, INK, 1).lineBetween(x, y, jointX, jointY);
      rods.lineStyle(4, BRASS, 1).lineBetween(x, y, jointX, jointY);
      pin(rods, x, y, 5);
    });
  };

  const engaged = view.solved ? view.engaged : null;
  const active = tracks.find(({ id }) => id === engaged?.path);
  if (engaged && active) {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      wing.y -= 26;
      wing.angle = -7;
    } else {
      let sign = engaged.dir === 'cw' ? 1 : -1;
      const directions = active.names.map((name, i) => {
        const sameAxle = view.axle?.includes(active.names[i - 1]) && view.axle.includes(name);
        if (i > 0 && !sameAxle) sign *= -1;
        return sign;
      });
      // Un seul compteur garde les roues, les bielles et les battements synchronisés.
      let lifted = false;
      const spin = scene.tweens.addCounter({
        from: 0,
        to: TURN,
        duration: 3000,
        repeat: -1,
        onRepeat: () => {
          lifted = true;
        },
        onUpdate: (/** @type {any} */ tween) => {
          const phase = tween.getValue();
          const lift = lifted ? 1 : Math.sin(Math.min(phase * 0.75, Math.PI / 2));
          const flap = Math.sin(phase);
          active.wheels.forEach(({ wheel, restAngle }, i) => {
            wheel.rotation = restAngle + directions[i] * phase;
          });
          wing.y = WING.y - lift * (26 - 2 * flap);
          wing.angle = lift * (-7 + 2.5 * flap);
          drawRods();
        },
      });
      wing.once('destroy', () => spin.remove());
    }
  }
  drawRods();
  return layer;
}

/**
 * @param {any} scene Phaser.Scene
 * @param {'ok' | 'error' | 'solved' | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const layer = scene[LAYER];
  if (!layer || result !== 'error') return;
  if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    scene.tweens.add({ targets: layer, x: 8, duration: 50, yoyo: true, repeat: 3 });
  }
}

export default { render, onResult };
