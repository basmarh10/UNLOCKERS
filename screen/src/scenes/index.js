// @ts-check
/**
 * Registre des scènes de l'écran commun : une entrée par scène, clé → définition Phaser
 * (classe ou objet de config, les deux marchent). `main.js` les ajoute toutes au jeu sans
 * les démarrer ; `sceneRouter.js` décide laquelle est active.
 *
 * `LobbyPlaceholder` et `EndPlaceholder` sont des écrans provisoires (juste le nom
 * affiché), nommés différemment des vrais fichiers de Basma pour ne pas entrer en
 * conflit à la fusion :
 * - `LobbyPlaceholder.js` → à remplacer par `LobbyScene.js` (clé `LOBBY_SCENE_KEY`
 *   inchangée) quand la scène Lobby de Basma sera prête.
 * - `EndPlaceholder.js` → à remplacer par `EndScene.js` (déjà sur `origin/backend`,
 *   clé `END_SCENE_KEY = 'EndScene'` inchangée) à la fusion de sa branche.
 * Dans les deux cas : supprimer le placeholder, importer le vrai fichier ci-dessous,
 * rien d'autre à changer (clés et formes de données déjà alignées).
 */
import { ConnectingScene, CONNECTING_SCENE_KEY } from './ConnectingScene.js';
import { LobbyPlaceholder, LOBBY_SCENE_KEY } from './LobbyPlaceholder.js';
import { GameScene, GAME_SCENE_KEY } from './GameScene.js';
import { EndPlaceholder, END_SCENE_KEY } from './EndPlaceholder.js';

export { CONNECTING_SCENE_KEY, LOBBY_SCENE_KEY, GAME_SCENE_KEY, END_SCENE_KEY };

export const SCENES = [
  { key: CONNECTING_SCENE_KEY, scene: ConnectingScene },
  { key: LOBBY_SCENE_KEY, scene: LobbyPlaceholder },
  { key: GAME_SCENE_KEY, scene: GameScene },
  { key: END_SCENE_KEY, scene: EndPlaceholder },
];
