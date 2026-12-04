// @ts-check
/**
 * Registre des scènes de l'écran commun : une entrée par scène, clé → définition Phaser
 * (classe ou objet de config, les deux marchent). `main.js` les ajoute toutes au jeu sans
 * les démarrer ; `sceneRouter.js` décide laquelle est active.
 *
 * `LobbyScene.js` et `EndScene.js` sont les scènes de Basma (elles ont remplacé les
 * placeholders de Sara, avec les mêmes clés).
 */
import { ConnectingScene, CONNECTING_SCENE_KEY } from './ConnectingScene.js';
import { LobbyScene, LOBBY_SCENE_KEY } from './LobbyScene.js';
import { GameScene, GAME_SCENE_KEY } from './GameScene.js';
import { EndScene, END_SCENE_KEY } from './EndScene.js';

export { CONNECTING_SCENE_KEY, LOBBY_SCENE_KEY, GAME_SCENE_KEY, END_SCENE_KEY };

export const SCENES = [
  { key: CONNECTING_SCENE_KEY, scene: ConnectingScene },
  { key: LOBBY_SCENE_KEY, scene: LobbyScene },
  { key: GAME_SCENE_KEY, scene: GameScene },
  { key: END_SCENE_KEY, scene: EndScene },
];
