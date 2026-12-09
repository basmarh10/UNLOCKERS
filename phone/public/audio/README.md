# Voix du narrateur (téléphone)

Déposer ici les MP3 générés avec une voix IA, un fichier par texte, nommé par sa clé :
`agence.mp3`, `epoque-shanghai-1941.mp3`, `pharmacy.mp3`… La liste et les textes sont dans
[docs/narration.md](../../../docs/narration.md) (source : `phone/src/narration.js`).

Tant qu'un fichier manque, le téléphone lit le texte avec la voix de synthèse du navigateur.

## Voix actuelles (09/12/2026)

Les 13 fichiers sont générés avec la voix neuronale française « Henri » de Microsoft
(`fr-FR-HenriNeural`, via le paquet Python `edge-tts`), un peu plus lente et plus grave que la
normale (`rate=-6%`, `pitch=-4Hz`). Pour les régénérer après un changement de texte :

```sh
pip install edge-tts
node --input-type=module -e "import('./phone/src/narration.js').then(m=>process.stdout.write(JSON.stringify(m.NARRATION)))" > narration.json
python docs/outils/voices.py narration.json phone/public/audio
```

`voices.py` appelle `edge_tts.Communicate(texte, 'fr-FR-HenriNeural', rate='-6%', pitch='-4Hz').save(...)`
pour chaque clé (sauf `telegram`, qui n'est plus joué).
