# Images des énigmes

> Alan. Style et méthode : [direction-artistique-enigmes.md](direction-artistique-enigmes.md) (bande dessinée noire, une palette par époque, une image de référence par époque).

## Images en place

| Fichier | Contenu | Utilisé par |
|---|---|---|
| `modules/pharmacy/assets/background.webp` | Pharmacie de Shanghai la nuit (image de référence de l'époque) | pharmacie |
| `modules/pharmacy/assets/bottle.webp` | Flacon ambré à étiquette vierge | pharmacie |
| `modules/pharmacy/assets/stopper.webp` | Bouchon blanc, teinté par le jeu | pharmacie |
| `modules/autopsy/assets/background.webp` | Morgue carrelée, ampoule nue | autopsie |
| `modules/autopsy/assets/drape.webp` | Corps sous un drap sur une table | autopsie |
| `modules/kit/backgrounds/florence-1503.webp` | Atelier de Léonard (référence de l'époque) | codex, pigments, engrenages |
| `modules/pigments/assets/jar.webp` | Pot de pigment en terre cuite | pigments |
| `modules/gears/assets/gear.webp` | Engrenage en bois et laiton | engrenages |
| `modules/kit/backgrounds/neo-paris-2087.webp` | Laboratoire néon sous la tour Eiffel (référence) | drones, mélodie, hologrammes |
| `modules/drones/assets/drone.webp` | Drone de surveillance | drones |
| `modules/holograms/assets/hologram.webp` | Silhouette en hologramme sur socle | hologrammes |

## Générer une nouvelle image

1. Écrire le prompt avec le modèle du guide de style (bloc de style, palette de l'époque, sujet, contraintes).
2. Joindre l'image de référence de l'époque.
3. Avec Codex : `codex exec --skip-git-repo-check --image=<référence.png> -- "<prompt>"`.
4. Optimiser : `python docs/outils/optimize.py <entrée.png> <sortie.webp> <largeur> [rogner]` (décor : 1280, objet : 256 et `rogner`).
5. Néo-Paris (concept art peint) : `bash docs/outils/gen-paint.sh <nom.png> <prompt.txt> [référence.png]` (les images sortent dans `OUT_DIR`, par défaut `./images-generees`, à ne pas commiter).
6. Déclarer l'image dans le `screen.js` du module (constante `IMAGES`).
