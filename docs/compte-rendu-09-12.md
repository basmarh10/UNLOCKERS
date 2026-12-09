# Corrections après les tests du 08/12

> Alan, nuit du 08 au 09/12. Réponse point par point au compte rendu de Sara et aux deux messages de Basma.

## Le déroulé d'une partie : le mode histoire

**Avant** : 4 énigmes tirées au hasard, toutes ouvertes en même temps, un chrono global de 5 min.

**Maintenant** : une seule énigme ouverte à la fois, dans l'ordre de l'histoire, et le chrono repart à chaque énigme.

| Ordre | Époque | Énigmes |
|---|---|---|
| 1 | Shanghai 1941 | Pharmacie, Autopsie |
| 2 | Florence 1503 | Codex miroir, Pigments, Engrenages |
| 3 | Néo-Paris 2087 | Drones, Mélodie, Hologrammes |
| fin | | Coffre-fort |

- Temps par énigme : 4 min par défaut (`MODULE_DURATION=240` dans `.env`).
- Démo courte : `GAME_EPOCHS=shanghai-1941` (ou une liste séparée par des virgules) ne joue que ces époques, puis le coffre.
- `MODULE_DURATION=0` remet le mode d'origine (tirage au hasard, chrono global), et c'est ce que gardent les tests du serveur.
- Code : `pickStory` dans `server/src/game/moduleLoader.js`, `isStory`, `start` et `solve` dans `server/src/game/Game.js`, réglages dans `server/src/config.js`. Tests : `server/tests/story.test.js` (9 tests).
- Toutes les énigmes se jouent maintenant dès 2 joueurs (la pharmacie et les pigments ont été adaptés).

**Pour Basma** : c'est ton code, je l'ai modifié parce qu'Alan me l'a demandé pour l'ordre des énigmes. Le mode d'origine reste intact (tes tests passent sans changement). Relis `Game.js` quand tu peux.

## Le télégramme

Alan le retire de la partie. Il n'a pas d'époque, donc le mode histoire ne le tire plus. Je l'ai **laissé dans `modules/index.js`** pour ne pas casser tes tests (`telegram.socket.test.js`, `fullgame.socket.test.js`). Tu peux les basculer sur un autre module quand tu veux, puis on retire la ligne.

## La reconnexion (message de Basma)

Corrigé comme tu l'as proposé, dans `phone/src/main.js` :

- pendant une reconnexion, seules `GAME_NOT_FOUND`, `GAME_STARTED`, `GAME_FULL` et `INVALID_PAYLOAD` effacent la session ;
- une action tapée pendant la coupure n'est plus envoyée (message « Connexion perdue, reconnexion en cours… »).

## Énigme par énigme (retours de Sara)

| Énigme | Retour | Correction |
|---|---|---|
| Pigments | « 0,3 au lieu de 3 parts » | Un appui = 1 part entière. Le godet affiche les parts. Les multiples de la recette sont acceptés (4/2 vaut 2/1). |
| Pigments | P4 ne fonctionnait pas | P4 reçoit toujours un pot nécessaire. Testé à 4 dans le bac à sable : P4 verse, l'énigme se résout. |
| Pigments | Certains n'ont rien à faire | Chaque apprenti sait qu'il verse quand le maître l'annonce, le maître voit qui a quel pot. |
| Pharmacie | Lettres en gras invisibles | Les lettres du nom du médicament sont bien plus grasses et foncées. La carte « Lettre » dit de les lire dans l'ordre. |
| Mélodie | Rappel du son | Encart « Monte le son et coupe le mode silencieux » + bouton « Tester le son » sur chaque téléphone, rappel sur l'écran. |
| Drones | Le pilote haut/bas a 4 flèches | À 4 joueurs, chaque pilote n'a que ses 2 flèches. |
| Autopsie | Le drap retombe tout seul | C'est l'examinateur qui le referme (« Refermer le drap »). |
| Autopsie | La lampe passe sur le drap soulevé sans rien faire | Si la lanterne atteint un drap ouvert : erreur et le drap retombe. L'écran montre le drap éclairé et le suivant. |
| Coffre | « Maintenir appuyé… » pas clair | Consignes en 3 étapes, bouton qui marche au doigt (pas de menu sur appui long), compteur « 1 / 3 maintiennent ». |
| Toutes | Énigmes mal expliquées | Chaque téléphone commence par une **carte de rôle** : ton rôle, ton objectif, 2 à 4 étapes, à qui parler. L'écran affiche l'objectif en une ligne. |

