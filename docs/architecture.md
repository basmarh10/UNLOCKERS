# Architecture d'UNLOCKERS

> Rédigé par Basma (rôle A : backend, temps réel, architecture).
> Ce document décrit le système **tel qu'il est codé**. Les décisions de départ sont dans [PLAN.md](PLAN.md) ; ici, j'explique comment elles se traduisent dans le code, et pourquoi j'ai fait certains choix.

## En une phrase

Un seul serveur Node garde la partie en mémoire et décide de tout. L'écran commun et les téléphones ne font qu'afficher ce qu'il leur envoie et lui renvoyer des actions.

C'est la règle que je me suis fixée dès le S0 et à laquelle je n'ai jamais dérogé : **le serveur fait autorité**. Dans un jeu où chaque joueur ne doit voir qu'une partie de la solution, si on laisse le client calculer quoi que ce soit, il suffit d'ouvrir les outils de dev du navigateur pour tricher. Donc les solutions ne quittent jamais le serveur.

## Vue d'ensemble

```mermaid
flowchart LR
    subgraph Clients
        S["Écran commun<br/>Phaser 3 + Vite<br/>(Sara, scènes Lobby/Fin : moi)"]
        P1["Téléphone P1"]
        P2["Téléphone P2"]
        P3["Téléphone P3/P4…<br/>HTML/CSS/JS + Vite (Alan)"]
    end

    subgraph Serveur["Serveur Node.js 22 (un seul processus)"]
        API["Express<br/>/api/*"]
        RT["Socket.IO<br/>realtime/handlers.js"]
        RM["RoomManager<br/>salles en mémoire"]
        G["Game<br/>règles, chrono, focus"]
        ML["moduleLoader<br/>+ modules/*/server.js"]
        ST["GameStore<br/>(sauvegarde)"]
    end

    DB[("SQLite<br/>Drizzle ORM")]

    S -- "REST : créer une partie, QR" --> API
    S <-- "WebSocket" --> RT
    P1 <-- "WebSocket" --> RT
    P2 <-- "WebSocket" --> RT
    P3 <-- "WebSocket" --> RT
    API --> RM
    RT --> RM
    RM --> G
    G --> ML
    RT --> ST
    ST --> DB
```

