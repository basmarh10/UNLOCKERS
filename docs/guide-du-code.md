# Guide du code UNLOCKERS

## Table des matières

- [Vue d’ensemble et dossiers](#vue-densemble-et-dossiers)
- [Lancer et tester le projet](#lancer-et-tester-le-projet)
- [Contrat d’un module](#contrat-dun-module)
- [Kit commun](#kit-commun)
- [Les dix énigmes](#les-dix-énigmes)
- [Voix, appel et musique](#voix-appel-et-musique)
- [Mode histoire et narration](#mode-histoire-et-narration)

## Vue d’ensemble et dossiers

UNLOCKERS se joue à deux, trois ou quatre personnes. L’écran commun montre la scène. Chaque téléphone reçoit des indices ou des commandes propres à son rôle. Les joueurs se parlent pour résoudre les énigmes.

| Dossier                   | Contenu                                                                 |
| ------------------------- | ----------------------------------------------------------------------- |
| [`server/`](../server/)   | Salles, règles, chrono, API Express, Socket.IO et base SQLite.          |
| [`shared/`](../shared/)   | Événements, constantes et types utilisés par le serveur et les clients. |
| [`screen/`](../screen/)   | Écran commun Phaser, lobby, partie et fin.                              |
| [`phone/`](../phone/)     | Page pour rejoindre la salle, vues de rôle et commandes.                |
| [`modules/`](../modules/) | Règles et affichages des énigmes, registre et kit commun.               |
| [`docs/`](./)             | Guide, fiches, histoire et déploiement.                                 |

Basma s’occupe du serveur, de la base de données et du déploiement. Sara prend en charge l’écran commun Phaser, la direction artistique et les sons. Alan s’occupe des téléphones, des dix énigmes et des voix. [Répartition de l’équipe](REPARTITION.md)

Le téléphone envoie `module:action` au serveur. `Game.js` vérifie la salle, la phase de jeu et le module en cours, puis appelle son `handleAction`. L’écran commun reçoit `game:state` et le téléphone reçoit `player:view` avec sa vue privée. Le serveur envoie aussi `game:tick` pour le chrono. Les noms d’événements viennent de [`shared/events.js`](../shared/events.js). [Architecture du serveur](architecture.md)

## Lancer et tester le projet

Utiliser Node.js 22 ou plus. À la racine du dépôt, installer les dépendances, copier `.env.example` vers `.env` et lancer les trois services.

```bash
npm install
npm run dev
```

| Adresse en développement               | Usage                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `http://localhost:5173/`               | Écran commun. Créer une salle et lancer la partie avec au moins deux joueurs. |
| `http://localhost:5174/play?code=XXXX` | Téléphone. Utiliser le code de la salle ou scanner son QR code.               |
| `http://localhost:3000/api/health`     | Vérifier que le serveur répond.                                               |

Pour des téléphones sur le même Wi-Fi, mettre l’adresse locale du PC dans `PUBLIC_URL` (par exemple `http://192.168.1.20:5174`) avant de créer la salle. Le serveur utilise cette adresse pour le QR code.

`npm run dev:mock` remplace le serveur par un faux serveur pour travailler sur les interfaces. Pour servir les versions compilées, lancer `npm run build` puis `npm start`. Le serveur sert alors l’écran à la racine et le téléphone sous `/play`. [Déploiement](DEPLOIEMENT.md)

### Bac à sable

Ouvrir `http://localhost:5174/sandbox.html?module=abacus&players=3`. La page affiche l’écran, un téléphone par joueur et la solution quand le module fournit `debug.solution`. Elle appelle directement les règles du module et propose de jouer ses actions de résolution si `debug.solve` existe.

Les paramètres `module`, `players` et `seed` permettent de cibler une énigme et de rejouer le même tirage. Sans paramètres, la page prend le premier identifiant par ordre alphabétique, deux joueurs et une graine tirée au hasard. [`phone/src/sandbox.js`](../phone/src/sandbox.js)

### Démo

Ouvrir `http://localhost:5174/demo.html`. Choisir deux à quatre joueurs, la vitesse et une fin en victoire ou en défaite. La page simule les actions, affiche les rôles et joue les voix et la musique.

Le bac à sable et la démo tournent sans serveur de jeu ni téléphones séparés. Vite les sert en développement. Leurs imports incluent les solutions, et leurs pages sont réservées au développement. [`phone/src/demo.js`](../phone/src/demo.js)

### Tests

`npm test` lance les tests Vitest de `shared/`, `server/tests/`, `modules/` et `screen/`. `npm run test:watch` les relance à chaque modification. Pour cibler le parcours et une énigme, lancer par exemple

```bash
npx vitest run server/tests/story.test.js modules/override/server.test.js
```

### Réglages

| Variable             | Effet                                                     | Valeur par défaut                                                                 |
| -------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `PUBLIC_URL`         | Adresse des liens et du QR code.                          | Sur Render, `RENDER_EXTERNAL_URL` si disponible. Sinon `http://localhost:<PORT>`. |
| `MODULE_DURATION`    | Secondes par énigme en mode histoire. Entier de 0 à 3600. | `240`. La valeur `0` réactive le mode d’origine.                                  |
| `GAME_EPOCHS`        | Époques jouées, séparées par des virgules.                | Toutes.                                                                           |
| `GAME_DURATION`      | Chrono global du mode d’origine, en secondes.             | `300`.                                                                            |
| `MAX_ERRORS`         | Nombre d’erreurs qui déclenche la défaite.                | `3`.                                                                              |
| `RECONNECT_GRACE_MS` | Délai de reconnexion en millisecondes.                    | `60000`.                                                                          |

Le modèle `.env.example` donne `http://localhost:5174` pour `PUBLIC_URL` en développement. [`server/src/config.js`](../server/src/config.js)

## Contrat d’un module

Chaque énigme occupe un dossier `modules/<id>/`. Ajouter son entrée dans [`modules/index.js`](../modules/index.js) pour l’enregistrer côté serveur. Les clients découvrent leurs fichiers avec Vite.

| Fichier       | Responsabilité                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| `config.json` | Identifiant, nom, limites de joueurs, époque (`epoch`) et statut final (`isFinal`).                        |
| `server.js`   | Génère l’énigme, prépare les vues et vérifie les actions. Il garde la solution.                            |
| `phone.js`    | `render(container, view, send)` dessine la vue privée et envoie les actions.                               |
| `screen.js`   | `render(scene, view)` dessine la vue commune. `onResult(scene, outcome)`, si fourni, réagit à un résultat. |

| Fonction serveur                           | Rôle                                                                                           |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `setup({ slots, rng })`                    | Crée l’état initial avec les places présentes et le générateur du jeu.                         |
| `viewFor(state, slot, slots)`              | Renvoie les indices et les commandes de cette place.                                           |
| `screenView(state)`                        | Renvoie les éléments visibles sur l’écran commun.                                              |
| `handleAction(state, slot, action, slots)` | Vérifie la commande et renvoie `{ result, state }`.                                            |
| `tick(state, slots)`                       | Facultatif. Fait avancer une mécanique chaque seconde de jeu, comme la lanterne ou les pièges. |
| `redistribute(state, slots, rng)`          | Facultatif. Adapte l’état aux places restantes après un départ définitif.                      |

`ok` accepte une action, `error` ajoute une erreur à la partie et `solved` termine l’énigme. Une exception refuse une action invalide (par exemple si elle vient du mauvais rôle) sans ajouter d’erreur de jeu. Le chargeur contrôle la présence des quatre fonctions obligatoires. [Contrat dans `shared/types.js`](../shared/types.js)

Dans le codex miroir, une pression valide avance la séquence. La révision de `lastPress` permet aussi à l’écran de réagir à deux pressions successives sur la même pièce. [`modules/codex/server.js`](../modules/codex/server.js)

```js
const correct = state.parts[a.part - 1] === state.sequence[state.progress];
const progress = correct ? state.progress + 1 : 0;
const solved = progress === state.sequence.length;
const result = correct ? (solved ? 'solved' : 'ok') : 'error';
const lastPress = { part: a.part, revision: (state.lastPress?.revision ?? 0) + 1, result };
return { result, state: { ...state, progress, solved, lastPress } };
```

## Kit commun

[`modules/kit/`](../modules/kit/) regroupe les fonctions utilisées dans plusieurs énigmes.

| Fichier                           | Usage                                                                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `role.js`                         | Carte « Ton rôle », objectif et aide progressive sur le téléphone.                                                |
| `dom.js`                          | Construit les éléments du téléphone avec `h`, prépare les cartes avec `doc` et remplit un conteneur avec `mount`. |
| `pieces.js`                       | Distribue les indices et retrouve la place qui reçoit une commande.                                               |
| `rng.js`                          | Tire, mélange ou génère des entiers avec la graine de la partie.                                                  |
| `deduction.js`                    | Construit des portraits dont un seul correspond à tous les indices.                                               |
| `notes.js`                        | Permet de barrer des éléments dans une liste d’indices.                                                           |
| `assets.js`, `hidpi.js`           | Chargent les images à la demande et règlent la netteté du rendu Phaser.                                           |
| `audio.js`, `music.js`, `call.js` | Sons synthétisés, musiques d’époque et écran d’appel.                                                             |

La carte montre le rôle et l’objectif dès l’arrivée. Les étapes sont repliées sous « Comment faire ? ». Le joueur peut aussi replier toute la carte. L’affichage conserve ces choix par rôle tant que la page reste ouverte. L’indice « à qui parler », quand il existe, se révèle après 45 secondes à partir du premier affichage de ce rôle. Un rafraîchissement de la vue du module ne remet pas ce délai à zéro. [`modules/kit/role.js`](../modules/kit/role.js)

`distribute` attribue les pièces à tour de rôle. Avec quatre pièces et deux places, P1 reçoit les pièces 1 et 3, P2 les pièces 2 et 4. L’ordre de la liste détermine quels indices peuvent se retrouver sur un même téléphone. [`modules/kit/pieces.js`](../modules/kit/pieces.js)

```js
export function distribute(pieces, slots) {
  const bySlot = Object.fromEntries(slots.map((s) => [s, []]));
  pieces.forEach((piece, i) => bySlot[slots[i % slots.length]].push(piece));
  return bySlot;
}
```

## Les dix énigmes

Les tableaux donnent les rôles au lancement avec les places P1 à P4. Pour le déroulé complet et les liens vers les fichiers, ouvrir la fiche de l’énigme ou passer par [l’index des fiches](modules/README.md).

### 1. La pharmacie

Shanghai 1941 · `pharmacy`

Retrouver le médicament dans la lettre, traduire son nom et vérifier ses flacons à la loupe. Le pic de fièvre donne la dose dans la table de posologie.

Seul le joueur qui a la loupe envoie `administer`. Un flacon ou un nombre de doses incorrect compte une erreur. La courbe est sur l’écran commun à deux ou trois et sur le téléphone Posologie à quatre.

| Joueurs | P1                              | P2                       | P3                      | P4                            |
| ------- | ------------------------------- | ------------------------ | ----------------------- | ----------------------------- |
| 2       | Lettre, loupe et administration | Pharmacopée et posologie |                         |                               |
| 3       | Lettre et posologie             | Pharmacopée              | Loupe et administration |                               |
| 4       | Lettre                          | Pharmacopée              | Loupe et administration | Posologie et courbe de fièvre |

Fichiers du module dans [`modules/pharmacy/`](../modules/pharmacy/). [Fiche de l’énigme](modules/pharmacy.md)

### 2. L’autopsie

Shanghai 1941 · `autopsy`

Identifier Gu Sanye sous l’un des cinq draps avec les traits donnés par les témoins. Comparer ensuite la balle avec leur planche des armes.

L’examinateur envoie `lift`, `close`, `identify` et `weapon`. Une erreur est comptée si le gardien surprend un drap soulevé, ou si le corps ou l’arme désignés sont incorrects.

| Joueurs | P1          | P2                            | P3                           | P4      |
| ------- | ----------- | ----------------------------- | ---------------------------- | ------- |
| 2       | Examinateur | 2 traits et planche des armes |                              |         |
| 3       | Examinateur | 2 traits                      | 1 trait et planche des armes |         |
| 4       | Examinateur | 2 traits                      | 1 trait et planche des armes | 1 trait |

Fichiers du module dans [`modules/autopsy/`](../modules/autopsy/). [Fiche de l’énigme](modules/autopsy.md)

### 3. Le boulier

Shanghai 1941 · `abacus`

Recouper le registre et l’indication de l’archiviste. Traduire les quatre chiffres de Suzhou, puis les reproduire sur les tiges du boulier.

`set` règle une tige. `pull` vérifie le numéro. Seule une validation incorrecte compte une erreur.

| Joueurs | P1                      | P2                      | P3         | P4        |
| ------- | ----------------------- | ----------------------- | ---------- | --------- |
| 2       | Comptable et archiviste | Interprète et opérateur |            |           |
| 3       | Comptable et opérateur  | Interprète              | Archiviste |           |
| 4       | Comptable               | Interprète              | Archiviste | Opérateur |

Fichiers du module dans [`modules/abacus/`](../modules/abacus/). [Fiche de l’énigme](modules/abacus.md)

### 4. Le codex miroir

Florence 1503 · `codex`

Lire la page en miroir, traduire l’italien et associer les noms aux numéros du croquis. La séquence a trois pièces à deux joueurs et quatre ensuite. À quatre, la page indique aussi une pièce à éviter.

Seul l’opérateur envoie `press`. Un mauvais choix compte une erreur et annule la progression.

| Joueurs | P1                 | P2                      | P3                   | P4        |
| ------- | ------------------ | ----------------------- | -------------------- | --------- |
| 2       | Lecteur et légende | Traducteur et opérateur |                      |           |
| 3       | Lecteur            | Traducteur              | Légende et opérateur |           |
| 4       | Lecteur            | Traducteur              | Légende              | Opérateur |

Fichiers du module dans [`modules/codex/`](../modules/codex/). [Fiche de l’énigme](modules/codex.md)

### 5. Les pigments

Florence 1503 · `pigments`

Lire la teinte cible, trouver la recette dans le carnet et choisir le bon jaune. Les joueurs versent chacun avec leurs pots (`drop`) dans un godet commun.

Seul le maître d’atelier peut vider (`empty`) ou appliquer (`apply`). Appliquer un godet vide, un mélange interdit ou des proportions incorrectes compte une erreur et vide le godet.

| Joueurs | P1                                 | P2     | P3               | P4               |
| ------- | ---------------------------------- | ------ | ---------------- | ---------------- |
| 2       | Maître d’atelier, lexique et règle | Carnet |                  |                  |
| 3       | Maître d’atelier                   | Carnet | Lexique et règle |                  |
| 4       | Maître d’atelier                   | Carnet | Lexique          | Gardien du jaune |

Fichiers du module dans [`modules/pigments/`](../modules/pigments/). [Fiche de l’énigme](modules/pigments.md)

### 6. Les engrenages

Florence 1503 · `gears`

Écarter le chemin fêlé et remonter de l’aile vers la manivelle pour trouver le sens de départ. Le sens s’inverse à chaque engrènement. À trois ou quatre, deux roues partagent un axe et tournent ensemble.

Le mécanicien envoie `engage` avec le chemin et le sens. Un choix incorrect compte une erreur.

| Joueurs | P1                          | P2                               | P3                            | P4         |
| ------- | --------------------------- | -------------------------------- | ----------------------------- | ---------- |
| 2       | Inspecteur de la roue fêlée | Lecteur de la note et mécanicien |                               |            |
| 3       | Inspecteur de la roue fêlée | Lecteur de la note               | Indice de l’axe et mécanicien |            |
| 4       | Inspecteur de la roue fêlée | Lecteur de la note               | Indice de l’axe               | Mécanicien |

Fichiers du module dans [`modules/gears/`](../modules/gears/). [Fiche de l’énigme](modules/gears.md)

### 7. Les drones

Néo-Paris 2087 · `drones`

Traverser la grille en suivant le plan privé. Les drones apparaissent à trois joueurs, et les pièges au sol à quatre.

Les pilotes envoient `move`. Un mur compte une erreur et bloque le déplacement. Une collision avec un drone ou un piège compte une erreur et ramène l’agent au départ.

| Joueurs | P1           | P2                        | P3                   | P4                 |
| ------- | ------------ | ------------------------- | -------------------- | ------------------ |
| 2       | Plan complet | Pilote, quatre directions |                      |                    |
| 3       | Plan gauche  | Pilote, quatre directions | Plan droit           |                    |
| 4       | Plan gauche  | Pilote gauche et droite   | Plan droit et pièges | Pilote haut et bas |

Fichiers du module dans [`modules/drones/`](../modules/drones/). [Fiche de l’énigme](modules/drones.md)

### 8. La mélodie

Néo-Paris 2087 · `melody`

Les auditeurs s’échangent leurs passages et aident le musicien à retrouver la mélodie sur quatre touches. La suite a cinq, six ou sept notes selon le nombre de joueurs.

Le musicien envoie la mélodie complète avec `submit`. Une longueur ou une note incorrecte compte une erreur.

| Joueurs | P1                    | P2       | P3                     | P4                     |
| ------- | --------------------- | -------- | ---------------------- | ---------------------- |
| 2       | Auditeur, 5 notes     | Musicien |                        |                        |
| 3       | Auditeur, notes 1 à 3 | Musicien | Auditeur, notes 4 à 6  |                        |
| 4       | Auditeur, notes 1 à 3 | Musicien | Auditeur, notes 4 et 5 | Auditeur, notes 6 et 7 |

Fichiers du module dans [`modules/melody/`](../modules/melody/). [Fiche de l’énigme](modules/melody.md)

### 9. Les hologrammes

Néo-Paris 2087 · `holograms`

Comparer les souvenirs aux cinq portraits de l’écran commun. Chaque souvenir écarte au moins un candidat. À partir de trois joueurs, il faut interpréter les souvenirs.

Seul le dernier joueur envoie `accuse`. Une mauvaise accusation compte une erreur.

| Joueurs | P1          | P2                       | P3                       | P4                       |
| ------- | ----------- | ------------------------ | ------------------------ | ------------------------ |
| 2       | 2 souvenirs | 1 souvenir et accusation |                          |                          |
| 3       | 2 souvenirs | 1 souvenir               | 1 souvenir et accusation |                          |
| 4       | 1 souvenir  | 1 souvenir               | 1 souvenir               | 1 souvenir et accusation |

Fichiers du module dans [`modules/holograms/`](../modules/holograms/). [Fiche de l’énigme](modules/holograms.md)

### 10. Les ordres croisés

Final · `override`

Lire les ordres d’un autre joueur, régler ses propres commandes et les verrouiller. Les quatre commandes doivent être justes à chacune des trois phases.

`turn` règle une commande, `lock` la valide. Verrouiller une mauvaise valeur ou obéir à la fausse Kleïs compte une erreur et remet la phase en cours à zéro. Le Cartographe peut aussi brouiller un téléphone, inverser une commande ou afficher une fausse consigne marquée ◈.

| Joueurs | P1                      | P2               | P3           | P4     |
| ------- | ----------------------- | ---------------- | ------------ | ------ |
| 2       | Molette et bouton rouge | Levier et cadran |              |        |
| 3       | Molette et cadran       | Levier           | Bouton rouge |        |
| 4       | Molette                 | Levier           | Bouton rouge | Cadran |

### Pièges du Cartographe

| Piège                      | Durée | Effet                                                          |
| -------------------------- | ----- | -------------------------------------------------------------- |
| Fausse consigne (`fake`)   | 25 s  | Une cible est remplacée par une valeur fausse, marquée ◈.      |
| Brouillage (`jam`)         | 8 s   | Un téléphone passe en neige.                                   |
| Inversion (`invert`)       | 10 s  | La molette ou le cadran tourne en sens inverse.                |
| Fausse Kleïs (`fakeKleis`) | 8 s   | Une alerte demande de tout déverrouiller et affiche « Obéir ». |

Fichiers du module dans [`modules/override/`](../modules/override/). [Fiche de l’énigme](modules/override.md)

## Voix, appel et musique

- **Voix.** Les textes utilisés en jeu sont dans `phone/src/narration.js`. Les enregistrements se trouvent dans `phone/public/audio/`, avec un MP3 par clé de narration. Sur le téléphone, si le MP3 ne se lit pas, le navigateur essaie la synthèse vocale.
- **Appel.** `screen/src/narrator.js` gère les répliques et les sous-titres de l’écran commun. `modules/kit/call.js` affiche les portraits, les noms et la personne qui parle au briefing, à l’arrivée dans une époque et pendant l’intrusion du Directeur.
- **Musique et effets.** `modules/kit/music.js` recense les pistes d’époque et les variantes de tension utilisées par la démo. `screen/src/audio.js` synthétise l’ambiance de l’écran commun, baisse son volume pendant les répliques et la coupe le temps de l’énigme de la mélodie. `modules/kit/audio.js` produit le sifflement et les sons courts de réussite ou d’erreur.

[Clés audio, enregistrements et crédits](narration.md)

## Mode histoire et narration

Le mode histoire est actif par défaut. `pickStory` parcourt Shanghai 1941, Florence 1503 et Néo-Paris 2087 dans cet ordre. Il garde les modules compatibles dans l’ordre du registre pour chaque époque, puis ajoute Les ordres croisés.

Une seule énigme est active à la fois. À chaque résolution, `Game.js` ouvre la suivante et remet le chrono à `MODULE_DURATION` (240 secondes par défaut). Le total des erreurs est commun à toute la partie. Le jeu se termine à zéro seconde, quand la limite d’erreurs est atteinte ou quand Les ordres croisés sont résolus. Une déconnexion interrompt le chrono et les mécaniques liées à `tick` pendant le délai de reconnexion.

`GAME_EPOCHS=shanghai-1941` joue les trois énigmes de Shanghai puis Les ordres croisés. Si plusieurs époques sont indiquées, elles gardent l’ordre de l’histoire. Une époque inconnue ou une durée invalide provoque une erreur au démarrage.

Avec `MODULE_DURATION=0`, `pickModules` tire quatre énigmes compatibles qui sont actives dès le départ. Les ordres croisés s’ouvrent après leur résolution. Le chrono est alors global et suit `GAME_DURATION`. [Chargeur des modules](../server/src/game/moduleLoader.js) · [Moteur de la partie](../server/src/game/Game.js)

Sur l’écran commun, `GameScene` suit l’énigme active pour mettre les voix en file. Kleïs ouvre la mission, présente les époques et introduit les énigmes. Les répliques `apres-<id>` relient les découvertes. Les hologrammes révèlent le Cartographe et déclenchent la scène du Directeur avant le final. [Histoire](lore.md) · [`GameScene.js`](../screen/src/scenes/GameScene.js)
