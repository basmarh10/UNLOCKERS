// Module 3 · Le télégramme : le rendu écran doit tenir dans son papier (retour de la partie test).
import { describe, expect, it } from 'vitest';
import { render, PAPER } from './screen.js';

/**
 * Faux texte Phaser : largeur ≈ 0,6 × taille de police par caractère (chasse de Courier New),
 * ce qui suffit à reproduire le débordement vu en partie test.
 */
function fakeText(x, y, style) {
  const t = {
    x,
    y,
    text: '',
    originX: 0,
    fontSize: parseInt(style.fontSize, 10),
    get width() {
      return Math.round(this.text.length * this.fontSize * 0.6);
    },
    setText(s) {
      this.text = s;
      return this;
    },
    setOrigin(ox) {
      this.originX = ox;
      return this;
    },
    setFontSize(size) {
      this.fontSize = typeof size === 'number' ? size : parseInt(size, 10);
      return this;
    },
  };
  return t;
}

function fakeScene() {
  const texts = [];
  const self = () => ({ setOrigin: () => self(), add: () => {}, setFillStyle: () => {} });
  return {
    texts,
    add: {
      container: () => ({ add: () => {}, x: 0, y: 0 }),
      rectangle: () => self(),
      text: (x, y, s, style) => {
        const t = fakeText(x, y, style);
        texts.push(t);
        return t;
      },
    },
  };
}

const VIEW = {
  groups: ['4821', '9037', '1164', '5590'],
  received: ['明', '日', '北', '站'],
  solved: true,
  decoded: 'Demain, gare du Nord',
};

describe('telegram/screen.js', () => {
  it('aucun texte ne dépasse du papier, même avec les 4 groupes et le message décodé', () => {
    const scene = fakeScene();
    render(scene, VIEW);
    for (const t of scene.texts) {
      const left = t.x - t.width * t.originX;
      const right = left + t.width;
      expect(left, `« ${t.text} »`).toBeGreaterThanOrEqual(0);
      expect(right, `« ${t.text} »`).toBeLessThanOrEqual(PAPER.width - PAPER.margin);
    }
  });

  it('garde la taille de police prévue quand le texte tient déjà', () => {
    const scene = fakeScene();
    render(scene, { groups: ['12'], received: [], solved: false, decoded: null });
    const groups = scene.texts.find((t) => t.text === '12');
    expect(groups?.fontSize).toBe(40);
  });
});
