# La pharmacie, version 3

Le module `pharmacy` accueille 2 à 4 joueurs au lancement. Il se déroule à Shanghai en 1941, dans l’acte I.

## Chambre 12

Un patient brûle de fièvre à l’hôpital de la Concession. Avant d’être emmenée, Sœur Marie-Clémence a laissé une lettre. Le Cartographe a contaminé des flacons et a gravé sa marque sur leurs étiquettes. L’équipe doit identifier le médicament prescrit, écarter le flacon contaminé et déterminer la dose.

## Les quatre pièces

Chaque téléphone commence par une carte qui explique le rôle, les actions à effectuer et les informations à échanger. La carte combine les rôles quand le joueur reçoit deux pièces.

1. **Lettre (`letter`).** Les lettres en encre plus sombre et plus grasse forment, lues dans l’ordre, le nom français du médicament, accents et casse ignorés. Le lecteur transmet le nom à la pharmacopée et à la posologie. Il signale au préparateur la boussole sans aiguille décrite par Sœur Marie-Clémence.
2. **Pharmacopée (`lexicon`).** Le lexique associe les neuf étiquettes chinoises à leur nom français. Le joueur cherche le médicament annoncé et repère les deux flacons qui portent l’étiquette correspondante sur l’écran commun. Il donne leurs numéros au préparateur.
3. **Loupe (`loupe`).** Le préparateur touche les deux flacons indiqués et fait glisser la loupe pour grossir trois fois leurs gravures. La boussole sans aiguille est un cercle avec quatre traits cardinaux. Une croix, une boussole avec aiguille et une étoile servent de leurres. Un seul des deux flacons recherchés porte la marque du Cartographe. Au moins un flacon d’un autre médicament la porte aussi. Le préparateur peut marquer chaque flacon comme suspect. La position de la loupe et les annotations sont conservées sur son téléphone au fil des mises à jour.
4. **Posologie (`dosage`).** La courbe de fièvre présente six relevés de 20 h à 6 h. Le joueur lit le plus haut relevé, cherche le médicament annoncé dans la table et transmet la dose au préparateur. Les trois tranches sont « moins de 39 », « 39 à 39,9 » et « 40 et plus ». Les doses de jeu vont de 1 à 4.

## Répartition et courbe de fièvre

Les pièces `letter`, `lexicon`, `loupe` et `dosage` sont distribuées dans cet ordre aux places présentes. Les contrôles suivent la loupe.

| Joueurs | Première place             | Deuxième place           | Troisième place    | Quatrième place     |
| ------- | -------------------------- | ------------------------ | ------------------ | ------------------- |
| 2       | Lettre, loupe et contrôles | Pharmacopée et posologie |                    |                     |
| 3       | Lettre et posologie        | Pharmacopée              | Loupe et contrôles |                     |
| 4       | Lettre                     | Pharmacopée              | Loupe et contrôles | Posologie et courbe |

À deux ou trois joueurs au lancement, la courbe est à droite de l’armoire sur l’écran commun. Les valeurs sont inscrites sur des cartouches opaques pour rester lisibles par-dessus le tracé. À quatre, la courbe se trouve sous la table de posologie sur le téléphone. L’écran montre alors un dossier fermé intitulé « Dossier de la chambre 12 ». En cas de départ, les pièces sont redistribuées et la courbe garde l’emplacement choisi au lancement. La carte de posologie indique où la lire.

## Administration

Le préparateur sélectionne un flacon de 1 à 8 et une dose de 1 à 4, puis appuie sur **Administrer**. Le téléphone envoie `{ type: 'administer', bottle, doses }`.

- Le bon flacon sain et la bonne dose donnent `solved`. Le flacon s’illumine sur l’écran commun et la légende annonce que le patient respire mieux.
- Un mauvais flacon ou une mauvaise dose donne `error`. L’armoire tremble et le préparateur peut réessayer.
- Une action invalide ou envoyée par une autre place est refusée sans erreur comptée.

## Génération et vérifications

Le serveur tire le médicament, un modèle de lettre, l’ordre du lexique, les flacons et leurs gravures, les relevés de température et les doses de la table. Chaque médicament a trois doses distinctes pour que la tranche de fièvre compte. Les deux flacons d’un autre médicament portent aussi la même étiquette, et un seul des deux porte la boussole. La lettre et la pharmacopée permettent de choisir la paire prescrite. Le texte de la lettre est parcouru dans l’ordre pour marquer la première occurrence disponible de chaque lettre du nom. Un post-scriptum est généré si le modèle ne suffit pas. Le serveur conserve la solution et transmet à chaque vue les indices qui lui sont destinés.

`debug.solution` indique le médicament dans les deux langues, le flacon sain, son pendant contaminé, le maximum de fièvre et la dose. `debug.solve` produit l’action gagnante pour le préparateur présent.

Les tests vérifient 300 graines pour chaque configuration à deux, trois et quatre joueurs, ainsi que la redistribution. Ils couvrent le rendu de la lettre, les cartes de rôle, l’objectif de l’écran commun, la lisibilité de la courbe, la paire leurre, le calcul de dose et les actions.
