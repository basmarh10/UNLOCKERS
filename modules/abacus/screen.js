// @ts-check

const WIDTH = 960;
const HEIGHT = 540;
const FONT = 'Georgia, serif';
const ENGRAVING_FONT = "'Noto Serif CJK SC', SimSun, 'Microsoft YaHei', serif";
const LABELS = ['千', '百', '十', '個'];

const FRAME_X = 200;
const FRAME_Y = 136;
const FRAME_WIDTH = 560;
const FRAME_HEIGHT = 368;
const RAIL = 24;
const TRACK_TOP = FRAME_Y + RAIL;
const TRACK_BOTTOM = FRAME_Y + FRAME_HEIGHT - RAIL;
const BAR_TOP = 244;
const BAR_BOTTOM = 259;
const BEAD_WIDTH = 96;
const BEAD_HEIGHT = 40;
const SHADOW = 24;

const PALETTES = {
  wood: ['#5a2a1a', '#713925', '#4a2216', '#2a120a'],
  brass: ['#ffd879', '#f4c25e', '#cd9639', '#b07a26'],
  darkCopper: ['#683224', '#7b3b2b', '#54251c', '#30130d'],
  copper: ['#ffcc9e', '#ed9b69', '#c46b40', '#a44d30'],
};

const PLATES = {
  brass: { metal: ['#e7c37d', '#a77639', '#c09953'], ink: '#29190d' },
  error: { metal: ['#eb9278', '#9d4034', '#b9624e'], ink: '#2c0e0a' },
  solved: { metal: ['#c5de9c', '#6f9c5e', '#9eb875'], ink: '#142314' },
};

// Les perles gardent leur position à l'écran entre deux vues.
/** @type {WeakMap<object, ReturnType<typeof buildScreen>>} */
const screens = new WeakMap();
const rodX = (/** @type {number} */ rod) => FRAME_X + 77 + rod * 135;
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {any} scene
 * @param {string} key
 * @param {number} width
 * @param {number} height
 * @param {(ctx: CanvasRenderingContext2D) => void} paint
 */
