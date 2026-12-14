# Les ordres croisés

Final · `override`

## Histoire

Le Cartographe a lancé le noyau qui menace les trois époques. Il perturbe les commandes pendant que les agents tentent de l’arrêter.

## Rôles

| Joueurs | P1                      | P2               | P3           | P4     |
| ------- | ----------------------- | ---------------- | ------------ | ------ |
| 2       | Molette et bouton rouge | Levier et cadran |              |        |
| 3       | Molette et cadran       | Levier           | Bouton rouge |        |
| 4       | Molette                 | Levier           | Bouton rouge | Cadran |

## Déroulé

1. Lire à voix haute les ordres affichés sur son téléphone. Pour les commandes de P1, les ordres vont à P2, et ainsi de suite jusqu’au dernier joueur, dont les ordres vont à P1.
2. Régler ses commandes avec `turn`, puis les valider avec `lock`. Une commande correcte reste verrouillée et son voyant devient vert.
3. Verrouiller les quatre commandes pour passer à la phase suivante. Trois phases sont nécessaires. Le serveur prévoit un, deux puis trois pièges, à partir de 20 secondes dans chaque phase. Une phase rapide peut se finir avant leur déclenchement.

### Pièges du Cartographe

| Piège                      | Durée | Effet                                                          |
| -------------------------- | ----- | -------------------------------------------------------------- |
| Fausse consigne (`fake`)   | 25 s  | Une cible est remplacée par une valeur fausse, marquée ◈.      |
| Brouillage (`jam`)         | 8 s   | Un téléphone passe en neige.                                   |
| Inversion (`invert`)       | 10 s  | La molette ou le cadran tourne en sens inverse.                |
| Fausse Kleïs (`fakeKleis`) | 8 s   | Une alerte demande de tout déverrouiller et affiche « Obéir ». |

## Erreurs

Verrouiller une commande sur la mauvaise valeur ou cliquer sur « Obéir » pendant la fausse alerte compte une erreur. La phase en cours repart à zéro. Le chrono général de l’énigme continue.

## Fichiers

- [Configuration](../../modules/override/config.json), [règles serveur](../../modules/override/server.js) et [tests](../../modules/override/server.test.js).
- [Téléphone](../../modules/override/phone.js) et [écran commun](../../modules/override/screen.js).
- `assets/` contient les trois répliques du Cartographe et la voix de la fausse Kleïs, jouées par `screen.js`.

[Retour à l’index des énigmes](README.md)