Les flèches vers SQLite ne partent que du `GameStore`. Le jeu, lui, ne lit jamais la base pendant une partie (j'explique pourquoi plus bas).

## Le découpage du serveur

J'ai découpé `server/src/` pour que chaque dossier ait une seule responsabilité, et surtout pour que **les règles du jeu ne dépendent pas de Socket.IO**. Ça m'a permis de tester `Game` comme une simple classe, sans lancer de serveur.

| Dossier / fichier | Ce qu'il fait | Ce qu'il ne fait **pas** |
|---|---|---|
| `index.js` | Lit la config, ouvre la base, démarre le serveur, arrêt propre (Ctrl+C, SIGTERM de Render) | Aucune logique |
| `app.js` | Assemble Express + Socket.IO sur le même port. Séparé de `index.js` pour pouvoir le lancer dans les tests (port 0, chrono accéléré) | Ne démarre rien tout seul |
| `config.js` | Variables d'environnement → config (`PORT`, `DB_FILE`, `PUBLIC_URL`, durée, erreurs…) | |
| `api/router.js` | Routes REST : créer une partie, état, QR code, santé | Pas de temps réel |
| `rooms/` | Salles, codes à 4 caractères, places P1 à P4, joueurs connectés ou non | Pas de règles de jeu |
| `game/Game.js` | **Le cœur** : machine à états, modules, focus, erreurs, chrono, pause, redistribution | Ne connaît pas Socket.IO, ne diffuse rien |
| `game/moduleLoader.js` | Vérifie qu'un module respecte le contrat, tire les modules d'une partie | Ne connaît aucun module en particulier |
| `game/rng.js` | Aléatoire à graine (mulberry32) | |
| `realtime/handlers.js` | Reçoit les événements, appelle `Game`, diffuse les résultats, gère les minuteurs | Ne décide jamais d'une règle |
| `realtime/schemas.js` | Validation Zod de tout ce qui arrive des clients | |
| `db/` | Schéma Drizzle, connexion SQLite, `GameStore` | |
| `static.js` | En production, sert l'écran (`/`) et le téléphone (`/play`) | |

En résumé : `handlers.js` fait le facteur, `Game.js` fait l'arbitre. Quand j'ai ajouté la pause sur déconnexion au S4, la séparation a vraiment payé : la logique (geler le chrono, redistribuer) est allée dans `Game`, et les minuteurs de 60 s dans `handlers`.

## Le contrat partagé (`shared/`)

C'est la première chose que j'ai livrée (S0), avant tout le reste, pour que Sara et Alan puissent coder sans m'attendre.

- `events.js` : les noms de tous les événements Socket.IO. **Personne n'écrit un nom d'événement en dur**, on importe `EVENTS.MODULE_ACTION` etc. Une faute de frappe devient une erreur d'import au lieu d'un message qui part dans le vide.
- `constants.js` : règles communes (3 erreurs, 2 s entre deux changements de focus, 60 s pour revenir) et réglages du mode d'origine (5 min, 4 énigmes puis le final), statuts, codes d'erreur, alphabet des codes de salle.
- `types.js` : les types JSDoc (`GameState`, `PlayerView`, `ModuleDefinition`…).

Un test (`shared/tests/contract.test.js`) vérifie que le contrat reste cohérent. Toute modification de `shared/` passe par une PR relue par nous trois.

## Le temps réel

### Rooms Socket.IO

Pour chaque salle, j'utilise **deux rooms** :

- `<code>` (ex. `K7QX`) : tout le monde, écran + téléphones. Sert pour `lobby:update`, `game:tick`, `module:result`, `game:over`…
- `<code>:screen` : seulement les écrans. Sert pour `game:state`.

Pourquoi deux ? Parce que `game:state` contient la vue écran de **tous** les modules. Si je l'envoyais aux téléphones, un joueur un peu curieux pourrait lire dans les messages réseau des infos qui ne sont pas pour lui. Les téléphones, eux, reçoivent chacun leur `player:view`, calculé pour leur place uniquement et envoyé socket par socket.

### Le trajet d'une action

Exemple : à deux joueurs, P2 appuie sur une pièce du codex miroir.

```mermaid
sequenceDiagram
    autonumber
    participant T as Téléphone P2
    participant H as handlers.js
    participant Z as Zod
    participant G as Game
    participant M as codex/server.js
    participant DB as GameStore
    participant E as Écran
    participant O as Autres téléphones

    T->>H: module:action { moduleId, action }
    H->>Z: moduleActionSchema.parse()
    Z-->>H: OK (sinon error INVALID_PAYLOAD)
    H->>G: act('P2', moduleId, action)
    Note over G: partie en cours ? pas en pause ?<br/>module en focus ? sinon NOT_FOCUSED
    G->>M: handleAction(state, 'P2', action, slots)
    M-->>G: { result: 'ok' | 'error' | 'solved', state }
    Note over G: error → +1 erreur (3e = défaite)<br/>solved → focus suivant, final déverrouillé ?
    G-->>H: résultat
    H-->>E: module:result + game:state
    H-->>T: module:result + player:view
    H-->>O: module:result + player:view (chacun le sien)
    H->>DB: saveGame / saveModules / logEvent
```

Deux choses que j'ai apprises en codant ça :

1. **Valider deux fois.** Zod vérifie la *forme* du message (est-ce que `moduleId` est un texte ?). Le contenu de `action`, lui, est validé par le module lui-même, parce que seul le module sait ce qu'est une action valide pour lui. Le moteur reste générique.
2. **Toujours renvoyer l'état complet.** Après chaque changement, l'écran reçoit tout `game:state` et chaque téléphone tout son `player:view`, pas juste « ce qui a changé ». C'est un peu plus lourd, mais un client qui a raté un message (réseau qui coupe, téléphone en veille) se resynchronise tout seul au message suivant. Pour des parties à 4 joueurs, ça ne pose aucun problème de performance.

## La machine à états d'une partie

```mermaid
stateDiagram-v2
    [*] --> lobby : POST /api/games
    lobby --> playing : game:start (≥ 2 joueurs connectés)
    playing --> won : Les ordres croisés résolus
    playing --> lost : chrono à 0
    playing --> lost : 3e erreur
    playing --> lost : moins de 2 joueurs
    won --> playing : game:restart
    lost --> playing : game:restart
    won --> lobby : game:restart avec < 2 joueurs
    lost --> lobby : game:restart avec < 2 joueurs

    state playing {
        [*] --> enCours
        enCours --> enPause : un joueur se déconnecte
        enPause --> enCours : il revient (playerId)
        enPause --> enCours : 60 s écoulées → redistribution
    }
```

Le chrono tourne dans `handlers.js` (un `setInterval` par salle) mais c'est `Game.tick()` qui décide ce qu'il se passe à chaque seconde. Pendant une pause, le tick ne fait rien : ni le chrono ni les modules à minuterie (comme les pièges des ordres croisés) n'avancent.

## Les modules : un moteur qui ne connaît aucun module

C'est la partie dont je suis la plus contente. Au début on ne savait pas combien de modules on aurait, ni lesquels. Alors j'ai fait en sorte que **le moteur n'en connaisse aucun** : un module, c'est un objet qui respecte un contrat, et c'est tout.

```js
// modules/<id>/server.js
export default {
  setup({ slots, rng }),                     // génère un état aléatoire
  viewFor(state, slot, slots),               // ce que voit UNE place
  screenView(state),                         // ce que voit l'écran
  handleAction(state, slot, action, slots),  // → 'ok' | 'error' | 'solved'
  tick(state, slots),                        // optionnel : chaque seconde
  redistribute(state, slots, rng),           // optionnel : un joueur est parti
}
```

- Au démarrage, `validateRegistry()` vérifie chaque module du registre `modules/index.js` (fonctions présentes, `minPlayers`/`maxPlayers` cohérents, ids uniques). **Si un module est cassé, le serveur refuse de démarrer.** Je préfère une erreur claire au lancement qu'un plantage au milieu d'une démo.
- Par défaut, `pickStory()` prend les 9 énigmes d'époque dans l'ordre du registre, puis Les ordres croisés (`override`). Une seule énigme est active à la fois, avec 240 s par énigme. Avec `MODULE_DURATION=0`, `pickModules()` tire 4 énigmes compatibles au hasard et le final s'ouvre après leur résolution.
- Résultat : Alan a pu ajouter ses modules (pharmacie, autopsie, boulier, codex, pigments, engrenages, drones, mélodie, hologrammes, ordres croisés) sans jamais toucher au serveur. Une ligne dans `modules/index.js` suffit.

Le côté client suit la même idée : l'écran et le téléphone chargent automatiquement tous les `modules/*/screen.js` et `modules/*/phone.js` avec `import.meta.glob` de Vite. Par contre, **`server.js` n'est jamais importé côté client**, puisqu'il contient les solutions.

### Aléatoire à graine

Chaque partie a une graine (`seed`), sauvegardée en base. Tout l'aléatoire des modules passe par le `rng` de la partie, jamais par `Math.random()`. Avantage : si quelqu'un trouve un bug sur une partie précise, je peux régénérer exactement les mêmes modules à partir de la graine. C'est aussi ce qui rend les tests des modules reproductibles : même graine, même partie.

## Déconnexion, pause et redistribution

C'était le point le plus délicat du projet, parce qu'un téléphone qui se met en veille, ça arrive tout le temps en vrai.

```mermaid
sequenceDiagram
    participant P2 as Téléphone P2
    participant H as handlers.js
    participant G as Game
    participant All as Écran + autres téléphones

    P2--xH: disconnect (veille, réseau…)
    H->>G: pause('P2')
    H-->>All: game:paused { slot: 'P2', resumeDeadline }
    Note over H: minuteur de 60 s pour P2

    alt P2 revient à temps
        P2->>H: player:join { code, nickname, playerId }
        H->>G: playerBack('P2')
        H-->>All: game:resumed { redistributed: false }
        H-->>P2: player:view complet
    else 60 s sans nouvelles
        H->>G: dropSlot('P2')
        Note over G: chaque module appelle redistribute()<br/>avec les places restantes
        H-->>All: game:resumed { redistributed: true }
        Note over G: moins de 2 joueurs → défaite
    end
```

Le `playerId` est un UUID donné au téléphone dans `player:joined` et stocké dans son navigateur. C'est lui qui permet de retrouver sa place, pas le pseudo (deux joueurs peuvent s'appeler pareil).

