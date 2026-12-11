# L’autopsie

Shanghai 1941 · `autopsy`

## Histoire

Gu Sanye est mort. L’équipe cherche son corps parmi cinq draps de la morgue, puis identifie l’arme du crime. Le laissez-passer trouvé sur lui mène au pavillon d’isolement.

## Rôles

| Joueurs | P1          | P2                            | P3                           | P4      |
| ------- | ----------- | ----------------------------- | ---------------------------- | ------- |
| 2       | Examinateur | 2 traits et planche des armes |                              |         |
| 3       | Examinateur | 2 traits                      | 1 trait et planche des armes |         |
| 4       | Examinateur | 2 traits                      | 1 trait et planche des armes | 1 trait |

## Déroulé

1. Les témoins donnent le signalement. À partir de trois joueurs, ils interprètent des témoignages imagés.
2. L’examinateur surveille la lanterne sur l’écran ou le téléphone. Elle avance toutes les deux secondes, ou chaque seconde à quatre joueurs.
3. Soulever un drap avec `lift`, lire les traits du corps et le refermer avec `close`. Quand tous les traits concordent, refermer le drap avant de valider le corps avec `identify`.
4. Comparer le calibre et la forme de la balle à la planche des armes, puis choisir l’arme avec `weapon`.

## Erreurs

Soulever un drap déjà éclairé, laisser la lanterne atteindre un drap ouvert, désigner le mauvais corps ou choisir la mauvaise arme coûte une erreur. La lanterne fait retomber le drap ouvert.

## Fichiers

- [Configuration](../../modules/autopsy/config.json), [règles serveur](../../modules/autopsy/server.js) et [tests](../../modules/autopsy/server.test.js).
- [Téléphone](../../modules/autopsy/phone.js) et [écran commun](../../modules/autopsy/screen.js).
- `assets/lantern.svg` fournit la lanterne de l’écran commun.

[Retour à l’index des énigmes](README.md)
