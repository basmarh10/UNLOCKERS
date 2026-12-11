// Le codex miroir : le rendu écran reste sous le HUD (y < 90) et dans la page du carnet.
import { describe, expect, it } from 'vitest';
import { createRng } from '../kit/rng.js';
import codex from './server.js';
import { PAGE, PLACES, render } from './screen.js';

/** Objet Phaser factice : toute méthode renvoie l'objet lui-même. */
function fakeObject(extra = {}) {
  const obj = new Proxy(
    { ...extra },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return () => obj;
      },
    },
  );
  return obj;
}

function fakeScene() {
  const texts = [];
  const scene = {
    texts,
    textures: { exists: () => false },
    load: { image() {}, once() {}, isLoading: () => true, start() {} },
    tweens: { add() {}, killTweensOf() {} },
    add: {
      container: () => fakeObject({ scene: true, add() {}, removeAll() {} }),
      graphics: () => fakeObject(),
      image: () => fakeObject(),
      text: (x, y, text, style) => {
        const t = fakeObject({ x, y, text, size: Number.parseInt(style.fontSize, 10) });
        texts.push(t);
        return t;
      },
    },
  };
  return scene;
}

describe('codex/screen.js', () => {
  it.each([2, 3, 4])('tous les textes restent sous le HUD et dans la page (%i joueurs)', (n) => {
    const slots = ['P1', 'P2', 'P3', 'P4'].slice(0, n);
    const state = codex.setup({ slots, rng: createRng(3) });
    for (const view of [codex.screenView(state), { ...codex.screenView(state), solved: true }]) {
      const scene = fakeScene();
      render(scene, view);
      expect(scene.texts.length).toBeGreaterThan(0);
      for (const t of scene.texts) {
        expect(t.y - t.size, `« ${t.text} »`).toBeGreaterThanOrEqual(90);
        expect(t.y, `« ${t.text} »`).toBeLessThanOrEqual(PAGE.y + PAGE.h);
        expect(t.x).toBeGreaterThanOrEqual(PAGE.x);
        expect(t.x).toBeLessThanOrEqual(PAGE.x + PAGE.w);
      }
      expect(scene.texts.map((t) => t.text)).toContain(
        view.solved ? 'La machine prend son envol !' : `Pièces actionnées  0 / ${view.total}`,
      );
    }
  });

  it('chaque pièce du serveur a sa place dessinée sur la machine, sous le HUD', () => {
    const state = codex.setup({ slots: ['P1', 'P2', 'P3', 'P4'], rng: createRng(1) });
    for (const id of state.parts) {
      const place = PLACES[id];
      expect(place, id).toBeDefined();
      expect(place.ny - 20).toBeGreaterThanOrEqual(90);
      expect(place.y).toBeGreaterThanOrEqual(90);
    }
  });
});
