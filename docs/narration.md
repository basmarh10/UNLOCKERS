# Narration et sons

> Alan. Les textes font foi dans `phone/src/narration.js` ; ce document sert à générer la voix.

## Comment générer la voix

Mis à jour le 9 décembre au soir. Narratrice : **Kleïs**, analyste de l'Agence. Méchant : **le Directeur**.

1. Outil : ElevenLabs, modèle `eleven_v3`, `language_code: fr`, `seed: 2091`.
2. Voix et réglages (identifiants dans `phone/public/audio/README.md`) :
   - Kleïs : voix « Victoria », stabilité 0, puis accélérée × 1,2 (`ffmpeg -af atempo=1.2`).
   - Directeur (homme) et Directrice (femme, voix « Harmonie ») : stabilité 0,5, accélérés × 1,1.
3. Textes : `docs/outils/narration-relais.json` (une clé par fichier). Pas de balises d'émotion du type `[calm]` ni de chuchotements : ils rendaient la voix irrégulière et trop molle.
4. Un MP3 par texte, nommé exactement par sa clé, déposé dans `phone/public/audio/`. Le téléphone les joue à la place de la voix de synthèse.
5. La clé d'API ne va jamais dans le dépôt.

## Textes (téléphone)

| Fichier | Quand | Durée |
|---|---|---|
| `agence.mp3` | Lobby, bouton « Écouter le briefing » : le lore en 30 s | 30 s |
| `epoque-shanghai-1941.mp3` | Début de partie à Shanghai | 15 s |
| `epoque-florence-1503.mp3` | Début de partie à Florence | 15 s |
| `epoque-neo-paris-2087.mp3` | Début de partie à Néo-Paris | 15 s |
| `pharmacy.mp3`, `autopsy.mp3`, `telegram.mp3` | Briefing d'énigme (Shanghai) | 8 s |
| `codex.mp3`, `pigments.mp3`, `gears.mp3` | Briefing d'énigme (Florence) | 8 s |
| `drones.mp3`, `melody.mp3`, `holograms.mp3` | Briefing d'énigme (Néo-Paris) | 8 s |
| `vault.mp3` | Briefing du coffre-fort final | 8 s |

Les textes exacts sont dans `phone/src/narration.js` (constante `NARRATION`).

## Ce qui relève de Sara (écran commun)

La musique de fond, les annonces sur l'écran commun (intro, révélations, victoire, défaite) et les sons d'ambiance sont sur l'écran : c'est la partie de Sara. Proposition à lui transmettre :

- **Musique** : une boucle par époque (jazz de Shanghai des années 1940, luth de la Renaissance, synthé ambient pour 2087). Banques libres de droits : Pixabay Music, Free Music Archive (licence CC0 ou CC-BY à créditer).
- **Narrateur écran** : les mêmes textes d'époque peuvent être joués aussi sur l'écran au lancement.
- **Effets** : erreur (grésillement temporel), réussite (carillon), victoire, défaite.

## Sons du téléphone (déjà faits)

Générés par le navigateur, sans fichier (`modules/kit/audio.js`) : petit carillon de réussite, bourdonnement d'erreur, notes des pads de la mélodie.
