# Direction artistique des énigmes

Sara assure la direction artistique de l’écran commun. Ce guide donne les repères visuels des décors et des objets d’énigme. [Images en place et préparation](prompts-images.md)

## Style commun aux trois époques

- Peinture numérique réaliste, avec des coups de pinceau visibles et des bords souples.
- Lumière de cinéma. Une lampe, une bougie ou un réverbère donne une source chaude. La brume et les reflets donnent de la profondeur.
- Ambiance nocturne et grave. Les scènes de la morgue jouent sur les draps et le faisceau de la lanterne.
- Objets détourés sur fond transparent, peints avec le même éclairage que le décor.

## Palettes par époque

| Époque         | Couleurs dominantes                         | Accents                                   | Ombres                       |
| -------------- | ------------------------------------------- | ----------------------------------------- | ---------------------------- |
| Shanghai 1941  | Vert jade, vert sombre                      | Laiton, jaune ambré, rouge lanterne       | Bleu-vert sombre             |
| Florence 1503  | Ocre, terre de Sienne, terre cuite          | Or de bougie                              | Indigo profond               |
| Néo-Paris 2087 | Pierre, gris-bleu de l’acier et de la brume | Jaune sodium, touches de rouge et de cyan | Acier sombre, nuit pluvieuse |

Shanghai s’inspire du Bund et de la Concession sous la pluie. Florence montre des ateliers à la bougie, du bois, de l’enduit et le Duomo au loin. À Néo-Paris, les mégastructures de verre et d’acier dominent les façades haussmanniennes, les toits de zinc et les verrières.

Pour Les ordres croisés, l’écran affiche un panneau sombre avec quatre commandes, des contours de laiton, des voyants de phase et un losange pour les interférences. Le dessin du panneau et les effets sont réalisés dans Phaser. [`modules/override/screen.js`](../modules/override/screen.js)

## Préparer une image

1. Commencer par le style commun, puis préciser la palette et le sujet. Joindre une image de référence de l’époque pour retrouver le rendu et la lumière.
2. Pour un décor, choisir un cadre 16:9 et garder la zone de jeu libre. Pour un objet, choisir un seul sujet centré, sur fond transparent, sans cadre ni ombre portée sur le fond.
3. Laisser au jeu les textes, les symboles, les numéros et les effets. Ces éléments doivent rester lisibles et pouvoir changer selon le tirage.
4. Pour une série d’objets dont la couleur compte, garder le même cadrage et la même lumière. Vérifier la lisibilité des variantes dans la scène et sur téléphone.

| Type  | Taille cible                                | Format                 |
| ----- | ------------------------------------------- | ---------------------- |
| Décor | 1280 × 720 px                               | WebP, qualité 82       |
| Objet | Largeur de 256 px au plus, rogné au contenu | WebP avec transparence |
