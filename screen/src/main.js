// @ts-check
import Phaser from 'phaser';
import './style.css';
// Polices auto-hébergées (hors ligne, marche sur Render) : remplace le <link> Google Fonts
// de index.html. Graisses réellement utilisées dans le code (titres/boutons en 400, textes
// normaux en 400/600, `fontStyle: 'bold'` du coffre/hologrammes/Lobby en 700).
import '@fontsource/limelight';
import '@fontsource/special-elite';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import { connectToServer } from './net.js';
import { resolveRoom } from './room.js';
import { SCENES, CONNECTING_SCENE_KEY } from './scenes/index.js';
import { createSceneRouter } from './sceneRouter.js';
import { setupRetinaDisplay } from './retinaDisplay.js';
import { initAudio } from './audio.js';
import { initConnectionBanner } from './connectionBanner.js';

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
setupRetinaDisplay(game);
initAudio();

// Salle : `?code=` dans l'URL, sinon l'écran crée la partie (POST /api/games), sinon `TEST` (mock).
const room = await resolveRoom({
  search: window.location.search,
  origin: window.location.origin,
  fetch: (url, init) => window.fetch(url, init),
});
// Après une création, le code passe dans l'URL : recharger la page garde la même salle.
if (room.created) window.history.replaceState(null, '', `?code=${room.code}`);

const socket = connectToServer(room.code);
game.scene.start(CONNECTING_SCENE_KEY, { socket });
const sceneRouter = createSceneRouter(game, socket, room);
initConnectionBanner({ socket, getActiveKey: sceneRouter.getActiveKey });