Un cas auquel je n'avais pas pensé au début : si un joueur ouvre le jeu dans deux onglets, la fermeture d'un onglet ne doit pas le mettre en pause. D'où `hasOtherSocket()` dans `handlers.js`, qui vérifie qu'il n'a vraiment plus aucune connexion avant de déclencher la pause.

## La base de données

```mermaid
erDiagram
    games ||--o{ players : "a"
    games ||--o{ module_states : "contient"
    games ||--o{ game_events : "historique"

    games {
        text id PK
        text code
        text status
        text seed
        int duration
        int maxErrors
        int errors
        text result
        text endReason
        date createdAt
        date startedAt
        date endedAt
    }
    players {
        text id PK "= playerId"
        text gameId FK
        text nickname
        text slot
        bool connected
        date lastSeenAt
    }
    module_states {
        text id PK
        text gameId FK
        text moduleId
        text status
        json state
        date solvedAt
    }
    game_events {
        int id PK
        text gameId FK
        date at
        text type
        json payload
    }
```

Mon choix principal : **la partie vit en mémoire, la base sert d'archive.** Pendant une partie, `Game` ne lit jamais SQLite. Le `GameStore` écrit seulement aux moments importants (création, arrivée d'un joueur, lancement, module résolu, erreur, pause, fin), jamais à chaque seconde du chrono.

