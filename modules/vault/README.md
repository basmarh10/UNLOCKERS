# Module final · Le coffre-fort (`vault`)

Conçu à trois (module final). Serveur : Basma · écran : Sara · téléphone : Alan.
Fiche complète (mécanique, répartition 2/3/4 joueurs) : [docs/modules/vault.md](../../docs/modules/vault.md).

| Fichier | Rôle |
|---|---|
| `config.json` | id `vault`, 2 à 4 joueurs, **final** (verrouillé tant que les autres ne sont pas résolus) |
| `server.js` | génération, vues, actions, chrono du maintien (**contient la solution, jamais envoyé au client**), `debug` pour le bac à sable |
| `glyphs.js` | dessins des 8 symboles (formes simples), partagés par l'écran et le téléphone, sans solution |
| `screen.js` | rendu Phaser : `render(scene, view)`, `onResult(scene, result)` (Sara) |
| `phone.js` | rendu DOM : `render(container, view, send)` (Alan) |
| `vault.test.js` | tests Vitest (`npm test`) |

## Solution en bref

Chaque anneau porte 8 symboles, des objets des époques du jeu, dont des paires qui se ressemblent (deux boussoles, deux flacons gravés, la roue de Léonard et l'engrenage). Chaque joueur lit à voix haute la **description** qu'il détient pour un autre agent (« Mèche : le losange gravé sur le flacon »), jamais le dessin. Le joueur concerné tourne son anneau jusqu'au dessin qui correspond. **Personne ne sait si son anneau est juste** : ni le téléphone ni l'écran ne le montrent.

Quand toute l'équipe maintient le bouton en même temps pendant 2 ticks de chrono (~1,5 s), le serveur vérifie :
- tout est juste : `module:result` `solved` avec `slot: null` ;
- au moins un anneau faux : `module:result` `error` avec `slot: null` (compté dans les erreurs de la partie), maintiens remis à zéro, et l'écran comme les téléphones affichent seulement **combien** d'anneaux sont mal placés (`check`), jamais lesquels.

## Actions

| Action | Effet |
|---|---|
| `{ type: 'turn', dir: 1 \| -1 }` | Tourne **son** anneau d'un cran (`1` : sens inverse des aiguilles d'une montre). Refusée pendant qu'on maintient. |
| `{ type: 'hold', down: true }` | Maintient le bouton, que l'anneau soit juste ou non. |
| `{ type: 'hold', down: false }` | Relâche. Toujours `ok` : le compte du maintien commun repart de zéro. |

Le téléphone envoie `down: true` à l'appui et `down: false` au relâchement (`pointerdown` / `pointerup`, et aussi `pointercancel` / perte de focus pour ne pas rester bloqué).

## Vues

- **Téléphone** (`viewFor`) : `symbols` (identifiants), `dial` (`slot`, `position`, `symbol`, `holding`, et `aligned` toujours `true`, gardé pour `server/tests/fullgame.socket.test.js`), `target` (`{ slot, symbol, clue }` : le téléphone n'affiche que `clue`), `team` (`holding` / `total`), `holdSeconds`, `holdRequired`, `epoch`, `check` (`{ attempt, wrong }` ou `null`), `opened`.
- **Écran** (`screenView`) : `symbols`, `rings` (un par place : `slot`, `position`, `symbol`, `holding`, aucun champ d'alignement), `holding`, `total`, `holdSeconds`, `holdRequired`, `check`, `opened`.

`epoch` augmente à chaque remise à zéro forcée des maintiens (essai raté, pause, redistribution) : le téléphone relâche alors son bouton même si le doigt est encore dessus.

## Pause et redistribution

Pendant une pause, le moteur n'appelle ni `tick` ni `handleAction`, et aucun hook ne signale la reprise. Tant que quelqu'un maintient, `tick` note l'heure de son passage (`lastBeat`) ; si plus de 2 s (`PAUSE_GAP_MS`) se sont écoulées au tick ou à l'action suivante, le chrono s'est arrêté : tous les maintiens sont remis à zéro. Un joueur qui revient ne peut donc pas ouvrir le coffre seul.

Si un joueur ne revient pas après 60 s, son anneau est retiré, un nouveau dérangement est tiré entre les places restantes et les maintiens sont remis à zéro (hook `redistribute`).
