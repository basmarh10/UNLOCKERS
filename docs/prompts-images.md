# Images des énigmes

Les décors et les objets suivent un style réaliste peint. Chaque époque a sa palette et sa référence visuelle. [Direction artistique des énigmes](direction-artistique-enigmes.md)

## Images en place

| Énigme             | Dossier ou fichier                                                                                                     | Contenu                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| La pharmacie       | [`modules/pharmacy/assets/`](../modules/pharmacy/assets/)                                                              | Décor de la pharmacie et flacons en cinq couleurs.          |
| L’autopsie         | [`modules/autopsy/assets/`](../modules/autopsy/assets/)                                                                | Morgue, drap et lanterne en SVG.                            |
| Le boulier         | [`modules/abacus/screen.js`](../modules/abacus/screen.js)                                                              | Boulier dessiné par le jeu.                                 |
| Le codex miroir    | [`florence-1503.webp`](../modules/kit/backgrounds/florence-1503.webp) et [`drawings.js`](../modules/codex/drawings.js) | Atelier de Florence et dessins de la machine.               |
| Les pigments       | [`modules/pigments/assets/`](../modules/pigments/assets/)                                                              | Décor, fresque et pot.                                      |
| Les engrenages     | [`modules/gears/assets/`](../modules/gears/assets/)                                                                    | Décor et roue d’engrenage.                                  |
| Les drones         | [`modules/drones/assets/`](../modules/drones/assets/)                                                                  | Laboratoire et drone.                                       |
| La mélodie         | [`modules/melody/assets/background.webp`](../modules/melody/assets/background.webp)                                    | Décor de la porte musicale.                                 |
| Les hologrammes    | [`modules/holograms/assets/`](../modules/holograms/assets/)                                                            | Décor des archives et silhouette holographique.             |
| Les ordres croisés | [`modules/override/screen.js`](../modules/override/screen.js)                                                          | Panneau, commandes et effets de pièges dessinés par le jeu. |

Les images des sauts d’époque se trouvent dans [`modules/kit/transitions/`](../modules/kit/transitions/).

## Préparer une nouvelle image

1. Décrire le rendu peint, reprendre la palette de l’époque, puis préciser le sujet, le cadrage et l’espace à laisser libre. Joindre la référence de l’époque.
2. Pour une scène à Néo-Paris, le script [`gen-paint.sh`](outils/gen-paint.sh) reprend le bloc de style. Lui donner le nom de l’image, le fichier texte du prompt et, si besoin, les références. Utiliser des chemins absolus pour le prompt et les références, car le script se place dans son dossier de sortie.
3. Optimiser l’image avec [`optimize.py`](outils/optimize.py). Utiliser `1280` pour la largeur d’un décor. Pour un objet détouré, utiliser `256 rogner`.
4. Déclarer l’image à côté de celles du même module. Sur l’écran commun, les modules qui chargent des images les déclarent généralement dans `IMAGES` dans `screen.js`.

```bash
python docs/outils/optimize.py flacon.png flacon.webp 256 rogner
```