function texture(scene, key, width, height, paint) {
  if (scene.textures.exists(key)) return;
  const canvas = scene.textures.createCanvas(key, width, height);
  paint(canvas.getContext());
  canvas.refresh();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {string[]} colors
 */
function gradient(ctx, x0, y0, x1, y1, colors) {
  const fill = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 */
function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function paintDesk(ctx) {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, HEIGHT, ['#100a08', '#281914', '#382218', '#17100d']);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const lamp = ctx.createRadialGradient(442, 260, 12, 442, 260, 390);
  lamp.addColorStop(0, 'rgba(255,171,88,0.28)');
  lamp.addColorStop(0.55, 'rgba(225,126,60,0.10)');
  lamp.addColorStop(1, 'rgba(225,126,60,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Le bord du bureau, un dossier et un stylo plume dans l'ombre.
  ctx.fillStyle = gradient(ctx, 0, 338, 0, HEIGHT, [
    'rgba(108,64,41,0)',
    'rgba(108,64,41,0.22)',
    'rgba(40,20,14,0.3)',
  ]);
  ctx.fillRect(0, 338, WIDTH, HEIGHT);
  ctx.fillStyle = 'rgba(12,7,5,0.38)';
  ctx.fillRect(0, 466, WIDTH, 2);
  ctx.fillStyle = 'rgba(217,133,78,0.08)';
  ctx.fillRect(0, 468, WIDTH, 1);

  ctx.save();
  ctx.translate(24, 403);
  ctx.rotate(-0.15);
  ctx.fillStyle = '#21140e';
  roundedRect(ctx, -8, 8, 135, 117, 4);
  ctx.fillStyle = '#5b4330';
  roundedRect(ctx, -3, 5, 125, 113, 2);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 114, ['#76563b', '#4d3626']);
  roundedRect(ctx, -6, 0, 125, 110, 3);
  ctx.fillStyle = '#563d2c';
  roundedRect(ctx, 17, 15, 54, 18, 2);
  ctx.fillStyle = '#3a281e';
  for (let y = 52; y <= 88; y += 12) ctx.fillRect(18, y, 80 - (y % 5) * 6, 1);
  ctx.translate(102, 43);
  ctx.rotate(0.47);
  ctx.fillStyle = gradient(ctx, 0, 0, 8, 0, ['#211613', '#473027', '#1d1412']);
  roundedRect(ctx, 0, 0, 9, 77, 4);
  ctx.fillStyle = '#91704a';
  ctx.fillRect(0, 26, 9, 2);
  ctx.fillRect(2, 4, 1, 17);
  ctx.restore();

  const vignette = ctx.createRadialGradient(480, 290, 220, 480, 290, 555);
  vignette.addColorStop(0, 'rgba(7,4,3,0)');
  vignette.addColorStop(1, 'rgba(7,4,3,0.78)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

/** @param {CanvasRenderingContext2D} ctx */
function paintFrame(ctx) {
  ctx.translate(SHADOW - FRAME_X, SHADOW - FRAME_Y);
  const x = FRAME_X;
  const y = FRAME_Y;
  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;

  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 19;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#27160e';
  roundedRect(ctx, x, y, w, h, 17);
  ctx.shadowColor = 'transparent';

  ctx.fillStyle = gradient(ctx, x, y, x + w, y + h, ['#b07b4e', '#624028', '#4b2b1c']);
  roundedRect(ctx, x, y, w, h, 17);
  ctx.fillStyle = gradient(ctx, 0, y, 0, y + h, ['#865638', '#66402b', '#492919', '#623b25']);
  roundedRect(ctx, x + 2, y + 2, w - 4, h - 4, 15);

  // Les veines suivent les montants et les traverses.
  ctx.strokeStyle = 'rgba(36,15,8,0.28)';
  for (let i = 0; i < 5; i += 1) {
    for (const edge of [y + 6, TRACK_BOTTOM + 5]) {
      const row = edge + i * 3;
      ctx.beginPath();
      ctx.moveTo(x + 19, row);
      ctx.bezierCurveTo(x + 169, row + 4, x + 336, row - 4, x + w - 19, row + 1);
      ctx.stroke();
    }
    for (const edge of [x + 5, x + w - RAIL + 4]) {
      const col = edge + i * 3;
      ctx.beginPath();
      ctx.moveTo(col, y + 19);
      ctx.bezierCurveTo(col - 3, y + 95, col + 4, y + 220, col, y + h - 19);
      ctx.stroke();
    }
  }

  const left = x + RAIL;
  const innerWidth = w - 2 * RAIL;
  const span = TRACK_BOTTOM - TRACK_TOP;
  ctx.fillStyle = '#9b6946';
  roundedRect(ctx, left - 2, TRACK_TOP - 2, innerWidth + 4, span + 4, 8);
  ctx.fillStyle = gradient(ctx, 0, TRACK_TOP, 0, TRACK_BOTTOM, [
    '#100a08',
    '#2f1e15',
    '#26170f',
    '#140c08',
  ]);
  roundedRect(ctx, left, TRACK_TOP, innerWidth, span, 6);

  for (let rod = 0; rod < LABELS.length; rod += 1) {
    const cx = rodX(rod);
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(cx + 2, TRACK_TOP, 5, span);
    ctx.fillStyle = gradient(
      ctx,
      cx - 2,
      0,
      cx + 2,
      0,
      rod === 0 ? ['#754029', '#e3a276', '#875134'] : ['#765531', '#d2ae6c', '#8e6a39'],
    );
    ctx.fillRect(cx - 2, TRACK_TOP, 4, span);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(left, BAR_BOTTOM, innerWidth, 4);
  ctx.fillStyle = gradient(ctx, 0, BAR_TOP, 0, BAR_BOTTOM, ['#d3a66e', '#aa784b', '#6e462e']);
  ctx.fillRect(left, BAR_TOP, innerWidth, BAR_BOTTOM - BAR_TOP);
  ctx.strokeStyle = 'rgba(88,47,24,0.32)';
  ctx.beginPath();
  ctx.moveTo(left, BAR_TOP + 4);
  ctx.bezierCurveTo(
    left + 180,
    BAR_TOP + 1,
    left + 328,
    BAR_TOP + 10,
    left + innerWidth,
    BAR_TOP + 5,
  );
  ctx.stroke();

  for (let rod = 0; rod < LABELS.length; rod += 1) {
    const cx = rodX(rod);
    const cy = (BAR_TOP + BAR_BOTTOM) / 2;
    ctx.fillStyle = gradient(ctx, 0, cy - 3, 0, cy + 3, ['#ffe2a0', '#946433']);
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#704721';
    ctx.fillRect(cx - 1.5, cy, 3, 0.8);
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string[]} colors
 */
function paintBead(ctx, colors) {
  ctx.translate(4, 4);
  const w = BEAD_WIDTH;
  const h = BEAD_HEIGHT;
  const mid = w / 2;

  // Deux cônes adoucis se rejoignent sur l'arête centrale.
  ctx.beginPath();
  ctx.moveTo(mid - 10, 0);
  ctx.lineTo(mid + 10, 0);
  ctx.quadraticCurveTo(mid + 15, 0, mid + 19, 3);
  ctx.lineTo(w - 5, 14);
  ctx.quadraticCurveTo(w, 16, w, 20);
  ctx.quadraticCurveTo(w, 24, w - 5, 26);
  ctx.lineTo(mid + 19, h - 3);
  ctx.quadraticCurveTo(mid + 15, h, mid + 10, h);
  ctx.lineTo(mid - 10, h);
  ctx.quadraticCurveTo(mid - 15, h, mid - 19, h - 3);
  ctx.lineTo(5, 26);
  ctx.quadraticCurveTo(0, 24, 0, 20);
  ctx.quadraticCurveTo(0, 16, 5, 14);
  ctx.lineTo(mid - 19, 3);
  ctx.quadraticCurveTo(mid - 15, 0, mid - 10, 0);
  ctx.closePath();

  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h, colors);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();

  const facet = ctx.createLinearGradient(0, 0, 0, h);
  facet.addColorStop(0, 'rgba(255,255,255,0)');
  facet.addColorStop(0.48, 'rgba(255,255,255,0.13)');
  facet.addColorStop(0.52, 'rgba(0,0,0,0.12)');
  facet.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = facet;
  ctx.fillRect(0, 0, w, h);

  ctx.translate(mid - 9, 9);
  ctx.scale(1, 0.31);
  const shine = ctx.createRadialGradient(0, 0, 1, 0, 0, 38);
  shine.addColorStop(0, 'rgba(255,255,255,0.42)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(-38, -38, 76, 76);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string[]} colors
 */
function paintPlate(ctx, colors) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundedRect(ctx, 1, 5, 132, 60, 9);
  ctx.fillStyle = gradient(ctx, 0, 2, 0, 62, colors);
  roundedRect(ctx, 1, 2, 132, 60, 8);
  ctx.strokeStyle = 'rgba(53,29,17,0.55)';
  ctx.beginPath();
  ctx.roundRect(5, 6, 124, 52, 5);
  ctx.stroke();
  for (const x of [11, 123]) {
    ctx.fillStyle = 'rgba(56,31,18,0.65)';
    ctx.beginPath();
    ctx.arc(x, 32, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** @param {any} scene */
function buildScreen(scene) {
  texture(scene, 'abacus-desk', WIDTH, HEIGHT, paintDesk);
  texture(scene, 'abacus-frame', FRAME_WIDTH + 2 * SHADOW, FRAME_HEIGHT + 2 * SHADOW, paintFrame);
  texture(scene, 'abacus-halo', 764, 500, (ctx) => {
    ctx.scale(1, 500 / 764);
    const glow = ctx.createRadialGradient(382, 382, 50, 382, 382, 382);
    glow.addColorStop(0, 'rgba(147,204,117,0.62)');
    glow.addColorStop(0.66, 'rgba(122,201,101,0.32)');
    glow.addColorStop(1, 'rgba(122,201,101,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 764, 764);
  });
  for (const [name, colors] of Object.entries(PALETTES)) {
    texture(scene, `abacus-bead-${name}`, BEAD_WIDTH + 8, BEAD_HEIGHT + 8, (ctx) =>
      paintBead(ctx, colors),
    );
  }
  for (const [name, { metal }] of Object.entries(PLATES)) {
    texture(scene, `abacus-plate-${name}`, 134, 66, (ctx) => paintPlate(ctx, metal));
  }

  const layer = scene.add.container(0, 0);
  const board = scene.add.container(0, 0);
  const beads = scene.add.container(0, 0);
  const halo = scene.add.image(480, 320, 'abacus-halo').setAlpha(0);
  const plate = scene.add.image(842, 319, 'abacus-plate-brass');
  const number = scene.add
    .text(842, 318, '', { fontFamily: FONT, fontSize: '32px', color: PLATES.brass.ink })
    .setOrigin(0.5);

  const frame = scene.add.image(FRAME_X - SHADOW, FRAME_Y - SHADOW, 'abacus-frame').setOrigin(0);
  board.add([frame, beads]);
  const digits = LABELS.map((label, rod) => {
    const x = rodX(rod);
    const engraved = scene.add
      .text(x, TRACK_BOTTOM + RAIL / 2, label, {
        fontFamily: ENGRAVING_FONT,
        fontSize: '17px',
        color: '#e1b779',
        shadow: { offsetY: 1, color: '#25140d', fill: true },
      })
      .setOrigin(0.5);
    const digit = scene.add
      .text(x, FRAME_Y + FRAME_HEIGHT + 15, '', {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#f4d7a3',
      })
      .setOrigin(0.5);
    board.add([engraved, digit]);
    return digit;
  });

  layer.add([
    scene.add.image(0, 0, 'abacus-desk').setOrigin(0),
    halo,
    board,
    plate,
    number,
    scene.add.text(43, 96, 'Le boulier de Kuroda', {
      fontFamily: FONT,
      fontSize: '21px',
      color: '#e1c398',
    }),
    scene.add.text(44, 121, "Pavillon d'isolement · hôpital Xinhe", {
      fontFamily: FONT,
      fontSize: '13px',
      color: '#bda182',
    }),
  ]);

  const errorTimer = /** @type {{ remove: () => void } | null} */ (null);
  return { layer, board, beads, digits, halo, plate, number, solved: false, errorTimer };
}

/**
 * @param {ReturnType<typeof buildScreen>} screen
 * @param {keyof typeof PLATES} state
 */
function setPlate(screen, state) {
  screen.plate.setTexture(`abacus-plate-${state}`);
  screen.number.setColor(PLATES[state].ink);
}

/**
 * @param {any} scene
 * @param {{ rods: number[], attempts: number, solved: boolean }} view
 */
export function render(scene, view) {
  let screen = screens.get(scene);
  if (!screen?.layer.scene) {
    screen = buildScreen(scene);
    screens.set(scene, screen);
  }

  const calm = reducedMotion();
  const previous = screen.beads.list.map((/** @type {any} */ bead) => bead.y);
  scene.tweens.killTweensOf(screen.beads.list);
  screen.beads.removeAll(true);

  view.rods.forEach((value, rod) => {
    const half = BEAD_HEIGHT / 2;
    const upper = value >= 5;
    const lower = value % 5;
    const positions = [upper ? BAR_TOP - half : TRACK_TOP + half];
    for (let i = 0; i < 4; i += 1) {
      // Le pont inférieur laisse 61 px de vide, quel que soit le chiffre.
      const top = i < lower ? BAR_BOTTOM : TRACK_BOTTOM - 4 * BEAD_HEIGHT;
      positions.push(top + i * BEAD_HEIGHT + half);
    }

    positions.forEach((y, i) => {
      const active = i === 0 ? upper : i <= lower;
      const palette = rod === 0 ? ['darkCopper', 'copper'] : ['wood', 'brass'];
      const key = `abacus-bead-${palette[Number(active)]}`;
      const start = calm ? y : (previous[rod * 5 + i] ?? y);
      const bead = scene.add.image(rodX(rod), start, key);
      screen.beads.add(bead);
      if (start !== y) scene.tweens.add({ targets: bead, y, duration: 140, ease: 'Sine.easeOut' });
    });

    screen.digits[rod].setText(String(value));
  });

  const number = view.rods.join('').replace(/\B(?=(\d{3})+$)/g, '\u202f');
  screen.number.setText(number);
  if (view.solved && !screen.solved) {
    screen.solved = true;
    screen.errorTimer?.remove();
    screen.errorTimer = null;
    setPlate(screen, 'solved');
    screen.halo.setAlpha(1);
  }
  return screen.layer;
}

/**
 * @param {any} scene
 * @param {string | { result: string }} outcome
 */
export function onResult(scene, outcome) {
  const result = typeof outcome === 'string' ? outcome : outcome?.result;
  const screen = screens.get(scene);
  if (!screen?.layer.scene || !screen.layer.visible || screen.solved) return;
  if (result !== 'solved' && result !== 'error') return;

  screen.errorTimer?.remove();
  screen.errorTimer = null;
  scene.tweens.killTweensOf(screen.board);
  screen.board.x = 0;

  const calm = reducedMotion();
  if (result === 'solved') {
    screen.solved = true;
    setPlate(screen, 'solved');
    if (calm) screen.halo.setAlpha(1);
    else scene.tweens.add({ targets: screen.halo, alpha: 1, duration: 220 });
    return;
  }

  setPlate(screen, 'error');
  screen.errorTimer = scene.time.delayedCall(450, () => {
    setPlate(screen, 'brass');
    screen.errorTimer = null;
  });
  if (!calm) {
    scene.tweens.add({ targets: screen.board, x: 6, duration: 48, yoyo: true, repeat: 2 });
  }
}

export default { render, onResult };
