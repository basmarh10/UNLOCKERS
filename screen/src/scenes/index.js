// @ts-check
/**
 * Registre des scènes de l'écran commun : une entrée par scène, clé → définition Phaser
 * (classe ou objet de config, les deux marchent). `main.js` les ajoute toutes au jeu sans
 * les démarrer ; `sceneRouter.js` décide laquelle est active.
 *
 * `LobbyPlaceholder` est un écran provisoire (juste le nom affiché), nommé différemment
 * du vrai fichier de Basma pour ne pas entrer en conflit à la fusion :
 * - `LobbyPlaceholder.js` → à remplacer par `LobbyScene.js` (clé `LOBBY_SCENE_KEY`
 *   inchangée) quand la scène Lobby de Basma sera prête.
 * `EndScene.js` est la vraie scène de Basma (fusionnée depuis `origin/mobile`, puis
 * `origin/backend`), plus un placeholder.
 */
import { ConnectingScene, CONNECTING_SCENE_KEY } from './ConnectingScene.js';
import { LobbyPlaceholder, LOBBY_SCENE_KEY } from './LobbyPlaceholder.js';
import { GameScene, GAME_SCENE_KEY } from './GameScene.js';
import { EndScene, END_SCENE_KEY } from './EndScene.js';

export { CONNECTING_SCENE_KEY, LOBBY_SCENE_KEY, GAME_SCENE_KEY, END_SCENE_KEY };

export const SCENES = [
  { key: CONNECTING_SCENE_KEY, scene: ConnectingScene },
  { key: LOBBY_SCENE_KEY, scene: LobbyPlaceholder },
  { key: GAME_SCENE_KEY, scene: GameScene },
  { key: END_SCENE_KEY, scene: EndScene },
];
