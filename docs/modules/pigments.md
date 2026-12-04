# Les pigments, version 3 « À plusieurs mains »

Florence, 1503. Il manque une couleur à la fresque de la chapelle. Le maître d’atelier annonce son nom italien, le lecteur consulte le carnet et chacun verse depuis ses propres pots.

## Pièces et pots

| Joueurs           | Première place                     | Deuxième place | Troisième place  | Quatrième place     |
| ----------------- | ---------------------------------- | -------------- | ---------------- | ------------------- |
| 4                 | Maître d’atelier                   | Carnet         | Lexique          | Règle de l’orpiment |
| 3                 | Maître d’atelier                   | Carnet         | Lexique et règle |                     |
| 2 après un départ | Maître d’atelier, lexique et règle | Carnet         |                  |                     |

Le carnet donne les huit recettes en italien. Le lexique traduit les nombres, les mots de mesure et les couleurs de base. Le carnet écrit seulement « giallo » : c’est le déclic. La règle dit que le jaune de l’atelier est l’orpimento, sauf si la recette demande de la biacca : alors il faut le giallolino, et jamais les deux ensemble. Les deux jaunes sont assez différents pour qu’un mauvais choix fasse échouer la teinte.

Le serveur mélange l’ordre des six pots au lancement, puis les distribue à tour de rôle entre toutes les places présentes. Après un départ, les pièces et les pots suivent les places restantes. Le godet conserve son contenu et les versements en cours s’arrêtent.

## Mélange et validation

Un appui bref ajoute un dixième de part. Après 220 ms d’appui, le pot commence à verser trois dixièmes de part à chaque seconde du serveur. Plusieurs apprentis peuvent verser ensemble. Les quantités versées sont indiquées sous les pots.

Le godet prend la moyenne pondérée des composantes RVB des pigments versés. Le maître voit le godet, la vraie teinte et leur proximité. L’écran commun affiche le godet en direct et une version orangée de la cible, éclairée à la bougie. Au succès, la vraie teinte apparaît sur la fresque.

Seul le maître d’atelier peut vider le godet ou appliquer le mélange. L’application réussit si la distance RVB est strictement inférieure à 12, si la proportion de chaque pigment est dans les 15 % relatifs de la recette et si le mélange respecte la règle de l’orpiment. La quantité totale est libre. Une mauvaise application compte une erreur, vide le godet et arrête les versements. Vider le godet manuellement produit la même remise à zéro sans erreur.

## Bac à sable

`debug.solution` affiche le nom, les parts en italien et le seuil RVB. `debug.solve` vide le godet si nécessaire, distribue les actions `drop` aux propriétaires des pots pour obtenir les quantités exactes, puis fait appliquer le mélange par le maître présent.
