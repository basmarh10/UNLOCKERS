# Module final · Le coffre-fort (`vault`)

Conçu à trois (module final). Serveur : Basma · écran : Sara · téléphone : Alan.
Fiche complète (mécanique, répartition 2/3/4 joueurs) : [docs/modules/vault.md](../../docs/modules/vault.md).

| Fichier | Rôle |
|---|---|
| `config.json` | id `vault`, 2 à 4 joueurs, **final** (verrouillé tant que les 4 autres ne sont pas résolus) |
| `server.js` | génération, vues, actions, chrono du maintien (**contient la solution, jamais envoyé au client**) |
| `screen.js` | rendu Phaser : `render(scene, view)`, `onResult(scene, result)` (Sara, à faire) |
| `phone.js` | rendu DOM : `render(container, view, send)` (Alan, à faire) |
| `vault.test.js` | tests Vitest (`npm test`) |

## Solution en bref

Chaque joueur lit à voix haute la cible qu'il voit (« Cible de Mèche : ★ »). Le joueur concerné tourne sa molette jusqu'à ce symbole. Quand tous les anneaux sont alignés, tout le monde maintient le bouton : après **3 s** de maintien simultané, le coffre s'ouvre (`module:result` `solved` avec `slot: null`, envoyé par le chrono du serveur).

## Actions

| Action | Effet |
|---|---|
| `{ type: 'turn', dir: 1 \| -1 }` | Tourne **sa** molette d'un cran. Refusée pendant qu'on maintient. |
| `{ type: 'hold', down: true }` | Maintient le bouton. Refusée (sans erreur) si son anneau n'est pas aligné. |
| `{ type: 'hold', down: false }` | Relâche. **Erreur** si toute l'équipe maintenait (compte à rebours raté), sinon `ok`. |

Le téléphone envoie `down: true` à l'appui et `down: false` au relâchement (`pointerdown` / `pointerup`, et aussi `pointercancel` / perte de focus pour ne pas rester bloqué).

## Vues

- **Téléphone** (`viewFor`) : `symbols`, `dial` (`position`, `symbol`, `aligned`, `holding`), `target` (`{ slot, symbol }` : la cible d'un autre joueur), `team` (`holding` / `total`), `holdSeconds`, `holdRequired`, `opened`.
- **Écran** (`screenView`) : `symbols`, `rings` (un par place : `slot`, `position`, `symbol`, `aligned`, `holding`), `holding`, `total`, `holdSeconds`, `holdRequired`, `opened`.

## Redistribution

Si un joueur ne revient pas après 60 s, son anneau est retiré et un nouveau dérangement est tiré entre les places restantes (hook `redistribute`).
