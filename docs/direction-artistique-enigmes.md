# Direction artistique des énigmes

> Proposition d'Alan pour les visuels de SES énigmes (`modules/<id>/assets/`). Le style général de l'écran commun (scènes, interface, transitions) reste celui de Sara : ce guide lui est proposé pour qu'on reste cohérents, pas imposé.

## Le style : bande dessinée noire

Inspiré des jeux narratifs « polar en bande dessinée » : on reprend les codes du genre, sans copier aucun jeu existant (ni ses personnages, ni ses décors).

- Illustration de bande dessinée, **cel-shading** : aplats de couleur, ombres franches aux bords nets.
- **Contours épais à l'encre noire.**
- Éclairage **dramatique** et contrasté (une source chaude, le reste dans l'ombre).
- **Palette limitée** par époque (ci-dessous), légère texture de grain.
- Ambiance **polar nocturne**, jamais gore ni « fun » sur les sujets graves (Unité 1644, assassinats).

## Palettes par époque

| Époque | Couleurs dominantes | Accents | Ombres |
|---|---|---|---|
| Shanghai 1941 | vert jade, vert sombre | laiton, jaune ambré, rouge lanterne | bleu-vert très sombre |
| Florence 1503 | ocre, terre de Sienne, terre cuite | or de bougie | indigo profond |
| Néo-Paris 2087 | pierre haussmannienne crème et ocre, zinc gris-bleu des toits, ciel couvert laiteux | rouille et rouge brique des passerelles, lumières ambrées, une seule touche néon discrète (orange ou cyan pâle) | gris acier, brun sombre |

Néo-Paris évite le cliché « tout fluo violet et bleu » : c'est le vieux Paris (façades haussmanniennes, toits de zinc, bouches de métro) sur lequel la ville du futur s'est greffée (tours blanches, passerelles rouillées, câbles, écrans). Ville vivante, pluie et pavés mouillés le soir, lumière de jour grise le reste du temps.

## Modèle de prompt

Toujours dans cet ordre, en reprenant les blocs mot pour mot :

1. **Style** : « Illustration de bande dessinée noire pour jeu vidéo narratif, rendu cel-shading avec aplats de couleur et ombres franches aux bords nets, épais contours à l'encre noire, éclairage dramatique très contrasté, palette limitée, légère texture de grain, ambiance polar nocturne. »
2. **Palette** de l'époque (tableau ci-dessus).
3. **Sujet** : ce qu'on dessine.
4. **Contraintes** : décor = format 16:9 avec la zone de jeu laissée vide ; objet = fond transparent, objet unique centré, pas d'ombre portée sur le fond ; jamais de texte latin ni de logo.
5. **Référence** : on joint l'image de référence de l'époque (`-i` avec Codex) pour garder le même trait.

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
