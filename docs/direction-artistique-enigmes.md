# Direction artistique des énigmes

> Proposition d'Alan pour les visuels de SES énigmes (`modules/<id>/assets/`). Le style général de l'écran commun (scènes, interface, transitions) reste celui de Sara : ce guide lui est proposé pour qu'on reste cohérents, pas imposé.

## Le style : concept art peint (toutes les époques)

Depuis le 03/12/2026, les trois époques sont dans le même registre : du **concept art de jeu vidéo narratif, réaliste et peint**, comme Néo-Paris. On ne fait plus de bande dessinée. On reprend l'ambiance du genre sans copier aucun jeu existant (ni ses personnages, ni ses décors, ni ses logos).

- Rendu **réaliste et pictural** : coups de pinceau visibles, aucun contour à l'encre.
- Lumière de cinéma : une source chaude (lampe, bougie, réverbère), brume, reflets sur les sols mouillés.
- **Palette par époque** (ci-dessous) : c'est elle qui distingue les époques, pas le style.
- Ambiance **nocturne et grave**, jamais gore ni « fun » sur les sujets graves (Unité 1644, assassinats).
- Les objets (flacons, roues, pots, draps) sont détourés sur fond transparent, dans le même rendu peint.

## Palettes par époque

| Époque | Couleurs dominantes | Accents | Ombres |
|---|---|---|---|
| Shanghai 1941 | vert jade, vert sombre | laiton, jaune ambré, rouge lanterne | bleu-vert très sombre |
| Florence 1503 | ocre, terre de Sienne, terre cuite | or de bougie | indigo profond |
| Néo-Paris 2087 | gris-bleu froid de la brume et de l'acier, pierre haussmannienne dans l'ombre | lumières jaune sodium, petites touches de rouge et de cyan (écrans, hologrammes) | acier sombre, nuit pluvieuse |

**Néo-Paris** : le vieux Paris (pierre de taille, balcons en fer forgé, toits de zinc, verrières, la tour Eiffel au loin) écrasé par des mégastructures de verre et d'acier dans la brume. Pas de violet ni de rose, pas de néon partout. **Shanghai** : le Bund et la Concession sous la pluie, laiton, jade, lanternes rouges. **Florence** : ateliers à la bougie, enduit et bois, le Duomo au loin. Script : `gen-paint.sh` (voir `docs/prompts-images.md`), avec une image de référence de l'époque en pièce jointe.

## Modèle de prompt

Toujours dans cet ordre, en reprenant les blocs mot pour mot :

1. **Style** : celui de `docs/outils/gen-paint.sh` (peinture numérique de concept art pour jeu vidéo narratif, rendu réaliste et pictural, coups de pinceau visibles, brume, halos de lumière, reflets, perspective de cinéma, pas de contours à l'encre ni de bande dessinée). Pour Shanghai et Florence, remplacer « science-fiction » par l'époque.
2. **Palette** de l'époque (tableau ci-dessus).
3. **Sujet** : ce qu'on dessine.
4. **Contraintes** : décor = format 16:9 avec la zone de jeu laissée vide ; objet = fond transparent, objet unique centré, pas d'ombre portée sur le fond ; jamais de texte latin ni de logo.
5. **Référence** : on joint l'image de référence de l'époque (`-i` avec Codex) pour garder le même rendu et la même lumière.

## Méthode (reprise des skills d'assets pour Claude Code)

Méthode reprise des skills « creating-sprites » (RiccardoGrin) et « godot-asset-generator » (jwynia), lus mais pas installés :

- **Bloc de style commun** identique dans tous les prompts ; chaque asset n'ajoute que son sujet.
- **Ligne de contraintes fixe** pour les objets : « Objet unique centré, sans cadre, sans ombre, sans texte, sans grille, fond transparent. »
- **1 à 3 images de référence** jointes, avec « Reprends exactement le style des images de référence » (au-delà de 3, ça n'aide plus).
- **Transparence** : si le fond n'est pas transparent, redemander avec une formulation plus forte, sinon fond vert uni (#00FF00) à retirer au script.
- **Plusieurs essais** quand un asset compte (décor principal) : en garder le meilleur.
- **Cadrage** : les objets sont rognés au contenu ; les décors gardent tout le cadre.

## Règles de cohérence

- **Une image de référence par époque**, faite en premier, validée, puis jointe à toutes les autres.
- Les objets dont la couleur compte dans l'énigme (bouchons, pots) sont générés **en blanc** puis teintés par le jeu : la couleur reste exacte et lisible.
- Le jeu dessine par-dessus les images ce qui fait l'énigme (symboles, numéros, lanterne…) : l'image ne contient jamais d'information de solution.

## Tailles

| Type | Taille finale | Format |
|---|---|---|
| Décor plein écran | 1280 × 720 | WebP qualité 82 |
| Objet | 256 px de large maximum, rogné au contenu | WebP avec transparence |

Script : `docs/outils/optimize.py` (redimensionne, rogne, compresse).
