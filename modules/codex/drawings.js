// @ts-check
/**
 * Dessins des pièces de la machine volante (Florence 1503, Alan), façon carnet de Léonard :
 * trait à la plume en encre sépia, lavis léger, hachures fines.
 *
 * Mêmes dessins partout : l'écran commun les transforme en textures Phaser (screen.js),
 * les téléphones les affichent en SVG inline (phone.js). Aucun fichier à télécharger.
 * Ce fichier ne contient aucune solution : seulement des dessins.
 */

export const INK = '#4a2e17';
const WASH = '#b98a4e';
const HATCH = '#6b4423';

/** @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;

/**
 * Point sur un cercle (angle en degrés, 0 = à droite, sens horaire à l'écran).
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} deg
 */
function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return `${r1(cx + Math.cos(a) * r)},${r1(cy + Math.sin(a) * r)}`;
}

/** Roue dentée à rayons (centre 60,60). */
function wheel() {
  const teeth = Array.from({ length: 16 }, (_, k) => {
    const a = k * 22.5;
    return `M${polar(60, 60, 40, a - 6)} L${polar(60, 60, 48, a - 4)} L${polar(60, 60, 48, a + 4)} L${polar(60, 60, 40, a + 6)}`;
  }).join(' ');
  const spokes = Array.from(
    { length: 6 },
    (_, k) => `M${polar(60, 60, 9, k * 60 + 15)} L${polar(60, 60, 31, k * 60 + 15)}`,
  ).join(' ');
  const hatch = Array.from(
    { length: 24 },
    (_, k) => `M${polar(60, 60, 32, k * 15)} L${polar(60, 60, 39, k * 15 + 6)}`,
  ).join(' ');
  return `
    <circle cx="60" cy="60" r="40" fill="${WASH}" fill-opacity=".22" stroke="none"/>
    <circle cx="60" cy="60" r="31" fill="#f3e6c8" fill-opacity=".6" stroke="none"/>
    <path d="${teeth}" fill="${WASH}" fill-opacity=".35"/>
    <circle cx="60" cy="60" r="40"/>
    <circle cx="60.6" cy="59.4" r="40.8" stroke-width="1" opacity=".45"/>
    <circle cx="60" cy="60" r="31"/>
    <path d="${hatch}" stroke="${HATCH}" stroke-width="1" opacity=".7"/>
    <path d="${spokes}" stroke-width="3.2"/>
    <circle cx="60" cy="60" r="9" fill="${WASH}" fill-opacity=".4"/>
    <circle cx="60" cy="60" r="3" fill="${INK}"/>`;
}

/** Levier sur son chevalet, pivot en 44,84, poignée en haut à droite. */
function lever() {
  // Barre inclinée passant par le pivot (direction 0.782, -0.622), épaisseur 7.
  const [px, py, dx, dy, nx, ny] = [44, 84, 0.782, -0.622, 0.622 * 3.5, 0.782 * 3.5];
  const a = [px - dx * 36, py - dy * 36];
  const b = [px + dx * 76, py + dy * 76];
  const bar = `M${r1(a[0] + nx)},${r1(a[1] + ny)} L${r1(b[0] + nx)},${r1(b[1] + ny)} L${r1(b[0] - nx)},${r1(b[1] - ny)} L${r1(a[0] - nx)},${r1(a[1] - ny)} Z`;
  const grain = Array.from({ length: 9 }, (_, k) => {
    const t = -30 + k * 11;
    const x = px + dx * t;
    const y = py + dy * t;
    return `M${r1(x - nx * 0.8)},${r1(y - ny * 0.8)} L${r1(x + dx * 6 + nx * 0.8)},${r1(y + dy * 6 + ny * 0.8)}`;
  }).join(' ');
  return `
    <path d="M30,114 L58,114 L51,90 L37,90 Z" fill="${WASH}" fill-opacity=".3"/>
    <path d="M36,112 L41,94 M42,112 L46,94 M48,112 L50,100" stroke="${HATCH}" stroke-width="1" opacity=".7"/>
    <path d="M24,115 L66,115" stroke-width="1.4"/>
    <path d="${bar}" fill="${WASH}" fill-opacity=".35"/>
    <path d="${grain}" stroke="${HATCH}" stroke-width="1" opacity=".6"/>
    <ellipse cx="${r1(a[0])}" cy="${r1(a[1])}" rx="8" ry="6.5" fill="${WASH}" fill-opacity=".45"/>
    <path d="M${r1(a[0] - 4)},${r1(a[1] - 1)} L${r1(a[0] + 3)},${r1(a[1] + 4)}" stroke="${HATCH}" stroke-width="1"/>
    <circle cx="${r1(b[0])}" cy="${r1(b[1])}" r="7" fill="${WASH}" fill-opacity=".5"/>
    <circle cx="${r1(b[0])}" cy="${r1(b[1])}" r="2.4" fill="${INK}"/>
    <circle cx="44" cy="84" r="5" fill="#f3e6c8"/>
    <circle cx="44" cy="84" r="1.8" fill="${INK}"/>
    <path d="M${polar(44, 84, 76, -48)} A76 76 0 0 0 ${polar(44, 84, 76, -62)}" stroke-width="1.3" stroke-dasharray="3 4" opacity=".6"/>
    <path d="M${polar(44, 84, 76, -62)} l1,7 M${polar(44, 84, 76, -62)} l7,2" stroke-width="1.3" opacity=".6"/>`;
}

