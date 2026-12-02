# Narration et sons

> Alan. Les textes font foi dans `phone/src/narration.js` ; ce document sert à générer la voix.

## Comment générer la voix (voix IA)

1. Outil : ChatGPT (mode voix ou synthèse audio) ou ElevenLabs.
2. Voix : française, grave et calme, ton « briefing d'agence secrète », débit posé (environ 150 mots/min).
3. Un fichier MP3 par texte, nommé exactement par sa clé (colonne « Fichier »).
4. Déposer les fichiers dans `phone/public/audio/`. Rien d'autre à faire : le téléphone les joue à la place de la voix de synthèse.

Prompt à donner avec chaque texte :

> Lis ce texte en français, voix masculine grave et posée, ton de briefing d'agence secrète, légère tension, sans musique, avec des pauses naturelles aux points. Texte : « … »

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
