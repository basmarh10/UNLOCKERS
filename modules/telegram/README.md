# Module 3 · Le télégramme (`telegram`)

Responsable : Basma. Fiche complète (mécanique, répartition 2/3/4 joueurs, solution) : [docs/modules/telegram.md](../../docs/modules/telegram.md).

| Fichier | Rôle |
|---|---|
| `config.json` | id `telegram`, 2 à 4 joueurs, pas final |
| `server.js` | génération, vues, actions (**contient la solution, jamais envoyé au client**) |
| `screen.js` | rendu Phaser : `render(scene, view)`, `onResult(scene, result)` |
| `phone.js` | rendu DOM : `render(container, view, send)` |
| `telegram.test.js` | tests Vitest (`npm test`) |

## Solution en bref

Pour chaque groupe du télégramme : `groupe − clé`, chiffre par chiffre, modulo 10 → numéro du code télégraphique → caractère. Le manipulateur compose les 4 caractères dans l'ordre puis envoie.

## Actions

`{ type: 'press', char }`, `{ type: 'erase' }`, `{ type: 'clear' }`, `{ type: 'send' }` (seul `send` peut coûter une erreur).
