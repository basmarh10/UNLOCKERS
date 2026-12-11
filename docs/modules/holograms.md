# Les hologrammes

Néo-Paris 2087 · `holograms`

## Histoire

Cinq fondateurs de l’Agence apparaissent en hologrammes. L’équipe utilise ses souvenirs pour démasquer le Cartographe.

## Rôles

| Joueurs | P1          | P2                       | P3                       | P4                       |
| ------- | ----------- | ------------------------ | ------------------------ | ------------------------ |
| 2       | 2 souvenirs | 1 souvenir et accusation |                          |                          |
| 3       | 2 souvenirs | 1 souvenir               | 1 souvenir et accusation |                          |
| 4       | 1 souvenir  | 1 souvenir               | 1 souvenir               | 1 souvenir et accusation |

## Déroulé

1. Lire les portraits et leurs signes distinctifs sur l’écran commun.
2. Croiser les souvenirs afin d’écarter tous les portraits sauf un. À partir de trois joueurs, les souvenirs se présentent comme des devinettes.
3. Le dernier joueur utilise la liste des fondateurs sur son téléphone pour désigner le Cartographe avec `accuse`.

## Erreurs

Accuser le mauvais fondateur compte une erreur.

## Fichiers

- [Configuration](../../modules/holograms/config.json), [règles serveur](../../modules/holograms/server.js) et [tests](../../modules/holograms/server.test.js).
- [Téléphone](../../modules/holograms/phone.js) et [écran commun](../../modules/holograms/screen.js).
- `modules/kit/deduction.js` construit les portraits pour que chaque indice soit nécessaire.

[Retour à l’index des énigmes](README.md)