/** Poulie et corde tressée, accrochée en haut (60,4). */
function rope() {
  /**
   * Brin de corde tressé vertical.
   * @param {number} x
   * @param {number} y0
   * @param {number} y1
   */
  const strand = (x, y0, y1) => {
    const twists = [];
    for (let y = y0 + 3; y < y1 - 2; y += 5) twists.push(`M${x - 2.4},${y} L${x + 2.4},${y + 3.2}`);
    return `<path d="M${x - 2.4},${y0} L${x - 2.4},${y1} M${x + 2.4},${y0} L${x + 2.4},${y1}" fill="none"/>
      <path d="${twists.join(' ')}" stroke="${HATCH}" stroke-width="1.1"/>`;
  };
  return `
    <path d="M60,2 L60,10 M48,10 L72,10 M50,10 L50,22 M70,10 L70,22" stroke-width="2.4"/>
    <circle cx="60" cy="24" r="15" fill="${WASH}" fill-opacity=".3"/>
    <circle cx="60" cy="24" r="11" stroke-width="1.2"/>
    <circle cx="60" cy="24" r="3" fill="${INK}"/>
    <path d="M45,24 A15 15 0 0 1 75,24" stroke-width="4.6" opacity=".85"/>
    ${strand(45, 24, 96)}
    ${strand(75, 24, 64)}
    <circle cx="75" cy="67" r="3.4"/>
    <path d="M66,72 L84,72 L89,96 L61,96 Z" fill="${WASH}" fill-opacity=".45"/>
    <path d="M65,80 L86,80 M64,88 L87,88" stroke="${HATCH}" stroke-width="1"/>
    <ellipse cx="40" cy="104" rx="17" ry="5" fill="${WASH}" fill-opacity=".25"/>
    <ellipse cx="40" cy="108.5" rx="19" ry="5.5"/>
    <ellipse cx="41" cy="100" rx="14" ry="4.2" stroke-width="1.6"/>
    <path d="M45,96 Q46,100 42,101" stroke-width="2"/>`;
}

