// @ts-check
import Phaser from 'phaser';
import './style.css';
import { connectToServer } from './net.js';
import { SCENES, CONNECTING_SCENE_KEY } from './scenes/index.js';
import { createSceneRouter } from './sceneRouter.js';

/** Salle toujours ouverte sur le mock (voir server/mock/README.md). */
const MOCK_ROOM_CODE = 'TEST';

/** @type {Phaser.Types.Core.GameConfig} */
const config = {
  type: Phaser.AUTO,
  parent: 'app',
  width: 960,
  height: 540,
  backgroundColor: '#0f1716',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
};

const game = new Phaser.Game(config);
// Aucune scène ne démarre seule : le routeur décide laquelle est active.
for (const { key, scene } of SCENES) game.scene.add(key, scene, false);

const socket = connectToServer(MOCK_ROOM_CODE);
game.scene.start(CONNECTING_SCENE_KEY, { socket });
createSceneRouter(game, socket);
