# Les pigments

Florence 1503 · `pigments`

## Histoire

Léonard a utilisé une couleur venue du futur sur la Bataille d’Anghiari. L’équipe doit retrouver sa teinte avec les pigments de l’atelier.

## Rôles

| Joueurs | P1                                 | P2     | P3               | P4               |
| ------- | ---------------------------------- | ------ | ---------------- | ---------------- |
| 2       | Maître d’atelier, lexique et règle | Carnet |                  |                  |
| 3       | Maître d’atelier                   | Carnet | Lexique et règle |                  |
| 4       | Maître d’atelier                   | Carnet | Lexique          | Gardien du jaune |

## Déroulé

1. Le maître d’atelier donne le nom de la teinte cible. Le lecteur du carnet trouve la recette italienne, puis le traducteur indique les pigments et le nombre de parts.
2. Si la recette demande du jaune, choisir le giallolino en présence de blanc et l’orpiment dans l’autre cas.
3. Chaque joueur possède une partie des six pots et verse ses propres parts avec `drop`. Tous voient le même godet. Le maître peut le vider (`empty`) ou appliquer la teinte (`apply`).

## Erreurs

Appliquer un mélange vide, aux mauvaises proportions, avec les deux jaunes ou avec orpiment et blanc compte une erreur et vide le godet. Le serveur compare les proportions, donc doubler toutes les parts d’une recette correcte fonctionne.

## Fichiers

- [Configuration](../../modules/pigments/config.json), [règles serveur](../../modules/pigments/server.js) et [tests](../../modules/pigments/server.test.js).
- [Téléphone](../../modules/pigments/phone.js) et [écran commun](../../modules/pigments/screen.js).
- `assets/` contient le décor, la fresque et le pot.

[Retour à l’index des énigmes](README.md)