/** Voile gonflée sur son mât (mât en x 28). */
function sail() {
  const hatch = Array.from({ length: 7 }, (_, k) => {
    const y = 34 + k * 9;
    return `M${98 - Math.abs(k - 3) * 2.5},${y} l-9,6`;
  }).join(' ');
  return `
    <path d="M30,20 L94,23 C113,48 113,78 88,100 L30,102 Z" fill="${WASH}" fill-opacity=".28"/>
    <path d="M50,21 C63,46 63,76 50,101 M70,22 C88,48 88,78 70,101" stroke-width="1.3" opacity=".75"/>
    <path d="M30,46 C60,49 92,47 107,44 M30,76 C60,79 92,77 106,76" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>
    <path d="${hatch}" stroke="${HATCH}" stroke-width="1" opacity=".7"/>
    <path d="M26,8 L26,116 M30,8 L30,116" stroke-width="2"/>
    <circle cx="28" cy="6" r="3" fill="${WASH}"/>
    <path d="M30,9 Q43,6 53,12 Q42,13 30,17" fill="${WASH}" fill-opacity=".4" stroke-width="1.4"/>
    <path d="M28,18 L97,22 M28,104 L91,100" stroke-width="3"/>
    <path d="M91,100 L110,112" stroke-width="1.2"/>`;
}

/** Vis aérienne : voile en hélice autour d'un mât. */
function screw() {
  const levels = [
    [92, 50, 11],
    [77, 44, 9.5],
    [62, 38, 8],
    [47, 32, 7],
    [32, 27, 6],
  ];
  const front = [];
  const back = [];
  for (let i = 0; i < levels.length - 1; i += 1) {
    const [y, rx, ry] = levels[i];
    const [y2, rx2] = levels[i + 1];
    const mid = (y + y2) / 2;
    const rxm = (rx + rx2) / 2;
    front.push(`M${60 - rx},${y} Q60,${r1(y + ry * 2)} ${r1(60 + rxm)},${r1(mid)}`);
    back.push(`M${r1(60 + rxm)},${r1(mid)} Q60,${r1(mid - ry * 2)} ${60 - rx2},${y2}`);
  }
  return `
    <path d="M10,92 C14,60 30,40 33,30 L87,30 C90,40 106,60 110,92 A50 11 0 0 1 10,92 Z" fill="${WASH}" fill-opacity=".22" stroke="none"/>
    <path d="M58,6 L58,114 M62,6 L62,114" stroke-width="2"/>
    <path d="M54,6 L66,6" stroke-width="3"/>
    <path d="${back.join(' ')}" stroke-width="1.2" stroke-dasharray="3 3" opacity=".7"/>
    <path d="${front.join(' ')}" stroke-width="2.4"/>
    <path d="M10,92 C14,60 30,40 33,30 M110,92 C106,60 90,40 87,30" stroke-width="1.4"/>
    <ellipse cx="60" cy="92" rx="50" ry="11" stroke-width="2.6"/>
    <ellipse cx="60" cy="30" rx="27" ry="6" stroke-width="1.6"/>
    <path d="M14,98 L22,90 M26,101 L34,93 M86,101 L94,93 M98,98 L106,90" stroke="${HATCH}" stroke-width="1" opacity=".7"/>`;
}

/** Aile de chauve-souris (charnière à gauche en 10,62, pointe en haut à droite). */
function wing() {
  const wrist = '74,33';
  return `
    <path d="M10,60 C50,40 100,18 152,10 Q136,34 144,48 Q124,58 118,78 Q98,78 84,94 Q66,84 46,94 Q28,82 12,78 Z" fill="${WASH}" fill-opacity=".24" stroke-width="1.6"/>
    <path d="M30,62 L40,56 M44,66 L56,58 M58,70 L70,60 M92,52 L104,40 M106,58 L120,42 M120,40 L134,26" stroke="${HATCH}" stroke-width="1" opacity=".65"/>
    <path d="M${wrist} Q112,30 144,48 M${wrist} Q102,52 118,78 M${wrist} Q82,62 84,94 M${wrist} Q50,62 46,94" stroke-width="2"/>
    <path d="M10,60 C50,40 100,18 152,10" stroke-width="3.4"/>
    <path d="M12,65 C52,45 100,23 148,14" stroke-width="1.2" opacity=".6"/>
    <circle cx="74" cy="33" r="3.6" fill="#f3e6c8"/>
    <circle cx="10" cy="62" r="5" fill="#f3e6c8"/>
    <circle cx="10" cy="62" r="1.8" fill="${INK}"/>`;
}

