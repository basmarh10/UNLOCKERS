# La pharmacie, version 3

Le module `pharmacy` accueille 3 à 4 joueurs au lancement. Il se déroule à Shanghai en 1941, dans l’acte I.

## Chambre 12

Un patient brûle de fièvre à l’hôpital de la Concession. Avant d’être emmenée, Sœur Marie-Clémence a laissé une lettre. Le Cartographe a contaminé des flacons et a gravé sa marque sur leurs étiquettes. L’équipe doit identifier le médicament prescrit, écarter le flacon contaminé et déterminer la dose.

## Les quatre pièces

1. **Lettre (`letter`).** L’encre est un peu plus sombre et plus épaisse sur certaines lettres. Lues dans l’ordre, elles forment le nom français du médicament, accents et casse ignorés. Sœur Marie-Clémence signale aussi la gravure minuscule d’une boussole sans aiguille.
2. **Pharmacopée (`lexicon`).** Le lexique associe les neuf étiquettes chinoises à leur nom français. Sur l’écran commun, deux des huit flacons portent l’étiquette du médicament prescrit. Les six autres portent des étiquettes différentes de celle recherchée.
3. **Loupe (`loupe`).** Le préparateur touche un flacon et fait glisser la loupe pour grossir trois fois ses gravures. La boussole sans aiguille est un cercle avec quatre traits cardinaux. Une croix, une boussole avec aiguille et une étoile servent de leurres. Un seul des deux flacons recherchés porte la marque du Cartographe. Au moins un flacon d’un autre médicament la porte aussi. Le préparateur peut marquer chaque flacon comme suspect. La position de la loupe et les annotations sont conservées sur son téléphone au fil des mises à jour.
4. **Posologie (`dosage`).** La feuille de température présente six relevés de 20 h à 6 h. Le joueur qui détient la table de posologie cherche le médicament prescrit, puis lit la dose de la colonne correspondant à la température maximale. Les trois tranches sont « moins de 39 », « 39 à 39,9 » et « 40 et plus ». Les doses de jeu vont de 1 à 4.

## Répartition et courbe de fièvre

Les pièces `letter`, `lexicon`, `loupe` et `dosage` sont distribuées dans cet ordre aux places présentes. Les contrôles suivent la loupe.

| Joueurs           | Première place             | Deuxième place           | Troisième place    | Quatrième place     |
| ----------------- | -------------------------- | ------------------------ | ------------------ | ------------------- |
| 3                 | Lettre et posologie        | Pharmacopée              | Loupe et contrôles |                     |
| 4                 | Lettre                     | Pharmacopée              | Loupe et contrôles | Posologie et courbe |
| 2 après un départ | Lettre, loupe et contrôles | Pharmacopée et posologie |                    |                     |

À trois joueurs au lancement, la feuille de température est à droite de l’armoire sur l’écran commun. À quatre, elle accompagne la posologie sur le téléphone. L’écran montre alors un dossier fermé intitulé « Dossier de la chambre 12 ». En cas de départ, la répartition des pièces est recalculée avec les places restantes. L’emplacement de la courbe reste celui choisi au lancement.

## Administration

Le préparateur sélectionne un flacon de 1 à 8 et une dose de 1 à 4, puis appuie sur **Administrer**. Le téléphone envoie `{ type: 'administer', bottle, doses }`.

- Le bon flacon sain et la bonne dose donnent `solved`. Le flacon s’illumine sur l’écran commun et la légende annonce que le patient respire mieux.
- Un mauvais flacon ou une mauvaise dose donne `error`. L’armoire tremble et le préparateur peut réessayer.
- Une action invalide ou envoyée par une autre place est refusée sans erreur comptée.

## Génération et vérifications

Le serveur tire le médicament, un modèle de lettre, l’ordre du lexique, les flacons et leurs gravures, les relevés de température et les doses de la table. Chaque médicament a trois doses distinctes pour que la tranche de fièvre compte. Au moins un flacon d’un autre médicament est sain, de sorte que l’inspection seule ne suffit pas à choisir. Le texte de la lettre est parcouru dans l’ordre pour marquer la première occurrence disponible de chaque lettre du nom. Un post-scriptum est généré si le modèle ne suffit pas. Le serveur conserve la solution et transmet à chaque vue les indices qui lui sont destinés.

`debug.solution` indique le médicament dans les deux langues, le flacon sain, son pendant contaminé, le maximum de fièvre et la dose. `debug.solve` produit l’action gagnante pour le préparateur présent.

Les tests vérifient 300 graines à trois joueurs et 300 à quatre joueurs. Ils couvrent la lettre, la contamination, le calcul de dose, le contenu des vues, les actions et la redistribution à deux.
