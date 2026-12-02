# Déploiement en ligne (Render)

> Tâche Notion #49. La démo du 18/12 se fait sur la version en ligne, pour ne pas dépendre du Wi-Fi de l'école.

## Ce qui tourne en ligne

Un seul service Node (`npm start`) qui sert tout sur la même adresse :

| URL | Contenu |
|---|---|
| `/` | Écran commun (build de `screen/`, `screen/dist`). En attendant : l'écran de test 1941 d'Alan (`phone/dist/dev.html`) |
| `/play?code=XXXX` | Page téléphone (build de `phone/`, `phone/dist`) |
| `/api/*` | API REST |
| `/socket.io` | Temps réel |

Tant qu'un front n'est pas buildé, le serveur démarre quand même et sert le client de test (`server/playtest/`).

**Sans caméra** : l'écran affiche sous le QR code l'adresse courte `unlockers.onrender.com/play` et le code de salle à taper (comme jackbox.tv).

**Pour Sara et Alan** : `npm run build` à la racine lance le script `build` de chaque workspace. Il faut donc un script `"build": "vite build"` dans `screen/package.json` et `phone/package.json`, et pour le téléphone `base: '/play/'` dans sa config Vite (ses fichiers sont servis sous `/play/`).

## Mise en ligne (une seule fois)

1. Créer un compte sur [render.com](https://render.com) (connexion avec GitHub).
2. **New → Blueprint**, choisir le dépôt `basmarh10/UNLOCKERS`. Render lit `render.yaml` à la racine.
3. Valider : Render installe, build et démarre le service `unlockers` (offre gratuite, région Francfort).
4. L'adresse publique est `https://unlockers.onrender.com` (ou proche si le nom est pris). Les liens et QR codes l'utilisent automatiquement (`RENDER_EXTERNAL_URL`).
5. Vérifier `https://<adresse>/api/health` → `{"status":"ok",…}`.

Ensuite, chaque push sur la branche déployée redéploie automatiquement (`autoDeploy`).

> **Branche déployée : `backend`** tant que la PR S4 n'est pas fusionnée dans `main`. Après la fusion, remettre `branch: main` dans `render.yaml`.

## Configuration (`render.yaml`)

| Réglage | Valeur | Pourquoi |
|---|---|---|
| `buildCommand` | `npm ci --include=dev && npm run build` | Vite est une dépendance de dev, nécessaire au build |
| `startCommand` | `npm start` | Démarre `server/src/index.js` |
| `healthCheckPath` | `/api/health` | Render vérifie que le serveur répond |
| `NODE_VERSION` | `22` | Comme `.nvmrc` et la CI |
| `DB_FILE` | `./data/unlockers.db` | SQLite sur le disque du conteneur |

Variables facultatives (onglet *Environment* de Render) : `PUBLIC_URL` (si on branche un nom de domaine), `GAME_DURATION`, `MAX_ERRORS`, `RECONNECT_GRACE_MS`, `SERVE_STATIC=false`.

## Limites de l'offre gratuite (à connaître pour la démo)

- **Mise en veille après 15 min sans visite** : le premier chargement prend ~30-60 s. **Ouvrir l'écran 5 minutes avant la démo**, puis le laisser ouvert.
- **Disque non persistant** : la base SQLite repart de zéro à chaque déploiement ou redémarrage. Les parties en cours sont perdues si le service redémarre. Pour garder l'historique (statistiques du rapport), exporter `game_events` avant un redéploiement, ou passer sur un disque persistant (offre payante).
- **Une seule instance** : obligatoire de toute façon, l'état des parties vit en mémoire.

## Plan B

Si le réseau de l'école bloque Render : lancer le serveur sur un PC en partage de connexion (`npm run build && npm start`, puis `PUBLIC_URL=http://<IP-du-PC>:3000`) et garder la vidéo de secours.
