// @ts-check
/**
 * Aperçu du coffre-fort pour l'écran de TEST d'Alan uniquement (phone/dev.html).
 * Le vrai rendu écran du coffre (`modules/vault/screen.js`) est la partie de Sara : tant
 * qu'il n'existe pas, cet aperçu évite un écran vide pendant les essais. Il n'est jamais
 * utilisé si Sara fournit son screen.js.
 * `view` : screenView du coffre (`{ symbols, rings, holding, total, holdSeconds, holdRequired, opened }`).
 */
const LAYER = '__vaultPreview';
const INK = 0x0b0b0c;
const BRASS = 0xc9a24a;
const OK = 0x6fae97;

/**
 * @param {any} scene Phaser.Scene
 * @param {any} view
 */
export function render(scene, view) {
  scene[LAYER]?.destroy(true);
  const layer = scene.add.container(0, 0);
  scene[LAYER] = layer;
  const cx = 480;
  const cy = 280;
  const g = scene.add.graphics();
  layer.add(g);
  g.fillStyle(0x1d1915, 1).fillCircle(cx, cy, 210);
  g.lineStyle(6, INK, 1).strokeCircle(cx, cy, 210);
  // Repère du haut : le symbole d'un anneau est aligné quand il est sous ce repère
  g.fillStyle(BRASS, 1).fillTriangle(cx - 12, cy - 226, cx + 12, cy - 226, cx, cy - 206);

  const rings = [...view.rings].reverse(); // extérieur = dernier joueur
  rings.forEach((/** @type {any} */ ring, i) => {
    const r = 190 - i * 42;
    const color = ring.aligned ? OK : BRASS;
    g.lineStyle(ring.holding ? 8 : 4, color, 1).strokeCircle(cx, cy, r);
    view.symbols.forEach((/** @type {string} */ sym, k) => {
      const a = ((k - ring.position) / view.symbols.length) * Math.PI * 2 - Math.PI / 2;
      layer.add(
        scene.add
          .text(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18), sym, {
            fontSize: '16px',
            color: k === ring.position ? '#f6e6c4' : '#7a6a50',
          })
          .setOrigin(0.5),
      );
    });
    layer.add(
      scene.add
        .text(cx + r - 4, cy + 4, ring.slot, { fontSize: '11px', color: '#c9b28f' })
        .setOrigin(1, 0),
    );
  });

  const status = view.opened
    ? 'Le coffre est ouvert.'
    : `Maintenus : ${view.holding}/${view.total}  ·  ${view.holdSeconds}/${view.holdRequired} s`;
  layer.add(
    scene.add
      .text(cx, 515, `${status}   (aperçu de test, l'écran du coffre est la partie de Sara)`, {
        fontSize: '14px',
        color: '#e8dcc0',
        backgroundColor: 'rgba(20,17,14,0.85)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5),
  );
  return layer;
}

export default { render };
