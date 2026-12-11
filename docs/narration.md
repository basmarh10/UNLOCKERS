# Narration et sons

Kleïs est l’analyste qui guide les agents. Le Directeur de l’Agence prend la parole après la révélation des hologrammes. Dans Les ordres croisés, le Cartographe intervient et le système imite parfois la voix de Kleïs. [Histoire](lore.md)

## Voix en jeu

| Fichiers audio                                                                      | Moment                                                                                                  |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `agence.mp3`                                                                        | Briefing de départ. Le bouton « Écouter le briefing » permet de l’écouter depuis le lobby du téléphone. |
| `epoque-shanghai-1941.mp3`, `epoque-florence-1503.mp3`, `epoque-neo-paris-2087.mp3` | Arrivée dans chaque époque.                                                                             |
| `pharmacy.mp3`, `autopsy.mp3`, `abacus.mp3`                                         | Briefings de Shanghai.                                                                                  |
| `codex.mp3`, `pigments.mp3`, `gears.mp3`                                            | Briefings de Florence.                                                                                  |
| `drones.mp3`, `melody.mp3`, `holograms.mp3`                                         | Briefings de Néo-Paris.                                                                                 |
| `apres-<id>.mp3`                                                                    | Révélation après une énigme d’époque, avant la suivante.                                                |
| `directeur-h.mp3`, `directeur-f.mp3`                                                | Intrusion du Directeur ou de la Directrice après les hologrammes.                                       |
| `override.mp3`                                                                      | Briefing des ordres croisés et avertissement sur les pièges.                                            |
| `erreur.mp3`, `derniere-chance.mp3`, `trente-secondes.mp3`                          | Alertes pendant l’énigme.                                                                               |
| `victoire.mp3`, `defaite.mp3`                                                       | Répliques de fin de partie.                                                                             |

Sur l’écran commun, `screen/src/narrator.js` joue les MP3, affiche les sous-titres et ouvre l’appel avec les portraits pendant le briefing, les arrivées d’époque et l’intrusion. Sur le téléphone, les boutons permettent de réécouter le briefing. Si le MP3 ne se lit pas, `phone/src/narration.js` essaie la synthèse vocale du navigateur.

Les interventions du final sont des fichiers propres à l’énigme dans `modules/override/assets/`. Un piège déclenche une réplique parmi `cartographe-1.mp3`, `cartographe-2.mp3` et `cartographe-3.mp3`. La fausse alerte joue `fausse-kleis.mp3`.

## Préparer un enregistrement

1. Partir de la constante `NARRATION` utilisée en jeu et mettre à jour le texte correspondant dans le fichier de génération. [Textes du jeu](../phone/src/narration.js) · [Textes à enregistrer](outils/narration-relais.json)
2. Dans ElevenLabs, les enregistrements utilisent le modèle `eleven_v3`, la langue `fr` et la graine `2091`. Utiliser une voix régulière, sans balises d’émotion ni chuchotements.
3. Pour Kleïs, utiliser Victoria, avec une stabilité de 0 et une accélération × 1,2. Pour le Directeur et la Directrice, utiliser une stabilité de 0,5 et une accélération × 1,1. La voix de la Directrice est Harmonie.
4. Nommer chaque MP3 avec la clé du texte et le placer dans `phone/public/audio/`. La clé d’API reste hors du dépôt.

## Musique et effets

La musique baisse pendant les répliques sur l’écran commun et dans la démo. L’énigme de la mélodie utilise quatre notes sifflées, synthétisées par le navigateur dans `modules/kit/audio.js`. Le même fichier contient les sons courts de réussite et d’erreur.

La démo utilise les pistes de `modules/kit/music/`. Titres et crédits consignés dans le fichier qui les déclare. [`modules/kit/music.js`](../modules/kit/music.js)

| Époque         | Piste principale                                  | Variante de tension               |
| -------------- | ------------------------------------------------- | --------------------------------- |
| Shanghai 1941  | Shanghai nostalgia 1930 remix                     | Guzheng Erhu 4 (rainstreetcat)    |
| Florence 1503  | Medieval Horizons, In the courtyard of the castle | Même piste                        |
| Néo-Paris 2087 | Neon futuristic music (ikoliks_aj)                | Suspense cyberpunk (The_Mountain) |