/**
 * Dessin de chaque pièce : taille du viewBox, point d'ancrage (pivot des animations,
 * en fraction de la taille) et contenu SVG.
 * @type {Readonly<Record<string, { w: number, h: number, origin: [number, number], body: string }>>}
 */
export const DRAWINGS = Object.freeze({
  ruota: { w: 120, h: 120, origin: [0.5, 0.5], body: wheel() },
  leva: { w: 120, h: 120, origin: [44 / 120, 84 / 120], body: lever() },
  corda: { w: 120, h: 120, origin: [0.5, 4 / 120], body: rope() },
  vela: { w: 120, h: 120, origin: [28 / 120, 0.5], body: sail() },
  vite: { w: 120, h: 120, origin: [0.5, 0.5], body: screw() },
  ala: { w: 160, h: 110, origin: [10 / 160, 62 / 110], body: wing() },
});

/**
 * SVG complet d'une pièce.
 * @param {string} id  pièce (ruota, leva, corda, vela, vite, ala)
 * @param {number} [scale]  taille en pixels = viewBox × scale (1 par défaut)
 */
export function partSvg(id, scale = 1) {
  const d = DRAWINGS[id];
  if (!d) return '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.w} ${d.h}" ` +
    `width="${Math.round(d.w * scale)}" height="${Math.round(d.h * scale)}" aria-hidden="true">` +
    `<g fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">` +
    `${d.body}</g></svg>`
  );
}

/**
 * Bâti de la machine (coque, poutre des ailes, mâts, transmissions et traits de
 * construction), dessiné dans les coordonnées de l'écran 960 × 540.
 * @param {number} [scale]
 */
export function frameSvg(scale = 1) {
  const ribs = Array.from({ length: 12 }, (_, k) => {
    const x = 372 + k * 20;
    return `M${x},349 L${x + 3},392`;
  }).join(' ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" ` +
    `width="${960 * scale}" height="${540 * scale}">` +
    `<g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    // Traits de construction (compas et équerre), très pâles
    `<g stroke-width="1" opacity=".22" stroke-dasharray="4 6">` +
    `<circle cx="480" cy="335" r="250"/><circle cx="480" cy="335" r="140"/>` +
    `<path d="M150,335 L810,335 M480,120 L480,470 M250,140 L710,530 M710,140 L250,530"/></g>` +
    // Poutre des ailes et montants
    `<path d="M410,331 L550,331 M412,338 L548,338" stroke-width="2.6"/>` +
    `<path d="M440,338 L452,350 M520,338 L508,350 M440,350 L452,338 M520,350 L508,338" stroke-width="1.4"/>` +
    // Mât de la vis aérienne
    `<path d="M476,278 L476,331 M484,278 L484,331" stroke-width="2"/>` +
    `<path d="M470,300 L490,300 M470,316 L490,316" stroke-width="1.2"/>` +
    // Coque en forme de barque, planches et membrures
    `<path d="M345,352 Q358,396 420,400 L556,400 Q612,396 626,352 Q560,342 480,342 Q402,342 345,352 Z" fill="${WASH}" fill-opacity=".25" stroke-width="2.6"/>` +
    `<path d="M352,366 Q480,356 620,366 M362,382 Q480,374 610,382" stroke-width="1.1" opacity=".7"/>` +
    `<path d="${ribs}" stroke="${HATCH}" stroke-width="1" opacity=".6"/>` +
    `<path d="M345,352 Q330,346 322,334" stroke-width="2"/>` +
    // Transmissions : corde de la roue vers la poulie, bielle du levier, bôme de la voile
    `<path d="M446,376 Q360,370 286,386" stroke-width="1.6" stroke-dasharray="1 0"/>` +
    `<path d="M446,382 Q362,380 290,392" stroke-width="1" opacity=".6"/>` +
    `<path d="M440,414 L462,398" stroke-width="2.4"/>` +
    `<path d="M624,362 L664,394" stroke-width="2.4"/>` +
    `<path d="M612,372 L662,440" stroke-width="1.2" opacity=".7"/>` +
    `</g></svg>`
  );
}
