# La pharmacie (`pharmacy`)

Module 1, responsable Alan. Mécanique, répartition à 2, 3 et 4 joueurs et solution : voir la fiche [docs/modules/pharmacie.md](../../docs/modules/pharmacie.md).

| Fichier | État |
|---|---|
| `config.json` | Fait |
| `server.js` | Fait : `setup`, `viewFor`, `screenView`, `handleAction` |
| `server.test.js` | Fait |
| `phone.js` | Fait : documents de chaque joueur + contrôles du préparateur |
| `screen.js` | À faire (Phaser). En attendant, l'écran de test `phone/dev.html` affiche l'armoire en HTML |

Action du préparateur : `{ type: 'administer', bottle: 1-6, doses: 1-4 }`.
