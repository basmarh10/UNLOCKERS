# La mélodie

Néo-Paris 2087 · `melody`

## Histoire

La salle des archives s’ouvre avec la mélodie sifflée du Cartographe.

## Rôles

| Joueurs | P1                    | P2       | P3                     | P4                     |
| ------- | --------------------- | -------- | ---------------------- | ---------------------- |
| 2       | Auditeur, 5 notes     | Musicien |                        |                        |
| 3       | Auditeur, notes 1 à 3 | Musicien | Auditeur, notes 4 à 6  |                        |
| 4       | Auditeur, notes 1 à 3 | Musicien | Auditeur, notes 4 et 5 | Auditeur, notes 6 et 7 |

## Déroulé

1. Chaque auditeur écoute son passage puis le fredonne ou le siffle. Les passages sont numérotés et forment une seule mélodie.
2. Le musicien compare les sons de ses quatre touches. Il recompose la suite dans l’ordre et la valide avec `submit`.
3. Le téléphone produit les notes avec les fonctions audio de `modules/kit/audio.js`.

## Erreurs

Envoyer une suite de mauvaise longueur ou avec une note incorrecte compte une erreur. Écouter ou essayer les touches reste libre.

## Fichiers

- [Configuration](../../modules/melody/config.json), [règles serveur](../../modules/melody/server.js) et [tests](../../modules/melody/server.test.js).
- [Téléphone](../../modules/melody/phone.js) et [écran commun](../../modules/melody/screen.js).

[Retour à l’index des énigmes](README.md)