## Transitions et voix

- **Téléphone** : à chaque nouvelle époque, un plein écran avec l'image de l'époque, son nom, le texte du narrateur lu à voix haute, et « Continuer ». Entre deux énigmes de la même époque, un court écran « Énigme résolue, suivante : … ». Le téléphone affiche « Énigme 3 sur 9 » au lieu des onglets.
- **Voix** : 13 vraies voix MP3 (voix neuronale française « Henri ») dans `phone/public/audio/`, à la place de la voix de synthèse du navigateur. Comment les régénérer : `phone/public/audio/README.md`.

## Pour Sara : la musique

Les musiques de l'écran sonnaient « vide » (deux oscillateurs). Cinq vraies musiques libres (Pixabay) sont prêtes dans `modules/kit/music/`. Je n'ai **pas** touché à `screen/src/audio.js` : le changement à copier (une vingtaine de lignes) est dans [propositions/musique-ecran.md](propositions/musique-ecran.md).

## Pour Basma : render.yaml

Après la fusion de la PR n°3, remettre `branch: main` dans `render.yaml` (c'est ton fichier, je n'y ai pas touché).

## Relecture par Codex (12 points) et suites

Corrigé cette nuit :

- **Drones** : certaines grilles étaient impossibles (aucun trajet sûr à cause des patrouilles). La génération vérifie maintenant un trajet sûr.
- **Hologrammes** : après deux départs, un joueur pouvait recevoir tous les souvenirs. La redistribution ne redonne que ceux des joueurs partis.
- **Mélodie** : une saisie refusée pendant une pause n'efface plus les notes, et « Rejouer » ne garde plus l'ancienne saisie.
- **Pharmacie** : une paire leurre empêche de repérer les deux flacons sans lire la lettre, et la courbe ne coupe plus les chiffres.
- **Mode histoire** : une énigme résolue reste 4 s à l'écran (révélation du Cartographe, envol de l'aile) avant la suivante, chrono figé. Le « temps joué » ne compte plus les pauses. `GAME_EPOCHS` et `MODULE_DURATION` invalides arrêtent le serveur au démarrage au lieu de lancer une partie cassée.
- **Téléphone** : le plein écran d'époque se ferme seul après 12 s (le chrono tourne) et dès qu'une pause commence. L'écran « énigme suivante » n'apparaît qu'en mode histoire.

**Pour Basma** (ton code, je n'y ai pas touché) :

1. **Coffre et pause** : P1 maintient, P2 se déconnecte, P1 relâche pendant la pause (refusé par le serveur, donc `holding.P1` reste vrai). Au retour de P2, son seul appui ouvre le coffre. Piste : remettre à zéro les maintiens du coffre quand la partie entre en pause (`modules/vault/server.js` ou `Game.pause`).
2. **Rechargement après la fin** : un téléphone rechargé après une victoire reçoit `player:view` avec `status: won` mais pas le résultat (`game:over` est déjà passé), donc il reste au lobby. Piste : renvoyer `game:over` (ou le résultat) au joueur qui se reconnecte à une partie terminée (`server/src/realtime/handlers.js`).

## Vérifications

- 398 tests passent (`npx vitest run`), ESLint et Prettier propres sur les fichiers modifiés.
- Bac à sable : les 9 énigmes affichées, pigments résolu à 4 joueurs.
- Vraie partie (2 téléphones + écran) : la partie s'ouvre sur la pharmacie avec 4:00, le téléphone affiche la transition Shanghai puis « Énigme 1 sur 9 ».
- Pas encore testé sur de vrais téléphones : le son, le maintien du coffre au doigt, l'enchaînement complet des 9 énigmes.
