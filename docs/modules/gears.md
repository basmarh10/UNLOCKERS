# Les engrenages

Florence 1503 · `gears`

## Histoire

L’équipe remplace l’engrenage venu de 2087 et fait tourner l’aile de Léonard dans le sens demandé.

## Rôles

| Joueurs | P1                          | P2                               | P3                            | P4         |
| ------- | --------------------------- | -------------------------------- | ----------------------------- | ---------- |
| 2       | Inspecteur de la roue fêlée | Lecteur de la note et mécanicien |                               |            |
| 3       | Inspecteur de la roue fêlée | Lecteur de la note               | Indice de l’axe et mécanicien |            |
| 4       | Inspecteur de la roue fêlée | Lecteur de la note               | Indice de l’axe               | Mécanicien |

## Déroulé

1. Repérer la roue fêlée et écarter son chemin. Les deux chemins sont visibles sur l’écran commun.
2. Lire le sens attendu pour l’aile dans la note de Léonard. À partir de trois joueurs, l’équipe interprète aussi l’indice qui désigne les deux roues fixées au même axe.
3. Remonter de l’aile jusqu’à la manivelle. Deux roues engrenées tournent en sens inverse. Deux roues sur le même axe tournent dans le même sens.
4. Le mécanicien valide le chemin A ou B et le sens de la manivelle avec `engage`.

## Erreurs

Choisir le chemin fêlé ou le mauvais sens compte une erreur.

## Fichiers

- [Configuration](../../modules/gears/config.json), [règles serveur](../../modules/gears/server.js) et [tests](../../modules/gears/server.test.js).
- [Téléphone](../../modules/gears/phone.js) et [écran commun](../../modules/gears/screen.js).
- `assets/gear.webp` fournit la roue de l’écran.

[Retour à l’index des énigmes](README.md)
