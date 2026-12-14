# La pharmacie

Shanghai 1941 · `pharmacy`

## Histoire

À l’hôpital Xinhe, le patient de la chambre 12 réagit au Sérum de l’Aube. L’équipe doit lui donner le bon médicament à la bonne dose. Les flacons contaminés portent la marque du Cartographe.

## Rôles

| Joueurs | P1                              | P2                       | P3                      | P4                            |
| ------- | ------------------------------- | ------------------------ | ----------------------- | ----------------------------- |
| 2       | Lettre, loupe et administration | Pharmacopée et posologie |                         |                               |
| 3       | Lettre et posologie             | Pharmacopée              | Loupe et administration |                               |
| 4       | Lettre                          | Pharmacopée              | Loupe et administration | Posologie et courbe de fièvre |

## Déroulé

1. Lire les caractères plus foncés de la lettre pour trouver le nom du médicament.
2. Traduire ce nom avec la pharmacopée et repérer les flacons qui portent l’étiquette chinoise correspondante sur l’écran commun.
3. Examiner les gravures à la loupe. Écarter les flacons marqués d’une boussole sans aiguille.
4. Lire le maximum de la courbe de fièvre. Elle est sur l’écran commun à deux ou trois, et sur le téléphone Posologie à quatre. La table donne le nombre de doses selon le médicament et la tranche du pic (moins de 39 °C, de 39 à moins de 40 °C, ou à partir de 40 °C).
5. Le joueur qui a la loupe choisit le flacon et les doses, puis valide avec `administer`.

## Erreurs

Valider le mauvais flacon, y compris le flacon contaminé du bon médicament, ou un mauvais nombre de doses compte une erreur.

## Fichiers

- [Configuration](../../modules/pharmacy/config.json), [règles serveur](../../modules/pharmacy/server.js) et [tests](../../modules/pharmacy/server.test.js).
- [Téléphone](../../modules/pharmacy/phone.js) et [écran commun](../../modules/pharmacy/screen.js).
- `assets/` contient le décor et les flacons de cinq couleurs.

[Retour à l’index des énigmes](README.md)
