# Voix de Kleïs et du Directeur

Kleïs (anciennement Relais), analyste de l'Agence des Lignes, est interprétée par la voix
française Victoria (`O31r762Gb3WFygrEOGh0`) d'ElevenLabs, modèle `eleven_v3`, stabilité 0
(Creative), graine 2091, puis accélérée x1,2 avec `ffmpeg -filter:a atempo=1.2`.

Le Directeur (scène après les hologrammes) : `directeur-h.mp3` avec la voix
`UBXZKOKbt62aLQHhc1Jm`, stabilité 0,5, accélérée x1,1. `directeur-f.mp3` avec la voix
Harmonie (`obmcfXCePmPgsNsLIWIj`), mêmes réglages.

Le Cartographe (pièges du final, `modules/override/assets/cartographe-*.mp3`) : voix du
Directeur, puis `ffmpeg -filter:a "asetrate=44100*0.9,aresample=44100,atempo=1.2,aecho=0.8:0.7:20:0.35"`.
La fausse Kleïs (`fausse-kleis.mp3`) : Victoria, puis
`ffmpeg -filter:a "atempo=1.2,acrusher=bits=6:mix=0.35,aecho=0.8:0.6:25:0.3"` pour qu'on l'entende trafiquée.

Les MP3 portent le nom de leur clé, par exemple `agence.mp3`, `apres-pharmacy.mp3`
et `victoire.mp3`. Les textes sans balises sont dans
[`docs/outils/narration-relais.json`](../../../docs/outils/narration-relais.json).
Le script balisé (v10, 09/12) est le fichier de travail d'Alan. La clé historique
`telegram` est conservée dans le code sans enregistrement.

Si la lecture du MP3 échoue, le téléphone essaie la synthèse vocale du navigateur.

## Génération de secours avec edge-tts

Depuis la racine du dépôt, ces commandes produisent les MP3 avec la voix Microsoft
`fr-FR-HenriNeural` à partir des textes sans balises. Écrire dans un dossier de sortie
dédié pour conserver les prises ElevenLabs.

```sh
pip install edge-tts
mkdir audio-secours
python docs/outils/voices.py docs/outils/narration-relais.json audio-secours
```
