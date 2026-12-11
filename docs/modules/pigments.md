# Les pigments, version 3 « À plusieurs mains »

Florence, 1503. Il manque une couleur à la fresque de la chapelle. Le maître d’atelier annonce son nom italien, le lecteur consulte le carnet et chacun verse depuis ses propres pots.

## Pièces et pots

| Joueurs | Première place                     | Deuxième place | Troisième place  | Quatrième place     |
| ------- | ---------------------------------- | -------------- | ---------------- | ------------------- |
| 4       | Maître d’atelier                   | Carnet         | Lexique          | Règle de l’orpiment |
| 3       | Maître d’atelier                   | Carnet         | Lexique et règle |                     |
| 2       | Maître d’atelier, lexique et règle | Carnet         |                  |                     |

Le carnet donne les huit recettes en italien. Le lexique traduit les nombres, les mesures et les couleurs, et associe chaque couleur au nom du pot. Le carnet écrit seulement « giallo » pour le jaune. Si la recette contient de la biacca, utilise le giallolino. Sinon, utilise l’orpimento. Les deux jaunes ne se mélangent jamais.

Chaque téléphone commence par une carte adaptée aux pièces reçues. Le maître annonce la couleur, le lecteur lit la recette et le traducteur indique les pots et les quantités. Le gardien du jaune tranche si la recette demande du « giallo ». Le maître voit les pots de chaque coéquipier, identifiés par leur place (P2, P3, P4 selon la partie). Il annonce qui verse quel pigment et combien de parts. Chacun utilise ses pots à son tour, à la demande du maître.

Le serveur mélange les six pots au lancement, puis les distribue à tour de rôle. À quatre, il garantit au quatrième joueur un pot de la recette pour qu’il participe même si la règle du jaune est sans objet. Après un départ, les pièces et les pots suivent les places restantes et le godet conserve son contenu.

## Mélange et validation

Un appui ajoute 1 part. Le total de chaque pigment est indiqué sous son pot et dans le godet, sur les téléphones et l’écran commun.

Le godet affiche la couleur obtenue en faisant la moyenne pondérée des composantes RVB des pigments versés. Le maître voit le godet et la vraie teinte. L’écran commun donne l’objectif en une ligne, affiche le godet en direct et montre la cible éclairée à la bougie. Au succès, la vraie teinte apparaît sur la fresque.

Seul le maître d’atelier peut vider le godet ou appliquer le mélange. L’application réussit si les proportions sont exactement celles du carnet et si la règle de l’orpiment est respectée. Les multiples sont acceptés : pour une recette à 3, 2 et 1, tu peux verser 6, 4 et 2 parts des mêmes pigments. Une mauvaise application compte une erreur, vide le godet et affiche un indice sur les téléphones et l’écran commun. Le prochain versement efface l’indice. Vider manuellement le godet efface aussi l’indice et ne compte pas d’erreur.

## Bac à sable

`debug.solution` affiche le nom de la recette, les parts en italien et les noms exacts des pots. `debug.solve` vide le godet si nécessaire, envoie une action `drop` par part au propriétaire de chaque pot, puis fait appliquer le mélange par le maître présent.