Pourquoi :
- c'est beaucoup plus simple et plus rapide qu'aller relire la base à chaque action ;
- `game_events` nous donne l'historique complet de chaque partie, ce qui est pratique pour déboguer et pour sortir des statistiques dans le rapport ;
- `safeStore()` enveloppe toutes les écritures dans un `try/catch` : **si la base plante, la partie continue**. Pour un jeu en direct, perdre une ligne d'historique est moins grave que planter la démo.

Le `nullStore` (qui ne sauvegarde rien) est utilisé par défaut dans les tests et le mock, donc on n'a pas besoin d'une vraie base pour tester les règles.

Outils : Drizzle ORM avec `better-sqlite3`, migrations générées par `drizzle-kit` dans `server/drizzle/`.

## Sécurité : ne jamais faire confiance au client

| Risque | Ce que j'ai mis en place |
|---|---|
| Message mal formé ou malveillant | Validation Zod de chaque événement entrant → `INVALID_PAYLOAD` |
| Voir les infos des autres joueurs | `player:view` calculé par place et envoyé socket par socket ; `game:state` réservé à la room des écrans |
| Lire la solution dans le code client | `modules/*/server.js` jamais embarqué côté client |
| Lancer la partie depuis un téléphone | `game:start` et `game:restart` acceptés seulement depuis un socket qui a fait `screen:join` |
| Un téléphone qui se déclare écran (ou l'inverse) | Un socket garde son premier rôle : `screen:join` depuis un téléphone et `player:join` depuis un écran → `INVALID_ACTION` |
| Joueur « fantôme » après un changement de salle | Un socket qui rejoint une autre salle quitte l'ancienne : sa place y est libérée (lobby) ou mise en pause (partie) |
| Agir hors de son tour / hors focus | Refus `NOT_FOCUSED`, `MODULE_LOCKED`, `FOCUS_COOLDOWN` dans `Game` |
| Rejoindre une partie déjà lancée | Refus `GAME_STARTED` (sauf reconnexion avec son `playerId`) |
| Gros payloads | `express.json({ limit: '16kb' })` |

## Le mock : débloquer l'équipe dès le S1

Avant que le vrai serveur soit prêt, j'ai livré `server/mock/` : un faux serveur qui parle exactement le même contrat et rejoue des scénarios scriptés (lobby, partie, erreur, focus, déconnexion, victoire, défaite). `npm run dev:mock` le lance à la place du vrai.

Sara a pu coder ses scènes Phaser et Alan ses pages téléphone dès la première semaine, sans attendre mon code. C'est sans doute ce qui nous a fait gagner le plus de temps sur tout le projet.

J'ai aussi ajouté un **client de test** (`server/playtest/`) : un écran et un téléphone en HTML simple, servis automatiquement quand les vrais fronts ne sont pas encore buildés. Ça m'a permis de jouer des parties de bout en bout pour tester le serveur avant que l'écran Phaser soit fini.

## Développement et production

```mermaid
flowchart TB
    subgraph Dev["En développement (npm run dev)"]
        direction LR
        V1["Vite écran<br/>:5173"] -- "proxy /api, /socket.io" --> N1["Node<br/>:3000"]
        V2["Vite téléphone<br/>:5174"] -- "proxy" --> N1
    end

    subgraph Prod["En production (Render)"]
        direction LR
        N2["Un seul Node"] --> R1["/ → screen/dist"]
        N2 --> R2["/play → phone/dist"]
        N2 --> R3["/api/*"]
        N2 --> R4["/socket.io"]
    end
```

- En dev, chaque front a son serveur Vite (rechargement instantané) avec un proxy vers le backend. Pour tester sur un vrai téléphone : `--host` et l'IP du PC, sur le même Wi-Fi.
- En prod, **un seul processus** sert tout depuis la même origine. Pas de souci de CORS, une seule URL à donner, et le QR code pointe directement vers `/play?code=XXXX`.
- Hébergement : **Render**, offre gratuite, configuré dans `render.yaml` (build `npm run build`, contrôle de santé sur `/api/health`, déploiement automatique à chaque push). L'URL publique est lue dans `RENDER_EXTERNAL_URL`, donc les liens et les QR codes sont toujours bons. Détails dans [DEPLOIEMENT.md](DEPLOIEMENT.md).
- On fera la démo sur la version en ligne, pour ne pas dépendre du Wi-Fi de l'école, qui bloque souvent les connexions entre appareils.

## Tests et CI

- **Vitest** pour tout. Les règles (`Game`), le chargeur de modules, les salles, l'API, la base et le mock ont chacun leur fichier de test.
- **Tests d'intégration Socket.IO** avec de vrais faux clients : lobby à 2, pause/reconnexion, et une partie à 4 téléphones qui résout la pharmacie puis Les ordres croisés (`fullgame.socket.test.js`). Pour que ça aille vite, `createServer({ tickMs })` accélère le chrono : une partie de 5 minutes se joue en quelques millisecondes.
- Chaque module a ses propres tests, écrits par son auteur.
- **GitHub Actions** (`.github/workflows/ci.yml`) : `npm ci`, `npm run lint`, `npm test` à chaque PR. `main` est protégée : CI verte + une relecture obligatoires.

## Limites connues (et ce que je ferais au semestre 2)

Je préfère les écrire ici que les découvrir pendant la soutenance :

- **Un redémarrage du serveur coupe les parties en cours.** L'état vit en mémoire ; la base garde l'historique, mais je n'ai pas codé la reprise d'une partie depuis SQLite. Pour une partie de 5 minutes, c'était un compromis acceptable.
- **Sur l'offre gratuite de Render, le disque est remis à zéro à chaque déploiement**, donc l'historique SQLite aussi. Pour garder les statistiques, il faudrait un disque persistant ou une base hébergée.
- **Un seul processus Node.** Ça suffit largement pour une démo, mais pour passer à l'échelle il faudrait l'adaptateur Redis de Socket.IO et déplacer l'état des parties hors de la mémoire.
- **N'importe quel client qui connaît le code peut faire `screen:join`** (et donc lancer la partie). Un téléphone ne peut plus changer de rôle, mais pour vraiment réserver l'écran il faudrait une clé d'écran donnée par `POST /api/games`, ce qui touche aussi le code de l'écran (à voir avec Sara).
- Le serveur Render gratuit **s'endort après un moment sans visite** : il faut ouvrir le site une minute avant la démo pour le réveiller.

Pour le semestre 2 et l'application Android, le serveur est déjà prêt : tout passe par l'API REST et Socket.IO (qui a des clients natifs), il n'y a aucun rendu côté serveur. L'appli n'aura qu'à parler le même contrat que la page `/play`.
