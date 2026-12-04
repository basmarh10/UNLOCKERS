# La pharmacie (`pharmacy`)

Module 1, responsable Alan. Mécanique, répartition à 2, 3 et 4 joueurs et solution : voir la fiche [docs/modules/pharmacie.md](../../docs/modules/pharmacie.md).

| Fichier | État |
|---|---|
| `config.json` | Fait |
| `server.js` | Fait : `setup`, `viewFor`, `screenView`, `handleAction` |
| `server.test.js` | Fait |
| `phone.js` | Fait : documents de chaque joueur + contrôles du préparateur |
| `screen.js` | Fait (Phaser 3) : `render(scene, view)` dessine l'armoire dans une zone de 960 × 540, `onResult` fait trembler ou briller l'armoire. Testé dans l'écran de test `phone/dev.html` en attendant la coquille de Sara |

Action du préparateur : `{ type: 'administer', bottle: 1-6, doses: 1-4 }`.
