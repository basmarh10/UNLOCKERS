# Les drones

Néo-Paris 2087 · `drones`

## Histoire

Un agent traverse le laboratoire du Cartographe. Les guides voient les murs laser sur leurs plans et dirigent ses pas vers la sortie.

## Rôles

| Joueurs | P1           | P2                        | P3                   | P4                 |
| ------- | ------------ | ------------------------- | -------------------- | ------------------ |
| 2       | Plan complet | Pilote, quatre directions |                      |                    |
| 3       | Plan gauche  | Pilote, quatre directions | Plan droit           |                    |
| 4       | Plan gauche  | Pilote gauche et droite   | Plan droit et pièges | Pilote haut et bas |

## Déroulé

1. Repérer la position de l’agent et la sortie sur l’écran commun, puis suivre les indications du ou des guides.
2. Avancer d’une case à la fois avec `move`. À trois joueurs, un drone patrouille. À quatre, deux drones patrouillent et le guide du plan droit indique aussi les pièges invisibles.
3. Les drones avancent à chaque seconde. Le pilote et les guides surveillent les patrouilles jusqu’à la sortie.

## Erreurs

Un mur ou le bord de la grille coûte une erreur et laisse l’agent sur place. Un contact avec un drone ou une case piégée coûte une erreur et renvoie l’agent au départ.

## Fichiers

- [Configuration](../../modules/drones/config.json), [règles serveur](../../modules/drones/server.js) et [tests](../../modules/drones/server.test.js).
- [Téléphone](../../modules/drones/phone.js) et [écran commun](../../modules/drones/screen.js).
- `assets/drone.webp` fournit le drone de l’écran.

[Retour à l’index des énigmes](README.md)
